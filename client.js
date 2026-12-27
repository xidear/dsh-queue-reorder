window.__ModuleLoader__.load({
  id: 'dsh-queue-reorder',
  factory(require) {
    const React = require('react')
    const { ImageLightbox } = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const h = React.createElement
    const { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    const NS = 'queueReorder'
    const PACKAGE = 'dsh-queue-reorder'
    const EMPTY_QUEUE = []
    const EMPTY_MACRO_FORM = { id: undefined, name: '', text: '' }
    const QUEUE_TEXT_FACTS = { collapseWhitespace: true, trimWhitespace: true }
    let searchOpenHandler = null
    let pendingSearchJump = null
    // Shared with the ds-harness-remote fork. Keep the key, defaults and bounds
    // byte-for-byte in sync with packages/plugin/src/remote-enhancements.ts.
    const REMOTE_ENHANCEMENTS_STORAGE_KEY = 'dsh-better.remote-enhancements.v1'
    const REMOTE_ENHANCEMENTS_CHANGED_EVENT = 'dsh-better:remote-enhancements-changed'
    const REMOTE_ENHANCEMENTS_DEFAULTS = Object.freeze({
      enabled: true,
      multiHost: true,
      maxVisibleHosts: 3,
      prefetch: true,
      prefetchSessions: 2,
      compactHistory: true,
      filterTools: true,
      preconnect: true,
      preconnectSeconds: 30,
    })
    function remoteEnhancementBoolean(value, fallback) {
      return typeof value === 'boolean' ? value : fallback
    }
    function remoteEnhancementInteger(value, fallback, minimum, maximum) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
      return Math.max(minimum, Math.min(maximum, Math.round(value)))
    }
    function normalizeRemoteEnhancements(value) {
      const source = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
      return {
        enabled: remoteEnhancementBoolean(source.enabled, REMOTE_ENHANCEMENTS_DEFAULTS.enabled),
        multiHost: remoteEnhancementBoolean(source.multiHost, REMOTE_ENHANCEMENTS_DEFAULTS.multiHost),
        maxVisibleHosts: remoteEnhancementInteger(source.maxVisibleHosts, REMOTE_ENHANCEMENTS_DEFAULTS.maxVisibleHosts, 1, 5),
        prefetch: remoteEnhancementBoolean(source.prefetch, REMOTE_ENHANCEMENTS_DEFAULTS.prefetch),
        prefetchSessions: remoteEnhancementInteger(source.prefetchSessions, REMOTE_ENHANCEMENTS_DEFAULTS.prefetchSessions, 1, 5),
        compactHistory: remoteEnhancementBoolean(source.compactHistory, REMOTE_ENHANCEMENTS_DEFAULTS.compactHistory),
        filterTools: remoteEnhancementBoolean(source.filterTools, REMOTE_ENHANCEMENTS_DEFAULTS.filterTools),
        preconnect: remoteEnhancementBoolean(source.preconnect, REMOTE_ENHANCEMENTS_DEFAULTS.preconnect),
        preconnectSeconds: remoteEnhancementInteger(source.preconnectSeconds, REMOTE_ENHANCEMENTS_DEFAULTS.preconnectSeconds, 10, 120),
      }
    }
    function readRemoteEnhancementSettings(storage) {
      let raw
      try { raw = (storage === undefined ? globalThis.localStorage : storage)?.getItem(REMOTE_ENHANCEMENTS_STORAGE_KEY) } catch { raw = undefined }
      if (typeof raw !== 'string') return { ...REMOTE_ENHANCEMENTS_DEFAULTS }
      try { return normalizeRemoteEnhancements(JSON.parse(raw)) } catch { return { ...REMOTE_ENHANCEMENTS_DEFAULTS } }
    }
    function saveRemoteEnhancementSettings(value) {
      const next = normalizeRemoteEnhancements(value)
      globalThis.localStorage.setItem(REMOTE_ENHANCEMENTS_STORAGE_KEY, JSON.stringify(next))
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        try { window.dispatchEvent(new Event(REMOTE_ENHANCEMENTS_CHANGED_EVENT)) } catch { /* older WebViews */ }
      }
      return next
    }

    const zh = {
      'queue.count': '{n} 条排队消息',
      'queue.sending': '发送中…',
      'queue.image': '排队消息图片',
      'queue.image.open': '点击预览图片',
      'queue.image.dialog': '图片预览',
      'queue.image.close': '关闭图片预览',
      'queue.file': '排队文件 {name}',
      'queue.edit': '编辑排队消息',
      'queue.edit.unsupported': '这条排队消息包含无法放回输入框的内容，暂不支持编辑',
      'queue.remove': '删除排队消息',
      'queue.steer': '插话发送',
      'queue.steer.unavailable': '仅运行中可插话发送',
      'queue.removeFailed': '删除失败：这条消息可能已经开始发送。',
      'queue.steerFailed': '插话发送失败，请重试。',
      'queue.edit.composerHint': '回到输入框编辑（保留已输入内容）',
      'queue.edit.composerFailed': '回到输入框编辑失败：请重试；输入框已有内容不会丢失。',
      'queue.edit.composerBusy': '输入框正在发送消息，请发送完成后再编辑。',
      'queue.edit.composerDone': '已回到输入框，可继续编辑后发送',
      'queue.edit.placeholder': '在输入框中编辑中…',
      'queue.editReturned': '已把编辑后的消息放回原位置：第 {position} 条，共 {total} 条',
      'queue.dragHandle': '拖动调整第 {position} 条排队消息（共 {total} 条）',
      'queue.dragHint': '拖动调整顺序，或用上下方向键移动',
      'queue.reorderFailed': '调整顺序失败：这条消息可能已经开始发送。',
      'queue.moved': '已移动到第 {position} 条，共 {total} 条',
      'queue.submitFirstFailed': '提交队首失败，请重试。',
      'queue.submittedFirst': '已提交队首消息',
      'message.deleteReply': '删除这条回复',
      'message.deleteUser': '删除这条消息',
      'message.deleting': '正在删除…',
      'message.deletedReply': '已删除这条回复',
      'message.deletedUser': '已删除这条消息及回复',
      'message.deleteFailed': '删除失败，请重试。',
      'message.edit': '编辑已提交的消息',
      'message.editTitle': '编辑已提交的消息',
      'message.editClose': '关闭编辑',
      'message.editLabel': '消息正文',
      'message.editHint': '修改后选择一种重新发送的方式。旧日志都会保留，不回写原始记录。',
      'message.editAttachments': '重发时保留原消息的 {count} 个附件。',
      'message.editRewind': '清除后续，在当前会话重发',
      'message.editRewindHint': '从这条消息开始，后续所有轮次不再显示，也不再进入模型上下文。当前生成会先停止。',
      'message.editFork': '新建分叉会话并重发',
      'message.editForkHint': '只复制这条消息之前的历史到新会话；原会话及后续内容完整保留。',
      'message.editCancel': '取消',
      'message.editSending': '正在重新发送…',
      'message.editEmpty': '消息内容不能为空。',
      'message.editFailed': '重新发送失败：{reason}',
      'message.editForked': '已在新分叉会话中重新发送',
      'message.editRunning': '生成中：清除后续会先停止当前生成；排队消息会保留。',
      'message.editNoContent': '暂时读不到这条消息的内容，请刷新后重试。',
      'imageDrag.reorderFailed': '图片排序失败，请重试。',
      'macro.label': '宏',
      'macro.open': '打开流程宏',
      'macro.title': '流程宏',
      'macro.close': '关闭流程宏',
      'macro.empty': '还没有宏。填写名称和指令内容后保存。',
      'macro.name': '名称',
      'macro.namePlaceholder': '例如：功能测试与合并',
      'macro.text': '指令内容',
      'macro.textPlaceholder': '写下要一键发送的完整流程指令…',
      'macro.save': '保存宏',
      'macro.update': '更新宏',
      'macro.cancelEdit': '取消编辑',
      'macro.edit': '编辑',
      'macro.delete': '删除',
      'macro.send': '发送',
      'macro.sending': '发送中…',
      'macro.loading': '正在加载宏…',
      'macro.saving': '保存中…',
      'macro.required': '请填写名称和指令内容。',
      'macro.saveFailed': '保存宏失败，请查看日志。',
      'macro.deleteFailed': '删除宏失败，请查看日志。',
      'macro.sendFailed': '发送宏失败，请重试。',
      'macro.listFailed': '加载宏失败，请重试。',
      'search.open': '搜索会话内容',
      'search.label': '搜索',
      'search.title': '搜索会话',
      'search.close': '关闭搜索',
      'search.scope.session': '当前会话',
      'search.scope.project': '当前项目',
      'search.scope.all': '全部会话',
      'search.scopeLabel': '搜索范围',
      'search.placeholder.session': '搜索当前会话的消息…',
      'search.placeholder.project': '搜索当前项目的内容…',
      'search.placeholder.all': '搜索全部会话的内容…',
      'search.empty.session': '输入关键词，搜索当前会话中已加载的消息。',
      'search.empty.project': '输入关键词，搜索当前项目中已保存的消息。',
      'search.empty.all': '输入关键词，搜索全部会话中保存的消息。',
      'search.loading': '搜索中…',
      'search.noResults': '没有找到匹配内容。',
      'search.failed': '搜索失败，请重试。',
      'search.sessionHint': '搜索当前已加载的消息',
      'search.projectHint': '搜索当前项目（同一工作目录）下所有会话的消息',
      'search.allHint': '每个会话显示最相关的一条匹配',
      'search.projectUnavailable': '当前会话没有工作目录，无法按项目搜索',
      'search.hasMore': '结果较多，可输入更具体的关键词收窄范围。',
      'search.resultMeta': '消息 #{seq}',
      'search.openSession': '打开会话',
      'search.jump': '定位到这条消息',
      'search.untitled': '未命名会话',
      'search.shortcutHint': 'Ctrl/⌘ F 当前会话 · Ctrl/⌘ Shift F 全部会话 · 冲突时可用 Ctrl/⌘ Alt F 或切回当前会话后切换范围',
      'search.shortcutHintAlt': '当前环境 Ctrl/⌘ Shift F 已被 DSH 原生快捷键占用：用 Ctrl/⌘ Alt F 开当前会话搜索，或 Ctrl/⌘ Alt Shift F 直接搜索全部会话，也可在弹窗内切换范围',
      'workspaceModel.menu': '设置默认模型…',
      'workspaceModel.title': '工作区默认模型',
      'workspaceModel.description': '为该工作区指定默认模型。新会话和尚未记录模型选择的空白会话会自动使用它；已开始对话的会话保持自己的模型。未指定时跟随 DSH 全局默认。',
      'workspaceModel.modelLabel': '默认模型',
      'workspaceModel.follow': '跟随 DSH 默认（{model}）',
      'workspaceModel.followPlain': '跟随 DSH 默认',
      'workspaceModel.followHint': '当前 DSH 全局默认：{model}。选择此项可清除该工作区的单独设置。',
      'workspaceModel.effortLabel': '推理强度',
      'workspaceModel.providerDefault': '提供方默认',
      'workspaceModel.savedUnavailableGroup': '已保存的默认模型',
      'workspaceModel.unavailable': '{model}（当前不可用）',
      'workspaceModel.partialCatalog': '部分模型提供方加载失败：{names}',
      'workspaceModel.loading': '正在加载可用模型…',
      'workspaceModel.loadFailed': '加载默认模型失败：{message}',
      'workspaceModel.saveFailed': '保存默认模型失败：{message}',
      'workspaceModel.retry': '重试',
      'workspaceModel.cancel': '取消',
      'workspaceModel.save': '保存',
      'workspaceModel.saving': '保存中…',
      'workspaceModel.modelFallback': '{provider} / {model}',
      'workspaceModel.empty': '暂无可用模型。',
      'approval.risk.low': '低风险',
      'approval.risk.medium': '需留意',
      'approval.risk.high': '高风险',
      'approval.risk.unknown': '请核对',
      'approval.readonly': '操作只读',
      'approval.modeChip': '本次授权：{mode}',
      'approval.mode.dangerFullAccess': '完全访问',
      'approval.mode.workspaceWrite': '工作区写入',
      'approval.mode.readOnly': '只读',
      'approval.section.action': '这次要做什么',
      'approval.section.preview': '实际内容',
      'approval.section.scope': '这次放行什么',
      'approval.preview.command': '要执行的命令',
      'approval.preview.input': '要输入终端的文字',
      'approval.preview.patch': '补丁内容',
      'approval.preview.args': '参数',
      'approval.preview.code': '脚本代码',
      'approval.preview.newContent': '将写入的新内容',
      'approval.scope.full': '仅这一次调用可使用完全访问权限（danger-full-access）：不受工作区沙箱限制，可以读写本机上的其他位置。',
      'approval.scope.workspace': '仅这一次调用可使用工作区写入权限（workspace-write）：可以写入当前工作区。',
      'approval.scope.readonly': '仅这一次调用可使用只读权限（read-only）。',
      'approval.scope.generic': '只放行这一次调用。',
      'approval.next': '不会改变当前会话的权限模式。拒绝后这次调用不执行，助手会收到被拒绝的结果。',
      'approval.why': '工具给出的理由：{reason}',
      'approval.note': '工具对动作的说明：{text}',
      'approval.raw': '技术详情',
      'approval.raw.tool': '工具',
      'approval.raw.args': '原始参数',
      'approval.raw.why': '原始理由',
      'approval.unavailable': '暂时读不到这次调用的参数；请以卡片上方的说明为准。',
      'approval.pm.listPlugins': '列出已安装的插件（最多 {limit} 个）',
      'approval.pm.listBundles': '列出已安装的插件包（最多 {limit} 个）',
      'approval.pm.listExemptions': '查看版本兼容豁免列表',
      'approval.pm.setPluginOn': '启用插件：{target}',
      'approval.pm.setPluginOff': '停用插件：{target}',
      'approval.pm.setBundleOn': '启用插件包：{target}',
      'approval.pm.setBundleOff': '停用插件包：{target}',
      'approval.pm.install': '安装插件包：{target}',
      'approval.pm.remove': '移除插件包：{target}',
      'approval.pm.setExemption': '设置版本兼容豁免：{target}（{runtimeVersion}）',
      'approval.pm.unknown': '管理 DSH 插件：{action}',
      'approval.pm.effect.list': '只读取当前配置档案（profile）里的插件列表，不会启用、停用、安装或卸载任何内容，也不改动配置。',
      'approval.pm.effect.exemptions': '只读取版本兼容豁免列表，不修改任何设置。',
      'approval.pm.effect.set': '会修改当前配置档案（profile）中的插件启用状态，影响该档案下的所有会话；不会安装或删除代码。',
      'approval.pm.effect.install': '会把插件包安装到当前配置档案，可能下载代码并运行已批准的构建脚本；安装的 Host 代码会在工作区沙箱之外运行，影响所有会话。',
      'approval.pm.effect.remove': '会从当前配置档案移除这个插件包，影响所有会话；可能需要重启才能完全生效。',
      'approval.pm.effect.exemption': '会修改版本兼容豁免记录，让原本不兼容的插件可以运行；可能崩溃或丢失数据。',
      'approval.pm.effect.unknown': '会调用插件管理工具执行 {action}；请核对参数。',
      'approval.bash.title': '运行一条 Shell 命令',
      'approval.bash.title.readonly': '运行一条看起来只读的命令',
      'approval.bash.title.high': '运行一条可能改动文件或系统的命令',
      'approval.bash.detail.readonly': '按命令关键字初判为只读查询，预计不会修改文件。仅供参考。',
      'approval.bash.detail.write': '会执行这条命令；它可能写入或删除文件，也可能访问网络。请核对命令内容。',
      'approval.bash.detail.high': '命令里出现了可能改动、删除文件或变更系统的关键字；请确认目标和路径。',
      'approval.file.write': '写入文件：{path}',
      'approval.file.edit': '编辑文件：{path}',
      'approval.file.read': '读取文件：{path}',
      'approval.file.patch': '应用文件补丁',
      'approval.file.write.detail': '会写入或覆盖这个文件的内容。',
      'approval.file.edit.detail': '会修改这个文件的局部内容。',
      'approval.file.read.detail': '只读取这个文件，不修改内容。',
      'approval.file.patch.detail': '会修改补丁涉及的文件。',
      'approval.terminal.title': '向终端输入文字',
      'approval.terminal.detail': '会把这段文字发送到终端；如果以回车结束，它会被当作命令执行。',
      'approval.tool.generic': '调用工具 {tool}',
      'approval.tool.genericDetail': '没有为这个工具内置专门说明；本次实际参数见下方。批准后会按这些参数执行。',
      'approval.tool.readonlyDetail': '这是一个只读工具：只读取信息，不会修改文件。',
      'approval.args.summary': '（{summary}）',
      'approval.webSearch.action': '联网搜索：{query}',
      'approval.webSearch.effect': '会把查询发送给搜索服务并读取结果；不修改本地文件。',
      'approval.webFetch.action': '读取网页：{url}',
      'approval.webFetch.effect': '会请求这个地址并读取返回内容；只是读取，但会把请求发给该网站。',
      'approval.glob.action': '查找文件：{pattern}{where}',
      'approval.glob.where': '（在 {path} 下）',
      'approval.glob.effect': '只列出匹配的文件路径，不修改文件。',
      'approval.grep.action': '搜索文件内容：{pattern}{where}',
      'approval.grep.effect': '只读取文件并返回匹配行，不修改文件。',
      'approval.readImage.action': '查看图片：{path}',
      'approval.readImage.effect': '只读取并展示这张图片，不修改文件。',
      'approval.skill.action': '加载技能说明：{name}',
      'approval.skill.effect': '只读取这项技能的说明和参考资料，不直接执行操作。',
      'approval.todo.action': '更新任务清单（{count} 项）',
      'approval.todo.effect': '只会更新当前对话中的任务清单，不修改文件。',
      'approval.question.action': '向你提问：{question}',
      'approval.question.effect': '只是向你显示问题并等待回答，不会执行操作或修改文件。',
      'approval.subagent.action': '启动子代理：{description}',
      'approval.subagent.effect': '会创建并运行一个子代理来完成任务；子代理也会调用工具，受同样的权限规则约束。',
      'approval.sendMessage.action': '给子代理 {agent} 发消息',
      'approval.sendMessage.effect': '只向现有子代理投递消息，由它继续执行任务。',
      'approval.schedule.action': '修改定时任务：{title}',
      'approval.schedule.effect': '会保存或修改定时任务；到点后会按设定提示会话执行。',
      'approval.goal.action': '更新会话目标',
      'approval.goal.effect': '会更新当前会话的持久目标或约束，不修改文件。',
      'approval.cua.action': '操作桌面应用',
      'approval.cua.effect': '可以读取桌面界面并模拟鼠标、键盘操作；请核对下面的动作参数。',
      'approval.mcp.action': '调用 MCP 工具 {server} / {tool}',
      'approval.mcp.effect': '由 MCP 服务 {server} 提供；具体行为取决于该服务的实现，本次参数见下方。',
      'approval.code.action': '运行一段脚本代码',
      'approval.code.effect': '会执行这段脚本；脚本可以调用其它工具并读写文件，请核对下面的代码。',
      'approval.targetUnknown': '（未填写）',
      'approval.noArgs': '（无参数）',
      'approvalSetting.title': '只读插件列表自动放行',
      'approvalSetting.description': '仅当插件管理器只做只读列表操作（list_plugins / list_bundles / list_version_exemptions）并申请沙箱升权时，直接放行一次、不弹审批卡。其它操作和 Auto review 的拦截仍照常审批。',
      'approvalSetting.on': '已开启',
      'approvalSetting.off': '已关闭',
      'approvalSetting.onHint': '当前：只读插件列表不再弹窗（默认）。每次放行仍写入审批审计日志。',
      'approvalSetting.offHint': '当前：每次都会显示审阅卡，由你决定是否允许。',
      'approvalSetting.loading': '正在读取…',
      'approvalSetting.loadFailed': '读取审批设置失败：{message}',
      'approvalSetting.saveFailed': '保存审批设置失败：{message}',
      'approvalSetting.saving': '保存中…',
      'approvalSetting.retry': '重试',
      'approvalSetting.switchLabel': '自动放行只读插件列表',
      'queueSubmitSetting.title': '连按两次 Enter 提交队首',
      'queueSubmitSetting.description': '空输入框内连按两次 Enter 时，先提交排队消息的第一条。默认开启。',
      'queueSubmitSetting.on': '已开启',
      'queueSubmitSetting.off': '已关闭',
      'queueSubmitSetting.onHint': '当前：连按两次 Enter 会先提交队首。',
      'queueSubmitSetting.offHint': '当前：已关闭，连按两次 Enter 不再提交队首。',
      'queueSubmitSetting.loading': '正在读取…',
      'queueSubmitSetting.loadFailed': '读取设置失败：{message}',
      'queueSubmitSetting.saveFailed': '保存设置失败：{message}',
      'queueSubmitSetting.saving': '保存中…',
      'queueSubmitSetting.retry': '重试',
      'queueSubmitSetting.switchLabel': '连按两次 Enter 提交队首',
      'remoteEnhancement.title': 'Remote 多主机与加速',
      'remoteEnhancement.description': '对 ds-harness-remote fork 的额外能力。默认开启，关闭后恢复原版行为。',
      'remoteEnhancement.master': '启用 Remote 增强',
      'remoteEnhancement.masterHint': '总开关，默认开启。关闭后不显示多主机条，也不预加载、不预连接、不精简历史。',
      'remoteEnhancement.multiHost': '多远程主机标签条',
      'remoteEnhancement.multiHostHint': '在本地与最多若干台在线远程主机之间直接切换。默认开启。',
      'remoteEnhancement.maxVisibleHosts': '同时显示的最多远程主机',
      'remoteEnhancement.maxVisibleHostsHint': '1–5 台，默认 3；多出的主机显示为 +N。',
      'remoteEnhancement.prefetch': '预加载最近会话',
      'remoteEnhancement.prefetchHint': '进入远程后，后台提前打开最近会话的尾部历史。默认开启。',
      'remoteEnhancement.prefetchSessions': '预加载会话数量',
      'remoteEnhancement.prefetchSessionsHint': '最近 1–5 个会话，默认 2。',
      'remoteEnhancement.compactHistory': '精简远程历史',
      'remoteEnhancement.compactHistoryHint': '启用上游精简历史协议，缩短长文本和旧工具输出。默认开启。',
      'remoteEnhancement.filterTools': '过滤已成功的工具输出',
      'remoteEnhancement.filterToolsHint': '仅精简历史时生效，默认开启。',
      'remoteEnhancement.preconnect': '多主机后台预连接',
      'remoteEnhancement.preconnectHint': '给当前在线的主机提前建立连接。默认开启。',
      'remoteEnhancement.preconnectSeconds': '预连接刷新间隔',
      'remoteEnhancement.preconnectSecondsHint': '10–120 秒，默认 30 秒。',
      'remoteEnhancement.seconds': '{n} 秒',
      'remoteEnhancement.restoreDefaults': '恢复默认值',
      'remoteEnhancement.defaultsHint': '默认：总开关开启、最多 3 台主机、预加载 2 个会话、每 30 秒预连接。',
      'remoteEnhancement.saveFailed': '保存 Remote 增强设置失败：{message}',
      'remoteEnhancement.saved': '已保存',
      'approval.ai.label': '具体解读（AI）',
      'approval.ai.note': '由当前会话模型直接读取命令与脚本代码生成；不采信工具理由和脚本注释，仅供参考，请对照实际内容。',
      'approval.ai.line': '第 {line} 行',
      'approval.ai.rulesLabel': '机械检查（本地规则）',
      'approval.ai.source.session': '当前会话模型',
      'approval.ai.source.custom': '指定模型',
      'approval.ai.findings': '机械检查发现',
      'approval.ai.noFindings': '机械检查：未命中内置规则（不代表没有问题）。',
      'approval.ai.rulesNote': '由本地规则直接读取脚本代码得出，不调用模型；可能漏报或误报，请核对代码依据。',
      'approval.ai.fallback': '模型未使用：{reason}。以下为本地机械检查结果。',
      'approvalReviewAnalysis.title': '审批分析方式',
      'approvalReviewAnalysis.description': '选择 shell 命令审批的解读方式。模型分析会读取真实命令与脚本代码（剥离注释）并说明实际行为；机械检查只用本地内置规则查找问题。指定模型从 DSH 已配置的服务商中选择；未选完整或调用失败时自动退回机械检查。',
      'approvalReviewAnalysis.modeLabel': '分析方式',
      'approvalReviewAnalysis.mode.model': '模型分析（读代码）',
      'approvalReviewAnalysis.mode.rules': '机械检查（本地规则）',
      'approvalReviewAnalysis.modelSourceLabel': '模型来源',
      'approvalReviewAnalysis.source.session': '当前会话模型',
      'approvalReviewAnalysis.source.custom': '指定模型（DSH 已配置服务商）',
      'approvalReviewAnalysis.providerLabel': '服务商',
      'approvalReviewAnalysis.modelLabel': '模型',
      'approvalReviewAnalysis.providerPlaceholder': '请选择服务商',
      'approvalReviewAnalysis.modelPlaceholder': '请选择模型',
      'approvalReviewAnalysis.sessionHint': '使用当前会话正在使用的服务商与模型。',
      'approvalReviewAnalysis.customHint': '模型来自 DSH 已配置的服务商；未选完整时会退回本地机械检查。',
      'approvalReviewAnalysis.customIncomplete': '尚未选择完整的服务商和模型；分析时会退回本地机械检查。',
      'approvalReviewAnalysis.noCatalog': '当前读不到 DSH 的可用模型列表。',
      'approvalReviewAnalysis.loading': '正在加载分析设置…',
      'approvalReviewAnalysis.loadFailed': '读取分析设置失败：{message}',
      'approvalReviewAnalysis.saveFailed': '保存分析设置失败：{message}',
      'approvalReviewAnalysis.retry': '重试',
      'approvalReviewAnalysis.saving': '保存中…',
      'approval.ai.steps': '会做什么',
      'approval.ai.evidence': '代码依据',
      'approval.ai.reads': '读取',
      'approval.ai.changes': '改动',
      'approval.ai.attention': '要注意：{text}',
      'approval.ai.confidence.high': '把握较高',
      'approval.ai.confidence.medium': '把握一般',
      'approval.ai.confidence.low': '把握有限',
      'approval.ai.loading': '正在阅读脚本代码并解读这条命令…',
      'dshBetter.nav': 'DSH 增强',
      'dshBetter.title': 'DSH 增强',
      'dshBetter.subtitle': 'make my dsh better 添加的全部选项都在这个面板里，不混入系统设置。',
      'dshBetter.section.approval': '审批与自动审查',
      'dshBetter.section.input': '输入与队列',
      'dshBetter.section.remote': '远程访问',
      'dshBetter.section.remoteEnhance': 'Remote 多主机与加速（配套 ds-harness-remote）',
      'remoteDeploy.title': 'MMDB Remote · 一键部署',
      'remoteDeploy.description': '填写服务器信息，一键部署或更新下载站；部署后在这里生成二维码，扫码打开页面下载 APK。APK 内置服务器地址，无需再次填写。',
      'remoteDeploy.domain': '域名',
      'remoteDeploy.domainHint': '公网域名或主机，不带 http:// 和端口',
      'remoteDeploy.port': '预期端口',
      'remoteDeploy.sshHost': 'SSH 主机（可选）',
      'remoteDeploy.sshHostHint': '默认与域名相同',
      'remoteDeploy.sshUser': 'SSH 账号',
      'remoteDeploy.sshPort': 'SSH 端口',
      'remoteDeploy.sshKeyPath': 'SSH 证书（私钥路径，可选）',
      'remoteDeploy.sshKeyPathHint': '留空用 ~/.ssh/id_ed25519',
      'remoteDeploy.dshUrl': 'DSH 网页地址（可选）',
      'remoteDeploy.dshUrlHint': '填了会在下载页显示“打开 DSH”按钮',
      'remoteDeploy.save': '保存服务器信息',
      'remoteDeploy.saving': '保存中…',
      'remoteDeploy.deploy': '一键部署 / 更新服务端',
      'remoteDeploy.deploying': '部署中…',
      'remoteDeploy.saved': '服务器信息已保存',
      'remoteDeploy.saveFailed': '保存失败：{message}',
      'remoteDeploy.startFailed': '部署失败：{message}',
      'remoteDeploy.loadFailed': '读取远程设置失败：{message}',
      'remoteDeploy.loading': '正在读取远程设置…',
      'remoteDeploy.step': '当前步骤：{step}',
      'remoteDeploy.done': '部署完成',
      'remoteDeploy.failed': '部署失败：{message}',
      'remoteDeploy.url': '下载页',
      'remoteDeploy.qrAlt': '下载页二维码',
      'remoteDeploy.downloadApk': '下载 APK',
      'remoteDeploy.log': '部署日志',
      'remoteDeploy.unreachable': '远端服务已启动，但本机打不开下载页：请检查域名解析、防火墙和端口放行。',
      'remoteDeploy.required': '请先填写域名和 SSH 账号',
      'remoteCenter.title': '多机互联 · MMDB Remote 中心点',
      'remoteCenter.desc': '多台 DSH 共用一个中心点。加入后在左侧导航的「远程会话」里查看所有机器的会话、读对话并直接回复。',
      'remoteCenter.centerUrl': '中心地址',
      'remoteCenter.centerUrlHint': '已部署服务端的地址（http:// 或 https://，不带路径）',
      'remoteCenter.code': '中心口令',
      'remoteCenter.codeHint': '所有接入的 DSH 填同一个口令',
      'remoteCenter.name': '本机名称',
      'remoteCenter.nameHint': '在已连接列表里显示的名字（默认用本机 hostname）',
      'remoteCenter.join': '加入中心点',
      'remoteCenter.joining': '连接中…',
      'remoteCenter.joined': '已加入中心点',
      'remoteCenter.joinFailed': '加入失败：{message}',
      'remoteCenter.copy': '复制连接文字',
      'remoteCenter.copied': '已复制连接文字，直接发给其他 DSH',
      'remoteCenter.copyFailed': '浏览器不允许自动复制，请手动选中下面的文字复制',
      'remoteCenter.hostId': '主机 ID：{hostId}',
      'remoteCenter.notConnected': '还没加入中心点',
      'remoteCenter.hosts': '已连接的 DSH（{online}/{total} 在线）',
      'remoteCenter.hostsLoading': '正在读取中心点的主机列表…',
      'remoteCenter.hostsFailed': '读取主机列表失败：{message}',
      'remoteCenter.noHosts': '还没有其他 DSH 加入这个中心点。把上面的连接文字复制给其他 DSH。',
      'remoteCenter.self': '本机',
      'remoteCenter.online': '在线',
      'remoteCenter.offline': '离线',
      'remoteCenter.openSessions': '查看会话',
      'remoteCenter.sessionsOf': '{name} 的会话',
      'remoteCenter.sessionsLoading': '正在读取这台 DSH 的会话…',
      'remoteCenter.sessionsFailed': '读取会话失败：{message}',
      'remoteCenter.noSessions': '这台 DSH 没有可见的会话。',
      'remoteCenter.noTitle': '未命名会话',
      'remoteCenter.running': '运行中',
      'remoteCenter.idle': '空闲',
      'remoteCenter.selectSession': '选这个会话',
      'remoteCenter.selected': '已选中',
      'remoteCenter.cancel': '停止当前回合',
      'remoteCenter.cancelSent': '已请求停止',
      'remoteCenter.promptPlaceholder': '给这台 DSH 的这个会话发消息…',
      'remoteCenter.send': '发送到该 DSH',
      'remoteCenter.sending': '发送中…',
      'remoteCenter.promptSent': '已发送到 {name} 的会话',
      'remoteCenter.promptFailed': '发送失败：{message}',
      'remoteCenter.helpToggle': '帮助：如何部署中心点、其他机器如何连接',
      'remoteCenter.help.deployTitle': '① 部署中心点（在一台机器上）',
      'remoteCenter.help.deploy1': '这台机器安装 mmdb（dsh-queue-reorder）最新版。',
      'remoteCenter.help.deploy2': '打开 DSH 设置 → DSH 增强 → 远程访问，填域名、预期端口（19393）、SSH 账号、SSH 端口、SSH 证书，点「一键部署 / 更新服务端」。',
      'remoteCenter.help.deploy3': '部署成功后上面的下载页地址就是中心点地址；再加下面的「中心口令」就构成一套连接资料。',
      'remoteCenter.help.connectTitle': '② 其他 DSH 连接中心点（每台都做）',
      'remoteCenter.help.connect1': '装同一个 mmdb 版本，打开 设置 → DSH 增强 → 远程访问 → 多机互联。',
      'remoteCenter.help.connect2': '填 中心地址、中心口令、本机名称，点「加入中心点」。',
      'remoteCenter.help.connect3': '也可以点「复制连接文字」，把整段文字发给那台 DSH，照着做即可。',
      'remoteCenter.help.controlTitle': '③ 互相控制',
      'remoteCenter.help.control1': '加入后点左侧导航的「远程会话」：本机和所有在线 DSH 的会话按主机分组列在左边。',
      'remoteCenter.help.control2': '选一个会话就能在右边看完整对话（工具调用可展开），在底部输入框直接发消息；本机会话会用 DSH 原生会话页打开。',
      'remoteCenter.help.control3': '运行中的会话可以点「停止当前回合」。',
      'remoteCenter.help.copyTitle': '连接资料（可复制发给其他 DSH）',
      'remoteCenter.openRemoteSessions': '打开远程会话',
      'remoteCenter.openRemoteSessionsHint': '所有 DSH 的会话和对话内容在左侧导航的「远程会话」里；这里是连接设置。',
      'remoteSession.panel': '远程会话',
      'remoteSession.pageDesc': '本机和已连接 DSH 的会话都在这里：新版远程主机直接在右侧显示完整 DSH 界面。',
      'remoteSession.hostsOnline': '{online}/{total} 台在线',
      'remoteSession.refreshAll': '刷新全部',
      'remoteSession.refreshTranscript': '刷新对话',
      'remoteSession.searchPlaceholder': '搜索会话标题、目录或 ID',
      'remoteSession.loadingCenter': '正在读取连接状态…',
      'remoteSession.centerFailed': '读取连接状态失败：{message}',
      'remoteSession.notJoined': '还没加入中心点。',
      'remoteSession.settingsPath': '打开 设置 → DSH 增强 → 远程访问 → 多机互联，填中心地址和口令并点「加入中心点」。',
      'remoteSession.loadingHosts': '正在读取已连接的主机…',
      'remoteSession.hostsFailed': '读取主机列表失败：{message}',
      'remoteSession.noHosts': '还没有已连接的主机。',
      'remoteSession.self': '本机',
      'remoteSession.online': '在线',
      'remoteSession.offline': '离线',
      'remoteSession.sessionsLoading': '正在读取会话…',
      'remoteSession.sessionsFailed': '读取会话失败：{message}',
      'remoteSession.retry': '重试',
      'remoteSession.noSessions': '这台 DSH 没有可见会话。',
      'remoteSession.noMatch': '没有匹配的会话。',
      'remoteSession.oldHost': '这台主机还没升级到最新版，未回传会话标题；请在那台 DSH 更新 mmdb 后再刷新。',
      'remoteSession.archivedHidden': '已隐藏 {n} 条已归档会话（含 Mnemon 自动审查）；搜索可查看。',
      'remoteSession.showMoreCount': '共 {total} 个会话，显示最近 {shown} 个；输入关键字可缩小范围。',
      'remoteSession.collapseAll': '折叠全部主机',
      'remoteSession.expandAll': '展开全部主机',
      'remoteSession.hostCount': '{n} 个会话',
      'remoteSession.expandHost': '展开 {name} 的会话',
      'remoteSession.collapseHost': '折叠 {name} 的会话',
      'remoteSession.noWorkspace': '未归入工作区',
      'remoteSession.updatedAt': '更新于 {time}',
      'remoteSession.cachedHint': '本地缓存 15 秒；过期后自动在后台刷新',
      'remoteSession.untitled': '未命名会话',
      'remoteSession.running': '运行中',
      'remoteSession.openLocal': '用本机 DSH 原生会话页打开',
      'remoteSession.pickTitle': '从左侧选一个会话',
      'remoteSession.pickHint': '本机会话会用 DSH 原生会话页打开；其他已更新主机的会话会在右侧打开完整原生 DSH 界面，旧版主机回退为精简对话。',
      'remoteSession.loadingTranscript': '正在读取对话…',
      'remoteSession.transcriptFailed': '读取对话失败：{message}',
      'remoteSession.emptyTranscript': '这个会话还没有可显示的消息。',
      'remoteSession.loadOlder': '加载更早的消息',
      'remoteSession.loadingOlder': '正在加载更早的消息…',
      'remoteSession.you': '你',
      'remoteSession.assistant': 'DSH',
      'remoteSession.toolCall': '工具调用 · {name}',
      'remoteSession.toolResult': '工具结果',
      'remoteSession.toolFailed': '工具结果（失败）',
      'remoteSession.media': '附件 ×{n}',
      'remoteSession.inputPlaceholder': '给这个会话发消息…（Enter 发送，Shift+Enter 换行）',
      'remoteSession.send': '发送',
      'remoteSession.sending': '发送中…',
      'remoteSession.sent': '已发送；回复稍后会自动刷新。',
      'remoteSession.sendFailed': '发送失败：{message}',
      'remoteSession.stop': '停止当前回合',
      'remoteSession.stopping': '正在停止…',
      'remoteSession.stopped': '已请求停止。',
      'remoteSession.stopFailed': '停止失败：{message}',
    }

    const en = {
      'queue.count': '{n} queued messages',
      'queue.sending': 'Sending…',
      'queue.image': 'Queued message image',
      'queue.image.open': 'Open image preview',
      'queue.image.dialog': 'Image preview',
      'queue.image.close': 'Close image preview',
      'queue.file': 'Queued file {name}',
      'queue.edit': 'Edit queued message',
      'queue.edit.unsupported': 'This queued message contains content that cannot be returned to the composer, so editing is not supported',
      'queue.remove': 'Remove queued message',
      'queue.steer': 'Steer queued message',
      'queue.steer.unavailable': 'Steering is available only while the agent is running',
      'queue.removeFailed': 'Removal failed: this message may have already started sending.',
      'queue.steerFailed': 'Steering failed. Try again.',
      'queue.edit.composerHint': 'Edit in the composer (keeps your current draft)',
      'queue.edit.composerFailed': 'Could not move this message into the composer. Try again; your current draft is preserved.',
      'queue.edit.composerBusy': 'The composer is sending a message. Try editing again when it finishes.',
      'queue.edit.composerDone': 'Moved to the composer for editing',
      'queue.edit.placeholder': 'Editing in composer…',
      'queue.editReturned': 'Edited message returned to its original queue position: {position} of {total}',
      'queue.dragHandle': 'Drag queued message {position} of {total} to reorder',
      'queue.dragHint': 'Drag to reorder, or use the up and down arrow keys',
      'queue.reorderFailed': 'Could not reorder: this message may have already started sending.',
      'queue.moved': 'Moved to position {position} of {total}',
      'queue.submitFirstFailed': 'Could not submit the first queued message. Try again.',
      'queue.submittedFirst': 'Submitted the first queued message',
      'message.deleteReply': 'Delete this reply',
      'message.deleteUser': 'Delete this message',
      'message.deleting': 'Deleting…',
      'message.deletedReply': 'Reply deleted',
      'message.deletedUser': 'Message and reply deleted',
      'message.deleteFailed': 'Could not delete the message. Try again.',
      'message.edit': 'Edit submitted message',
      'message.editTitle': 'Edit submitted message',
      'message.editClose': 'Close editor',
      'message.editLabel': 'Message text',
      'message.editHint': 'Change the text, then choose how to resend it. Both choices keep the original log intact.',
      'message.editAttachments': 'The original {count} attachment(s) will be kept on resend.',
      'message.editRewind': 'Clear what follows and resend in this session',
      'message.editRewindHint': 'From this message onward, later turns are hidden and no longer sent to the model. An active generation is stopped first.',
      'message.editFork': 'Fork a new session and resend there',
      'message.editForkHint': 'Copy only the history before this message into a new session. This session and everything after it stay unchanged.',
      'message.editCancel': 'Cancel',
      'message.editSending': 'Resending…',
      'message.editEmpty': 'The message cannot be empty.',
      'message.editFailed': 'Could not resend: {reason}',
      'message.editForked': 'Resent in a new forked session',
      'message.editRunning': 'While generating, clearing the following turns stops the current generation. Queued messages are kept.',
      'message.editNoContent': 'Could not read this message right now. Refresh and try again.',
      'imageDrag.reorderFailed': 'Could not reorder the images. Try again.',
      'macro.label': 'Macros',
      'macro.open': 'Open prompt macros',
      'macro.title': 'Prompt macros',
      'macro.close': 'Close prompt macros',
      'macro.empty': 'No macros yet. Give one a name and instruction text, then save it.',
      'macro.name': 'Name',
      'macro.namePlaceholder': 'For example: test, commit, and merge',
      'macro.text': 'Instruction text',
      'macro.textPlaceholder': 'Write the complete workflow to send in one click…',
      'macro.save': 'Save macro',
      'macro.update': 'Update macro',
      'macro.cancelEdit': 'Cancel editing',
      'macro.edit': 'Edit',
      'macro.delete': 'Delete',
      'macro.send': 'Send',
      'macro.sending': 'Sending…',
      'macro.loading': 'Loading macros…',
      'macro.saving': 'Saving…',
      'macro.required': 'Enter both a name and instruction text.',
      'macro.saveFailed': 'Could not save the macro. See the log for details.',
      'macro.deleteFailed': 'Could not delete the macro. See the log for details.',
      'macro.sendFailed': 'Could not send the macro. Try again.',
      'macro.listFailed': 'Could not load macros. Try again.',
      'search.open': 'Search messages',
      'search.label': 'Search',
      'search.title': 'Search messages',
      'search.close': 'Close search',
      'search.scope.session': 'This session',
      'search.scope.project': 'This project',
      'search.scope.all': 'All sessions',
      'search.scopeLabel': 'Search scope',
      'search.placeholder.session': 'Search messages in this session…',
      'search.placeholder.project': 'Search across this project…',
      'search.placeholder.all': 'Search across all sessions…',
      'search.empty.session': 'Type to search messages loaded in this session.',
      'search.empty.project': 'Type to search saved messages across this project.',
      'search.empty.all': 'Type to search saved messages across all sessions.',
      'search.loading': 'Searching…',
      'search.noResults': 'No matches found.',
      'search.failed': 'Search failed. Try again.',
      'search.sessionHint': 'Searches messages loaded in this session',
      'search.projectHint': 'Searches messages in all sessions of this project (same working directory)',
      'search.allHint': 'Shows the strongest match per session',
      'search.projectUnavailable': 'This session has no working directory, so project search is unavailable',
      'search.hasMore': 'More matches exist; refine the query to narrow the results.',
      'search.resultMeta': 'Message #{seq}',
      'search.openSession': 'Open session',
      'search.jump': 'Jump to this message',
      'search.untitled': 'Untitled session',
      'search.shortcutHint': 'Ctrl/⌘ F this session · Ctrl/⌘ Shift F all sessions · if taken, use Ctrl/⌘ Alt F or switch scope after opening',
      'search.shortcutHintAlt': 'Ctrl/⌘ Shift F is taken by a native DSH shortcut here: use Ctrl/⌘ Alt F for this session, Ctrl/⌘ Alt Shift F for all sessions, or switch scope in the dialog',
      'workspaceModel.menu': 'Set default model…',
      'workspaceModel.title': 'Workspace default model',
      'workspaceModel.description': 'Choose a default model for this workspace. New sessions and blank sessions without a recorded model selection use it automatically; conversations that have already started keep their current model. Without an override, sessions follow the DSH global default.',
      'workspaceModel.modelLabel': 'Default model',
      'workspaceModel.follow': 'Follow DSH default ({model})',
      'workspaceModel.followPlain': 'Follow DSH default',
      'workspaceModel.followHint': 'The current DSH global default is {model}. Choose this option to clear the workspace override.',
      'workspaceModel.effortLabel': 'Reasoning effort',
      'workspaceModel.providerDefault': 'Provider default',
      'workspaceModel.savedUnavailableGroup': 'Saved default model',
      'workspaceModel.unavailable': '{model} (currently unavailable)',
      'workspaceModel.partialCatalog': 'Some model providers failed to load: {names}',
      'workspaceModel.loading': 'Loading available models…',
      'workspaceModel.loadFailed': 'Could not load the default model: {message}',
      'workspaceModel.saveFailed': 'Could not save the default model: {message}',
      'workspaceModel.retry': 'Retry',
      'workspaceModel.cancel': 'Cancel',
      'workspaceModel.save': 'Save',
      'workspaceModel.saving': 'Saving…',
      'workspaceModel.modelFallback': '{provider} / {model}',
      'workspaceModel.empty': 'No models are currently available.',
      'approval.risk.low': 'Low risk',
      'approval.risk.medium': 'Check this',
      'approval.risk.high': 'High risk',
      'approval.risk.unknown': 'Review needed',
      'approval.readonly': 'Read-only action',
      'approval.modeChip': 'Grant: {mode}',
      'approval.mode.dangerFullAccess': 'Full access',
      'approval.mode.workspaceWrite': 'Workspace write',
      'approval.mode.readOnly': 'Read-only',
      'approval.section.action': 'What this call does',
      'approval.section.preview': 'Actual content',
      'approval.section.scope': 'What this grant covers',
      'approval.preview.command': 'Command to run',
      'approval.preview.input': 'Text to send to the terminal',
      'approval.preview.patch': 'Patch content',
      'approval.preview.args': 'Arguments',
      'approval.preview.code': 'Script code',
      'approval.preview.newContent': 'New content to write',
      'approval.scope.full': 'This one call may use Full access (danger-full-access): it is not confined to the workspace and may read or write elsewhere on this computer.',
      'approval.scope.workspace': 'This one call may use Workspace write (workspace-write): it may write inside the current workspace.',
      'approval.scope.readonly': 'This one call may use Read-only access (read-only).',
      'approval.scope.generic': 'This grant covers only this call.',
      'approval.next': 'The session’s permission mode stays unchanged. Rejecting means this call does not run and the assistant receives a rejection.',
      'approval.why': 'Reason given by the tool: {reason}',
      'approval.note': 'Tool description: {text}',
      'approval.raw': 'Technical details',
      'approval.raw.tool': 'Tool',
      'approval.raw.args': 'Raw arguments',
      'approval.raw.why': 'Raw reason',
      'approval.unavailable': 'The call details are not loaded yet; rely on the request above for now.',
      'approval.pm.listPlugins': 'List installed plugins (up to {limit})',
      'approval.pm.listBundles': 'List installed bundles (up to {limit})',
      'approval.pm.listExemptions': 'List version-compatibility exemptions',
      'approval.pm.setPluginOn': 'Enable plugin: {target}',
      'approval.pm.setPluginOff': 'Disable plugin: {target}',
      'approval.pm.setBundleOn': 'Enable bundle: {target}',
      'approval.pm.setBundleOff': 'Disable bundle: {target}',
      'approval.pm.install': 'Install bundle: {target}',
      'approval.pm.remove': 'Remove bundle: {target}',
      'approval.pm.setExemption': 'Set version exemption: {target} ({runtimeVersion})',
      'approval.pm.unknown': 'Manage DSH plugins: {action}',
      'approval.pm.effect.list': 'Only reads the list of plugins in the current profile; nothing is enabled, disabled, installed, removed, or reconfigured.',
      'approval.pm.effect.exemptions': 'Only reads the version-compatibility exemptions; no settings change.',
      'approval.pm.effect.set': 'Changes plugin enablement in the current profile, affecting every session in that profile; no code is installed or removed.',
      'approval.pm.effect.install': 'Installs a bundle into the current profile; it may download code and run approved build scripts. Installed Host code runs outside the workspace sandbox and affects every session.',
      'approval.pm.effect.remove': 'Removes this bundle from the current profile, affecting every session; a restart may be needed for the change to take full effect.',
      'approval.pm.effect.exemption': 'Changes the compatibility exemption record so an otherwise incompatible plugin can run; it may crash or lose data.',
      'approval.pm.effect.unknown': 'Runs the plugin manager action {action}; check the arguments.',
      'approval.bash.title': 'Run a shell command',
      'approval.bash.title.readonly': 'Run a command that looks read-only',
      'approval.bash.title.high': 'Run a command that may change files or the system',
      'approval.bash.detail.readonly': 'A keyword check suggests this is a read-only query and likely does not change files. This is a hint only.',
      'approval.bash.detail.write': 'Runs this command; it may write or delete files, or access the network. Check the command text.',
      'approval.bash.detail.high': 'The command contains keywords that may change or delete files or alter the system; verify the target and paths.',
      'approval.file.write': 'Write file: {path}',
      'approval.file.edit': 'Edit file: {path}',
      'approval.file.read': 'Read file: {path}',
      'approval.file.patch': 'Apply a file patch',
      'approval.file.write.detail': 'Writes or overwrites the contents of this file.',
      'approval.file.edit.detail': 'Changes part of this file.',
      'approval.file.read.detail': 'Only reads this file; its contents stay unchanged.',
      'approval.file.patch.detail': 'Changes the files touched by the patch.',
      'approval.terminal.title': 'Type text into a terminal',
      'approval.terminal.detail': 'Sends this text to the terminal; if it ends with Enter, it runs as a command.',
      'approval.tool.generic': 'Call tool {tool}',
      'approval.tool.genericDetail': 'No built-in plain-language description exists for this tool. Its actual arguments are below; the call will run with those arguments if allowed.',
      'approval.tool.readonlyDetail': 'This is a read-only tool: it reads information without changing files.',
      'approval.args.summary': ' ({summary})',
      'approval.webSearch.action': 'Search the web: {query}',
      'approval.webSearch.effect': 'Sends the query to a search service and reads the results; it does not modify local files.',
      'approval.webFetch.action': 'Read a web page: {url}',
      'approval.webFetch.effect': 'Requests this URL and reads the response. It is a read, but the request is sent to that website.',
      'approval.glob.action': 'Find files: {pattern}{where}',
      'approval.glob.where': ' (under {path})',
      'approval.glob.effect': 'Lists matching file paths only; it does not modify files.',
      'approval.grep.action': 'Search file contents: {pattern}{where}',
      'approval.grep.effect': 'Only reads files and returns matching lines; it does not modify files.',
      'approval.readImage.action': 'View image: {path}',
      'approval.readImage.effect': 'Only reads and displays this image; it does not modify files.',
      'approval.skill.action': 'Load skill instructions: {name}',
      'approval.skill.effect': 'Only reads this skill’s instructions and references; it does not execute anything itself.',
      'approval.todo.action': 'Update task list ({count} items)',
      'approval.todo.effect': 'Only updates the task list shown in this conversation; it does not modify files.',
      'approval.question.action': 'Ask you: {question}',
      'approval.question.effect': 'Only shows you a question and waits for an answer; it does not run tools or modify files.',
      'approval.subagent.action': 'Start a subagent: {description}',
      'approval.subagent.effect': 'Creates and runs a subagent for the task; it can also call tools and is subject to the same permission rules.',
      'approval.sendMessage.action': 'Send a message to subagent {agent}',
      'approval.sendMessage.effect': 'Delivers a message to an existing subagent so it can continue its task.',
      'approval.schedule.action': 'Change a scheduled task: {title}',
      'approval.schedule.effect': 'Saves or changes a scheduled task; when it fires it prompts the conversation with the configured text.',
      'approval.goal.action': 'Update the session goal',
      'approval.goal.effect': 'Updates the persistent goal or constraints of this conversation; it does not modify files.',
      'approval.cua.action': 'Operate desktop apps',
      'approval.cua.effect': 'May read the desktop UI and simulate mouse or keyboard input; verify the action arguments below.',
      'approval.mcp.action': 'Call MCP tool {server} / {tool}',
      'approval.mcp.effect': 'Provided by the MCP server {server}; what it does depends on that server. The actual arguments are below.',
      'approval.code.action': 'Run a script',
      'approval.code.effect': 'Executes this script; the script may call other tools and read or write files. Verify the code below.',
      'approval.targetUnknown': '(not given)',
      'approval.noArgs': '(no arguments)',
      'approvalSetting.title': 'Auto-allow read-only plugin listings',
      'approvalSetting.description': 'Only when the plugin manager performs a read-only listing (list_plugins / list_bundles / list_version_exemptions) and asks for sandbox escalation, grant this one call directly without showing the approval card. Other actions and Auto review holds still ask as usual.',
      'approvalSetting.on': 'On',
      'approvalSetting.off': 'Off',
      'approvalSetting.onHint': 'Current: read-only plugin listings are granted without a card (default). Every grant is still written to the approval audit log.',
      'approvalSetting.offHint': 'Current: every grant shows the review card so you can decide.',
      'approvalSetting.loading': 'Loading…',
      'approvalSetting.loadFailed': 'Could not load the approval setting: {message}',
      'approvalSetting.saveFailed': 'Could not save the approval setting: {message}',
      'approvalSetting.saving': 'Saving…',
      'approvalSetting.retry': 'Retry',
      'approvalSetting.switchLabel': 'Auto-allow read-only plugin listings',
      'queueSubmitSetting.title': 'Submit the first queued message with two Enter presses',
      'queueSubmitSetting.description': 'When the composer is empty, press Enter twice to submit the first queued message. On by default.',
      'queueSubmitSetting.on': 'On',
      'queueSubmitSetting.off': 'Off',
      'queueSubmitSetting.onHint': 'Current: pressing Enter twice submits the first queued message.',
      'queueSubmitSetting.offHint': 'Current: pressing Enter twice no longer submits the first queued message.',
      'queueSubmitSetting.loading': 'Loading…',
      'queueSubmitSetting.loadFailed': 'Could not load the setting: {message}',
      'queueSubmitSetting.saveFailed': 'Could not save the setting: {message}',
      'queueSubmitSetting.saving': 'Saving…',
      'queueSubmitSetting.retry': 'Retry',
      'queueSubmitSetting.switchLabel': 'Submit the first queued message with two Enter presses',
      'remoteEnhancement.title': 'Remote hosts & speed-ups',
      'remoteEnhancement.description': 'Additions for the ds-harness-remote fork. On by default; turn off to return to stock behavior.',
      'remoteEnhancement.master': 'Enable Remote enhancements',
      'remoteEnhancement.masterHint': 'Master switch, on by default. Off hides the host strip and disables warm-up, pre-connect and compact history.',
      'remoteEnhancement.multiHost': 'Multi-host quick switch',
      'remoteEnhancement.multiHostHint': 'Switch directly between this computer and up to several online remote Hosts. On by default.',
      'remoteEnhancement.maxVisibleHosts': 'Maximum remote Hosts shown',
      'remoteEnhancement.maxVisibleHostsHint': '1–5 Hosts, default 3. Extra Hosts are summarized as +N.',
      'remoteEnhancement.prefetch': 'Prefetch recent sessions',
      'remoteEnhancement.prefetchHint': 'After entering remote mode, open the tail history of recent sessions in the background. On by default.',
      'remoteEnhancement.prefetchSessions': 'Sessions to prefetch',
      'remoteEnhancement.prefetchSessionsHint': 'The most recent 1–5 sessions, default 2.',
      'remoteEnhancement.compactHistory': 'Compact remote history',
      'remoteEnhancement.compactHistoryHint': 'Use the upstream compact-history protocol for long text and old tool output. On by default.',
      'remoteEnhancement.filterTools': 'Filter successful tool output',
      'remoteEnhancement.filterToolsHint': 'Only applies with compact history. On by default.',
      'remoteEnhancement.preconnect': 'Pre-connect online Hosts',
      'remoteEnhancement.preconnectHint': 'Warm connections to online Hosts in the background. On by default.',
      'remoteEnhancement.preconnectSeconds': 'Pre-connect refresh interval',
      'remoteEnhancement.preconnectSecondsHint': '10–120 seconds, default 30.',
      'remoteEnhancement.seconds': '{n} s',
      'remoteEnhancement.restoreDefaults': 'Restore defaults',
      'remoteEnhancement.defaultsHint': 'Defaults: enabled, up to 3 Hosts, prefetch 2 sessions, pre-connect every 30 s.',
      'remoteEnhancement.saveFailed': 'Could not save Remote enhancement settings: {message}',
      'remoteEnhancement.saved': 'Saved',
      'approval.ai.label': 'Concrete explanation (AI)',
      'approval.ai.note': 'Generated by the session model from the command and script code; it ignores the caller’s reason and script comments. A hint only — check the evidence below.',
      'approval.ai.line': 'Line {line}',
      'approval.ai.rulesLabel': 'Mechanical check (local rules)',
      'approval.ai.source.session': 'Current session model',
      'approval.ai.source.custom': 'Configured model',
      'approval.ai.findings': 'Mechanical findings',
      'approval.ai.noFindings': 'Mechanical check: no built-in rule matched (not proof that there are no problems).',
      'approval.ai.rulesNote': 'Computed locally from the script code without a model; rules can miss or misreport issues — verify the code evidence.',
      'approval.ai.fallback': 'Model was not used: {reason}. Showing local mechanical-check results instead.',
      'approvalReviewAnalysis.title': 'Approval analysis method',
      'approvalReviewAnalysis.description': 'Choose how shell-command approvals are reviewed. Model analysis reads the real command and script code (comments stripped) and explains actual behavior; the mechanical check uses built-in local rules to find problems. A configured model comes from DSH’s configured providers; an incomplete selection or failed call falls back to the mechanical check.',
      'approvalReviewAnalysis.modeLabel': 'Analysis method',
      'approvalReviewAnalysis.mode.model': 'Model analysis (reads code)',
      'approvalReviewAnalysis.mode.rules': 'Mechanical check (local rules)',
      'approvalReviewAnalysis.modelSourceLabel': 'Model source',
      'approvalReviewAnalysis.source.session': 'Current session model',
      'approvalReviewAnalysis.source.custom': 'Configured model (DSH provider)',
      'approvalReviewAnalysis.providerLabel': 'Provider',
      'approvalReviewAnalysis.modelLabel': 'Model',
      'approvalReviewAnalysis.providerPlaceholder': 'Choose a provider',
      'approvalReviewAnalysis.modelPlaceholder': 'Choose a model',
      'approvalReviewAnalysis.sessionHint': 'Uses the provider and model of the current session.',
      'approvalReviewAnalysis.customHint': 'Models come from providers already configured in DSH; an incomplete selection falls back to the local mechanical check.',
      'approvalReviewAnalysis.customIncomplete': 'Provider and model are not both selected; analysis will fall back to the local mechanical check.',
      'approvalReviewAnalysis.noCatalog': 'The DSH model catalog is not available right now.',
      'approvalReviewAnalysis.loading': 'Loading analysis settings…',
      'approvalReviewAnalysis.loadFailed': 'Could not load analysis settings: {message}',
      'approvalReviewAnalysis.saveFailed': 'Could not save analysis settings: {message}',
      'approvalReviewAnalysis.retry': 'Retry',
      'approvalReviewAnalysis.saving': 'Saving…',
      'approval.ai.steps': 'What it will do',
      'approval.ai.evidence': 'Code evidence',
      'approval.ai.reads': 'Reads',
      'approval.ai.changes': 'Changes',
      'approval.ai.attention': 'Watch for: {text}',
      'approval.ai.confidence.high': 'High confidence',
      'approval.ai.confidence.medium': 'Medium confidence',
      'approval.ai.confidence.low': 'Low confidence',
      'approval.ai.loading': 'Reading the script code and explaining this command…',
      'dshBetter.nav': 'DSH Better',
      'dshBetter.title': 'DSH Better',
      'dshBetter.subtitle': 'Everything make my dsh better adds lives in this one panel, separate from the system settings.',
      'dshBetter.section.approval': 'Approvals & auto review',
      'dshBetter.section.input': 'Input & queue',
      'dshBetter.section.remote': 'Remote access',
      'dshBetter.section.remoteEnhance': 'Remote multi-host & speed-ups (with ds-harness-remote)',
      'remoteDeploy.title': 'MMDB Remote · one-click deploy',
      'remoteDeploy.description': 'Fill in the server, then deploy or update the download site. The page and QR code are generated here; scan to open the page and download the APK. The server URL is baked into the APK, so nothing needs typing after install.',
      'remoteDeploy.domain': 'Domain',
      'remoteDeploy.domainHint': 'Public host name, without http:// or port',
      'remoteDeploy.port': 'Public port',
      'remoteDeploy.sshHost': 'SSH host (optional)',
      'remoteDeploy.sshHostHint': 'Defaults to the domain',
      'remoteDeploy.sshUser': 'SSH account',
      'remoteDeploy.sshPort': 'SSH port',
      'remoteDeploy.sshKeyPath': 'SSH key path (optional)',
      'remoteDeploy.sshKeyPathHint': 'Defaults to ~/.ssh/id_ed25519',
      'remoteDeploy.dshUrl': 'DSH web URL (optional)',
      'remoteDeploy.dshUrlHint': 'Adds an Open DSH button on the download page',
      'remoteDeploy.save': 'Save server info',
      'remoteDeploy.saving': 'Saving…',
      'remoteDeploy.deploy': 'Deploy / update server',
      'remoteDeploy.deploying': 'Deploying…',
      'remoteDeploy.saved': 'Server info saved',
      'remoteDeploy.saveFailed': 'Could not save: {message}',
      'remoteDeploy.startFailed': 'Deployment failed: {message}',
      'remoteDeploy.loadFailed': 'Could not read remote settings: {message}',
      'remoteDeploy.loading': 'Loading remote settings…',
      'remoteDeploy.step': 'Current step: {step}',
      'remoteDeploy.done': 'Deployment complete',
      'remoteDeploy.failed': 'Deployment failed: {message}',
      'remoteDeploy.url': 'Download page',
      'remoteDeploy.qrAlt': 'Download page QR code',
      'remoteDeploy.downloadApk': 'Download APK',
      'remoteDeploy.log': 'Deployment log',
      'remoteDeploy.unreachable': 'The remote service is up but this machine cannot open the page: check DNS, firewall and the port.',
      'remoteDeploy.required': 'Fill in the domain and SSH account first',
      'remoteCenter.title': 'Multi-host · MMDB Remote center',
      'remoteCenter.desc': 'Several DSH instances share one center. After joining, the sidebar entry “Remote sessions” lists every host and lets you read a conversation and reply in it.',
      'remoteCenter.centerUrl': 'Center URL',
      'remoteCenter.centerUrlHint': 'URL of the deployed server (http:// or https://, no path)',
      'remoteCenter.code': 'Center code',
      'remoteCenter.codeHint': 'All connected DSH instances use the same code',
      'remoteCenter.name': 'This host name',
      'remoteCenter.nameHint': 'Shown in the connected list (defaults to this machine hostname)',
      'remoteCenter.join': 'Join center',
      'remoteCenter.joining': 'Connecting…',
      'remoteCenter.joined': 'Joined the center',
      'remoteCenter.joinFailed': 'Join failed: {message}',
      'remoteCenter.copy': 'Copy join text',
      'remoteCenter.copied': 'Join text copied — send it to another DSH',
      'remoteCenter.copyFailed': 'Clipboard unavailable; select the text below and copy it manually',
      'remoteCenter.hostId': 'Host ID: {hostId}',
      'remoteCenter.notConnected': 'Not joined to a center yet',
      'remoteCenter.hosts': 'Connected DSH hosts ({online}/{total} online)',
      'remoteCenter.hostsLoading': 'Reading the center host list…',
      'remoteCenter.hostsFailed': 'Could not read the host list: {message}',
      'remoteCenter.noHosts': 'No other DSH has joined this center yet. Copy the join text above to another DSH.',
      'remoteCenter.self': 'this host',
      'remoteCenter.online': 'online',
      'remoteCenter.offline': 'offline',
      'remoteCenter.openSessions': 'View sessions',
      'remoteCenter.sessionsOf': 'Sessions of {name}',
      'remoteCenter.sessionsLoading': 'Reading that DSH host sessions…',
      'remoteCenter.sessionsFailed': 'Could not read sessions: {message}',
      'remoteCenter.noSessions': 'That DSH host has no visible sessions.',
      'remoteCenter.noTitle': 'Untitled session',
      'remoteCenter.running': 'running',
      'remoteCenter.idle': 'idle',
      'remoteCenter.selectSession': 'Select this session',
      'remoteCenter.selected': 'selected',
      'remoteCenter.cancel': 'Stop current turn',
      'remoteCenter.cancelSent': 'Stop requested',
      'remoteCenter.promptPlaceholder': 'Send a message to this session on that DSH host…',
      'remoteCenter.send': 'Send to this DSH',
      'remoteCenter.sending': 'Sending…',
      'remoteCenter.promptSent': 'Sent to {name} session',
      'remoteCenter.promptFailed': 'Send failed: {message}',
      'remoteCenter.helpToggle': 'Help: deploy a center and connect other machines',
      'remoteCenter.help.deployTitle': '1. Deploy the center (on one machine)',
      'remoteCenter.help.deploy1': 'Install the latest mmdb (dsh-queue-reorder) on this machine.',
      'remoteCenter.help.deploy2': 'DSH Settings → DSH Better → Remote access; fill domain, port (19393), SSH user, SSH port, SSH key and click “One-click deploy / update server”.',
      'remoteCenter.help.deploy3': 'After deploy, the download page URL above is the center URL; add the center code below and you have the join material.',
      'remoteCenter.help.connectTitle': '2. Connect another DSH (on every machine)',
      'remoteCenter.help.connect1': 'Install the same mmdb version, then DSH Settings → DSH Better → Remote access → Multi-host.',
      'remoteCenter.help.connect2': 'Fill center URL, center code and host name, then click “Join center”.',
      'remoteCenter.help.connect3': 'Or click “Copy join text” and send the whole text to that DSH.',
      'remoteCenter.help.controlTitle': '3. Control each other',
      'remoteCenter.help.control1': 'After joining, open “Remote sessions” in the sidebar: local and online DSH sessions are grouped by host on the left.',
      'remoteCenter.help.control2': 'Pick a session to read the transcript on the right (tool calls expand) and message it from the box at the bottom; local sessions open in the native DSH conversation.',
      'remoteCenter.help.control3': 'A running session can be stopped with “Stop current turn”.',
      'remoteCenter.help.copyTitle': 'Join material (copy-paste to another DSH)',
      'remoteCenter.openRemoteSessions': 'Open remote sessions',
      'remoteCenter.openRemoteSessionsHint': 'All DSH sessions and transcripts live in the sidebar entry “Remote sessions”; this is the connection setup.',
      'remoteSession.panel': 'Remote sessions',
      'remoteSession.pageDesc': 'Local and connected DSH sessions in one place: updated remote hosts show their full DSH interface on the right.',
      'remoteSession.hostsOnline': '{online}/{total} hosts online',
      'remoteSession.refreshAll': 'Refresh all',
      'remoteSession.refreshTranscript': 'Refresh chat',
      'remoteSession.searchPlaceholder': 'Search session title, folder or id',
      'remoteSession.loadingCenter': 'Reading connection state…',
      'remoteSession.centerFailed': 'Could not read connection state: {message}',
      'remoteSession.notJoined': 'Not joined to a center yet.',
      'remoteSession.settingsPath': 'Open Settings → DSH Better → Remote access → Multi-host, fill the center URL and code, then click “Join center”.',
      'remoteSession.loadingHosts': 'Reading connected hosts…',
      'remoteSession.hostsFailed': 'Could not read the host list: {message}',
      'remoteSession.noHosts': 'No connected hosts yet.',
      'remoteSession.self': 'this host',
      'remoteSession.online': 'online',
      'remoteSession.offline': 'offline',
      'remoteSession.sessionsLoading': 'Reading sessions…',
      'remoteSession.sessionsFailed': 'Could not read sessions: {message}',
      'remoteSession.retry': 'Retry',
      'remoteSession.noSessions': 'This DSH host has no visible sessions.',
      'remoteSession.noMatch': 'No matching sessions.',
      'remoteSession.oldHost': 'This host has not been updated yet and sent no session titles. Update mmdb on that DSH and refresh.',
      'remoteSession.archivedHidden': '{n} archived sessions hidden (including Mnemon automatic reviews); search to see them.',
      'remoteSession.showMoreCount': '{total} sessions; showing the newest {shown}. Type a keyword to narrow the list.',
      'remoteSession.collapseAll': 'Collapse all hosts',
      'remoteSession.expandAll': 'Expand all hosts',
      'remoteSession.hostCount': '{n} sessions',
      'remoteSession.expandHost': 'Expand sessions of {name}',
      'remoteSession.collapseHost': 'Collapse sessions of {name}',
      'remoteSession.noWorkspace': 'No workspace',
      'remoteSession.updatedAt': 'Updated {time}',
      'remoteSession.cachedHint': 'Cached for 15 seconds; expired data refreshes in the background',
      'remoteSession.untitled': 'Untitled session',
      'remoteSession.running': 'running',
      'remoteSession.openLocal': 'Open in the native local DSH conversation',
      'remoteSession.pickTitle': 'Pick a session on the left',
      'remoteSession.pickHint': 'Local sessions open in the native DSH conversation; updated remote hosts open their full native DSH interface on the right, while older hosts fall back to a compact transcript.',
      'remoteSession.loadingTranscript': 'Reading the conversation…',
      'remoteSession.transcriptFailed': 'Could not read the conversation: {message}',
      'remoteSession.emptyTranscript': 'This session has no visible messages yet.',
      'remoteSession.loadOlder': 'Load older messages',
      'remoteSession.loadingOlder': 'Loading older messages…',
      'remoteSession.you': 'You',
      'remoteSession.assistant': 'DSH',
      'remoteSession.toolCall': 'Tool call · {name}',
      'remoteSession.toolResult': 'Tool result',
      'remoteSession.toolFailed': 'Tool result (failed)',
      'remoteSession.media': 'Attachments ×{n}',
      'remoteSession.inputPlaceholder': 'Message this session… (Enter sends, Shift+Enter for a newline)',
      'remoteSession.send': 'Send',
      'remoteSession.sending': 'Sending…',
      'remoteSession.sent': 'Sent; the reply will refresh automatically.',
      'remoteSession.sendFailed': 'Send failed: {message}',
      'remoteSession.stop': 'Stop current turn',
      'remoteSession.stopping': 'Stopping…',
      'remoteSession.stopped': 'Stop requested.',
      'remoteSession.stopFailed': 'Stop failed: {message}',
    }

    const CSS = `
.dsh-queue-reorder-dock{box-sizing:border-box;flex:none;width:calc(100% - var(--dsh-composer-side-clearance) - var(--dsh-composer-side-clearance) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset));max-width:calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset));margin:0 auto calc(0px - var(--dsh-composer-stack-gap) - 3px);padding:0 var(--dsh-composer-dock-inset);}
.dsh-queue-reorder-panel{position:relative;isolation:isolate;overflow:hidden;width:100%;padding:2px 0;border-radius:var(--dsw-radius-lg) var(--dsw-radius-lg) 0 0;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);}
.dsh-queue-reorder-panel::before{position:absolute;z-index:-1;inset:0;border-radius:inherit;background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);content:'';pointer-events:none;}
.dsh-queue-reorder-panel::after{position:absolute;inset:0;border:0.5px solid var(--dsw-alias-border-l1);border-bottom:none;border-radius:inherit;content:'';pointer-events:none;}
.dsh-queue-reorder-header{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;height:36px;padding:4px 12px;border:none;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;}
.dsh-queue-reorder-header:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-header:disabled{cursor:default;}
.dsh-queue-reorder-lead{display:grid;flex:none;place-items:center;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-count{flex:1 1 auto;min-width:0;font-family:Inter, var(--dsw-font-family);font-size:13px;font-weight:500;line-height:24px;}
.dsh-queue-reorder-chevron{display:grid;flex:none;place-items:center;width:14px;height:14px;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-list{max-height:180px;overflow-y:auto;margin:0;padding:0;list-style:none;}
.dsh-queue-reorder-listDragging{user-select:none;cursor:grabbing;}
.dsh-queue-reorder-listDragging .dsh-queue-reorder-row{will-change:transform;}
.dsh-queue-reorder-row{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:4px 5px 4px 12px;border-radius:var(--dsw-radius-md);}
.dsh-queue-reorder-rowWithHandle{gap:8px;padding-left:5px;}
.dsh-queue-reorder-row + .dsh-queue-reorder-row{box-shadow:inset 0 1px 0 var(--dsw-alias-border-l1);}
.dsh-queue-reorder-rowDragging{position:relative;z-index:1;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary),0 6px 16px color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);}
.dsh-queue-reorder-rowEditing{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 8%,transparent);}
.dsh-queue-reorder-handle{display:grid;flex:none;place-items:center;width:22px;height:28px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:grab;touch-action:none;}
.dsh-queue-reorder-handle:active{cursor:grabbing;}
.dsh-queue-reorder-handle:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-handle:disabled{cursor:default;opacity:0.45;}
.dsh-queue-reorder-attachments{display:flex;flex:none;gap:4px;min-width:0;max-width:55%;overflow:hidden;}
.dsh-queue-reorder-pendingRow .dsh-queue-reorder-attachments{flex-shrink:1;}
.dsh-queue-reorder-file{display:inline-flex;flex:0 1 180px;align-items:center;gap:4px;min-width:74px;height:24px;padding:0 6px;overflow:hidden;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);box-sizing:border-box;}
.dsh-queue-reorder-fileIcon{display:inline-flex;flex:none;width:16px;height:16px;}
.dsh-queue-reorder-fileName{min-width:0;overflow:hidden;color:var(--dsw-alias-label-primary-dimmed);font:var(--dsw-font-xs-13);text-overflow:ellipsis;white-space:nowrap;}
.dsh-queue-reorder-fileSize{flex:none;color:var(--dsw-alias-label-tertiary);font-size:10px;white-space:nowrap;}
.dsh-queue-reorder-thumb{width:24px;height:24px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-xs);background:var(--dsw-alias-bg-base);object-fit:cover;}
.dsh-queue-reorder-thumbButton{display:inline-flex;flex:none;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:none;border-radius:var(--dsw-radius-xs);background:transparent;line-height:0;cursor:zoom-in;}
.dsh-queue-reorder-thumbButton:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:2px;}
@media (hover: hover){.dsh-queue-reorder-thumbButton:hover .dsh-queue-reorder-thumb{filter:brightness(1.1);}}
.dsh-queue-reorder-preview{flex:1 1 auto;min-width:0;font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);color:var(--dsw-alias-label-primary-dimmed);}
.dsh-queue-reorder-actions{display:flex;flex:none;align-items:center;gap:8px;}
.dsh-queue-reorder-status{flex:none;color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xs-13);white-space:nowrap;}
.dsh-queue-reorder-action{display:grid;flex:none;place-items:center;width:28px;height:28px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}
.dsh-queue-reorder-action:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-action:disabled{cursor:default;opacity:0.45;}
.dsh-queue-reorder-srOnly{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}
@media (prefers-reduced-motion: reduce){
.dsh-queue-reorder-row{transition:none;}
}
@media (hover: hover){
.dsh-queue-reorder-action:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-handle:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}
}
.dsh-queue-reorder-macroTrigger{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 8px;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);cursor:pointer;}
.dsh-queue-reorder-macroTrigger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-macroTrigger:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-macroBackdrop{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.32);}
.dsh-queue-reorder-macroDialog{box-sizing:border-box;width:min(640px,calc(100vw - 32px));max-height:min(82vh,760px);display:flex;flex-direction:column;gap:12px;padding:18px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 18px 48px rgba(0,0,0,.24);outline:none;overflow:hidden;}
.dsh-queue-reorder-macroHeader{display:flex;align-items:center;gap:10px;}
.dsh-queue-reorder-macroTitle{flex:1 1 auto;margin:0;font-size:16px;font-weight:600;}
.dsh-queue-reorder-macroClose{display:grid;flex:none;place-items:center;width:28px;height:28px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}
.dsh-queue-reorder-macroClose:hover{background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-macroClose:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-macroBody{overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding-right:2px;}
.dsh-queue-reorder-macroList{display:flex;flex-direction:column;gap:8px;}
.dsh-queue-reorder-macroCard{border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);padding:10px 12px;display:flex;flex-direction:column;gap:6px;background:var(--dsw-alias-bg-base);}
.dsh-queue-reorder-macroCardHeader{display:flex;align-items:center;gap:8px;}
.dsh-queue-reorder-macroName{font-size:13px;font-weight:600;flex:1 1 auto;min-width:0;overflow-wrap:anywhere;}
.dsh-queue-reorder-macroText{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:120px;overflow:auto;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);}
.dsh-queue-reorder-macroCardActions{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;}
.dsh-queue-reorder-macroButton{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);cursor:pointer;}
.dsh-queue-reorder-macroButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-macroButton:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-macroButton:disabled{cursor:default;opacity:.45;}
.dsh-queue-reorder-macroButtonPrimary{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary);color:#fff;}
.dsh-queue-reorder-macroForm{display:flex;flex-direction:column;gap:8px;border-top:0.5px solid var(--dsw-alias-border-l1);padding-top:12px;}
.dsh-queue-reorder-macroLabel{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-macroInput,.dsh-queue-reorder-macroTextarea{box-sizing:border-box;width:100%;padding:7px 9px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);outline:none;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);}
.dsh-queue-reorder-macroInput:focus,.dsh-queue-reorder-macroTextarea:focus{border-color:var(--dsw-alias-state-business-primary);}
.dsh-queue-reorder-macroTextarea{min-height:104px;resize:vertical;}
.dsh-queue-reorder-macroError{margin:0;color:var(--dsw-alias-label-primary);font-size:12px;white-space:pre-wrap;}
.dsh-queue-reorder-macroEmpty{color:var(--dsw-alias-label-tertiary);font-size:13px;padding:8px 0;margin:0;}
.dsh-queue-reorder-macroFooter{display:flex;justify-content:flex-end;gap:8px;align-items:center;flex-wrap:wrap;}
.dsh-queue-reorder-searchDialog{width:min(720px,calc(100vw - 32px));}
.dsh-queue-reorder-searchScopes{display:flex;gap:6px;align-items:center;}
.dsh-queue-reorder-searchScopeLabel{font-size:12px;color:var(--dsw-alias-label-tertiary);margin-right:2px;}
.dsh-queue-reorder-searchInput{box-sizing:border-box;flex:1 1 auto;min-width:0;height:36px;padding:7px 10px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);outline:none;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);}
.dsh-queue-reorder-searchInput:focus{border-color:var(--dsw-alias-state-business-primary);}
.dsh-queue-reorder-searchHint{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary);line-height:1.5;}
.dsh-queue-reorder-searchResults{display:flex;flex-direction:column;gap:6px;}
.dsh-queue-reorder-searchResult{display:flex;flex-direction:column;gap:5px;width:100%;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;font-family:Inter, var(--dsw-font-family);}
.dsh-queue-reorder-searchResult:hover{background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-searchResult:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-searchResultTitle{font-size:13px;font-weight:600;overflow-wrap:anywhere;}
.dsh-queue-reorder-searchResultSnippet{margin:0;font-size:13px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-searchResultMeta{font-size:11px;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-searchMark{border-radius:2px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);font-weight:600;}
.dsh-queue-reorder-searchEmpty{padding:20px 4px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5;margin:0;}
.dsh-queue-reorder-searchError{margin:0;color:var(--dsw-alias-label-primary);font-size:12px;white-space:pre-wrap;}
[data-queue-reorder-search-highlight]{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:4px;border-radius:8px;}
.dsh-queue-reorder-defaultPermission{display:flex;align-items:center;gap:8px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2);}
.dsh-queue-reorder-defaultPermissionText{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:24px;}
.dsh-queue-reorder-defaultPermissionTitle{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary);}
.dsh-queue-reorder-defaultPermissionDesc{margin:0;font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-defaultPermissionSelect{box-sizing:border-box;flex:none;min-width:126px;max-width:min(220px,50%);height:36px;padding:0 10px;border:none;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;cursor:pointer;}
.dsh-queue-reorder-defaultPermissionSelect:disabled{cursor:default;opacity:.65;}
.dsh-queue-reorder-defaultPermissionSelect:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:2px;}
.dsh-queue-reorder-defaultPermissionConfirm{display:flex;flex-direction:column;gap:8px;padding:12px 0 16px;border-bottom:0.5px solid var(--dsw-alias-border-l2);}
.dsh-queue-reorder-defaultPermissionConfirmTitle{margin:0;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary);}
.dsh-queue-reorder-defaultPermissionConfirmDesc{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-defaultPermissionConfirmActions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;}
.dsh-queue-reorder-defaultPermissionButton{display:inline-flex;align-items:center;justify-content:center;min-height:30px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;}
.dsh-queue-reorder-defaultPermissionButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-defaultPermissionButton:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-defaultPermissionButton:disabled{cursor:default;opacity:.45;}
.dsh-queue-reorder-defaultPermissionButtonPrimary{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary);color:#fff;}
.dsh-queue-reorder-defaultPermissionButtonPrimary:hover:not(:disabled){background:var(--dsw-alias-state-business-primary);filter:brightness(1.05);}
.dsh-queue-reorder-defaultPermissionHint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-defaultPermissionError{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-primary);}
.dsh-queue-reorder-defaultPermissionInlineError{padding-bottom:12px;border-bottom:0.5px solid var(--dsw-alias-border-l2);}
.dsh-queue-reorder-workspaceModelDialog{width:min(560px,calc(100vw - 32px));}
.dsh-queue-reorder-workspaceModelWorkspace{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);}
.dsh-queue-reorder-workspaceModelWorkspaceTitle{font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;}
.dsh-queue-reorder-workspaceModelWorkspacePath{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;}
.dsh-queue-reorder-workspaceModelDescription{margin:0;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-workspaceModelField{display:flex;flex-direction:column;gap:6px;}
.dsh-queue-reorder-workspaceModelLabel{font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary);}
.dsh-queue-reorder-workspaceModelSelect{box-sizing:border-box;width:100%;height:36px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);outline:none;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;}
.dsh-queue-reorder-workspaceModelSelect:focus-visible{border-color:var(--dsw-alias-state-business-primary);outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:2px;}
.dsh-queue-reorder-workspaceModelSelect:disabled{cursor:default;opacity:.65;}
.dsh-queue-reorder-workspaceModelHint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-workspaceModelLoading{padding:24px 4px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px;margin:0;}
@media (max-width:767px){.dsh-queue-reorder-defaultPermissionText{padding-right:16px;}.dsh-queue-reorder-defaultPermission{align-items:flex-start;flex-wrap:wrap;}.dsh-queue-reorder-defaultPermissionSelect{max-width:100%;}}
.dsh-queue-reorder-approvalReview{display:flex;flex-direction:column;gap:8px;padding:2px 0;font-family:var(--dsw-font-family,inherit);font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);word-break:normal;overflow-wrap:anywhere;text-align:left;}
.dsh-queue-reorder-approvalReviewTags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
.dsh-queue-reorder-approvalReviewBadge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:999px;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;}
.dsh-queue-reorder-approvalReviewDot{flex:none;width:6px;height:6px;border-radius:999px;background:currentColor;}
.dsh-queue-reorder-approvalReviewRiskLow{color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,var(--dsw-alias-label-primary));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);}
.dsh-queue-reorder-approvalReviewRiskMedium{color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,var(--dsw-alias-label-primary));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 14%,transparent);}
.dsh-queue-reorder-approvalReviewRiskHigh{color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 60%,var(--dsw-alias-label-primary));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);}
.dsh-queue-reorder-approvalReviewRiskUnknown{color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 10%,transparent);}
.dsh-queue-reorder-approvalReviewChip{display:inline-flex;align-items:center;height:22px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:12px;line-height:1;color:var(--dsw-alias-label-secondary);white-space:nowrap;}
.dsh-queue-reorder-approvalReviewMode{color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 60%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 8%,transparent);}
.dsh-queue-reorder-approvalReviewBlock{margin:0;}
.dsh-queue-reorder-approvalReviewKicker{margin:0 0 2px;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:500;line-height:16px;letter-spacing:.04em;}
.dsh-queue-reorder-approvalReviewAction{margin:0;color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:22px;}
.dsh-queue-reorder-approvalReviewEffect{margin:2px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;}
.dsh-queue-reorder-approvalReviewPreview{box-sizing:border-box;margin:4px 0 0;padding:8px 10px;max-height:140px;overflow:auto;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;text-align:left;}
.dsh-queue-reorder-approvalReviewScope{margin:0;padding:6px 10px;border-left:2px solid var(--dsw-alias-state-business-primary);border-radius:0 var(--dsw-radius-sm) var(--dsw-radius-sm) 0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);}
.dsh-queue-reorder-approvalReviewScopeTitle{margin:0 0 1px;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:18px;}
.dsh-queue-reorder-approvalReviewScopeText{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px;}
.dsh-queue-reorder-approvalReviewNext{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px;}
.dsh-queue-reorder-approvalReviewMeta{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;}
.dsh-queue-reorder-approvalReviewRaw{border-top:0.5px solid var(--dsw-alias-border-l1);padding-top:8px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;}
.dsh-queue-reorder-approvalReviewRaw>summary{cursor:pointer;color:var(--dsw-alias-label-secondary);font-weight:500;outline:none;}
.dsh-queue-reorder-approvalReviewRaw>summary:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px;border-radius:2px;}
.dsh-queue-reorder-approvalReviewRawBody{display:flex;flex-direction:column;gap:8px;margin-top:8px;}
.dsh-queue-reorder-approvalReviewRawLabel{display:block;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;}
.dsh-queue-reorder-approvalReviewRawPre{margin:2px 0 0;padding:8px;max-height:160px;overflow:auto;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-secondary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;}
.dsh-queue-reorder-approvalReviewPending{margin:0;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:20px;}
.dsh-queue-reorder-approvalSettingSwitch{display:inline-flex;align-items:center;gap:8px;flex-shrink:0;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;cursor:pointer;user-select:none;}
.dsh-queue-reorder-approvalSettingSwitch input{width:16px;height:16px;margin:0;accent-color:var(--dsw-alias-state-business-primary);cursor:pointer;}
.dsh-queue-reorder-approvalSettingSwitch input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px;}
.dsh-queue-reorder-approvalSettingSwitch input:disabled{cursor:default;opacity:.55;}
.dsh-queue-reorder-approvalSettingState{color:var(--dsw-alias-label-secondary);font-size:13px;}
.dsh-queue-reorder-approvalReviewAI{display:flex;flex-direction:column;gap:6px;padding:9px 11px;border:0.5px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 26%,transparent);border-radius:var(--dsw-radius-sm);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 5%,transparent);}
.dsh-queue-reorder-approvalReviewAIHead{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;}
.dsh-queue-reorder-approvalReviewAILabel{margin:0;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;line-height:18px;}
.dsh-queue-reorder-approvalReviewAIMeta{padding:1px 6px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;}
.dsh-queue-reorder-approvalReviewAISummary{margin:0;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:600;line-height:22px;}
.dsh-queue-reorder-approvalReviewAISteps{margin:0;padding-left:19px;display:flex;flex-direction:column;gap:2px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;}
.dsh-queue-reorder-approvalReviewAIFact{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px;}
.dsh-queue-reorder-approvalReviewAIFact strong{color:var(--dsw-alias-label-primary);font-weight:600;}
.dsh-queue-reorder-approvalReviewAIEvidence{display:flex;flex-direction:column;gap:3px;margin:0;padding:0;list-style:none;}
.dsh-queue-reorder-approvalReviewAIEvidence li{display:flex;flex-direction:column;gap:1px;padding:5px 8px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-xs);background:var(--dsw-alias-bg-base);}
.dsh-queue-reorder-approvalReviewAIEvidenceWhere{display:block;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;}
.dsh-queue-reorder-approvalReviewAIEvidenceCode{display:block;color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12px;line-height:18px;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;}
.dsh-queue-reorder-approvalReviewAIEvidenceMeaning{display:block;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;}
.dsh-queue-reorder-approvalReviewAIWatch{margin:0;padding:5px 8px;border-radius:var(--dsw-radius-xs);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 13%,transparent);color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,var(--dsw-alias-label-primary));font-size:12.5px;line-height:19px;font-weight:500;}
.dsh-queue-reorder-approvalReviewAINote{margin:0;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:17px;}
.dsh-queue-reorder-approvalReviewAILoading{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px;}
.dsh-queue-reorder-approvalReviewFindings{display:flex;flex-direction:column;gap:5px;margin:0;padding:0;list-style:none;}
.dsh-queue-reorder-approvalReviewFinding{display:flex;flex-direction:column;gap:2px;padding:6px 8px;border-left:2px solid var(--dsw-alias-border-l2);border-radius:0 var(--dsw-radius-xs) var(--dsw-radius-xs) 0;background:var(--dsw-alias-bg-base);}
.dsh-queue-reorder-approvalReviewFindingHead{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;}
.dsh-queue-reorder-approvalReviewFindingTitle{color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:600;line-height:18px;}
.dsh-queue-reorder-approvalReviewFindingWhere{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;}
.dsh-queue-reorder-approvalReviewFindingMessage{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;}
.dsh-queue-reorder-approvalReviewFindingCode{display:block;color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:11.5px;line-height:17px;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;}
.dsh-queue-reorder-approvalAnalysis{display:flex;flex-direction:column;gap:10px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2);}
.dsh-queue-reorder-approvalAnalysisFields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;}
.dsh-queue-reorder-approvalAnalysisField{display:flex;flex-direction:column;gap:4px;min-width:0;}
.dsh-queue-reorder-approvalAnalysisLabel{color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:20px;}
.dsh-queue-reorder-approvalAnalysisSelect{box-sizing:border-box;width:100%;height:36px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;}
.dsh-queue-reorder-approvalAnalysisSelect:disabled{cursor:default;opacity:.55;}
.dsh-queue-reorder-approvalAnalysisHint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;}
@media (max-width:640px){.dsh-queue-reorder-approvalAnalysisFields{grid-template-columns:1fr;}}
`

    const css = {
      dock: 'dsh-queue-reorder-dock',
      panel: 'dsh-queue-reorder-panel',
      header: 'dsh-queue-reorder-header',
      lead: 'dsh-queue-reorder-lead',
      count: 'dsh-queue-reorder-count',
      chevron: 'dsh-queue-reorder-chevron',
      list: 'dsh-queue-reorder-list',
      listDragging: 'dsh-queue-reorder-listDragging',
      row: 'dsh-queue-reorder-row',
      rowWithHandle: 'dsh-queue-reorder-rowWithHandle',
      rowDragging: 'dsh-queue-reorder-rowDragging',
      rowEditing: 'dsh-queue-reorder-rowEditing',
      pendingRow: 'dsh-queue-reorder-pendingRow',
      handle: 'dsh-queue-reorder-handle',
      attachments: 'dsh-queue-reorder-attachments',
      file: 'dsh-queue-reorder-file',
      fileIcon: 'dsh-queue-reorder-fileIcon',
      fileName: 'dsh-queue-reorder-fileName',
      fileSize: 'dsh-queue-reorder-fileSize',
      thumb: 'dsh-queue-reorder-thumb',
      preview: 'dsh-queue-reorder-preview',
      actions: 'dsh-queue-reorder-actions',
      status: 'dsh-queue-reorder-status',
      action: 'dsh-queue-reorder-action',
      editor: 'dsh-queue-reorder-editor',
      srOnly: 'dsh-queue-reorder-srOnly',
    }
    const mc = {
      trigger: 'dsh-queue-reorder-macroTrigger',
      backdrop: 'dsh-queue-reorder-macroBackdrop',
      dialog: 'dsh-queue-reorder-macroDialog',
      header: 'dsh-queue-reorder-macroHeader',
      title: 'dsh-queue-reorder-macroTitle',
      close: 'dsh-queue-reorder-macroClose',
      body: 'dsh-queue-reorder-macroBody',
      list: 'dsh-queue-reorder-macroList',
      card: 'dsh-queue-reorder-macroCard',
      cardHeader: 'dsh-queue-reorder-macroCardHeader',
      name: 'dsh-queue-reorder-macroName',
      text: 'dsh-queue-reorder-macroText',
      cardActions: 'dsh-queue-reorder-macroCardActions',
      button: 'dsh-queue-reorder-macroButton',
      primary: 'dsh-queue-reorder-macroButtonPrimary',
      form: 'dsh-queue-reorder-macroForm',
      label: 'dsh-queue-reorder-macroLabel',
      input: 'dsh-queue-reorder-macroInput',
      textarea: 'dsh-queue-reorder-macroTextarea',
      error: 'dsh-queue-reorder-macroError',
      empty: 'dsh-queue-reorder-macroEmpty',
      footer: 'dsh-queue-reorder-macroFooter',
    }
    const sc = {
      dialog: 'dsh-queue-reorder-searchDialog',
      scopes: 'dsh-queue-reorder-searchScopes',
      scopeLabel: 'dsh-queue-reorder-searchScopeLabel',
      input: 'dsh-queue-reorder-searchInput',
      hint: 'dsh-queue-reorder-searchHint',
      results: 'dsh-queue-reorder-searchResults',
      result: 'dsh-queue-reorder-searchResult',
      resultTitle: 'dsh-queue-reorder-searchResultTitle',
      resultSnippet: 'dsh-queue-reorder-searchResultSnippet',
      resultMeta: 'dsh-queue-reorder-searchResultMeta',
      mark: 'dsh-queue-reorder-searchMark',
      empty: 'dsh-queue-reorder-searchEmpty',
      error: 'dsh-queue-reorder-searchError',
    }
    const pc = {
      row: 'dsh-queue-reorder-defaultPermission',
      text: 'dsh-queue-reorder-defaultPermissionText',
      title: 'dsh-queue-reorder-defaultPermissionTitle',
      desc: 'dsh-queue-reorder-defaultPermissionDesc',
      select: 'dsh-queue-reorder-defaultPermissionSelect',
      confirm: 'dsh-queue-reorder-defaultPermissionConfirm',
      confirmTitle: 'dsh-queue-reorder-defaultPermissionConfirmTitle',
      confirmDesc: 'dsh-queue-reorder-defaultPermissionConfirmDesc',
      confirmActions: 'dsh-queue-reorder-defaultPermissionConfirmActions',
      button: 'dsh-queue-reorder-defaultPermissionButton',
      primary: 'dsh-queue-reorder-defaultPermissionButtonPrimary',
      hint: 'dsh-queue-reorder-defaultPermissionHint',
      error: 'dsh-queue-reorder-defaultPermissionError',
      inlineError: 'dsh-queue-reorder-defaultPermissionInlineError',
    }
    const arc = {
      root: 'dsh-queue-reorder-approvalReview',
      tags: 'dsh-queue-reorder-approvalReviewTags',
      badge: 'dsh-queue-reorder-approvalReviewBadge',
      dot: 'dsh-queue-reorder-approvalReviewDot',
      riskLow: 'dsh-queue-reorder-approvalReviewRiskLow',
      riskMedium: 'dsh-queue-reorder-approvalReviewRiskMedium',
      riskHigh: 'dsh-queue-reorder-approvalReviewRiskHigh',
      riskUnknown: 'dsh-queue-reorder-approvalReviewRiskUnknown',
      chip: 'dsh-queue-reorder-approvalReviewChip',
      mode: 'dsh-queue-reorder-approvalReviewMode',
      block: 'dsh-queue-reorder-approvalReviewBlock',
      kicker: 'dsh-queue-reorder-approvalReviewKicker',
      action: 'dsh-queue-reorder-approvalReviewAction',
      effect: 'dsh-queue-reorder-approvalReviewEffect',
      preview: 'dsh-queue-reorder-approvalReviewPreview',
      scope: 'dsh-queue-reorder-approvalReviewScope',
      scopeTitle: 'dsh-queue-reorder-approvalReviewScopeTitle',
      scopeText: 'dsh-queue-reorder-approvalReviewScopeText',
      next: 'dsh-queue-reorder-approvalReviewNext',
      meta: 'dsh-queue-reorder-approvalReviewMeta',
      raw: 'dsh-queue-reorder-approvalReviewRaw',
      rawBody: 'dsh-queue-reorder-approvalReviewRawBody',
      rawLabel: 'dsh-queue-reorder-approvalReviewRawLabel',
      rawPre: 'dsh-queue-reorder-approvalReviewRawPre',
      pending: 'dsh-queue-reorder-approvalReviewPending',
      settingSwitch: 'dsh-queue-reorder-approvalSettingSwitch',
      settingState: 'dsh-queue-reorder-approvalSettingState',
      ai: 'dsh-queue-reorder-approvalReviewAI',
      aiHead: 'dsh-queue-reorder-approvalReviewAIHead',
      aiLabel: 'dsh-queue-reorder-approvalReviewAILabel',
      aiMeta: 'dsh-queue-reorder-approvalReviewAIMeta',
      aiSummary: 'dsh-queue-reorder-approvalReviewAISummary',
      aiSteps: 'dsh-queue-reorder-approvalReviewAISteps',
      aiFact: 'dsh-queue-reorder-approvalReviewAIFact',
      aiEvidence: 'dsh-queue-reorder-approvalReviewAIEvidence',
      aiEvidenceWhere: 'dsh-queue-reorder-approvalReviewAIEvidenceWhere',
      aiEvidenceCode: 'dsh-queue-reorder-approvalReviewAIEvidenceCode',
      aiEvidenceMeaning: 'dsh-queue-reorder-approvalReviewAIEvidenceMeaning',
      aiWatch: 'dsh-queue-reorder-approvalReviewAIWatch',
      aiNote: 'dsh-queue-reorder-approvalReviewAINote',
      aiLoading: 'dsh-queue-reorder-approvalReviewAILoading',
      findingsList: 'dsh-queue-reorder-approvalReviewFindings',
      finding: 'dsh-queue-reorder-approvalReviewFinding',
      findingHead: 'dsh-queue-reorder-approvalReviewFindingHead',
      findingTitle: 'dsh-queue-reorder-approvalReviewFindingTitle',
      findingWhere: 'dsh-queue-reorder-approvalReviewFindingWhere',
      findingMessage: 'dsh-queue-reorder-approvalReviewFindingMessage',
      findingCode: 'dsh-queue-reorder-approvalReviewFindingCode',
    }
    const ach = {
      root: 'dsh-queue-reorder-approvalAnalysis',
      fields: 'dsh-queue-reorder-approvalAnalysisFields',
      field: 'dsh-queue-reorder-approvalAnalysisField',
      label: 'dsh-queue-reorder-approvalAnalysisLabel',
      select: 'dsh-queue-reorder-approvalAnalysisSelect',
      hint: 'dsh-queue-reorder-approvalAnalysisHint',
    }
    const wc = {
      dialog: 'dsh-queue-reorder-workspaceModelDialog',
      workspace: 'dsh-queue-reorder-workspaceModelWorkspace',
      workspaceTitle: 'dsh-queue-reorder-workspaceModelWorkspaceTitle',
      workspacePath: 'dsh-queue-reorder-workspaceModelWorkspacePath',
      description: 'dsh-queue-reorder-workspaceModelDescription',
      field: 'dsh-queue-reorder-workspaceModelField',
      label: 'dsh-queue-reorder-workspaceModelLabel',
      select: 'dsh-queue-reorder-workspaceModelSelect',
      hint: 'dsh-queue-reorder-workspaceModelHint',
      loading: 'dsh-queue-reorder-workspaceModelLoading',
    }
    let workspaceModelDialogRequest = null
    const workspaceModelDialogListeners = new Set()

    function workspaceModelDialogSnapshot() {
      return workspaceModelDialogRequest
    }

    function subscribeWorkspaceModelDialog(listener) {
      workspaceModelDialogListeners.add(listener)
      return () => { workspaceModelDialogListeners.delete(listener) }
    }

    function setWorkspaceModelDialogRequest(next) {
      workspaceModelDialogRequest = next
      for (const listener of [...workspaceModelDialogListeners]) listener()
    }

    const requestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'itemId' && key !== 'toIndex') throw new TypeError(`queueReorder: unexpected request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        if (typeof value.itemId !== 'string' || value.itemId.length === 0) throw new TypeError('queueReorder: itemId must be a non-empty string')
        if (!Number.isSafeInteger(value.toIndex) || value.toIndex < 0) throw new TypeError('queueReorder: toIndex must be a non-negative safe integer')
        return { sessionId: value.sessionId, itemId: value.itemId, toIndex: value.toIndex }
      },
    }
    const requestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueReorderRequest',
      create: () => requestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          itemId: { type: 'string', minLength: 1 },
          toIndex: { type: 'integer', minimum: 0 },
        },
        required: ['sessionId', 'itemId', 'toIndex'],
        additionalProperties: false,
      },
    }
    const resultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueReorderResult',
      create: () => ({ parse: value => value }),
    }
    const editRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: edit request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'itemId' && key !== 'text') throw new TypeError(`queueReorder: unexpected edit request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        if (typeof value.itemId !== 'string' || value.itemId.length === 0) throw new TypeError('queueReorder: itemId must be a non-empty string')
        if (typeof value.text !== 'string') throw new TypeError('queueReorder: text must be a string')
        return { sessionId: value.sessionId, itemId: value.itemId, text: value.text }
      },
    }
    const editRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueEditRequest',
      create: () => editRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          itemId: { type: 'string', minLength: 1 },
          text: { type: 'string' },
        },
        required: ['sessionId', 'itemId', 'text'],
        additionalProperties: false,
      },
    }
    const editResultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueEditResult',
      create: () => ({ parse: value => value }),
    }
    const readFileAttachmentRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: read file attachment request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'attachment') throw new TypeError(`queueReorder: unexpected read file attachment request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        const attachment = value.attachment
        if (attachment === null || typeof attachment !== 'object' || Array.isArray(attachment)) throw new TypeError('queueReorder: read file attachment must be an object')
        for (const key of Object.keys(attachment)) {
          if (key !== 'attachmentId' && key !== 'name' && key !== 'bytes') throw new TypeError(`queueReorder: unexpected file attachment field "${key}"`)
        }
        if (typeof attachment.attachmentId !== 'string' || attachment.attachmentId.length === 0) throw new TypeError('queueReorder: file attachment id must be a non-empty string')
        if (typeof attachment.name !== 'string' || attachment.name.length === 0) throw new TypeError('queueReorder: file attachment name must be a non-empty string')
        if (!Number.isSafeInteger(attachment.bytes) || attachment.bytes < 0) throw new TypeError('queueReorder: file attachment bytes must be a non-negative safe integer')
        return {
          sessionId: value.sessionId,
          attachment: { attachmentId: attachment.attachmentId, name: attachment.name, bytes: attachment.bytes },
        }
      },
    }
    const readFileAttachmentRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueReadFileAttachmentRequest',
      create: () => readFileAttachmentRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          attachment: {
            type: 'object',
            properties: {
              attachmentId: { type: 'string', minLength: 1 },
              name: { type: 'string', minLength: 1 },
              bytes: { type: 'integer', minimum: 0 },
            },
            required: ['attachmentId', 'name', 'bytes'],
            additionalProperties: false,
          },
        },
        required: ['sessionId', 'attachment'],
        additionalProperties: false,
      },
    }
    const readFileAttachmentResultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueReadFileAttachmentResult',
      create: () => ({
        parse(value) {
          if (value === null || typeof value !== 'object' || Array.isArray(value) || typeof value.data !== 'string') {
            throw new TypeError('queueReorder: read file attachment result must contain base64 data')
          }
          return { data: value.data }
        },
      }),
    }
    const steerRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: steer request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'itemId') throw new TypeError(`queueReorder: unexpected steer request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        if (typeof value.itemId !== 'string' || value.itemId.length === 0) throw new TypeError('queueReorder: itemId must be a non-empty string')
        return { sessionId: value.sessionId, itemId: value.itemId }
      },
    }
    const steerRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueSteerRequest',
      create: () => steerRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          itemId: { type: 'string', minLength: 1 },
        },
        required: ['sessionId', 'itemId'],
        additionalProperties: false,
      },
    }
    const steerResultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueSteerResult',
      create: () => ({ parse: value => value }),
    }
    const messageDeleteRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: deleteMessage request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'messageId' && key !== 'target') throw new TypeError(`queueReorder: unexpected deleteMessage request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        if (typeof value.messageId !== 'string' || value.messageId.length === 0) throw new TypeError('queueReorder: messageId must be a non-empty string')
        if (value.target !== 'assistant-reply' && value.target !== 'user-turn') throw new TypeError('queueReorder: target must be "assistant-reply" or "user-turn"')
        return { sessionId: value.sessionId, messageId: value.messageId, target: value.target }
      },
    }
    const messageDeleteRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MessageDeleteRequest',
      create: () => messageDeleteRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          messageId: { type: 'string', minLength: 1 },
          target: { type: 'string', enum: ['assistant-reply', 'user-turn'] },
        },
        required: ['sessionId', 'messageId', 'target'],
        additionalProperties: false,
      },
    }
    const messageDeleteResultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MessageDeleteResult',
      create: () => ({
        parse(value) {
          if (value === null || typeof value !== 'object' || Array.isArray(value) || value.deleted !== true
            || !Number.isSafeInteger(value.turn) || !Number.isSafeInteger(value.removed) || value.removed < 0) {
            throw new TypeError('queueReorder: invalid message deletion result')
          }
          return { deleted: true, turn: value.turn, removed: value.removed }
        },
      }),
    }

    const messageResendRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: resendMessage request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'messageId' && key !== 'text' && key !== 'mode') throw new TypeError(`queueReorder: unexpected resendMessage request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        if (typeof value.messageId !== 'string' || value.messageId.length === 0) throw new TypeError('queueReorder: messageId must be a non-empty string')
        if (typeof value.text !== 'string') throw new TypeError('queueReorder: resend text must be a string')
        if (value.mode !== 'rewind' && value.mode !== 'fork') throw new TypeError('queueReorder: resend mode must be "rewind" or "fork"')
        return { sessionId: value.sessionId, messageId: value.messageId, text: value.text, mode: value.mode }
      },
    }
    const messageResendRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MessageResendRequest',
      create: () => messageResendRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          messageId: { type: 'string', minLength: 1 },
          text: { type: 'string' },
          mode: { type: 'string', enum: ['rewind', 'fork'] },
        },
        required: ['sessionId', 'messageId', 'text', 'mode'],
        additionalProperties: false,
      },
    }
    const messageResendResultCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MessageResendResult',
      create: () => ({ parse: value => value }),
    }

    const macroSaveRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: macro request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'id' && key !== 'name' && key !== 'text') throw new TypeError(`queueReorder: unexpected macro request field "${key}"`)
        }
        if (value.id !== undefined && (typeof value.id !== 'string' || value.id.length === 0)) throw new TypeError('queueReorder: macro id must be a non-empty string when present')
        if (typeof value.name !== 'string' || value.name.trim().length === 0) throw new TypeError('queueReorder: macro name must not be blank')
        if (value.name.trim().length > 120) throw new TypeError('queueReorder: macro name is too long')
        if (typeof value.text !== 'string' || value.text.trim().length === 0) throw new TypeError('queueReorder: macro text must not be blank')
        if (value.text.length > 50000) throw new TypeError('queueReorder: macro text is too long')
        return { ...(value.id === undefined ? {} : { id: value.id }), name: value.name, text: value.text }
      },
    }
    const macroSaveRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MacroSaveRequest',
      create: () => macroSaveRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1, maxLength: 120 },
          text: { type: 'string', minLength: 1, maxLength: 50000 },
        },
        required: ['name', 'text'],
        additionalProperties: false,
      },
    }
    const macroDeleteRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: macro delete request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'id') throw new TypeError(`queueReorder: unexpected macro delete field "${key}"`)
        }
        if (typeof value.id !== 'string' || value.id.length === 0) throw new TypeError('queueReorder: macro id must be a non-empty string')
        return { id: value.id }
      },
    }
    const macroDeleteRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#MacroDeleteRequest',
      create: () => macroDeleteRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: { id: { type: 'string', minLength: 1 } },
        required: ['id'],
        additionalProperties: false,
      },
    }
    const macroResultCodec = name => ({
      mode: 'strict',
      typeSymbol: `dsh-queue-reorder#${name}`,
      create: () => ({ parse: value => value }),
    })
    const macroListResultCodec = macroResultCodec('MacroListResult')
    const macroSaveResultCodec = macroResultCodec('MacroSaveResult')
    const macroDeleteResultCodec = macroResultCodec('MacroDeleteResult')
    const submitFirstRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: submitFirst request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId') throw new TypeError(`queueReorder: unexpected submitFirst request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
        return { sessionId: value.sessionId }
      },
    }
    const submitFirstRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueSubmitFirstRequest',
      create: () => submitFirstRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: { sessionId: { type: 'string', minLength: 1 } },
        required: ['sessionId'],
        additionalProperties: false,
      },
    }
    const submitFirstResultCodec = macroResultCodec('QueueSubmitFirstResult')
    const searchInSessionRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: search request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'query' && key !== 'limit') throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: search sessionId must be a non-empty string')
        if (typeof value.query !== 'string' || value.query.trim().length === 0) throw new TypeError('queueReorder: search query must not be blank')
        if (value.limit !== undefined && (!Number.isSafeInteger(value.limit) || value.limit < 1 || value.limit > 50)) throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
        return { sessionId: value.sessionId, query: value.query, ...(value.limit === undefined ? {} : { limit: value.limit }) }
      },
    }
    const searchInSessionRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#SearchInSessionRequest',
      create: () => searchInSessionRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          query: { type: 'string', minLength: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
        },
        required: ['sessionId', 'query'],
        additionalProperties: false,
      },
    }
    const searchSessionsRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: search request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'query' && key !== 'limit' && key !== 'scope' && key !== 'sessionId') throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
        }
        if (typeof value.query !== 'string' || value.query.trim().length === 0) throw new TypeError('queueReorder: search query must not be blank')
        if (value.limit !== undefined && (!Number.isSafeInteger(value.limit) || value.limit < 1 || value.limit > 50)) throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
        if (value.scope !== undefined && value.scope !== 'all' && value.scope !== 'project') throw new TypeError('queueReorder: search scope must be "all" or "project"')
        if (value.scope === 'project') {
          if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: project search requires a non-empty sessionId')
        } else if (value.sessionId !== undefined) {
          throw new TypeError('queueReorder: search sessionId is only allowed with project scope')
        }
        return {
          query: value.query,
          ...(value.limit === undefined ? {} : { limit: value.limit }),
          ...(value.scope === undefined ? {} : { scope: value.scope }),
          ...(value.scope === 'project' ? { sessionId: value.sessionId } : {}),
        }
      },
    }
    const searchSessionsRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#SearchSessionsRequest',
      create: () => searchSessionsRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', minLength: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 50 },
          scope: { type: 'string', enum: ['all', 'project'] },
          sessionId: { type: 'string', minLength: 1 },
        },
        required: ['query'],
        additionalProperties: false,
      },
    }
    const searchInSessionResultCodec = macroResultCodec('SearchInSessionResult')
    const searchSessionsResultCodec = macroResultCodec('SearchSessionsResult')
    const workspaceModelGetRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: workspace model request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'workspaceId') throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
        }
        if (typeof value.workspaceId !== 'string' || value.workspaceId.length === 0) throw new TypeError('queueReorder: workspaceId must be a non-empty string')
        return { workspaceId: value.workspaceId }
      },
    }
    const workspaceModelGetRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#WorkspaceModelGetRequest',
      create: () => workspaceModelGetRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: { workspaceId: { type: 'string', minLength: 1 } },
        required: ['workspaceId'],
        additionalProperties: false,
      },
    }
    const workspaceModelSetRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: workspace model request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'workspaceId' && key !== 'selection') throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
        }
        if (typeof value.workspaceId !== 'string' || value.workspaceId.length === 0) throw new TypeError('queueReorder: workspaceId must be a non-empty string')
        if (!Object.prototype.hasOwnProperty.call(value, 'selection')) throw new TypeError('queueReorder: selection must be provided')
        const raw = value.selection
        let selection = null
        if (raw !== null) {
          if (raw === undefined || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('queueReorder: workspace model selection must be an object or null')
          for (const key of Object.keys(raw)) {
            if (key !== 'provider' && key !== 'model' && key !== 'reasoningEffort') throw new TypeError(`queueReorder: workspace model selection has unexpected field "${key}"`)
          }
          if (typeof raw.provider !== 'string' || raw.provider.length === 0) throw new TypeError('queueReorder: workspace model selection provider must be a non-empty string')
          if (typeof raw.model !== 'string' || raw.model.length === 0) throw new TypeError('queueReorder: workspace model selection model must be a non-empty string')
          if (raw.reasoningEffort !== undefined && (typeof raw.reasoningEffort !== 'string' || raw.reasoningEffort.length === 0)) throw new TypeError('queueReorder: workspace model selection reasoningEffort must be a non-empty string when present')
          selection = {
            provider: raw.provider,
            model: raw.model,
            ...(raw.reasoningEffort === undefined ? {} : { reasoningEffort: raw.reasoningEffort }),
          }
        }
        return { workspaceId: value.workspaceId, selection }
      },
    }
    const workspaceModelSetRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#WorkspaceModelSetRequest',
      create: () => workspaceModelSetRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          workspaceId: { type: 'string', minLength: 1 },
          selection: {
            oneOf: [
              { type: 'null' },
              {
                type: 'object',
                properties: {
                  provider: { type: 'string', minLength: 1 },
                  model: { type: 'string', minLength: 1 },
                  reasoningEffort: { type: 'string', minLength: 1 },
                },
                required: ['provider', 'model'],
                additionalProperties: false,
              },
            ],
          },
        },
        required: ['workspaceId', 'selection'],
        additionalProperties: false,
      },
    }
    const workspaceModelResultCodec = macroResultCodec('WorkspaceModelState')
    const approvalReviewSettingsSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: approval review settings request must be an object')
        if (Object.keys(value).length === 0) throw new TypeError('queueReorder: approval review settings request must contain at least one field')
        for (const key of Object.keys(value)) {
          if (!['autoAllowReadOnly', 'reviewMode', 'reviewModelSource', 'reviewProvider', 'reviewModel'].includes(key)) {
            throw new TypeError(`queueReorder: unexpected approval review settings field "${key}"`)
          }
        }
        if (Object.hasOwn(value, 'autoAllowReadOnly') && typeof value.autoAllowReadOnly !== 'boolean') throw new TypeError('queueReorder: autoAllowReadOnly must be a boolean')
        if (Object.hasOwn(value, 'reviewMode') && value.reviewMode !== 'model' && value.reviewMode !== 'rules') throw new TypeError('queueReorder: reviewMode must be "model" or "rules"')
        if (Object.hasOwn(value, 'reviewModelSource') && value.reviewModelSource !== 'session' && value.reviewModelSource !== 'custom') throw new TypeError('queueReorder: reviewModelSource must be "session" or "custom"')
        if (Object.hasOwn(value, 'reviewProvider') && (typeof value.reviewProvider !== 'string' || value.reviewProvider.length > 200)) throw new TypeError('queueReorder: reviewProvider must be a string of at most 200 characters')
        if (Object.hasOwn(value, 'reviewModel') && (typeof value.reviewModel !== 'string' || value.reviewModel.length > 200)) throw new TypeError('queueReorder: reviewModel must be a string of at most 200 characters')
        return {
          ...(Object.hasOwn(value, 'autoAllowReadOnly') ? { autoAllowReadOnly: value.autoAllowReadOnly } : {}),
          ...(Object.hasOwn(value, 'reviewMode') ? { reviewMode: value.reviewMode } : {}),
          ...(Object.hasOwn(value, 'reviewModelSource') ? { reviewModelSource: value.reviewModelSource } : {}),
          ...(Object.hasOwn(value, 'reviewProvider') ? { reviewProvider: value.reviewProvider } : {}),
          ...(Object.hasOwn(value, 'reviewModel') ? { reviewModel: value.reviewModel } : {}),
        }
      },
    }
    const approvalReviewSettingsCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#ApprovalReviewSettingsRequest',
      create: () => approvalReviewSettingsSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          autoAllowReadOnly: { type: 'boolean' },
          reviewMode: { type: 'string', enum: ['model', 'rules'] },
          reviewModelSource: { type: 'string', enum: ['session', 'custom'] },
          reviewProvider: { type: 'string', maxLength: 200 },
          reviewModel: { type: 'string', maxLength: 200 },
        },
        minProperties: 1,
        additionalProperties: false,
      },
    }
    const approvalReviewResultCodec = macroResultCodec('ApprovalReviewSettings')
    const queueSubmitSettingsSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: queue submit settings request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'enabled') throw new TypeError(`queueReorder: unexpected queue submit settings field "${key}"`)
        }
        if (typeof value.enabled !== 'boolean') throw new TypeError('queueReorder: enabled must be a boolean')
        return { enabled: value.enabled }
      },
    }
    const queueSubmitSettingsCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#QueueSubmitSettingsRequest',
      create: () => queueSubmitSettingsSchema,
      jsonSchema: {
        type: 'object',
        properties: { enabled: { type: 'boolean' } },
        required: ['enabled'],
        additionalProperties: false,
      },
    }
    const queueSubmitResultCodec = macroResultCodec('QueueSubmitSettings')
    const approvalAnalysisRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: approval analysis request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'sessionId' && key !== 'callId') throw new TypeError(`queueReorder: unexpected approval analysis request field "${key}"`)
        }
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: approval analysis sessionId must be a non-empty string')
        if (typeof value.callId !== 'string' || value.callId.length === 0) throw new TypeError('queueReorder: approval analysis callId must be a non-empty string')
        return { sessionId: value.sessionId, callId: value.callId }
      },
    }
    const approvalAnalysisRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#ApprovalAnalysisRequest',
      create: () => approvalAnalysisRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: {
          sessionId: { type: 'string', minLength: 1 },
          callId: { type: 'string', minLength: 1 },
        },
        required: ['sessionId', 'callId'],
        additionalProperties: false,
      },
    }
    const approvalAnalysisResultCodec = macroResultCodec('ApprovalAnalysis')
    const remoteDeploymentResultCodec = macroResultCodec('RemoteDeployment')
    const remoteDeploymentConfigCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteDeploymentConfigRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const remoteCenterResultCodec = macroResultCodec('RemoteCenter')
    const remoteCenterHostsResultCodec = macroResultCodec('RemoteCenterHosts')
    const remoteCenterConfigCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteCenterConfigRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const remoteCenterSessionsCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteCenterSessionsRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const remoteCenterHistoryCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteCenterHistoryRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const remoteCenterPromptCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteCenterPromptRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const remoteCenterCancelCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#RemoteCenterCancelRequest',
      create: () => ({ parse: value => value }),
      jsonSchema: { type: 'object' },
    }
    const REMOTE_CONTRIBUTION = {
      package: PACKAGE,
      descriptors: [{
        id: `${PACKAGE}#queueReorder/move`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'move',
        description: 'Move a pending next-turn message to another position without changing its identity or content.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: requestCodec,
          strictCodec: requestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: resultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/edit`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'edit',
        description: 'Replace a pending next-turn message text while preserving its images, files, identity, and source.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: editRequestCodec,
          strictCodec: editRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: editResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/listMacros`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'listMacros',
        description: 'List the locally saved prompt macros.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: macroListResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/saveMacro`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'saveMacro',
        description: 'Create a prompt macro, or update a saved macro by id.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: macroSaveRequestCodec,
          strictCodec: macroSaveRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: macroSaveResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/deleteMacro`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'deleteMacro',
        description: 'Delete a saved prompt macro by id.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: macroDeleteRequestCodec,
          strictCodec: macroDeleteRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: macroDeleteResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/searchInSession`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'searchInSession',
        description: 'Search persisted messages in one session through the session query index.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: searchInSessionRequestCodec,
          strictCodec: searchInSessionRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: searchInSessionResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/searchSessions`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'searchSessions',
        description: 'Search persisted messages across visible sessions, or across the current session\'s project directory, through the session query index.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: searchSessionsRequestCodec,
          strictCodec: searchSessionsRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: searchSessionsResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/steer`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'steer',
        description: 'Steer the selected queued item and keep it at the claim front when DSH parks it back in next-turn after an aborted turn.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: steerRequestCodec,
          strictCodec: steerRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: steerResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getWorkspaceDefaultModel`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getWorkspaceDefaultModel',
        description: 'Read one workspace\'s default model selection and the currently available model catalog.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: workspaceModelGetRequestCodec,
          strictCodec: workspaceModelGetRequestCodec,
        }],
        result: workspaceModelResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setWorkspaceDefaultModel`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setWorkspaceDefaultModel',
        description: 'Persist a workspace\'s default model selection, or clear it to follow the DSH global default.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: workspaceModelSetRequestCodec,
          strictCodec: workspaceModelSetRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: workspaceModelResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/submitFirst`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'submitFirst',
        description: 'Submit the first pending next-turn message to the session now: start a turn when idle or steer when running, leaving the rest queued.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: submitFirstRequestCodec,
          strictCodec: submitFirstRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: submitFirstResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getApprovalReviewSettings`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getApprovalReviewSettings',
        description: 'Read the effective approval-review setting, including conservative fallback for a malformed settings file.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: approvalReviewResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setApprovalReviewSettings`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setApprovalReviewSettings',
        description: 'Persist whether read-only plugin-manager listings are automatically granted once without showing an approval card.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: approvalReviewSettingsCodec,
          strictCodec: approvalReviewSettingsCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: approvalReviewResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/readFileAttachment`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'readFileAttachment',
        description: 'Read the stored bytes of a durable file attachment so a queued message can be returned to the composer with all of its files.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: readFileAttachmentRequestCodec,
          strictCodec: readFileAttachmentRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: readFileAttachmentResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getApprovalAnalysis`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getApprovalAnalysis',
        description: 'Read the cached model explanation (actual script/command behavior, evidence lines, severity) for one pending approval call.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: approvalAnalysisRequestCodec,
          strictCodec: approvalAnalysisRequestCodec,
        }],
        result: approvalAnalysisResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getQueueSubmitSettings`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getQueueSubmitSettings',
        description: 'Read whether double-Enter queue-head submission is enabled, defaulting to on when no setting was saved.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: queueSubmitResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setQueueSubmitSettings`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setQueueSubmitSettings',
        description: 'Persist whether two consecutive Enter presses in an empty composer submit the first queued message.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: queueSubmitSettingsCodec,
          strictCodec: queueSubmitSettingsCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: queueSubmitResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/deleteMessage`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'deleteMessage',
        description: 'Delete a transcript reply (its turn\'s assistant/tool output) or a user message\'s whole turn from the model-visible surface without starting a turn or changing the queue.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: messageDeleteRequestCodec,
          strictCodec: messageDeleteRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: messageDeleteResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/resendMessage`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'resendMessage',
        description: 'Resend an edited submitted user message: clear all later turns in this session, or fork a new session from before this turn and send there.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: messageResendRequestCodec,
          strictCodec: messageResendRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: messageResendResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getRemoteDeployment`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getRemoteDeployment',
        description: 'Read the saved MMDB Remote server settings and the latest deployment status.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: remoteDeploymentResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setRemoteDeploymentConfig`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setRemoteDeploymentConfig',
        description: 'Persist the MMDB Remote server information.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteDeploymentConfigCodec,
          strictCodec: remoteDeploymentConfigCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: remoteDeploymentResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/deployRemoteDeployment`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'deployRemoteDeployment',
        description: 'One-click deploy or update the MMDB Remote download site and APK.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: remoteDeploymentResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getRemoteCenter`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getRemoteCenter',
        description: 'Read this DSH host MMDB Remote center configuration, host id and connection status.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: remoteCenterResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setRemoteCenterConfig`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setRemoteCenterConfig',
        description: 'Persist the MMDB Remote center URL, shared code and host name, then join that center.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteCenterConfigCodec,
          strictCodec: remoteCenterConfigCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: remoteCenterResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/getRemoteCenterHosts`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getRemoteCenterHosts',
        description: 'List all DSH hosts registered at the MMDB Remote center with their online state.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: remoteCenterHostsResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/remoteCenterListSessions`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'remoteCenterListSessions',
        description: 'Ask one connected DSH host for its session list through the MMDB Remote center.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteCenterSessionsCodec,
          strictCodec: remoteCenterSessionsCodec,
        }],
        result: remoteCenterResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/remoteCenterReadSession`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'remoteCenterReadSession',
        description: 'Read a read-only transcript page from one session on a connected DSH host through the MMDB Remote center.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteCenterHistoryCodec,
          strictCodec: remoteCenterHistoryCodec,
        }],
        result: remoteCenterResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/remoteCenterSendPrompt`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'remoteCenterSendPrompt',
        description: 'Send a prompt into one session of another DSH host through the MMDB Remote center.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteCenterPromptCodec,
          strictCodec: remoteCenterPromptCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: remoteCenterResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/remoteCenterCancelSession`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'remoteCenterCancelSession',
        description: 'Cancel the active turn of one session on another DSH host through the MMDB Remote center.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: remoteCenterCancelCodec,
          strictCodec: remoteCenterCancelCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: remoteCenterResultCodec,
      }],
    }

    function iconProps(size, viewBox) {
      return { width: size, height: size, viewBox, fill: 'none', stroke: 'currentColor', strokeWidth: 1, 'aria-hidden': true, focusable: false }
    }

    function iconPath(d, extra) {
      return h('path', { d, vectorEffect: 'non-scaling-stroke', ...extra })
    }

    function QueueIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        iconPath('M5 6.75H11'),
        iconPath('M5 9H8'),
        iconPath('M2.37067 11.2497C1.5872 9.89252 1.32042 8.29798 1.61945 6.7597C1.91847 5.22141 2.76317 3.84293 3.99801 2.87809C5.23285 1.91325 6.7747 1.427 8.33964 1.50888C9.90458 1.59076 11.3873 2.23526 12.5147 3.32369C13.6422 4.41232 14.3384 5.8717 14.4751 7.43304C14.6118 8.99438 14.1797 10.5525 13.2585 11.8205C12.3372 13.0885 10.9889 13.9809 9.4617 14.3334C8.18666 14.6277 6.8587 14.529 5.64964 14.0601C5.17095 13.8745 4.76937 13.4929 4.26509 13.3963C3.67389 13.2832 2.95232 13.5595 2.0377 14.3334'),
      )
    }

    function ChevronIcon({ up = false, size = 14 }) {
      const d = up
        ? 'M12 10L8.70711 6.70711C8.31658 6.31658 7.68342 6.31658 7.29289 6.70711L4 10'
        : 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6'
      return h('svg', iconProps(size, '1 1 14 14'), iconPath(d))
    }

    function EditIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        iconPath('M8.85596 2.19971H4.19971C3.09514 2.19971 2.19971 3.09514 2.19971 4.19971V11.8003C2.19971 12.9049 3.09514 13.8003 4.19971 13.8003H11.8003C12.9049 13.8003 13.8003 12.9049 13.8003 11.8003V7.89893'),
        iconPath('M7.7849 8.23878L13.888 2.13574'),
      )
    }

    function TrashIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        iconPath('M1.28149 3.88831H14.7187'),
        iconPath('M5.41602 3.88833V2.47962C5.41602 2.29282 5.52492 2.11366 5.71876 1.98157C5.9126 1.84948 6.17551 1.77527 6.44964 1.77527H9.55053C9.82466 1.77527 10.0876 1.84948 10.2814 1.98157C10.4753 2.11366 10.5842 2.29282 10.5842 2.47962V3.88833'),
        iconPath('M2.57349 3.88831L3.19366 13.2943C3.21937 13.5502 3.33952 13.7872 3.53065 13.9593C3.72178 14.1313 3.97016 14.2259 4.22729 14.2246H11.7728C12.0299 14.2259 12.2783 14.1313 12.4694 13.9593C12.6605 13.7872 12.7807 13.5502 12.8064 13.2943L13.4266 3.88831'),
        iconPath('M6.44946 6.98926V11.1238'),
        iconPath('M9.55054 6.98926V11.1238'),
      )
    }

    function SendIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        iconPath('M6.97211 1.94476C7.55785 1.35914 8.50767 1.35919 9.09343 1.94476L13.921 6.77228L13.2138 7.47939L8.38632 2.65187C8.19108 2.45682 7.87443 2.45677 7.67922 2.65187L2.74397 7.58711L2.03687 6.88L6.97211 1.94476Z', { fill: 'currentColor', stroke: 'none' }),
        iconPath('M7.97571 14.5732L8.02421 2.34139'),
      )
    }

    function CloseIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'), iconPath('M2.5 2.5L13.5 13.5'), iconPath('M13.5 2.5L2.5 13.5'))
    }

    function GripIcon({ size = 14 }) {
      const dots = [[5.5, 3.5], [10.5, 3.5], [5.5, 8], [10.5, 8], [5.5, 12.5], [10.5, 12.5]]
      return h('svg', iconProps(size, '0 0 16 16'), ...dots.map(([cx, cy], index) =>
        h('circle', { key: String(index), cx, cy, r: 1.25, fill: 'currentColor', stroke: 'none' }),
      ))
    }

    function SparkleIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'), iconPath('M8 1.5L9.6 6.4L14.5 8L9.6 9.6L8 14.5L6.4 9.6L1.5 8L6.4 6.4Z'))
    }

    function SearchIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        h('circle', { cx: 7, cy: 7, r: 4.5, vectorEffect: 'non-scaling-stroke' }),
        iconPath('M10.4 10.4L14 14'),
      )
    }

    function FileIcon({ size = 16 }) {
      return h('svg', iconProps(size, '0 0 16 16'),
        iconPath('M4 1.75H8.9L12 4.85V14.25H4Z'),
        iconPath('M8.9 1.75V4.85H12'),
        iconPath('M6 8H10'),
        iconPath('M6 10.75H10'),
      )
    }

    function fileSizeText(bytes) {
      if (bytes < 1024) return `${bytes}B`
      const kb = bytes / 1024
      if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)}KB`
      const mb = kb / 1024
      if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}MB`
      const gb = mb / 1024
      return `${gb < 10 ? gb.toFixed(1) : Math.round(gb)}GB`
    }

    function extractText(content) {
      return content.filter(block => block.type === 'text').map(block => block.text).join('')
    }

    function decodeBase64Bytes(value) {
      const binary = globalThis.atob(value)
      const bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
      return bytes
    }

    function canEditQueueInComposer(content) {
      return Array.isArray(content) && content.length > 0 && content.every(block => block !== null && typeof block === 'object' && (
        block.type === 'text'
        || ((block.type === 'image' || block.type === 'file') && block.attachment !== undefined)
      ))
    }

    // Editing puts the message's content in the composer but leaves the original row in
    // next-turn as a placeholder, so queue length and order stay in sync with the Host.
    // When the edited submission arrives at the tail, replace that placeholder in place.
    const pendingQueueEditReturns = new Map()

    function queueRowRpcId(row) {
      const source = row?.source
      return source?.kind === 'user' && typeof source.rpcId === 'string' && source.rpcId !== '' ? source.rpcId : null
    }

    // One step of the edit-return state machine. It keeps the Host queue and the
    // visible placeholder authoritative while the composer is being edited:
    //   wait   -> the placeholder stays; the edited submission is not identifiable yet
    //   return -> remove the placeholder and move the new row to its current index
    //   finish -> the submission already went to next-step / a new turn (or was claimed)
    //   cancel -> the placeholder itself was claimed, steered or removed while editing
    function queueEditReturnStep(slot, queue, pendingSubmissions, now = Date.now()) {
      if (slot.requestId === null) {
        const candidate = pendingSubmissions.find(submission => (
          submission.time >= slot.createdAt && !slot.baselinePendingIds.includes(submission.requestId)
        ))
        if (candidate !== undefined) {
          slot.requestId = candidate.requestId
          slot.placement = candidate.placement
        }
      }
      const placeholderIndex = queue.findIndex(row => row.id === slot.originalId)
      let target
      if (slot.requestId !== null) {
        target = queue.find(row => queueRowRpcId(row) === slot.requestId)
      } else {
        // DSH may retire a queued submission echo before this component observes
        // it. A brand-new rpcId in next-turn is that same edited submission.
        target = queue.find(row => {
          const rpcId = queueRowRpcId(row)
          return rpcId !== null && !slot.baselineRpcIds.includes(rpcId)
        })
        if (target !== undefined) {
          slot.requestId = queueRowRpcId(target)
          slot.placement = 'queued'
        }
      }
      if (slot.requestId === null) return placeholderIndex < 0 ? { kind: 'cancel' } : { kind: 'wait' }
      if (target === undefined) {
        if (slot.placement !== null && slot.placement !== 'queued') {
          // A new turn or steer has no next-turn row. Give an aborted-turn steer a
          // brief chance to land in next-turn, then release the placeholder so it
          // cannot be claimed as a second copy later.
          if (slot.missingSince === undefined) slot.missingSince = now
          if (now - slot.missingSince < 200) return { kind: 'wait' }
          return { kind: 'finish', removePlaceholder: placeholderIndex >= 0 }
        }
        if (pendingSubmissions.some(submission => submission.requestId === slot.requestId)) return { kind: 'wait' }
        if (slot.missingSince === undefined) slot.missingSince = now
        if (now - slot.missingSince < 1200) return { kind: 'wait' }
        return { kind: 'finish', removePlaceholder: placeholderIndex >= 0 }
      }
      if (placeholderIndex < 0) return { kind: 'finish', removePlaceholder: false }
      const remaining = queue.filter(row => row.id !== slot.originalId)
      const desiredIndex = Math.max(0, Math.min(placeholderIndex, remaining.length - 1))
      const currentIndex = remaining.findIndex(row => row.id === target.id)
      return {
        kind: 'return',
        originalId: slot.originalId,
        targetId: target.id,
        desiredIndex,
        currentIndex,
        total: remaining.length,
      }
    }

    const DOUBLE_ENTER_WINDOW_MS = 600

    // Stateful recognizer for two consecutive plain Enter presses. Repeats
    // from a held key, IME confirmation, and modified Enter never advance it.
    function createDoubleEnterGate(windowMs = DOUBLE_ENTER_WINDOW_MS, now = () => Date.now()) {
      let lastEnter = null
      return {
        reset() { lastEnter = null },
        keyDown(event) {
          if (event.key !== 'Enter') {
            lastEnter = null
            return false
          }
          if (event.repeat === true) return false
          if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey
            || event.isComposing || event.keyCode === 229) {
            lastEnter = null
            return false
          }
          const timestamp = now()
          if (lastEnter !== null && timestamp >= lastEnter && timestamp - lastEnter <= windowMs) {
            lastEnter = null
            return true
          }
          lastEnter = timestamp
          return false
        },
      }
    }

    function queueAttachments(content) {
      const attachments = []
      for (const block of content) {
        if (block.type === 'image' && block.attachment !== undefined) attachments.push({ type: 'image', attachment: block.attachment })
        if (block.type === 'file' && block.attachment !== undefined) attachments.push({ type: 'file', attachment: block.attachment })
      }
      return attachments
    }

    function QueueFile({ attachment, label }) {
      return h('span', { className: css.file, 'aria-label': label, title: attachment.name },
        h('span', { className: css.fileIcon, 'aria-hidden': true }, h(FileIcon)),
        h('span', { className: css.fileName }, attachment.name),
        h('span', { className: css.fileSize }, fileSizeText(attachment.bytes)),
      )
    }

    function QueuePreviewImage({ src, label, t }) {
      const [open, setOpen] = useState(false)
      const close = useCallback(() => { setOpen(false) }, [])
      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: css.thumbButton,
          'aria-label': t('queue.image.open'),
          'aria-haspopup': 'dialog',
          title: t('queue.image.open'),
          onClick: () => { setOpen(true) },
        }, h('img', { className: css.thumb, src, alt: label })),
        open && h(ImageLightbox, {
          src,
          alt: label,
          labels: { dialog: t('queue.image.dialog'), close: t('queue.image.close') },
          onClose: close,
        }),
      )
    }

    function QueueThumb({ attachment, loadImage, label, t }) {
      const [url, setUrl] = useState(null)
      useEffect(() => {
        let alive = true
        loadImage(attachment).then(
          (resolved) => { if (alive) setUrl(resolved) },
          (error) => { console.warn('dsh-queue-reorder: queued image failed to load', error) },
        )
        return () => { alive = false }
      }, [attachment, loadImage])
      return url === null
        ? h('span', { className: css.thumb, 'aria-hidden': true })
        : h(QueuePreviewImage, { src: url, label, t })
    }

    function QueueReorderDock({
      sessionId, input: composer, submitFirstQueueItem, isSubmitFirstEnabled, useSession, useProjection, updateQueue, notify, loadImage, appendToDraft, addAttachmentsToDraft, focusComposer, prepareQueueDraft, moveQueueItem, steerQueueItem, renderFactorySlot, t,
    }) {
      const inbox = useProjection('inbox')
      const pendingSubmissions = useSession(s => s.pendingSubmissions)
      const queue = useMemo(() => {
        const rows = inbox?.['next-turn'] ?? EMPTY_QUEUE
        const inChat = new Set(pendingSubmissions.filter(item => item.placement === 'transcript').map(item => item.requestId))
        return inChat.size === 0 ? rows : rows.filter(({ source }) => (
          source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId)
        ))
      }, [inbox, pendingSubmissions])
      const pendingQueue = useMemo(() => {
        const admitted = new Set(queue.flatMap(({ source }) => (
          source.kind === 'user' && 'rpcId' in source ? [source.rpcId] : []
        )))
        return pendingSubmissions.filter(submission => (
          submission.placement === 'queued' && !admitted.has(submission.requestId)
        ))
      }, [pendingSubmissions, queue])
      const rowCount = queue.length + pendingQueue.length
      const running = useSession(s => s.running)
      const queueMutable = useSession(s => s.subagent === null || s.subagent.address.mode === 'continuable')
      const [busy, setBusy] = useState(null)
      const [collapsed, setCollapsed] = useState(true)
      const [drag, setDrag] = useState(null)
      const [editReturnNonce, setEditReturnNonce] = useState(0)
      const [moving, setMoving] = useState(null)
      const [optimistic, setOptimistic] = useState(null)
      const [announcement, setAnnouncement] = useState('')
      const [submittingFirst, setSubmittingFirst] = useState(false)
      const [enterGate] = useState(() => createDoubleEnterGate())
      const dragOrigin = useRef(null)
      const dragButtonRef = useRef(null)
      const listRef = useRef(null)
      const flipPrevRects = useRef(new Map())
      const flipAnimations = useRef(new Map())
      const optimisticTimer = useRef(null)
      const submittingFirstRef = useRef(false)
      const queueSubmit = useRef({ canSubmitFirst: false, run: () => {} })
      const listId = useId()
      const composerDraft = composer?.draft ?? ''
      const composerAttachmentCount = composer?.attachmentIds?.length ?? 0
      const composerPhase = composer?.phase ?? 'plain'
      const activeEditSlot = pendingQueueEditReturns.get(sessionId)
      const editingId = activeEditSlot !== undefined && activeEditSlot.requestId === null
        ? activeEditSlot.originalId
        : null
      const canSubmitFirst = queueMutable && queue.length > 0 && composer !== undefined
        && composerPhase === 'plain' && composerDraft.trim() === '' && composerAttachmentCount === 0
        && busy === null && moving === null && drag === null && !submittingFirst && editingId === null

      useEffect(() => {
        if (rowCount === 0 && !collapsed) setCollapsed(true)
      }, [collapsed, rowCount])

      useEffect(() => {
        if (drag !== null && !queue.some(row => row.id === drag.itemId)) {
          dragOrigin.current = null
          dragButtonRef.current = null
          setDrag(null)
        }
      }, [drag, queue])

      useEffect(() => {
        if (optimistic === null) return
        const position = queue.findIndex(row => row.id === optimistic.itemId)
        if (position === -1 || position === optimistic.targetIndex) {
          setOptimistic(null)
        }
      }, [queue, optimistic])

      useEffect(() => () => {
        if (optimisticTimer.current !== null) clearTimeout(optimisticTimer.current)
      }, [])

      useEffect(() => {
        enterGate.reset()
      }, [enterGate, queueMutable, queue.length, queue[0]?.id, composerPhase, composerDraft, composerAttachmentCount, busy, moving, drag, submittingFirst])

      const displayQueue = useMemo(() => {
        const move = drag ?? optimistic
        if (move === null) return queue
        const fromIndex = queue.findIndex(row => row.id === move.itemId)
        if (fromIndex < 0) return queue
        const targetIndex = Math.max(0, Math.min(queue.length - 1, move.targetIndex))
        if (fromIndex === targetIndex) return queue
        const next = queue.slice()
        const [moved] = next.splice(fromIndex, 1)
        next.splice(targetIndex, 0, moved)
        return next
      }, [queue, drag, optimistic])

      const requestMove = useCallback(async (itemId, targetIndex, successText) => {
        const fromIndex = queue.findIndex(row => row.id === itemId)
        if (fromIndex < 0 || fromIndex === targetIndex || targetIndex < 0 || targetIndex >= queue.length) return
        setMoving(itemId)
        setOptimistic({ itemId, targetIndex })
        if (optimisticTimer.current !== null) {
          clearTimeout(optimisticTimer.current)
          optimisticTimer.current = null
        }
        try {
          await moveQueueItem(itemId, targetIndex)
          setAnnouncement(successText ?? t('queue.moved', { position: targetIndex + 1, total: queue.length }))
          optimisticTimer.current = setTimeout(() => {
            optimisticTimer.current = null
            setOptimistic(current => current !== null && current.itemId === itemId && current.targetIndex === targetIndex ? null : current)
          }, 2000)
        } catch (error) {
          console.warn('dsh-queue-reorder: move failed', error)
          setOptimistic(current => current !== null && current.itemId === itemId ? null : current)
          notify('error', t('queue.reorderFailed'))
        } finally {
          setMoving(current => current === itemId ? null : current)
        }
      }, [moveQueueItem, notify, queue, t])

      // Editing leaves the original row in next-turn as a placeholder and appends the
      // content to the composer. Once the edited submission is accepted, replace that
      // placeholder with the new row at the placeholder's *current* queue position.
      useEffect(() => {
        const slot = pendingQueueEditReturns.get(sessionId)
        if (slot === undefined) return undefined
        const step = queueEditReturnStep(slot, queue, pendingSubmissions)
        if (step.kind === 'wait') {
          if (slot.requestId === null) return undefined
          const timer = setTimeout(() => setEditReturnNonce(value => value + 1), 400)
          return () => clearTimeout(timer)
        }
        pendingQueueEditReturns.delete(sessionId)
        setEditReturnNonce(value => value + 1)
        if (step.kind === 'cancel') return undefined
        if (step.kind === 'finish') {
          if (step.removePlaceholder) {
            void updateQueue(step.originalId, { kind: 'remove' }).catch((error) => {
              console.warn('dsh-queue-reorder: edit placeholder was already gone', error)
            })
          }
          return undefined
        }
        const message = t('queue.editReturned', { position: step.desiredIndex + 1, total: step.total })
        void (async () => {
          try {
            await updateQueue(step.originalId, { kind: 'remove' })
          } catch (error) {
            // The placeholder may have been claimed between the plan and this call.
            console.warn('dsh-queue-reorder: edit placeholder was already gone', error)
          }
          try {
            if (step.currentIndex !== step.desiredIndex) await moveQueueItem(step.targetId, step.desiredIndex)
            setAnnouncement(message)
          } catch (error) {
            console.warn('dsh-queue-reorder: could not return the edited message to its queue slot', error)
          }
        })()
        return undefined
      }, [editReturnNonce, pendingSubmissions, queue, moveQueueItem, updateQueue, sessionId, t])

      // If the user clears the composer instead of submitting the restored message, forget the
      // saved slot so a later unrelated message is not moved into it. `armed` waits until we have
      // actually seen the restored text or attachments, so the not-yet-updated empty composer on
      // the render that records the slot cannot count as a cancellation.
      useEffect(() => {
        const slot = pendingQueueEditReturns.get(sessionId)
        if (slot === undefined || slot.requestId !== null) return
        if (slot.armed !== true) {
          if (composerDraft !== '' || composerAttachmentCount > 0) slot.armed = true
          return
        }
        if (composerPhase === 'plain' && composerDraft.trim() === '' && composerAttachmentCount === 0) {
          pendingQueueEditReturns.delete(sessionId)
          setEditReturnNonce(value => value + 1)
        }
      }, [composerAttachmentCount, composerDraft, composerPhase, editReturnNonce, sessionId])

      const applyAction = useCallback(async (itemId, action, failure, succeeded) => {
        setBusy(itemId)
        try {
          await updateQueue(itemId, action)
          succeeded?.()
        } catch (error) {
          console.warn('dsh-queue-reorder: queue action failed', error)
          notify('error', failure)
        } finally {
          setBusy(current => current === itemId ? null : current)
        }
      }, [notify, updateQueue])

      const moveToComposer = useCallback(async (row) => {
        if (composer === undefined) return
        if (pendingQueueEditReturns.has(sessionId)) return
        if (composer.phase !== 'plain' && composer.phase !== 'claimed') {
          notify('error', t('queue.edit.composerBusy'))
          return
        }
        setBusy(row.id)
        let prepared = null
        let attached = false
        try {
          prepared = await prepareQueueDraft(row.content)
          if (prepared.ids.length > 0) {
            if (!addAttachmentsToDraft(prepared.ids)) throw new Error('the composer refused the restored attachments')
            attached = true
          }
          if (prepared.text !== '' && !appendToDraft(prepared.text)) {
            throw new Error('the composer refused the restored text')
          }
          // The row stays in next-turn as a placeholder. Submit the edited text as a
          // normal message; the effect below replaces this placeholder with it.
          pendingQueueEditReturns.set(sessionId, {
            originalId: row.id,
            baselinePendingIds: pendingSubmissions.map(submission => submission.requestId),
            baselineRpcIds: queue.map(queueRowRpcId).filter(rpcId => rpcId !== null),
            requestId: null,
            placement: null,
            missingSince: undefined,
            armed: false,
            createdAt: Date.now(),
          })
          setEditReturnNonce(value => value + 1)
          focusComposer()
          setAnnouncement(t('queue.edit.composerDone'))
        } catch (error) {
          console.warn('dsh-queue-reorder: moving queued message to composer failed', error)
          notify('error', t('queue.edit.composerFailed'))
          if (prepared !== null && !attached) prepared.release()
        } finally {
          setBusy(current => current === row.id ? null : current)
        }
      }, [addAttachmentsToDraft, appendToDraft, composer, focusComposer, notify, pendingSubmissions, prepareQueueDraft, queue, sessionId, t])

      const steerItem = useCallback(async (itemId) => {
        setBusy(itemId)
        try {
          await steerQueueItem(itemId)
        } catch (error) {
          console.warn('dsh-queue-reorder: queue steer failed', error)
          notify('error', t('queue.steerFailed'))
        } finally {
          setBusy(current => current === itemId ? null : current)
        }
      }, [notify, steerQueueItem, t])

      const submitFirst = useCallback(async () => {
        if (submittingFirstRef.current) return
        submittingFirstRef.current = true
        setSubmittingFirst(true)
        try {
          await submitFirstQueueItem()
          setAnnouncement(t('queue.submittedFirst'))
        } catch (error) {
          console.warn('dsh-queue-reorder: submit first queue item failed', error)
          notify('error', t('queue.submitFirstFailed'))
        } finally {
          submittingFirstRef.current = false
          setSubmittingFirst(false)
        }
      }, [notify, submitFirstQueueItem, t])

      const submitEnabled = () => isSubmitFirstEnabled === undefined || isSubmitFirstEnabled()
      queueSubmit.current = { canSubmitFirst, enabled: submitEnabled, run: () => { void submitFirst() } }

      useEffect(() => {
        const onKeyDown = (event) => {
          const target = event.target
          if (!(target instanceof Element) || target.closest('[data-composer-input]') === null) {
            enterGate.reset()
            return
          }
          const latest = queueSubmit.current
          if (!latest.enabled() || !latest.canSubmitFirst) {
            enterGate.reset()
            return
          }
          const card = target.closest('[data-composer-card]')
          if (card === null || card.querySelector('button[aria-haspopup="listbox"][aria-expanded="true"]') !== null) {
            enterGate.reset()
            return
          }
          if (!enterGate.keyDown(event)) return
          event.preventDefault()
          event.stopPropagation()
          latest.run()
        }
        const reset = () => { enterGate.reset() }
        window.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('pointerdown', reset, true)
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('pointerdown', reset, true)
          enterGate.reset()
        }
      }, [enterGate])

      const draggingItemId = drag === null ? null : drag.itemId
      useEffect(() => {
        if (draggingItemId === null) return undefined
        const onPointerMove = (event) => {
          const origin = dragOrigin.current
          if (origin === null || origin.pointerId !== event.pointerId || origin.itemId !== draggingItemId) return
          // React may move the dragged row in the DOM when the preview order changes,
          // which makes Chromium drop pointer capture. Re-acquire it when possible,
          // and keep handling movement on window so the drag never depends on capture.
          const button = dragButtonRef.current
          if (button !== null && typeof button.setPointerCapture === 'function'
            && typeof button.hasPointerCapture === 'function' && !button.hasPointerCapture(event.pointerId)) {
            try { button.setPointerCapture(event.pointerId) } catch { /* capture only improves dragging outside the window */ }
          }
          const list = listRef.current
          if (list === null) return
          const listRect = list.getBoundingClientRect()
          if (event.clientY < listRect.top + 18) list.scrollTop = Math.max(0, list.scrollTop - 12)
          else if (event.clientY > listRect.bottom - 18) list.scrollTop += 12
          const rows = list.querySelectorAll('[data-queue-row]')
          let targetIndex = 0
          for (const element of rows) {
            if (element.getAttribute('data-queue-row') === origin.itemId) continue
            const rect = element.getBoundingClientRect()
            if (event.clientY > rect.top + rect.height / 2) targetIndex += 1
          }
          targetIndex = Math.max(0, Math.min(rows.length - 1, targetIndex))
          origin.targetIndex = targetIndex
          setDrag(current => current === null || current.itemId !== origin.itemId || current.targetIndex === targetIndex
            ? current
            : { itemId: origin.itemId, targetIndex })
        }
        const finish = (event, cancelled) => {
          const origin = dragOrigin.current
          if (origin === null || event.pointerId !== origin.pointerId || origin.itemId !== draggingItemId) return
          dragOrigin.current = null
          dragButtonRef.current = null
          const targetIndex = origin.targetIndex
          setDrag(null)
          if (cancelled) return
          const originalIndex = queue.findIndex(row => row.id === origin.itemId)
          if (originalIndex >= 0 && originalIndex !== targetIndex) void requestMove(origin.itemId, targetIndex)
        }
        const onPointerUp = event => finish(event, false)
        const onPointerCancel = event => finish(event, true)
        const onBlur = () => {
          if (dragOrigin.current === null) return
          dragOrigin.current = null
          dragButtonRef.current = null
          setDrag(null)
        }
        window.addEventListener('pointermove', onPointerMove, true)
        window.addEventListener('pointerup', onPointerUp, true)
        window.addEventListener('pointercancel', onPointerCancel, true)
        window.addEventListener('blur', onBlur)
        return () => {
          window.removeEventListener('pointermove', onPointerMove, true)
          window.removeEventListener('pointerup', onPointerUp, true)
          window.removeEventListener('pointercancel', onPointerCancel, true)
          window.removeEventListener('blur', onBlur)
        }
      }, [draggingItemId, queue, requestMove])

      // FLIP: the moved row jumps to its new slot, while rows that had to shift out of the
      // way slide there from their previous position. This also covers optimistic keyboard moves.
      useLayoutEffect(() => {
        const list = listRef.current
        if (list === null) return
        const nodes = list.querySelectorAll('li[data-flip-key]')
        const next = new Map()
        const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const dragging = drag === null ? null : `row:${drag.itemId}`
        const active = drag !== null || optimistic !== null
        for (const node of nodes) {
          const key = node.getAttribute('data-flip-key')
          if (key === null) continue
          const previousAnimation = flipAnimations.current.get(node)
          if (previousAnimation !== undefined) {
            try { previousAnimation.cancel() } catch { /* the animation may already have finished */ }
            flipAnimations.current.delete(node)
          }
          const rect = node.getBoundingClientRect()
          next.set(key, rect.top)
          if (!active || reduceMotion || key === dragging || typeof node.animate !== 'function') continue
          const previousTop = flipPrevRects.current.get(key)
          if (typeof previousTop !== 'number') continue
          const delta = previousTop - rect.top
          if (Math.abs(delta) < 0.5) continue
          const animation = node.animate([
            { transform: `translateY(${delta}px)` },
            { transform: 'translateY(0)' },
          ], { duration: 160, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
          flipAnimations.current.set(node, animation)
          if (typeof animation.addEventListener === 'function') {
            animation.addEventListener('finish', () => {
              if (flipAnimations.current.get(node) === animation) flipAnimations.current.delete(node)
            })
          }
        }
        flipPrevRects.current = next
      }, [displayQueue, drag, optimistic])

      if (rowCount === 0) return null

      const interactionActive = queueMutable && (busy !== null || moving !== null || drag !== null)
      const expanded = !collapsed || interactionActive
      const listVisible = rowCount === 1 || expanded
      const orderingBusy = moving !== null || optimistic !== null
      const showHandles = queueMutable && queue.length > 1

      const startPointerDrag = (event, row, index) => {
        if (event.button !== 0 || busy !== null || orderingBusy || drag !== null) return
        const button = event.currentTarget
        button.focus({ preventScroll: true })
        try {
          button.setPointerCapture(event.pointerId)
        } catch (error) {
          console.warn('dsh-queue-reorder: pointer capture unavailable', error)
        }
        dragOrigin.current = { itemId: row.id, pointerId: event.pointerId, targetIndex: index }
        dragButtonRef.current = button
        setDrag({ itemId: row.id, targetIndex: index })
        event.preventDefault()
      }

      const handleKeyDown = (event, row, index) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        if (busy !== null || orderingBusy || drag !== null) return
        event.preventDefault()
        const targetIndex = index + (event.key === 'ArrowUp' ? -1 : 1)
        if (targetIndex < 0 || targetIndex >= queue.length) return
        void requestMove(row.id, targetIndex)
      }

      const renderAttachments = (attachments, includeImagePreview) => h('span', { className: css.attachments },
        ...attachments.map((item, index) => {
          const attachment = includeImagePreview ? item.value : item.attachment
          return item.type === 'image'
            ? (includeImagePreview
              ? h(QueuePreviewImage, { key: `pending:${index}`, src: attachment.previewUrl, label: t('queue.image'), t })
              : h(QueueThumb, { key: `${attachment.attachmentId}:${index}`, attachment, loadImage, label: t('queue.image'), t }))
            : h(QueueFile, {
              key: `${attachment.attachmentId}:${attachment.name}:${index}`,
              attachment,
              label: t('queue.file', { name: attachment.name }),
            })
        }),
      )

      const renderDisabledActions = () => queueMutable && h('div', { className: css.actions },
        h('button', { type: 'button', className: css.action, 'aria-label': t('queue.edit'), title: t('queue.sending'), disabled: true }, h(EditIcon)),
        h('button', { type: 'button', className: css.action, 'aria-label': t('queue.remove'), title: t('queue.sending'), disabled: true }, h(TrashIcon)),
        h('button', { type: 'button', className: css.action, 'aria-label': t('queue.steer'), title: t('queue.sending'), disabled: true }, h(SendIcon)),
      )

      const rows = displayQueue.map((row, displayIndex) => {
        const attachments = queueAttachments(row.content)
        const editInComposer = canEditQueueInComposer(row.content)
        const isEditing = row.id === editingId
        const steerHint = running ? undefined : t('queue.steer.unavailable')
        const showHandle = showHandles
        const isDragging = drag !== null && drag.itemId === row.id
        const className = [css.row, showHandle ? css.rowWithHandle : '', isDragging ? css.rowDragging : '', isEditing ? css.rowEditing : ''].filter(Boolean).join(' ')
        return h('li', {
          key: row.id,
          className,
          'data-queue-row': row.id,
          'data-queue-edit-placeholder': isEditing ? '' : undefined,
          'data-queue-index': String(displayIndex),
          'data-flip-key': `row:${row.id}`,
        },
          showHandle && h('button', {
            type: 'button',
            className: css.handle,
            'aria-label': t('queue.dragHandle', { position: displayIndex + 1, total: displayQueue.length }),
            'aria-keyshortcuts': 'ArrowUp ArrowDown',
            title: t('queue.dragHint'),
            disabled: busy !== null || orderingBusy || (drag !== null && drag.itemId !== row.id),
            onPointerDown: event => startPointerDrag(event, row, displayIndex),
            onKeyDown: event => handleKeyDown(event, row, displayIndex),
          }, h(GripIcon)),
          rowCount === 1 && h('span', { className: css.lead, 'aria-hidden': true }, h(QueueIcon)),
          attachments.length > 0 ? renderAttachments(attachments, false) : null,
          h('span', { className: css.preview }, renderFactorySlot('conversation.user.text', {
            text: extractText(row.content),
            facts: QUEUE_TEXT_FACTS,
            interactive: false,
            ellipsis: true,
          })),
          queueMutable && h('div', { className: css.actions },
            isEditing && h('span', { className: css.status, role: 'status' }, t('queue.edit.placeholder')),
            h('button', {
              key: 'edit',
              type: 'button',
              className: css.action,
              'aria-label': t('queue.edit'),
              title: editInComposer ? t('queue.edit.composerHint') : t('queue.edit.unsupported'),
              disabled: busy !== null || moving !== null || drag !== null || !editInComposer || editingId !== null,
              onClick: () => { void moveToComposer(row) },
            }, h(EditIcon)),
            h('button', {
              key: 'remove',
              type: 'button',
              className: css.action,
              'aria-label': t('queue.remove'),
              title: t('queue.remove'),
              disabled: busy !== null || moving !== null || drag !== null || isEditing,
              onClick: () => { void applyAction(row.id, { kind: 'remove' }, t('queue.removeFailed')) },
            }, h(TrashIcon)),
            h('button', {
              key: 'steer',
              type: 'button',
              className: css.action,
              'aria-label': t('queue.steer'),
              title: steerHint ?? t('queue.steer'),
              disabled: busy !== null || moving !== null || drag !== null || !running || isEditing,
              onClick: () => { void steerItem(row.id) },
            }, h(SendIcon)),
          ),
        )
      })

      const pendingRows = pendingQueue.map(submission => h('li', {
        key: submission.requestId,
        className: `${css.row} ${css.pendingRow}`,
        'data-submission-echo': '',
      },
        rowCount === 1 && h('span', { className: css.lead, 'aria-hidden': true }, h(QueueIcon)),
        submission.attachments.length > 0 && renderAttachments(submission.attachments, true),
        h('span', { className: css.preview }, renderFactorySlot('conversation.user.text', {
          text: submission.text,
          facts: QUEUE_TEXT_FACTS,
          interactive: false,
          ellipsis: true,
        })),
        h('span', { className: css.status, role: 'status' }, t('queue.sending')),
        renderDisabledActions(),
      ))

      return h('div', { className: css.dock, 'data-queue-reorder-dock': '' },
        h('style', null, CSS),
        h('div', { className: css.panel },
          rowCount > 1 && h('button', {
            type: 'button',
            className: css.header,
            'aria-controls': listId,
            'aria-expanded': expanded,
            disabled: interactionActive,
            onClick: () => { setCollapsed(value => !value) },
          },
            h('span', { className: css.lead, 'aria-hidden': true }, h(QueueIcon)),
            h('span', { className: css.count }, t('queue.count', { n: rowCount })),
            !listVisible && pendingQueue.length > 0 && h('span', { className: css.status, role: 'status' }, t('queue.sending')),
            h('span', { className: css.chevron, 'aria-hidden': true }, h(ChevronIcon, { up: expanded })),
          ),
          h('ul', {
            id: listId,
            ref: listRef,
            className: `${css.list} ${drag !== null ? css.listDragging : ''}`,
            hidden: !listVisible,
          },
            listVisible && rows,
            listVisible && pendingRows,
          ),
        ),
        h('span', { className: css.srOnly, role: 'status', 'aria-live': 'polite' }, announcement),
      )
    }

    /** Esc belongs to an active IME composition until that composition is finished or cancelled. */
    function shouldCloseMacroOnEscape(event) {
      if (event === null || typeof event !== 'object' || event.key !== 'Escape') return false
      return event.isComposing !== true && event.keyCode !== 229
    }

    /** Match a typed macro name exactly; outer whitespace and an unfinished IME candidate are ignored. */
    function findMacroForDraft(macros, draft) {
      if (typeof draft !== 'string' || draft.trim() === '' || !Array.isArray(macros)) return undefined
      const typed = draft.trim()
      return macros.find(item => item !== null && typeof item === 'object'
        && typeof item.name === 'string' && item.name.trim() === typed
        && typeof item.text === 'string' && item.text.trim() !== '')
    }

    /** A plain, finished Enter press is the composer's normal send gesture (not Shift+Enter or Cmd/Ctrl+Enter). */
    function isMacroTriggerEnter(event) {
      if (event === null || typeof event !== 'object' || event.key !== 'Enter') return false
      if (event.repeat === true || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return false
      return event.isComposing !== true && event.keyCode !== 229
    }

    function MacroManager({ t, useDocumentPortal, listMacros, saveMacro, deleteMacro, sendText, notify, readInput, setDraft }) {
      const [open, setOpen] = useState(false)
      const [items, setItems] = useState([])
      const [loading, setLoading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [sendingId, setSendingId] = useState(null)
      const [error, setError] = useState('')
      const [form, setForm] = useState(EMPTY_MACRO_FORM)
      const triggerRef = useRef(null)
      const nameRef = useRef(null)
      const macrosRef = useRef(items)
      macrosRef.current = items
      const loadedOnceRef = useRef(false)
      const triggeringRef = useRef(false)
      const titleId = useId()
      const Portal = useDocumentPortal()

      const close = useCallback(() => {
        setOpen(false)
        setError('')
        setForm(EMPTY_MACRO_FORM)
        window.setTimeout(() => { if (triggerRef.current !== null) triggerRef.current.focus() }, 0)
      }, [])

      useEffect(() => {
        if (!open && loadedOnceRef.current) return undefined
        loadedOnceRef.current = true
        let alive = true
        if (open) {
          setLoading(true)
          setError('')
        }
        listMacros().then(
          (result) => { if (alive) setItems(Array.isArray(result) ? result : []) },
          (failure) => {
            if (!alive) return
            console.warn('dsh-queue-reorder: macro list failed', failure)
            if (open) setError(t('macro.listFailed'))
          },
        ).finally(() => { if (alive && open) setLoading(false) })
        return () => { alive = false }
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        const handleKey = (event) => {
          if (!shouldCloseMacroOnEscape(event)) return
          event.preventDefault()
          event.stopPropagation()
          close()
        }
        window.addEventListener('keydown', handleKey, true)
        return () => { window.removeEventListener('keydown', handleKey, true) }
      }, [open, close])

      const triggerMacro = useCallback(async (macro, originalDraft) => {
        if (triggeringRef.current) return
        triggeringRef.current = true
        try {
          setDraft('')
          await sendText(macro.text)
        } catch (failure) {
          console.warn('dsh-queue-reorder: macro trigger failed', failure)
          try {
            const current = readInput()
            if (current !== null && current !== undefined
              && (current.draft ?? '') === '' && (current.attachmentIds?.length ?? 0) === 0) {
              setDraft(originalDraft)
            }
          } catch (restoreFailure) {
            console.warn('dsh-queue-reorder: restoring the typed macro name failed', restoreFailure)
          }
          notify('error', t('macro.sendFailed'))
        } finally {
          triggeringRef.current = false
        }
      }, [notify, readInput, sendText, setDraft, t])

      // Typing a saved macro name in the composer and sending it (plain Enter or
      // the send button) expands that name into the macro's instruction text.
      useEffect(() => {
        const triggerForCurrentDraft = (event) => {
          const input = readInput()
          if (input === null || input === undefined || input.phase !== 'plain'
            || (input.attachmentIds?.length ?? 0) !== 0) return
          const macro = findMacroForDraft(macrosRef.current, input.draft)
          if (macro === undefined) return
          event.preventDefault()
          event.stopImmediatePropagation()
          void triggerMacro(macro, input.draft)
        }
        const onKeyDown = (event) => {
          if (!isMacroTriggerEnter(event)) return
          const target = event.target
          if (!(target instanceof Element) || target.closest('[data-composer-input]') === null) return
          const card = target.closest('[data-composer-card]')
          if (card === null || target.closest('[data-composer-composing]') !== null) return
          if (card.querySelector('button[aria-haspopup="listbox"][aria-expanded="true"]') !== null) return
          triggerForCurrentDraft(event)
        }
        const onClick = (event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          const button = target.closest('[data-composer-card] button[aria-busy]')
          if (button === null || button.disabled === true || button.getAttribute('aria-busy') === 'true') return
          triggerForCurrentDraft(event)
        }
        window.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('click', onClick, true)
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('click', onClick, true)
        }
      }, [readInput, triggerMacro])

      const openDialog = () => {
        setForm(EMPTY_MACRO_FORM)
        setError('')
        setOpen(true)
      }

      const handleSave = async (event) => {
        event.preventDefault()
        if (busy || sendingId !== null) return
        if (form.name.trim() === '' || form.text.trim() === '') {
          setError(t('macro.required'))
          return
        }
        setBusy(true)
        setError('')
        try {
          const request = { name: form.name, text: form.text, ...(form.id === undefined ? {} : { id: form.id }) }
          const result = await saveMacro(request)
          setItems(Array.isArray(result?.items) ? result.items : [])
          setForm(EMPTY_MACRO_FORM)
        } catch (failure) {
          console.warn('dsh-queue-reorder: macro save failed', failure)
          setError(t('macro.saveFailed'))
        } finally {
          setBusy(false)
        }
      }

      const handleDelete = async (id) => {
        if (busy || sendingId !== null) return
        setBusy(true)
        setError('')
        try {
          const result = await deleteMacro(id)
          setItems(Array.isArray(result?.items) ? result.items : [])
          setForm(current => current.id === id ? EMPTY_MACRO_FORM : current)
        } catch (failure) {
          console.warn('dsh-queue-reorder: macro delete failed', failure)
          setError(t('macro.deleteFailed'))
        } finally {
          setBusy(false)
        }
      }

      const handleSend = async (item) => {
        if (busy || sendingId !== null) return
        setSendingId(item.id)
        setError('')
        try {
          await sendText(item.text)
          close()
        } catch (failure) {
          console.warn('dsh-queue-reorder: macro send failed', failure)
          setError(t('macro.sendFailed'))
          notify('error', t('macro.sendFailed'))
        } finally {
          setSendingId(null)
        }
      }

      const handleEdit = (item) => {
        setError('')
        setForm({ id: item.id, name: item.name, text: item.text })
        window.setTimeout(() => {
          if (nameRef.current !== null) {
            nameRef.current.focus()
            nameRef.current.scrollIntoView({ block: 'nearest' })
          }
        }, 0)
      }

      const disabled = busy || sendingId !== null
      const dialog = open && h(Portal, null,
        h('div', {
          className: mc.backdrop,
          onMouseDown: (event) => { if (event.target === event.currentTarget) close() },
        },
          h('div', {
            className: mc.dialog,
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': titleId,
            onMouseDown: event => event.stopPropagation(),
          },
            h('div', { className: mc.header },
              h('h2', { id: titleId, className: mc.title }, t('macro.title')),
              h('button', {
                type: 'button',
                className: mc.close,
                'aria-label': t('macro.close'),
                title: t('macro.close'),
                onClick: close,
              }, h(CloseIcon)),
            ),
            h('div', { className: mc.body },
              loading
                ? h('p', { className: mc.empty }, t('macro.loading'))
                : h('div', { className: mc.list },
                  items.length === 0
                    ? h('p', { className: mc.empty }, t('macro.empty'))
                    : items.map(item => h('div', { key: item.id, className: mc.card },
                      h('div', { className: mc.cardHeader },
                        h('span', { className: mc.name }, item.name),
                      ),
                      h('p', { className: mc.text }, item.text),
                      h('div', { className: mc.cardActions },
                        h('button', {
                          type: 'button',
                          className: `${mc.button} ${mc.primary}`,
                          disabled,
                          onClick: () => { void handleSend(item) },
                        }, sendingId === item.id ? t('macro.sending') : t('macro.send')),
                        h('button', {
                          type: 'button',
                          className: mc.button,
                          disabled,
                          onClick: () => handleEdit(item),
                        }, t('macro.edit')),
                        h('button', {
                          type: 'button',
                          className: mc.button,
                          disabled,
                          onClick: () => { void handleDelete(item.id) },
                        }, t('macro.delete')),
                      ),
                    )),
                ),
              h('form', { className: mc.form, onSubmit: handleSave },
                h('label', { className: mc.label },
                  t('macro.name'),
                  h('input', {
                    ref: nameRef,
                    className: mc.input,
                    type: 'text',
                    value: form.name,
                    placeholder: t('macro.namePlaceholder'),
                    autoFocus: true,
                    disabled: busy,
                    onChange: (event) => {
                      const value = event.currentTarget.value
                      setForm(current => ({ ...current, name: value }))
                    },
                  }),
                ),
                h('label', { className: mc.label },
                  t('macro.text'),
                  h('textarea', {
                    className: mc.textarea,
                    rows: 4,
                    value: form.text,
                    placeholder: t('macro.textPlaceholder'),
                    disabled: busy,
                    onChange: (event) => {
                      const value = event.currentTarget.value
                      setForm(current => ({ ...current, text: value }))
                    },
                  }),
                ),
                error !== '' && h('p', { className: mc.error, role: 'alert' }, error),
                h('div', { className: mc.footer },
                  form.id !== undefined && h('button', {
                    type: 'button',
                    className: mc.button,
                    disabled,
                    onClick: () => setForm(EMPTY_MACRO_FORM),
                  }, t('macro.cancelEdit')),
                  h('button', {
                    type: 'submit',
                    className: `${mc.button} ${mc.primary}`,
                    disabled: disabled || form.name.trim() === '' || form.text.trim() === '',
                  }, busy ? t('macro.saving') : form.id !== undefined ? t('macro.update') : t('macro.save')),
                ),
              ),
            ),
          ),
        ),
      )

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: mc.trigger,
          'aria-label': t('macro.open'),
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          title: t('macro.open'),
          onClick: openDialog,
        }, h(SparkleIcon), h('span', null, t('macro.label'))),
        dialog,
      )
    }

    function chatNodeText(node) {
      const data = node === null || node === undefined ? undefined : node.data
      if (data === null || data === undefined) return ''
      if ((node.kind === 'user' || node.kind === 'steering') && Array.isArray(data.content)) {
        return extractText(data.content)
      }
      if (node.kind === 'assistant' && Array.isArray(data.blocks)) {
        return data.blocks
          .map(block => typeof block.text === 'string' ? block.text : '')
          .filter(Boolean)
          .join('\n')
      }
      return typeof data.text === 'string' ? data.text : ''
    }

    function snippetFor(text, tokens) {
      const flat = text.replace(/\s+/gu, ' ').trim()
      const lower = flat.toLowerCase()
      let position = -1
      for (const token of tokens) {
        const found = lower.indexOf(token)
        if (found >= 0 && (position < 0 || found < position)) position = found
      }
      if (position < 0) return flat.slice(0, 180)
      const start = Math.max(0, position - 56)
      const end = Math.min(flat.length, start + 180)
      return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`
    }

    function highlightedText(text, query) {
      const needle = query.trim().toLowerCase()
      if (needle === '') return text
      const lower = text.toLowerCase()
      const pieces = []
      let cursor = 0
      let index = lower.indexOf(needle)
      if (index < 0) return text
      while (index >= 0) {
        if (index > cursor) pieces.push(text.slice(cursor, index))
        pieces.push(h('mark', { key: `${index}:${pieces.length}`, className: sc.mark }, text.slice(index, index + needle.length)))
        cursor = index + needle.length
        index = lower.indexOf(needle, cursor)
      }
      if (cursor < text.length) pieces.push(text.slice(cursor))
      return pieces
    }

    function findSearchJumpKey(chat, seq) {
      if (chat === undefined || chat === null) return null
      let nearestVisible = null
      let nearestVisibleSeq = -1
      let nearest = null
      let nearestSeq = -1
      for (const key of chat.order) {
        const node = chat.nodes.get(key)
        if (node === undefined || node === null) continue
        if (node.anchorSeq === seq) return key
        if (node.anchorSeq <= seq && node.anchorSeq > nearestSeq) {
          nearest = key
          nearestSeq = node.anchorSeq
          if (node.visibility !== 'hidden') {
            nearestVisible = key
            nearestVisibleSeq = node.anchorSeq
          }
        } else if (node.anchorSeq <= seq && node.visibility !== 'hidden' && node.anchorSeq > nearestVisibleSeq) {
          nearestVisible = key
          nearestVisibleSeq = node.anchorSeq
        }
      }
      const turns = chat.timeline === undefined || chat.timeline === null ? [] : [...chat.timeline.turns.values()]
      for (const turn of turns) {
        for (const step of turn.steps) {
          const start = step.start === undefined ? undefined : step.start.seq
          const end = step.end === undefined ? undefined : step.end.seq
          if (start === undefined || end === undefined || seq < start || seq > end) continue
          let chosen = null
          let chosenSeq = -1
          let first = null
          for (const key of chat.locations.getStep(turn.turn, step.step)) {
            const node = chat.nodes.get(key)
            if (node === undefined || node === null || node.visibility === 'hidden') continue
            if (first === null) first = key
            if (node.anchorSeq <= seq && node.anchorSeq > chosenSeq) {
              chosen = key
              chosenSeq = node.anchorSeq
            }
          }
          if (chosen !== null) return chosen
          if (first !== null) return first
        }
      }
      return nearestVisible ?? nearest
    }

    function revealSearchJumpElement(element) {
      let current = element
      while (current !== null) {
        if (current.hasAttribute('hidden')) current.dispatchEvent(new Event('beforematch', { bubbles: true }))
        current = current.parentElement
      }
    }

    function scrollToChatNode(key) {
      let attempts = 0
      const locate = () => {
        const elements = [...document.querySelectorAll('[data-chat-node-key]')]
        const element = elements.find(candidate => candidate.getAttribute('data-chat-node-key') === key)
        if (element === undefined) {
          if (attempts < 5) {
            attempts += 1
            window.setTimeout(locate, 120)
          }
          return
        }
        revealSearchJumpElement(element)
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!element.isConnected) return
            element.scrollIntoView({ block: 'center', behavior: 'smooth' })
            element.setAttribute('data-queue-reorder-search-highlight', '')
            window.setTimeout(() => { element.removeAttribute('data-queue-reorder-search-highlight') }, 1800)
          })
        })
      }
      window.setTimeout(locate, 60)
    }

    function SearchPanel({
      sessionId, t, useDocumentPortal, useChat, useSessions, searchSessions: searchAllSessions, openSession, loadThrough, shortcutFlags,
    }) {
      const [open, setOpen] = useState(false)
      const [scope, setScope] = useState('session')
      const [query, setQuery] = useState('')
      const [jumpRetry, setJumpRetry] = useState(0)
      const [remoteResults, setRemoteResults] = useState([])
      const [remoteLoading, setRemoteLoading] = useState(false)
      const [remoteError, setRemoteError] = useState('')
      const [remoteHasMore, setRemoteHasMore] = useState(false)
      const inputRef = useRef(null)
      const openerRef = useRef(null)
      const titleId = useId()
      const Portal = useDocumentPortal()
      const chat = useChat(snapshot => snapshot)
      const byId = useSessions(snapshot => snapshot.byId)
      const projectAvailable = typeof byId[sessionId]?.cwd === 'string' && byId[sessionId].cwd !== ''
      const searchRef = useRef(searchAllSessions)
      searchRef.current = searchAllSessions
      const loadThroughRef = useRef(loadThrough)
      loadThroughRef.current = loadThrough
      const tRef = useRef(t)
      tRef.current = t
      const trimmed = query.trim()
      const tokens = useMemo(() => trimmed.toLowerCase().split(/\s+/u).filter(Boolean), [trimmed])
      const showSearch = useCallback((nextScope) => {
        const active = document.activeElement
        openerRef.current = active instanceof HTMLElement ? active : null
        setScope(nextScope)
        setOpen(true)
      }, [])
      const closeSearch = useCallback((restoreFocus = true) => {
        setOpen(false)
        const opener = openerRef.current
        openerRef.current = null
        if (restoreFocus && opener !== null && opener.isConnected) {
          window.setTimeout(() => { opener.focus() }, 0)
        }
      }, [])

      useEffect(() => {
        const handler = (nextScope) => { showSearch(nextScope) }
        searchOpenHandler = handler
        return () => { if (searchOpenHandler === handler) searchOpenHandler = null }
      }, [showSearch])

      const sessionResults = useMemo(() => {
        if (trimmed === '' || chat === undefined || chat === null) return []
        const rows = []
        for (const key of chat.order) {
          const node = chat.nodes.get(key)
          if (node === undefined || node === null) continue
          const text = chatNodeText(node)
          if (text === '') continue
          const lower = text.toLowerCase()
          if (!tokens.every(token => lower.includes(token))) continue
          rows.push({ key, anchorSeq: node.anchorSeq, snippet: snippetFor(text, tokens) })
          if (rows.length >= 100) break
        }
        return rows
      }, [chat, tokens, trimmed])

      useEffect(() => {
        const pending = pendingSearchJump
        if (pending === null || pending.sessionId !== sessionId || chat === undefined || chat === null) return undefined
        const key = findSearchJumpKey(chat, pending.seq)
        if (key === null) {
          if (chat.order.length === 0) return undefined
          if (pending.load === undefined) {
            if (typeof loadThroughRef.current !== 'function') {
              pendingSearchJump = null
              return undefined
            }
            pending.load = 'loading'
            Promise.resolve()
              .then(() => loadThroughRef.current(pending.seq))
              .catch((failure) => {
                console.warn('dsh-queue-reorder: could not load the target message', failure)
              })
              .finally(() => {
                window.setTimeout(() => {
                  if (pendingSearchJump !== pending) return
                  pending.load = 'done'
                  setJumpRetry(value => value + 1)
                }, 80)
              })
          } else if (pending.load === 'done') {
            pending.attempts = (pending.attempts ?? 0) + 1
            if (pending.attempts >= 3) {
              pendingSearchJump = null
              console.warn('dsh-queue-reorder: could not locate the search hit', pending.seq)
            } else {
              pending.load = undefined
              window.setTimeout(() => {
                if (pendingSearchJump === pending) setJumpRetry(value => value + 1)
              }, 250)
            }
          }
          return undefined
        }
        pendingSearchJump = null
        scrollToChatNode(key)
        return undefined
      }, [sessionId, chat, open, jumpRetry])

      useEffect(() => {
        if (!open || scope === 'session' || trimmed === '') {
          setRemoteLoading(false)
          setRemoteError('')
          setRemoteResults([])
          setRemoteHasMore(false)
          return undefined
        }
        let alive = true
        let controller
        setRemoteLoading(true)
        setRemoteError('')
        const timer = window.setTimeout(() => {
          controller = new AbortController()
          const request = scope === 'project'
            ? { query: trimmed, scope: 'project', sessionId }
            : { query: trimmed, scope: 'all' }
          searchRef.current(request, controller.signal).then(
            (result) => {
              if (!alive) return
              setRemoteResults(Array.isArray(result?.items) ? result.items : [])
              setRemoteHasMore(result?.hasMore === true)
              setRemoteLoading(false)
            },
            (failure) => {
              if (!alive || controller.signal.aborted) return
              console.warn('dsh-queue-reorder: search failed', failure)
              setRemoteError(tRef.current('search.failed'))
              setRemoteLoading(false)
            },
          )
        }, 250)
        return () => {
          alive = false
          window.clearTimeout(timer)
          if (controller !== undefined) controller.abort()
        }
      }, [open, scope, trimmed, sessionId])

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.isComposing || event.code !== 'KeyF') return
          if (!(event.ctrlKey || event.metaKey)) return
          let nextScope = null
          if (event.altKey && event.shiftKey) nextScope = 'all'
          else if (event.altKey) nextScope = 'session'
          else if (event.shiftKey) nextScope = shortcutFlags.allShiftFree ? 'all' : null
          else nextScope = shortcutFlags.currentFree ? 'session' : null
          if (nextScope === null) return
          event.preventDefault()
          event.stopPropagation()
          const selection = window.getSelection()
          const selected = selection === null ? '' : selection.toString().trim()
          if (selected !== '') setQuery(selected)
          showSearch(nextScope)
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => { window.removeEventListener('keydown', onKeyDown, true) }
      }, [shortcutFlags.currentFree, shortcutFlags.allShiftFree, showSearch])

      useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          closeSearch()
        }
        window.addEventListener('keydown', onKeyDown, true)
        const frame = window.requestAnimationFrame(() => {
          if (inputRef.current === null) return
          inputRef.current.focus()
          if (inputRef.current.value !== '') inputRef.current.select()
        })
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
          window.cancelAnimationFrame(frame)
        }
      }, [open, closeSearch])

      const jumpToLocal = (result) => {
        closeSearch(true)
        window.setTimeout(() => {
          const elements = [...document.querySelectorAll('[data-chat-node-key]')]
          const element = elements.find(candidate => candidate.getAttribute('data-chat-node-key') === result.key)
          if (element !== undefined) {
            element.scrollIntoView({ block: 'center', behavior: 'smooth' })
            element.setAttribute('data-queue-reorder-search-highlight', '')
            window.setTimeout(() => { element.removeAttribute('data-queue-reorder-search-highlight') }, 1800)
          } else if (typeof window.find === 'function' && trimmed !== '') {
            window.find(trimmed, false, false, true, false, false, false)
          }
        }, 60)
      }

      const openRemoteResult = (item) => {
        pendingSearchJump = { sessionId: item.sessionId, seq: item.seq }
        closeSearch(false)
        openSession(item.sessionId)
      }

      if (!open) return null

      const isAll = scope === 'all'
      const isProject = scope === 'project'
      const isRemote = isAll || isProject
      const results = isRemote ? remoteResults : sessionResults
      const loading = isRemote && remoteLoading
      const error = isRemote ? remoteError : ''
      const placeholder = t(isProject ? 'search.placeholder.project' : isAll ? 'search.placeholder.all' : 'search.placeholder.session')
      const hintKey = isProject ? 'search.projectHint' : isAll ? 'search.allHint' : 'search.sessionHint'
      const emptyKey = isProject ? 'search.empty.project' : isAll ? 'search.empty.all' : 'search.empty.session'
      const scopeOptions = [
        { value: 'session', label: 'search.scope.session' },
        { value: 'project', label: 'search.scope.project', disabled: !projectAvailable, title: projectAvailable ? undefined : t('search.projectUnavailable') },
        { value: 'all', label: 'search.scope.all' },
      ]

      const renderResult = (item) => {
        if (isRemote) {
          const row = byId[item.sessionId]
          const title = row !== undefined && typeof row.title === 'string' && row.title !== ''
            ? row.title
            : (typeof item.cwd === 'string' && item.cwd !== '' ? item.cwd : t('search.untitled'))
          return h('button', {
            key: `remote:${item.sessionId}:${item.seq}`,
            type: 'button',
            className: sc.result,
            title: t('search.openSession'),
            onClick: () => openRemoteResult(item),
          },
            h('span', { className: sc.resultTitle }, title),
            h('span', { className: sc.resultSnippet }, highlightedText(item.snippet, trimmed)),
            h('span', { className: sc.resultMeta }, t('search.resultMeta', { seq: item.seq })),
          )
        }
        return h('button', {
          key: `session:${item.key}`,
          type: 'button',
          className: sc.result,
          title: t('search.jump'),
          onClick: () => jumpToLocal(item),
        },
          h('span', { className: sc.resultMeta }, t('search.resultMeta', { seq: item.anchorSeq })),
          h('span', { className: sc.resultSnippet }, highlightedText(item.snippet, trimmed)),
        )
      }

      let content
      if (trimmed === '') {
        content = h('p', { className: sc.empty }, t(emptyKey))
      } else if (error !== '') {
        content = h('p', { className: sc.error, role: 'alert' }, error)
      } else if (loading) {
        content = h('p', { className: sc.empty, role: 'status' }, t('search.loading'))
      } else if (results.length === 0) {
        content = h('p', { className: sc.empty }, t('search.noResults'))
      } else {
        content = h('div', { className: sc.results }, ...results.map(renderResult))
      }

      return h(Portal, null,
        h('div', {
          className: mc.backdrop,
          onMouseDown: (event) => { if (event.target === event.currentTarget) closeSearch() },
        },
          h('div', {
            className: `${mc.dialog} ${sc.dialog}`,
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': titleId,
            onMouseDown: event => event.stopPropagation(),
          },
            h('div', { className: mc.header },
              h('h2', { id: titleId, className: mc.title }, t('search.title')),
              h('button', {
                type: 'button',
                className: mc.close,
                'aria-label': t('search.close'),
                title: t('search.close'),
                onClick: () => closeSearch(),
              }, h(CloseIcon)),
            ),
            h('div', { className: mc.body },
              h('div', { className: sc.scopes, role: 'group', 'aria-label': t('search.scopeLabel') },
                h('span', { className: sc.scopeLabel }, t('search.scopeLabel')),
                ...scopeOptions.map(option => h('button', {
                  key: option.value,
                  type: 'button',
                  className: `${mc.button} ${scope === option.value ? mc.primary : ''}`,
                  'aria-pressed': scope === option.value,
                  disabled: option.disabled === true,
                  title: option.title,
                  onClick: () => setScope(option.value),
                }, t(option.label))),
              ),
              h('input', {
                ref: inputRef,
                className: sc.input,
                type: 'text',
                value: query,
                placeholder,
                'aria-label': placeholder,
                onChange: (event) => {
                  const value = event.currentTarget.value
                  setQuery(value)
                },
                onKeyDown: (event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing || results.length === 0) return
                  event.preventDefault()
                  if (isRemote) openRemoteResult(results[0])
                  else jumpToLocal(results[0])
                },
              }),
              h('p', { className: sc.hint }, t(hintKey)),
              content,
              isRemote && !loading && error === '' && results.length > 0 && remoteHasMore && h('p', { className: sc.hint }, t('search.hasMore')),
              h('p', { className: sc.hint }, t(shortcutFlags.allShiftFree ? 'search.shortcutHint' : 'search.shortcutHintAlt')),
            ),
          ),
        ),
      )
    }

    function errorMessageOf(error) {
      if (error instanceof Error && error.message !== '') return error.message
      if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message !== '') return error.message
      return String(error ?? '')
    }

    function workspaceModelKey(provider, model) {
      return `${provider}\u0000${model}`
    }

    function parseWorkspaceModelKey(value) {
      const separator = value.indexOf('\u0000')
      if (separator <= 0 || separator === value.length - 1) return null
      return { provider: value.slice(0, separator), model: value.slice(separator + 1) }
    }

    function findModelInGroups(groups, provider, model) {
      for (const group of groups) {
        if (group.id !== provider || !Array.isArray(group.models)) continue
        const match = group.models.find(candidate => candidate.id === model)
        if (match !== undefined) return match
      }
      return undefined
    }

    function workspaceModelLabel(catalog, selection) {
      if (selection === null || selection === undefined) return ''
      const groups = Array.isArray(catalog?.groups) ? catalog.groups : []
      const model = findModelInGroups(groups, selection.provider, selection.model)
      if (model !== undefined && typeof model.name === 'string' && model.name !== '') return model.name
      return `${selection.provider}/${selection.model}`
    }

    function WorkspaceModelDialog({ t, useDocumentPortal, loadWorkspaceModel, saveWorkspaceModel }) {
      const target = React.useSyncExternalStore(subscribeWorkspaceModelDialog, workspaceModelDialogSnapshot)
      const Portal = useDocumentPortal()
      const [status, setStatus] = useState('idle')
      const [snapshot, setSnapshot] = useState(null)
      const [modelKey, setModelKey] = useState('')
      const [effort, setEffort] = useState('')
      const [error, setError] = useState('')
      const [loadError, setLoadError] = useState('')
      const [loadingKey, setLoadingKey] = useState(0)
      const [saving, setSaving] = useState(false)
      const titleId = useId()
      const modelSelectId = useId()
      const effortSelectId = useId()
      const openerRef = useRef(null)
      const loadRef = useRef(loadWorkspaceModel)
      loadRef.current = loadWorkspaceModel
      const saveRef = useRef(saveWorkspaceModel)
      saveRef.current = saveWorkspaceModel
      const tRef = useRef(t)
      tRef.current = t

      useEffect(() => {
        if (target === null) {
          setStatus('idle')
          setSnapshot(null)
          setError('')
          setLoadError('')
          return undefined
        }
        const active = document.activeElement
        if (active instanceof HTMLElement) openerRef.current = active
        let alive = true
        setStatus('loading')
        setLoadError('')
        setError('')
        setSnapshot(null)
        loadRef.current(target.workspaceId).then((next) => {
          if (!alive) return
          setSnapshot(next)
          const selection = next?.selection ?? null
          setModelKey(selection === null ? '' : workspaceModelKey(selection.provider, selection.model))
          if (selection === null) {
            setEffort('')
          } else {
            const groups = Array.isArray(next?.catalog?.groups) ? next.catalog.groups : []
            const model = findModelInGroups(groups, selection.provider, selection.model)
            setEffort(selection.reasoningEffort ?? model?.reasoning?.defaultEffort ?? '')
          }
          setStatus('ready')
        }, (failure) => {
          if (!alive) return
          console.warn('dsh-queue-reorder: workspace default model load failed', failure)
          setLoadError(tRef.current('workspaceModel.loadFailed', { message: errorMessageOf(failure) }))
          setStatus('loadError')
        })
        return () => { alive = false }
      }, [target, loadingKey])

      const close = useCallback((restoreFocus = true) => {
        const opener = openerRef.current
        openerRef.current = null
        setWorkspaceModelDialogRequest(null)
        if (restoreFocus && opener !== null && opener.isConnected) {
          window.setTimeout(() => { opener.focus() }, 0)
        }
      }, [])

      useEffect(() => {
        if (target === null || saving) return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          close(true)
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => { window.removeEventListener('keydown', onKeyDown, true) }
      }, [target, saving, close])

      if (target === null) return null

      const catalog = snapshot?.catalog ?? { groups: [], failures: [], default: null }
      const defaultSelection = catalog.default ?? null
      const defaultLabel = defaultSelection === null
        ? t('workspaceModel.followPlain')
        : t('workspaceModel.follow', { model: workspaceModelLabel(catalog, defaultSelection) })
      const groups = (Array.isArray(catalog.groups) ? catalog.groups : [])
        .filter(group => group !== null && typeof group === 'object' && Array.isArray(group.models) && group.models.length > 0)
      const savedSelection = snapshot?.selection ?? null
      const savedKey = savedSelection === null ? '' : workspaceModelKey(savedSelection.provider, savedSelection.model)
      const savedListed = savedSelection !== null
        && groups.some(group => group.id === savedSelection.provider && group.models.some(model => model.id === savedSelection.model))
      const displayGroups = savedSelection !== null && !savedListed
        ? [
            ...groups,
            {
              id: savedSelection.provider,
              name: t('workspaceModel.savedUnavailableGroup'),
              models: [{
                id: savedSelection.model,
                name: t('workspaceModel.unavailable', { model: `${savedSelection.provider}/${savedSelection.model}` }),
              }],
            },
          ]
        : groups
      const selected = modelKey === '' ? null : parseWorkspaceModelKey(modelKey)
      const selectedModel = selected === null ? undefined : findModelInGroups(displayGroups, selected.provider, selected.model)
      const reasoning = selectedModel?.reasoning
      const effortOptions = []
      if (reasoning !== undefined) {
        if (reasoning.defaultEffort === undefined) effortOptions.push({ value: '', label: t('workspaceModel.providerDefault') })
        for (const item of Array.isArray(reasoning.efforts) ? reasoning.efforts : []) {
          effortOptions.push({ value: item.id, label: typeof item.name === 'string' && item.name !== '' ? item.name : item.id })
        }
        if (effort !== '' && !effortOptions.some(option => option.value === effort)) {
          effortOptions.push({ value: effort, label: effort })
        }
      }
      const defaultHintModel = defaultSelection === null
        ? t('workspaceModel.providerDefault')
        : workspaceModelLabel(catalog, defaultSelection)
      const failures = Array.isArray(catalog.failures) ? catalog.failures : []

      const changeModel = (event) => {
        const nextKey = event.currentTarget.value
        setModelKey(nextKey)
        setError('')
        if (nextKey === '') {
          setEffort('')
          return
        }
        const parsed = parseWorkspaceModelKey(nextKey)
        const model = parsed === null ? undefined : findModelInGroups(displayGroups, parsed.provider, parsed.model)
        if (model?.reasoning === undefined && nextKey === savedKey && savedSelection?.reasoningEffort !== undefined) {
          setEffort(savedSelection.reasoningEffort)
        } else {
          setEffort(model?.reasoning?.defaultEffort ?? '')
        }
      }

      const save = async () => {
        if (saving) return
        setSaving(true)
        setError('')
        try {
          let selection = null
          if (modelKey !== '') {
            const parsed = parseWorkspaceModelKey(modelKey)
            if (parsed === null) throw new Error('queueReorder: invalid workspace model selection')
            let chosenEffort = effort
            if (selectedModel?.reasoning === undefined && savedSelection !== null && savedKey === modelKey
              && savedSelection.reasoningEffort !== undefined) {
              chosenEffort = savedSelection.reasoningEffort
            }
            selection = {
              provider: parsed.provider,
              model: parsed.model,
              ...(chosenEffort === '' ? {} : { reasoningEffort: chosenEffort }),
            }
          }
          const next = await saveRef.current({ workspaceId: target.workspaceId, selection })
          if (next !== null && typeof next === 'object') setSnapshot(next)
          setSaving(false)
          close(true)
        } catch (failure) {
          console.warn('dsh-queue-reorder: workspace default model save failed', failure)
          setError(t('workspaceModel.saveFailed', { message: errorMessageOf(failure) }))
          setSaving(false)
        }
      }

      let content
      if (status === 'loading') {
        content = h('p', { className: wc.loading, role: 'status' }, t('workspaceModel.loading'))
      } else if (status === 'loadError') {
        content = h(React.Fragment, null,
          h('p', { className: mc.error, role: 'alert' }, loadError),
          h('div', { className: mc.footer },
            h('button', {
              type: 'button',
              className: mc.button,
              onClick: () => setLoadingKey(value => value + 1),
            }, t('workspaceModel.retry')),
          ),
        )
      } else if (snapshot !== null) {
        content = h(React.Fragment, null,
          h('div', { className: wc.workspace },
            h('div', { className: wc.workspaceTitle }, typeof target.title === 'string' && target.title !== '' ? target.title : target.path),
            typeof target.path === 'string' && target.path !== ''
              ? h('div', { className: wc.workspacePath }, target.path)
              : null,
          ),
          h('p', { className: wc.description }, t('workspaceModel.description')),
          h('div', { className: wc.field },
            h('label', { htmlFor: modelSelectId, className: wc.label }, t('workspaceModel.modelLabel')),
            h('select', {
              id: modelSelectId,
              className: wc.select,
              value: modelKey,
              disabled: saving,
              onChange: changeModel,
            },
              h('option', { value: '' }, defaultLabel),
              ...displayGroups.map(group => h('optgroup', {
                key: group.id,
                label: typeof group.name === 'string' && group.name !== '' ? group.name : group.id,
              }, ...group.models.map(model => {
                const value = workspaceModelKey(group.id, model.id)
                return h('option', { key: value, value },
                  typeof model.name === 'string' && model.name !== '' ? model.name : model.id)
              }))),
            ),
            displayGroups.length === 0 ? h('p', { className: wc.hint }, t('workspaceModel.empty')) : null,
            h('p', { className: wc.hint }, t('workspaceModel.followHint', { model: defaultHintModel })),
          ),
          reasoning !== undefined && effortOptions.length > 0
            ? h('div', { className: wc.field },
                h('label', { htmlFor: effortSelectId, className: wc.label }, t('workspaceModel.effortLabel')),
                h('select', {
                  id: effortSelectId,
                  className: wc.select,
                  value: effort,
                  disabled: saving,
                  onChange: event => setEffort(event.currentTarget.value),
                }, ...effortOptions.map(option => h('option', { key: option.value, value: option.value }, option.label))),
              )
            : null,
          failures.length > 0
            ? h('p', { className: wc.hint },
                t('workspaceModel.partialCatalog', {
                  names: failures.map(failure => failure.name || failure.id || '?').join(', '),
                }))
            : null,
          error !== '' ? h('p', { className: mc.error, role: 'alert' }, error) : null,
          h('div', { className: mc.footer },
            h('button', {
              type: 'button',
              className: mc.button,
              disabled: saving,
              onClick: () => close(true),
            }, t('workspaceModel.cancel')),
            h('button', {
              type: 'button',
              className: `${mc.button} ${mc.primary}`,
              disabled: saving,
              onClick: () => { void save() },
            }, saving ? t('workspaceModel.saving') : t('workspaceModel.save')),
          ),
        )
      }

      return h(Portal, null,
        h('div', {
          className: mc.backdrop,
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && !saving) close(true)
          },
        },
          h('div', {
            className: `${mc.dialog} ${wc.dialog}`,
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': titleId,
            onMouseDown: event => event.stopPropagation(),
          },
            h('div', { className: mc.header },
              h('h2', { id: titleId, className: mc.title }, t('workspaceModel.title')),
              h('button', {
                type: 'button',
                className: mc.close,
                'aria-label': t('workspaceModel.cancel'),
                title: t('workspaceModel.cancel'),
                disabled: saving,
                onClick: () => close(true),
              }, h(CloseIcon)),
            ),
            h('div', { className: mc.body }, content),
          ),
        ),
      )
    }

    const APPROVAL_READONLY_BASH = /^\s*(?:Get-ChildItem|gci|ls|dir|Get-Content|gc|cat|type|Select-String|sls|rg|grep|findstr|Get-Item|gi|Test-Path|Get-Process|gps|Get-Service|Get-Date|Get-Location|pwd|whoami|hostname|Get-Command|where\.exe|where|git\s+(?:status|log|show|diff|rev-parse|branch\s+(?:--show-current|--list)|remote\s+-v)|node\s+--version|npm\s+--version|pnpm\s+--version|python\s+--version|pip\s+(?:list|show)|echo|Write-Output|Write-Host)\b/i
    const APPROVAL_SHELL_OPERATORS = /[;&|><`\n\r]|\$\(/
    const APPROVAL_DANGEROUS_BASH = /(?:^|[\s;&|()])(?:rm|rmdir|del|erase|rd|ri|Remove-Item|Clear-Content|Set-Content|Add-Content|Out-File|Move-Item|Rename-Item|Copy-Item|New-Item|mv|cp|touch|mkdir|ln|format|diskpart|shutdown|Restart-Computer|Stop-Computer|Stop-Process|Stop-Service|Start-Service|Restart-Service|taskkill|kill|chmod|chown|icacls|takeown|setx|winget|choco|tee)(?=$|[\s;&|()])|\bgit\s+(?:reset|clean|checkout|switch|push|rebase|merge|branch\s+-[dD])\b|\bnpm\s+(?:install|i|uninstall|publish)\b|\bpnpm\s+(?:add|install|remove|publish)\b|\bpip\s+install\b|\breg\s+(?:add|delete)\b|\bInvoke-WebRequest\b|\bInvoke-RestMethod\b|\bcurl\b|\bwget\b/i
    const APPROVAL_READONLY_TOOLS = new Set([
      'list_agents', 'list_subagent_models', 'get_goal', 'job_list', 'job_output',
      'list_mcp_resources', 'list_mcp_resource_templates', 'load_workspace_dependencies',
      'wait_agent', 'schedule_list', 'schedule_view',
    ])

    function approvalString(value) {
      return typeof value === 'string' ? value.trim() : ''
    }

    function approvalArgsObject(argsRaw) {
      if (typeof argsRaw !== 'string' || argsRaw.trim() === '') return null
      try {
        const parsed = JSON.parse(argsRaw)
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
      } catch {
        return null
      }
    }

    function prettyApprovalArgs(argsRaw) {
      if (typeof argsRaw !== 'string' || argsRaw.trim() === '') return ''
      try {
        return JSON.stringify(JSON.parse(argsRaw), null, 2)
      } catch {
        return argsRaw
      }
    }

    function clipApprovalText(text, max) {
      if (typeof text !== 'string') return ''
      return text.length > max ? `${text.slice(0, max)}\n…` : text
    }

    function bashApprovalRisk(command) {
      const text = typeof command === 'string' ? command.trim() : ''
      if (text === '') return 'unknown'
      if (APPROVAL_READONLY_BASH.test(text) && !APPROVAL_SHELL_OPERATORS.test(text)) return 'low'
      if (APPROVAL_DANGEROUS_BASH.test(text)) return 'high'
      return 'medium'
    }

    function approvalScalarSummary(args) {
      if (args === null || typeof args !== 'object') return ''
      const keys = ['file_path', 'path', 'target', 'url', 'query', 'queries', 'pattern', 'name', 'title', 'description', 'question', 'action', 'agent', 'job_id', 'workspaceId', 'id']
      const parts = []
      for (const key of keys) {
        const value = args[key]
        let text = ''
        if (typeof value === 'string') text = value.trim().replace(/\s+/g, ' ')
        else if (Array.isArray(value) && value.length > 0 && value.every(item => typeof item === 'string')) text = value.join('；')
        if (text === '') continue
        parts.push(`${key}=${text.slice(0, 100)}${text.length > 100 ? '…' : ''}`)
        if (parts.length >= 2) break
      }
      if (parts.length === 0) {
        for (const [key, value] of Object.entries(args)) {
          if (key === 'justification' || key === 'description' || value === null || typeof value === 'object') continue
          parts.push(`${key}=${String(value).slice(0, 80)}`)
          if (parts.length >= 2) break
        }
      }
      return parts.join('；')
    }

    function approvalModeText(mode, t) {
      if (mode === 'danger-full-access') return t('approval.mode.dangerFullAccess')
      if (mode === 'workspace-write') return t('approval.mode.workspaceWrite')
      if (mode === 'read-only') return t('approval.mode.readOnly')
      return typeof mode === 'string' ? mode : ''
    }

    function approvalScopeText(mode, t) {
      if (mode === 'danger-full-access') return t('approval.scope.full')
      if (mode === 'workspace-write') return t('approval.scope.workspace')
      if (mode === 'read-only') return t('approval.scope.readonly')
      return t('approval.scope.generic')
    }

    /**
     * Turn one correlated tool call into a plain-language review. The risk values are keyword
     * hints, never a decision: the native approval card still owns both buttons and the answer.
     */
    function describeApprovalCall(toolName, args, argsRaw, t) {
      const name = typeof toolName === 'string' ? toolName : ''
      const why = approvalString(args.justification)
      if (name === 'plugin_manager') {
        const action = approvalString(args.action)
        const limit = Number.isInteger(args.limit) && args.limit > 0 ? args.limit : 25
        const target = approvalString(args.target) || t('approval.targetUnknown')
        const runtimeVersion = approvalString(args.runtimeVersion) || t('approval.targetUnknown')
        let actionText
        let effect
        let risk = 'medium'
        let readonly = false
        switch (action) {
          case 'list_plugins':
            actionText = t('approval.pm.listPlugins', { limit })
            effect = t('approval.pm.effect.list')
            risk = 'low'
            readonly = true
            break
          case 'list_bundles':
            actionText = t('approval.pm.listBundles', { limit })
            effect = t('approval.pm.effect.list')
            risk = 'low'
            readonly = true
            break
          case 'list_version_exemptions':
            actionText = t('approval.pm.listExemptions')
            effect = t('approval.pm.effect.exemptions')
            risk = 'low'
            readonly = true
            break
          case 'set_plugin':
            actionText = t(args.enabled === false ? 'approval.pm.setPluginOff' : 'approval.pm.setPluginOn', { target })
            effect = t('approval.pm.effect.set')
            break
          case 'set_bundle':
            actionText = t(args.enabled === false ? 'approval.pm.setBundleOff' : 'approval.pm.setBundleOn', { target })
            effect = t('approval.pm.effect.set')
            break
          case 'install_bundle':
            actionText = t('approval.pm.install', { target })
            effect = t('approval.pm.effect.install')
            risk = 'high'
            break
          case 'remove_bundle':
            actionText = t('approval.pm.remove', { target })
            effect = t('approval.pm.effect.remove')
            break
          case 'set_version_exemption':
            actionText = t('approval.pm.setExemption', { target, runtimeVersion })
            effect = t('approval.pm.effect.exemption')
            risk = 'high'
            break
          default:
            actionText = t('approval.pm.unknown', { action: action || t('approval.targetUnknown') })
            effect = t('approval.pm.effect.unknown', { action: action || t('approval.targetUnknown') })
            break
        }
        return { risk, readonly, action: actionText, effect, preview: '', previewLabel: '', why: why === '' ? '' : t('approval.why', { reason: why }) }
      }
      if (name === 'bash' || name === 'pwsh') {
        const command = approvalString(args.command)
        const risk = bashApprovalRisk(command)
        const action = t(risk === 'low'
          ? 'approval.bash.title.readonly'
          : risk === 'high' ? 'approval.bash.title.high' : 'approval.bash.title')
        const effect = t(risk === 'low'
          ? 'approval.bash.detail.readonly'
          : risk === 'high' ? 'approval.bash.detail.high' : 'approval.bash.detail.write')
        const notes = []
        if (why !== '') notes.push(t('approval.why', { reason: why }))
        const description = approvalString(args.description)
        if (description !== '') notes.push(t('approval.note', { text: description }))
        return {
          risk,
          readonly: risk === 'low',
          action,
          effect,
          preview: clipApprovalText(command, 4000),
          previewLabel: t('approval.preview.command'),
          why: notes.join(' '),
        }
      }
      if (name === 'write' || name === 'edit' || name === 'read' || name === 'read_file') {
        const path = approvalString(args.file_path) || approvalString(args.path) || approvalString(args.target) || t('approval.targetUnknown')
        const key = name === 'write' ? 'write' : name === 'edit' ? 'edit' : 'read'
        const risk = key === 'read' ? 'low' : 'medium'
        const newContent = key === 'read' ? '' : (approvalString(args.content) || approvalString(args.new_string) || approvalString(args.text))
        return {
          risk,
          readonly: key === 'read',
          action: t(`approval.file.${key}`, { path }),
          effect: t(`approval.file.${key}.detail`),
          preview: newContent === '' ? '' : clipApprovalText(newContent, 4000),
          previewLabel: newContent === '' ? '' : t('approval.preview.newContent'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'read_image') {
        const path = approvalString(args.file_path) || approvalString(args.path) || t('approval.targetUnknown')
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.readImage.action', { path }),
          effect: t('approval.readImage.effect'),
          preview: '',
          previewLabel: '',
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'run_code') {
        const code = approvalString(args.code) || (typeof argsRaw === 'string' ? argsRaw : '')
        return {
          risk: bashApprovalRisk(code),
          readonly: false,
          action: t('approval.code.action'),
          effect: t('approval.code.effect'),
          preview: clipApprovalText(code, 4000),
          previewLabel: t('approval.preview.code'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'web_search' || name === 'search_web') {
        const queries = Array.isArray(args.queries)
          ? args.queries.filter(item => typeof item === 'string' && item.trim() !== '')
          : (approvalString(args.query) === '' ? [] : [approvalString(args.query)])
        const query = queries.length === 0
          ? t('approval.targetUnknown')
          : queries.map(item => clipApprovalText(item.trim(), 200).replace(/\n…$/, '…')).join('；')
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.webSearch.action', { query }),
          effect: t('approval.webSearch.effect'),
          preview: '',
          previewLabel: '',
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'web_fetch') {
        const url = clipApprovalText(approvalString(args.url) || t('approval.targetUnknown'), 300).replace(/\n…$/, '…')
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.webFetch.action', { url }),
          effect: t('approval.webFetch.effect'),
          preview: '',
          previewLabel: '',
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'glob' || name === 'grep') {
        const pattern = clipApprovalText(approvalString(args.pattern) || '*', 220).replace(/\n…$/, '…')
        const path = approvalString(args.path)
        const where = path === '' ? '' : t('approval.glob.where', { path })
        return {
          risk: 'low',
          readonly: true,
          action: t(name === 'glob' ? 'approval.glob.action' : 'approval.grep.action', { pattern, where }),
          effect: t(name === 'glob' ? 'approval.glob.effect' : 'approval.grep.effect'),
          preview: '',
          previewLabel: '',
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'skill') {
        const skillName = approvalString(args.name) || approvalString(args.skill) || t('approval.targetUnknown')
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.skill.action', { name: skillName }),
          effect: t('approval.skill.effect'),
          preview: '',
          previewLabel: '',
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'todo_write') {
        const count = Array.isArray(args.todos) ? args.todos.length : 0
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.todo.action', { count }),
          effect: t('approval.todo.effect'),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'ask_user_question') {
        const questions = Array.isArray(args.questions) ? args.questions : []
        const first = questions[0] !== null && typeof questions[0] === 'object' ? approvalString(questions[0].question) : ''
        const question = clipApprovalText(first || approvalString(args.question) || t('approval.targetUnknown'), 260).replace(/\n…$/, '…')
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.question.action', { question }),
          effect: t('approval.question.effect'),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'subagent' || name === 'subagent_fork') {
        const description = clipApprovalText(approvalString(args.description) || approvalString(args.name) || t('approval.targetUnknown'), 240).replace(/\n…$/, '…')
        const task = approvalString(args.prompt)
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.subagent.action', { description }),
          effect: t('approval.subagent.effect'),
          preview: task === '' ? clipApprovalText(prettyApprovalArgs(argsRaw), 4000) : clipApprovalText(task, 4000),
          previewLabel: task === '' ? t('approval.preview.args') : t('approval.section.preview'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'send_message') {
        const agent = approvalString(args.agent) || t('approval.targetUnknown')
        const message = approvalString(args.message)
        return {
          risk: 'low',
          readonly: false,
          action: t('approval.sendMessage.action', { agent }),
          effect: t('approval.sendMessage.effect'),
          preview: message === '' ? '' : clipApprovalText(message, 4000),
          previewLabel: message === '' ? '' : t('approval.section.preview'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'schedule_create' || name === 'schedule_edit' || name === 'schedule_update') {
        const title = clipApprovalText(approvalString(args.title) || approvalString(args.name) || approvalString(args.id) || t('approval.targetUnknown'), 240).replace(/\n…$/, '…')
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.schedule.action', { title }),
          effect: t('approval.schedule.effect'),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'create_goal' || name === 'update_goal' || name === 'get_goal') {
        return {
          risk: 'low',
          readonly: name === 'get_goal',
          action: t('approval.goal.action'),
          effect: t('approval.goal.effect'),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'cua') {
        const code = approvalString(args.code)
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.cua.action'),
          effect: t('approval.cua.effect'),
          preview: clipApprovalText(code === '' ? prettyApprovalArgs(argsRaw) : code, 4000),
          previewLabel: code === '' ? t('approval.preview.args') : t('approval.preview.code'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name.startsWith('mcp__')) {
        const rest = name.slice(5)
        const separator = rest.indexOf('__')
        const server = separator > 0 ? rest.slice(0, separator) : rest
        const tool = separator > 0 ? rest.slice(separator + 2) : 'tool'
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.mcp.action', { server, tool }),
          effect: t('approval.mcp.effect', { server }),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'apply_patch') {
        const patch = approvalString(args.patch) || approvalString(args.input) || (typeof argsRaw === 'string' ? argsRaw : '')
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.file.patch'),
          effect: t('approval.file.patch.detail'),
          preview: clipApprovalText(patch, 4000),
          previewLabel: t('approval.preview.patch'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      if (name === 'terminal_send') {
        const text = approvalString(args.text)
        return {
          risk: 'medium',
          readonly: false,
          action: t('approval.terminal.title'),
          effect: t('approval.terminal.detail'),
          preview: clipApprovalText(text, 4000),
          previewLabel: t('approval.preview.input'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      const summary = approvalScalarSummary(args)
      if (APPROVAL_READONLY_TOOLS.has(name)) {
        return {
          risk: 'low',
          readonly: true,
          action: t('approval.tool.generic', { tool: name }) + (summary === '' ? '' : t('approval.args.summary', { summary })),
          effect: t('approval.tool.readonlyDetail'),
          preview: clipApprovalText(prettyApprovalArgs(argsRaw), 4000),
          previewLabel: t('approval.preview.args'),
          why: why === '' ? '' : t('approval.why', { reason: why }),
        }
      }
      const pretty = prettyApprovalArgs(argsRaw)
      return {
        risk: 'unknown',
        readonly: false,
        action: t('approval.tool.generic', { tool: name || 'tool' }) + (summary === '' ? '' : t('approval.args.summary', { summary })),
        effect: t('approval.tool.genericDetail'),
        preview: clipApprovalText(pretty, 4000),
        previewLabel: t('approval.preview.args'),
        why: why === '' ? '' : t('approval.why', { reason: why }),
      }
    }

    function findApprovalSubCall(block, callId, depth = 0) {
      if (block === null || typeof block !== 'object' || depth > 32) return undefined
      if (!Array.isArray(block.subCalls)) return undefined
      for (const child of block.subCalls) {
        if (child === null || typeof child !== 'object') continue
        if (child.callId === callId) return child
        const nested = findApprovalSubCall(child, callId, depth + 1)
        if (nested !== undefined) return nested
      }
      return undefined
    }

    function approvalCallRoot(snapshot, callId) {
      for (const node of snapshot.nodes.values()) {
        const root = node.kind === 'tool-call' ? node.data.root : undefined
        if (root === undefined) continue
        if (root.callId === callId && !('kind' in root) && root.phase === 'start') return root
        const sub = findApprovalSubCall(root, callId)
        if (sub !== undefined) return sub
      }
      return undefined
    }

    function ApprovalAnalysisControl({ t, loadApprovalReviewSettings, saveApprovalReviewAnalysis }) {
      const [status, setStatus] = useState('loading')
      const [snapshot, setSnapshot] = useState(null)
      const [error, setError] = useState('')
      const [saving, setSaving] = useState(false)
      const snapshotRef = useRef(null)
      snapshotRef.current = snapshot
      const loaderRef = useRef(loadApprovalReviewSettings)
      loaderRef.current = loadApprovalReviewSettings
      const saverRef = useRef(saveApprovalReviewAnalysis)
      saverRef.current = saveApprovalReviewAnalysis

      const load = useCallback(() => {
        let active = true
        setStatus('loading')
        setError('')
        Promise.resolve(loaderRef.current()).then(
          (next) => {
            if (!active) return
            snapshotRef.current = next
            setSnapshot(next)
            setStatus('ready')
          },
          (failure) => {
            if (!active) return
            setError(errorMessageOf(failure))
            setStatus('loadError')
          },
        )
        return () => { active = false }
      }, [])

      useEffect(() => load(), [load])

      const change = useCallback(async (patch) => {
        const previous = snapshotRef.current
        if (previous === null) return
        const optimistic = { ...previous, ...patch }
        snapshotRef.current = optimistic
        setSnapshot(optimistic)
        setSaving(true)
        setError('')
        try {
          const next = await saverRef.current({
            reviewMode: optimistic.reviewMode === 'rules' ? 'rules' : 'model',
            reviewModelSource: optimistic.reviewModelSource === 'custom' ? 'custom' : 'session',
            reviewProvider: typeof optimistic.reviewProvider === 'string' ? optimistic.reviewProvider : '',
            reviewModel: typeof optimistic.reviewModel === 'string' ? optimistic.reviewModel : '',
          })
          const merged = { ...snapshotRef.current, ...(next ?? {}) }
          snapshotRef.current = merged
          setSnapshot(merged)
        } catch (failure) {
          snapshotRef.current = previous
          setSnapshot(previous)
          setError(errorMessageOf(failure))
        } finally {
          setSaving(false)
        }
      }, [])

      const style = h('style', null, CSS)
      const title = h('div', { className: pc.title }, t('approvalReviewAnalysis.title'))
      if (status === 'loading') {
        return h(React.Fragment, null, style,
          h('div', { className: ach.root },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc }, t('approvalReviewAnalysis.loading'))),
          ),
        )
      }
      if (status === 'loadError') {
        return h(React.Fragment, null, style,
          h('div', { className: ach.root },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc, role: 'alert' }, t('approvalReviewAnalysis.loadFailed', { message: error }))),
            h('button', { type: 'button', className: pc.button, onClick: load }, t('approvalReviewAnalysis.retry')),
          ),
        )
      }

      const view = snapshot ?? {}
      const reviewMode = view.reviewMode === 'rules' ? 'rules' : 'model'
      const modelSource = view.reviewModelSource === 'custom' ? 'custom' : 'session'
      const groups = Array.isArray(view.catalog?.groups) ? view.catalog.groups.filter(group => group && typeof group.id === 'string' && Array.isArray(group.models)) : []
      const provider = typeof view.reviewProvider === 'string' ? view.reviewProvider : ''
      const selectedModel = typeof view.reviewModel === 'string' ? view.reviewModel : ''
      const selectedGroup = groups.find(group => group.id === provider)
      const models = selectedGroup ? selectedGroup.models.filter(model => model && typeof model.id === 'string') : []
      const selectClass = ach.select

      const field = (label, control) => h('div', { className: ach.field },
        h('span', { className: ach.label }, label),
        control,
      )
      const select = (value, onChange, options, label) => h('select', {
        className: selectClass,
        value,
        disabled: saving,
        'aria-label': label,
        onChange,
      }, options)

      const modeSelect = select(reviewMode, event => { void change({ reviewMode: event.currentTarget.value }) }, [
        h('option', { key: 'model', value: 'model' }, t('approvalReviewAnalysis.mode.model')),
        h('option', { key: 'rules', value: 'rules' }, t('approvalReviewAnalysis.mode.rules')),
      ], t('approvalReviewAnalysis.modeLabel'))
      const sourceSelect = select(modelSource, event => { void change({ reviewModelSource: event.currentTarget.value }) }, [
        h('option', { key: 'session', value: 'session' }, t('approvalReviewAnalysis.source.session')),
        h('option', { key: 'custom', value: 'custom' }, t('approvalReviewAnalysis.source.custom')),
      ], t('approvalReviewAnalysis.modelSourceLabel'))
      const providerSelect = select(provider, event => {
        const nextProvider = event.currentTarget.value
        const nextGroup = groups.find(group => group.id === nextProvider)
        const nextModel = nextGroup && Array.isArray(nextGroup.models) && nextGroup.models[0] && typeof nextGroup.models[0].id === 'string' ? nextGroup.models[0].id : ''
        void change({ reviewProvider: nextProvider, reviewModel: nextModel })
      }, [
        h('option', { key: '', value: '' }, t('approvalReviewAnalysis.providerPlaceholder')),
        ...groups.map(group => h('option', { key: group.id, value: group.id }, typeof group.name === 'string' && group.name !== '' ? group.name : group.id)),
      ], t('approvalReviewAnalysis.providerLabel'))
      const modelSelect = select(selectedModel, event => { void change({ reviewModel: event.currentTarget.value }) }, [
        h('option', { key: '', value: '' }, t('approvalReviewAnalysis.modelPlaceholder')),
        ...models.map(model => h('option', { key: model.id, value: model.id }, typeof model.name === 'string' && model.name !== '' ? model.name : model.id)),
      ], t('approvalReviewAnalysis.modelLabel'))

      let hint = ''
      if (reviewMode === 'model') {
        if (modelSource === 'session') hint = t('approvalReviewAnalysis.sessionHint')
        else if (provider === '' || selectedModel === '') hint = t('approvalReviewAnalysis.customIncomplete')
        else hint = t('approvalReviewAnalysis.customHint')
        if (groups.length === 0 && modelSource === 'custom') hint = t('approvalReviewAnalysis.noCatalog')
      }
      return h(React.Fragment, null, style,
        h('div', { className: ach.root, 'data-approval-analysis-settings': reviewMode },
          h('div', { className: pc.text },
            title,
            h('p', { className: pc.desc }, t('approvalReviewAnalysis.description')),
          ),
          h('div', { className: ach.fields },
            field(t('approvalReviewAnalysis.modeLabel'), modeSelect),
            reviewMode === 'model' ? field(t('approvalReviewAnalysis.modelSourceLabel'), sourceSelect) : null,
            reviewMode === 'model' && modelSource === 'custom' && groups.length > 0 ? field(t('approvalReviewAnalysis.providerLabel'), providerSelect) : null,
            reviewMode === 'model' && modelSource === 'custom' && groups.length > 0 ? field(t('approvalReviewAnalysis.modelLabel'), modelSelect) : null,
          ),
          hint === '' ? null : h('p', { className: ach.hint }, hint),
          error === '' ? null : h('p', { className: `${pc.error} ${pc.inlineError}`, role: 'alert' },
            t('approvalReviewAnalysis.saveFailed', { message: error }),
          ),
        ),
      )
    }

    function ApprovalReviewControl({ t, loadApprovalReviewSettings, saveApprovalReviewSettings }) {
      const [status, setStatus] = useState('loading')
      const [value, setValue] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [saveError, setSaveError] = useState('')
      const [saving, setSaving] = useState(false)
      const inputId = useId()
      const descId = useId()
      const loaderRef = useRef(loadApprovalReviewSettings)
      loaderRef.current = loadApprovalReviewSettings
      const saverRef = useRef(saveApprovalReviewSettings)
      saverRef.current = saveApprovalReviewSettings

      const load = useCallback(() => {
        let active = true
        setStatus('loading')
        setLoadError('')
        setSaveError('')
        Promise.resolve(loaderRef.current()).then(
          (next) => {
            if (!active) return
            setValue(next?.autoAllowReadOnly !== false)
            setStatus('ready')
          },
          (failure) => {
            if (!active) return
            setLoadError(errorMessageOf(failure))
            setStatus('loadError')
          },
        )
        return () => { active = false }
      }, [])

      useEffect(() => load(), [load])

      const save = useCallback(async (nextValue) => {
        if (saving) return
        setSaving(true)
        setSaveError('')
        try {
          const next = await saverRef.current(nextValue)
          setValue(next?.autoAllowReadOnly !== false)
          setStatus('ready')
        } catch (failure) {
          setSaveError(errorMessageOf(failure))
        } finally {
          setSaving(false)
        }
      }, [saving])

      const style = h('style', null, CSS)
      const title = h('div', { className: pc.title }, t('approvalSetting.title'))
      const description = t('approvalSetting.description')
      if (status === 'loading') {
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc }, description)),
            h('span', { className: arc.settingState }, t('approvalSetting.loading')),
          ),
        )
      }
      if (status === 'loadError') {
        const detail = loadError === '' ? t('approvalSetting.loadFailed', { message: '' }) : t('approvalSetting.loadFailed', { message: loadError })
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc, role: 'alert' }, detail)),
            h('button', { type: 'button', className: pc.button, onClick: load }, t('approvalSetting.retry')),
          ),
        )
      }
      return h(React.Fragment, null, style,
        h('div', { className: pc.row },
          h('div', { className: pc.text },
            title,
            h('p', { id: descId, className: pc.desc }, description),
            h('p', { className: pc.hint }, value ? t('approvalSetting.onHint') : t('approvalSetting.offHint')),
          ),
          h('label', { className: arc.settingSwitch, htmlFor: inputId },
            h('input', {
              id: inputId,
              type: 'checkbox',
              role: 'switch',
              checked: value,
              disabled: saving,
              'aria-label': t('approvalSetting.switchLabel'),
              'aria-describedby': descId,
              onChange(event) { void save(event.currentTarget.checked) },
            }),
            h('span', null, saving ? t('approvalSetting.saving') : (value ? t('approvalSetting.on') : t('approvalSetting.off'))),
          ),
        ),
        saveError === '' ? null : h('p', { className: `${pc.error} ${pc.inlineError}`, role: 'alert' },
          t('approvalSetting.saveFailed', { message: saveError }),
        ),
      )
    }

    function QueueSubmitControl({ t, loadQueueSubmitSettings, saveQueueSubmitSettings }) {
      const [status, setStatus] = useState('loading')
      const [value, setValue] = useState(true)
      const [loadError, setLoadError] = useState('')
      const [saveError, setSaveError] = useState('')
      const [saving, setSaving] = useState(false)
      const inputId = useId()
      const descId = useId()
      const loaderRef = useRef(loadQueueSubmitSettings)
      loaderRef.current = loadQueueSubmitSettings
      const saverRef = useRef(saveQueueSubmitSettings)
      saverRef.current = saveQueueSubmitSettings

      const load = useCallback(() => {
        let active = true
        setStatus('loading')
        setLoadError('')
        setSaveError('')
        Promise.resolve(loaderRef.current()).then(
          (next) => {
            if (!active) return
            setValue(next?.enabled !== false)
            setStatus('ready')
          },
          (failure) => {
            if (!active) return
            setLoadError(errorMessageOf(failure))
            setStatus('loadError')
          },
        )
        return () => { active = false }
      }, [])

      useEffect(() => load(), [load])

      const save = useCallback(async (nextValue) => {
        if (saving) return
        setSaving(true)
        setSaveError('')
        try {
          const next = await saverRef.current(nextValue)
          setValue(next?.enabled !== false)
          setStatus('ready')
        } catch (failure) {
          setSaveError(errorMessageOf(failure))
        } finally {
          setSaving(false)
        }
      }, [saving])

      const style = h('style', null, CSS)
      const title = h('div', { className: pc.title }, t('queueSubmitSetting.title'))
      const description = t('queueSubmitSetting.description')
      if (status === 'loading') {
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc }, description)),
            h('span', { className: arc.settingState }, t('queueSubmitSetting.loading')),
          ),
        )
      }
      if (status === 'loadError') {
        const detail = loadError === '' ? t('queueSubmitSetting.loadFailed', { message: '' }) : t('queueSubmitSetting.loadFailed', { message: loadError })
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc, role: 'alert' }, detail)),
            h('button', { type: 'button', className: pc.button, onClick: load }, t('queueSubmitSetting.retry')),
          ),
        )
      }
      return h(React.Fragment, null, style,
        h('div', { className: pc.row },
          h('div', { className: pc.text },
            title,
            h('p', { id: descId, className: pc.desc }, description),
            h('p', { className: pc.hint }, value ? t('queueSubmitSetting.onHint') : t('queueSubmitSetting.offHint')),
          ),
          h('label', { className: arc.settingSwitch, htmlFor: inputId },
            h('input', {
              id: inputId,
              type: 'checkbox',
              role: 'switch',
              checked: value,
              disabled: saving,
              'aria-label': t('queueSubmitSetting.switchLabel'),
              'aria-describedby': descId,
              onChange(event) { void save(event.currentTarget.checked) },
            }),
            h('span', null, saving ? t('queueSubmitSetting.saving') : (value ? t('queueSubmitSetting.on') : t('queueSubmitSetting.off'))),
          ),
        ),
        saveError === '' ? null : h('p', { className: `${pc.error} ${pc.inlineError}`, role: 'alert' },
          t('queueSubmitSetting.saveFailed', { message: saveError }),
        ),
      )
    }

    function RemoteEnhancementControl({ t }) {
      const [settings, setSettings] = useState(() => readRemoteEnhancementSettings())
      const [saveError, setSaveError] = useState('')
      const idPrefix = useId()
      const update = useCallback((patch) => {
        try {
          const next = saveRemoteEnhancementSettings({ ...settings, ...patch })
          setSettings(next)
          setSaveError('')
        } catch (failure) {
          setSaveError(errorMessageOf(failure))
        }
      }, [settings])
      const restore = useCallback(() => {
        try {
          const next = saveRemoteEnhancementSettings(REMOTE_ENHANCEMENTS_DEFAULTS)
          setSettings(next)
          setSaveError('')
        } catch (failure) {
          setSaveError(errorMessageOf(failure))
        }
      }, [])
      const row = (key, title, hint, control) => h('div', { className: pc.row, key },
        h('div', { className: pc.text },
          h('div', { className: pc.title }, title),
          h('p', { className: pc.desc }, hint),
        ),
        control,
      )
      const toggle = (key, title, hint, inactive = false) => {
        const id = `${idPrefix}-${key}`
        return row(key, title, hint, h('label', { className: arc.settingSwitch, htmlFor: id },
          h('input', {
            id,
            type: 'checkbox',
            role: 'switch',
            checked: settings[key] === true,
            disabled: inactive,
            'aria-label': title,
            onChange(event) { update({ [key]: event.currentTarget.checked }) },
          }),
          h('span', null, settings[key] === true ? t('queueSubmitSetting.on') : t('queueSubmitSetting.off')),
        ))
      }
      const select = (key, title, hint, values, inactive = false) => {
        const id = `${idPrefix}-${key}`
        return row(key, title, hint, h('select', {
          id,
          value: settings[key],
          disabled: inactive,
          'aria-label': title,
          style: { minWidth: '112px', padding: '4px 6px', borderRadius: '6px', color: 'inherit', background: 'transparent', border: '1px solid var(--dsw-alias-border-l1)' },
          onChange(event) { update({ [key]: Number(event.currentTarget.value) }) },
        }, values.map(value => h('option', { key: value, value },
          key === 'preconnectSeconds' ? t('remoteEnhancement.seconds', { n: value }) : String(value),
        ))))
      }
      const numberChoices = [1, 2, 3, 4, 5]
      const secondChoices = [10, 20, 30, 45, 60, 90, 120]
      return h(React.Fragment, null, h('style', null, CSS),
        h('div', { 'data-remote-enhancements': '1' },
          h('div', { className: pc.row },
            h('div', { className: pc.text },
              h('div', { className: pc.title }, t('remoteEnhancement.title')),
              h('p', { className: pc.desc }, t('remoteEnhancement.description')),
            ),
            h('div', { className: arc.settingSwitch },
              h('span', null, t('remoteEnhancement.defaultsHint')),
            ),
          ),
          toggle('enabled', t('remoteEnhancement.master'), t('remoteEnhancement.masterHint')),
          toggle('multiHost', t('remoteEnhancement.multiHost'), t('remoteEnhancement.multiHostHint'), !settings.enabled),
          select('maxVisibleHosts', t('remoteEnhancement.maxVisibleHosts'), t('remoteEnhancement.maxVisibleHostsHint'), numberChoices, !settings.enabled || !settings.multiHost),
          toggle('prefetch', t('remoteEnhancement.prefetch'), t('remoteEnhancement.prefetchHint'), !settings.enabled),
          select('prefetchSessions', t('remoteEnhancement.prefetchSessions'), t('remoteEnhancement.prefetchSessionsHint'), numberChoices, !settings.enabled || !settings.prefetch),
          toggle('compactHistory', t('remoteEnhancement.compactHistory'), t('remoteEnhancement.compactHistoryHint'), !settings.enabled),
          toggle('filterTools', t('remoteEnhancement.filterTools'), t('remoteEnhancement.filterToolsHint'), !settings.enabled || !settings.compactHistory),
          toggle('preconnect', t('remoteEnhancement.preconnect'), t('remoteEnhancement.preconnectHint'), !settings.enabled),
          select('preconnectSeconds', t('remoteEnhancement.preconnectSeconds'), t('remoteEnhancement.preconnectSecondsHint'), secondChoices, !settings.enabled || !settings.preconnect),
          h('div', { className: pc.row },
            h('div', { className: pc.text }, h('p', { className: pc.desc }, t('remoteEnhancement.defaultsHint'))),
            h('button', { type: 'button', className: pc.button, onClick: restore }, t('remoteEnhancement.restoreDefaults')),
          ),
          saveError === '' ? null : h('p', { className: `${pc.error} ${pc.inlineError}`, role: 'alert' }, t('remoteEnhancement.saveFailed', { message: saveError })),
        ),
      )
    }

    const rc = {
      head: 'dsh-queue-reorder-remoteHead',
      title: 'dsh-queue-reorder-remoteTitle',
      desc: 'dsh-queue-reorder-remoteDesc',
      grid: 'dsh-queue-reorder-remoteGrid',
      field: 'dsh-queue-reorder-remoteField',
      label: 'dsh-queue-reorder-remoteLabel',
      input: 'dsh-queue-reorder-remoteInput',
      hint: 'dsh-queue-reorder-remoteHint',
      actions: 'dsh-queue-reorder-remoteActions',
      button: 'dsh-queue-reorder-remoteButton',
      primary: 'dsh-queue-reorder-remoteButtonPrimary',
      status: 'dsh-queue-reorder-remoteStatus',
      error: 'dsh-queue-reorder-remoteError',
      result: 'dsh-queue-reorder-remoteResult',
      qr: 'dsh-queue-reorder-remoteQr',
      link: 'dsh-queue-reorder-remoteLink',
      log: 'dsh-queue-reorder-remoteLog',
      details: 'dsh-queue-reorder-remoteDetails',
    }
    const ccc = {
      wrap: 'dsh-queue-reorder-centerWrap',
      section: 'dsh-queue-reorder-centerSection',
      host: 'dsh-queue-reorder-centerHost',
      hostName: 'dsh-queue-reorder-centerHostName',
      tag: 'dsh-queue-reorder-centerTag',
      meta: 'dsh-queue-reorder-centerMeta',
      session: 'dsh-queue-reorder-centerSession',
      textarea: 'dsh-queue-reorder-centerTextarea',
      help: 'dsh-queue-reorder-centerHelp',
      helpPre: 'dsh-queue-reorder-centerHelpPre',
    }
    const BETTER_PANEL_CSS = [      '.dsh-queue-reorder-betterPanel{display:flex;flex-direction:column;gap:16px;max-width:880px;padding:4px 0 32px;}',
      '.dsh-queue-reorder-betterHeader{display:flex;flex-direction:column;gap:4px;}',
      '.dsh-queue-reorder-betterTitle{margin:0;font-size:20px;font-weight:600;line-height:28px;color:var(--dsw-alias-label-primary);}',
      '.dsh-queue-reorder-betterSubtitle{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-betterCard{border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);padding:4px 16px 8px;background:var(--dsw-alias-bg-base);}',
      '.dsh-queue-reorder-betterCardTitle{margin:12px 0 0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteHead{display:flex;flex-direction:column;gap:2px;padding-top:10px;}',
      '.dsh-queue-reorder-remoteTitle{margin:0;font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dsh-queue-reorder-remoteDesc{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px 12px;padding:12px 0 4px;}',
      '.dsh-queue-reorder-remoteField{display:flex;flex-direction:column;gap:4px;min-width:0;}',
      '.dsh-queue-reorder-remoteLabel{font-size:12px;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteInput{box-sizing:border-box;width:100%;height:34px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font-size:13px;}',
      '.dsh-queue-reorder-remoteInput:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px;}',
      '.dsh-queue-reorder-remoteHint{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteActions{display:flex;flex-wrap:wrap;gap:8px;padding:8px 0 4px;}',
      '.dsh-queue-reorder-remoteButton{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 14px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer;}',
      '.dsh-queue-reorder-remoteButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteButton:disabled{cursor:default;opacity:.45;}',
      '.dsh-queue-reorder-remoteButtonPrimary{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary);color:#fff;}',
      '.dsh-queue-reorder-remoteStatus{margin:6px 0;font-size:12px;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteError{margin:6px 0;font-size:12px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;}',
      '.dsh-queue-reorder-remoteResult{display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin:12px 0;padding:12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);}',
      '.dsh-queue-reorder-remoteQr{flex:none;width:180px;height:180px;background:#fff;border-radius:8px;padding:4px;}',
      '.dsh-queue-reorder-remoteQr svg{display:block;width:100%;height:100%;}',
      '.dsh-queue-reorder-remoteLink{color:var(--dsw-alias-state-business-primary);word-break:break-all;}',
      '.dsh-queue-reorder-remoteLog{max-height:200px;overflow:auto;margin:6px 0 10px;padding:8px 10px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-module-platform);font-size:11px;line-height:16px;white-space:pre-wrap;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteDetails{margin-top:6px;}',
      '.dsh-queue-reorder-centerWrap{display:flex;flex-direction:column;gap:8px;border-top:0.5px solid var(--dsw-alias-border-l2);margin-top:8px;padding-top:12px;}',
      '.dsh-queue-reorder-centerSection{display:flex;flex-direction:column;gap:6px;}',
      '.dsh-queue-reorder-centerHost{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;}',
      '.dsh-queue-reorder-centerHostName{font-weight:600;}',
      '.dsh-queue-reorder-centerTag{font-size:11px;padding:1px 6px;border-radius:999px;background:var(--dsw-alias-bg-input);}',
      '.dsh-queue-reorder-centerMeta{font-size:12px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-centerSession{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 0;border-bottom:0.5px solid var(--dsw-alias-border-l1);font-size:12px;}',
      '.dsh-queue-reorder-centerTextarea{width:100%;min-height:64px;box-sizing:border-box;padding:6px 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:inherit;font:inherit;font-size:13px;}',
      '.dsh-queue-reorder-centerHelp{font-size:12px;line-height:20px;}',
      '.dsh-queue-reorder-centerHelpPre{white-space:pre-wrap;word-break:break-word;background:var(--dsw-alias-bg-input);padding:8px;border-radius:6px;}',
    ].join('\n')

    function RemoteDeploymentControl(props) {
      const t = props.t
      const loadRemoteDeployment = props.loadRemoteDeployment
      const saveRemoteDeployment = props.saveRemoteDeployment
      const deployRemoteDeployment = props.deployRemoteDeployment
      const [config, setConfig] = useState(null)
      const [status, setStatus] = useState(null)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState('')
      const idPrefix = useId()
      const loadRef = useRef(loadRemoteDeployment)
      loadRef.current = loadRemoteDeployment

      useEffect(() => {
        let alive = true
        Promise.resolve(loadRef.current()).then(
          (value) => { if (alive) { setConfig(value.config); setStatus(value.status) } },
          (failure) => { if (alive) setError(errorMessageOf(failure)) },
        )
        return () => { alive = false }
      }, [])

      useEffect(() => {
        if (status === null || status.phase !== 'running') return undefined
        let alive = true
        const timer = setTimeout(() => {
          Promise.resolve(loadRef.current()).then(
            (value) => { if (alive) setStatus(value.status) },
            () => {},
          )
        }, 1000)
        return () => { alive = false; clearTimeout(timer) }
      }, [status])

      if (config === null) {
        return h('p', { className: rc.status },
          error === '' ? t('remoteDeploy.loading') : t('remoteDeploy.loadFailed', { message: error }),
        )
      }

      const running = status !== null && status.phase === 'running'
      const updateField = (key, value) => setConfig(previous => ({ ...previous, [key]: value }))
      const field = (key, label, hint, extra = {}) => {
        const id = idPrefix + '-' + key
        return h('div', { className: rc.field, key },
          h('label', { className: rc.label, htmlFor: id }, label),
          h('input', {
            id,
            className: rc.input,
            type: 'text',
            value: config[key],
            inputMode: extra.numeric ? 'numeric' : undefined,
            placeholder: extra.placeholder || '',
            'aria-describedby': hint ? id + '-hint' : undefined,
            onChange: (event) => updateField(key, event.currentTarget.value),
          }),
          hint ? h('span', { id: id + '-hint', className: rc.hint }, hint) : null,
        )
      }
      const save = async () => {
        if (busy !== '') return
        setBusy('save')
        setNotice('')
        setError('')
        try {
          const result = await saveRemoteDeployment(config)
          setConfig(result.config)
          setStatus(result.status)
          setNotice(t('remoteDeploy.saved'))
        } catch (failure) {
          setError(errorMessageOf(failure))
        } finally {
          setBusy('')
        }
      }
      const deploy = async () => {
        if (busy !== '') return
        setBusy('deploy')
        setNotice('')
        setError('')
        try {
          const saved = await saveRemoteDeployment(config)
          setConfig(saved.config)
          const started = await deployRemoteDeployment()
          setStatus(started)
        } catch (failure) {
          setError(errorMessageOf(failure))
        } finally {
          setBusy('')
        }
      }
      const succeeded = status !== null && status.phase === 'success' && status.url
      const successBlock = succeeded
        ? h('div', { className: rc.result, 'data-remote-result': '1' },
            h('div', { className: rc.qr },
              h('div', { role: 'img', 'aria-label': t('remoteDeploy.qrAlt'), dangerouslySetInnerHTML: { __html: status.qrSvg } }),
            ),
            h('div', null,
              h('p', { className: rc.status }, t('remoteDeploy.done')),
              h('p', null, t('remoteDeploy.url') + ': ',
                h('a', { className: rc.link, href: status.url, target: '_blank', rel: 'noreferrer' }, status.url),
              ),
              h('p', null, h('a', { className: rc.link, href: status.url + 'app.apk' }, t('remoteDeploy.downloadApk'))),
              status.reachable === false ? h('p', { className: rc.error }, t('remoteDeploy.unreachable')) : null,
            ),
          )
        : null

      return h('div', { className: 'dsh-queue-reorder-remoteDeploy', 'data-remote-deployment': '1' },
        h('div', { className: rc.head },
          h('div', { className: rc.title }, t('remoteDeploy.title')),
          h('p', { className: rc.desc }, t('remoteDeploy.description')),
        ),
        h('div', { className: rc.grid },
          field('domain', t('remoteDeploy.domain'), t('remoteDeploy.domainHint'), { placeholder: 'example.com' }),
          field('port', t('remoteDeploy.port'), '', { numeric: true, placeholder: '19393' }),
          field('sshHost', t('remoteDeploy.sshHost'), t('remoteDeploy.sshHostHint')),
          field('sshUser', t('remoteDeploy.sshUser'), '', { placeholder: 'xidear' }),
          field('sshPort', t('remoteDeploy.sshPort'), '', { numeric: true, placeholder: '22' }),
          field('sshKeyPath', t('remoteDeploy.sshKeyPath'), t('remoteDeploy.sshKeyPathHint'), { placeholder: '~/.ssh/id_ed25519' }),
          field('dshUrl', t('remoteDeploy.dshUrl'), t('remoteDeploy.dshUrlHint'), { placeholder: 'https://example.com:8443' }),
        ),
        h('div', { className: rc.actions },
          h('button', { type: 'button', className: rc.button, disabled: busy !== '', onClick: () => { void save() } },
            busy === 'save' ? t('remoteDeploy.saving') : t('remoteDeploy.save')),
          h('button', { type: 'button', className: rc.button + ' ' + rc.primary, disabled: busy !== '' || running, onClick: () => { void deploy() } },
            running || busy === 'deploy' ? t('remoteDeploy.deploying') : t('remoteDeploy.deploy')),
        ),
        notice !== '' ? h('p', { className: rc.status, role: 'status' }, notice) : null,
        error !== '' ? h('p', { className: rc.error, role: 'alert' }, error) : null,
        running ? h('p', { className: rc.status, role: 'status' }, t('remoteDeploy.step', { step: status.step || '' })) : null,
        status !== null && status.phase === 'error'
          ? h('p', { className: rc.error, role: 'alert' }, t('remoteDeploy.failed', { message: status.error || '' }))
          : null,
        successBlock,
        status !== null && status.log
          ? h('details', { className: rc.details },
              h('summary', null, t('remoteDeploy.log')),
              h('pre', { className: rc.log }, status.log),
            )
          : null,
      )
    }

    function remoteCenterInviteText(centerUrl, code, name) {
      return [
        '请把本机 DSH 接入 MMDB Remote 中心点：',
        '中心地址：' + centerUrl,
        '中心口令：' + code,
        '本机名称：' + (name || '本机名'),
        '步骤：设置 → DSH 增强 → 远程访问 → 多机互联 → 填上面三项 → 点击「加入中心点」。',
        '加入后点左侧导航的「远程会话」→ 选任意一台 DSH 的会话 → 在右边看对话、在底部直接发消息或停止当前回合。',
      ].join('\n')
    }

    const REMOTE_SESSIONS_PANEL = 'mmdb-remote-sessions'
    const REMOTE_SESSION_ROW_LIMIT = 60
    const REMOTE_SESSIONS_CSS = [
      '.dsh-queue-reorder-remotePage{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;}',
      '.dsh-queue-reorder-remotePage *{box-sizing:border-box;}',
      '.dsh-queue-reorder-remoteHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:calc(20px + var(--dsh-frame-top-clearance,0px)) 24px 14px;border-bottom:0.5px solid var(--dsw-alias-border-l2);}',
      '.dsh-queue-reorder-remoteHead h1{margin:0;font-size:20px;font-weight:600;line-height:28px;}',
      '.dsh-queue-reorder-remoteHead p{margin:3px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteHeadActions{display:flex;align-items:center;gap:12px;flex:none;padding-top:4px;}',
      '.dsh-queue-reorder-remoteMetric{font-size:12px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;}',
      '.dsh-queue-reorder-remoteBody{display:flex;flex:1;min-height:0;min-width:0;}',
      '.dsh-queue-reorder-remoteSide{display:flex;flex-direction:column;width:clamp(260px,30%,360px);min-width:0;min-height:0;border-right:0.5px solid var(--dsw-alias-border-l2);}',
      '.dsh-queue-reorder-remoteSearchWrap{display:flex;align-items:center;gap:6px;padding:12px 12px 6px;}',
      '.dsh-queue-reorder-remoteSearch{flex:1;min-width:0;height:34px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font-size:13px;}',
      '.dsh-queue-reorder-remoteSearch:focus-visible,.dsh-queue-reorder-remoteTextarea:focus-visible,.dsh-queue-reorder-remoteButton:focus-visible,.dsh-queue-reorder-remoteSession:focus-visible,.dsh-queue-reorder-remoteHostHead:focus-visible,.dsh-queue-reorder-remoteWorkspaceHead:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px;}',
      '.dsh-queue-reorder-remoteHostList{flex:1;min-height:0;overflow:auto;padding:0 8px 20px;}',
      '.dsh-queue-reorder-remoteHostSection{display:flex;flex-direction:column;gap:2px;margin-bottom:10px;}',
      '.dsh-queue-reorder-remoteHostHead{display:flex;align-items:center;gap:6px;position:sticky;top:0;z-index:1;width:100%;padding:8px 4px 5px;border:0;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:600;text-align:left;cursor:pointer;}',
      '.dsh-queue-reorder-remoteHostHead:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteHostChevron{display:inline-block;flex:none;width:12px;color:var(--dsw-alias-label-tertiary);font-size:10px;line-height:1;transition:transform .12s ease;}',
      '.dsh-queue-reorder-remoteHostChevronOpen{transform:rotate(90deg);}',
      '.dsh-queue-reorder-remoteHostBody{display:flex;flex-direction:column;gap:2px;}',
      '.dsh-queue-reorder-remoteHostBody[hidden]{display:none;}',
      '.dsh-queue-reorder-remoteWorkspaceList{display:flex;flex-direction:column;gap:2px;}',
      '.dsh-queue-reorder-remoteWorkspace{display:flex;flex-direction:column;gap:2px;margin-left:2px;padding-left:8px;border-left:1px solid var(--dsw-alias-border-l2);}',
      '.dsh-queue-reorder-remoteWorkspaceHead{display:flex;align-items:center;flex-wrap:wrap;gap:2px 6px;width:100%;padding:5px 4px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:500;text-align:left;cursor:pointer;}',
      '.dsh-queue-reorder-remoteWorkspaceHead:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteWorkspaceChevron{display:inline-block;flex:none;width:10px;color:var(--dsw-alias-label-tertiary);font-size:9px;line-height:1;transition:transform .12s ease;}',
      '.dsh-queue-reorder-remoteWorkspaceChevronOpen{transform:rotate(90deg);}',
      '.dsh-queue-reorder-remoteWorkspaceName{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dsh-queue-reorder-remoteWorkspaceCount{flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteWorkspacePath{flex-basis:100%;min-width:0;padding-left:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteWorkspaceBody{display:flex;flex-direction:column;gap:2px;padding-left:10px;}',
      '.dsh-queue-reorder-remoteWorkspaceBody[hidden]{display:none;}',
      '.dsh-queue-reorder-remoteHostHeadName{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsh-queue-reorder-remoteBadge{flex:none;padding:0 6px;border-radius:999px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary);font-size:10px;font-weight:500;line-height:17px;}',
      '.dsh-queue-reorder-remoteHostMeta{flex:none;margin-left:auto;font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteDot{flex:none;width:6px;height:6px;border-radius:999px;background:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteDotOn{background:var(--dsw-alias-state-success-primary);}',
      '.dsh-queue-reorder-remoteSession{display:flex;flex-direction:column;gap:2px;width:100%;padding:7px 8px;border:0;border-radius:var(--dsw-radius-md);background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;}',
      '.dsh-queue-reorder-remoteSession:hover{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteSession[aria-current="true"]{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteSessionTop{display:flex;align-items:flex-start;gap:6px;width:100%;}',
      '.dsh-queue-reorder-remoteSessionTitle{flex:1;min-width:0;font-size:13px;font-weight:500;line-height:18px;color:var(--dsw-alias-label-primary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;}',
      '.dsh-queue-reorder-remoteSessionMeta{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.dsh-queue-reorder-remoteRunTag{flex:none;padding:0 5px;border-radius:999px;background:var(--dsw-alias-state-success-secondary);color:var(--dsw-alias-state-success-primary);font-size:10px;font-weight:500;line-height:17px;}',
      '.dsh-queue-reorder-remoteNote{margin:4px 4px 8px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteError{margin:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;}',
      '.dsh-queue-reorder-remoteLoading{margin:8px 4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteConversation{display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;}',
      '.dsh-queue-reorder-remoteNative{display:block;width:100%;height:100%;min-height:0;flex:1;border:0;background:var(--dsw-alias-bg-base);}',
      '.dsh-queue-reorder-remoteWelcome{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:32px;text-align:center;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteWelcomeMark{display:flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:999px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteWelcome h2{margin:4px 0 0;font-size:16px;font-weight:600;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteWelcome p{margin:0;max-width:460px;font-size:12px;line-height:20px;}',
      '.dsh-queue-reorder-remoteConvHead{display:flex;align-items:center;gap:12px;padding:12px 20px;border-bottom:0.5px solid var(--dsw-alias-border-l2);}',
      '.dsh-queue-reorder-remoteConvTitleWrap{flex:1;min-width:0;}',
      '.dsh-queue-reorder-remoteConvTitle{margin:0;font-size:15px;font-weight:600;line-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.dsh-queue-reorder-remoteConvMeta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin-top:2px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteConvMeta>span{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsh-queue-reorder-remoteConvActions{display:flex;flex:none;align-items:center;gap:8px;}',
      '.dsh-queue-reorder-remoteTranscript{flex:1;min-height:0;overflow:auto;padding:14px 20px 24px;}',
      '.dsh-queue-reorder-remoteOlderRow{display:flex;justify-content:center;padding-bottom:12px;}',
      '.dsh-queue-reorder-remoteThread{display:flex;flex-direction:column;gap:14px;max-width:860px;margin:0 auto;}',
      '.dsh-queue-reorder-remoteMessage{display:flex;flex-direction:column;gap:4px;max-width:100%;}',
      '.dsh-queue-reorder-remoteMessageRole{font-size:11px;font-weight:600;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteMessageUser{align-self:flex-end;max-width:min(88%,720px);padding:10px 14px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-module-platform);}',
      '.dsh-queue-reorder-remoteMessageAssistant{align-self:stretch;padding:2px 2px 0;}',
      '.dsh-queue-reorder-remoteMessageText{font-size:13px;line-height:21px;white-space:pre-wrap;overflow-wrap:anywhere;}',
      '.dsh-queue-reorder-remoteMessageNote{font-size:11px;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-queue-reorder-remoteTool{border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);padding:6px 10px;font-size:12px;}',
      '.dsh-queue-reorder-remoteTool summary{cursor:pointer;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteToolBody{margin:6px 0 2px;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:11px/17px ui-monospace,Menlo,monospace;color:var(--dsw-alias-label-secondary);}',
      '.dsh-queue-reorder-remoteComposer{flex:none;border-top:0.5px solid var(--dsw-alias-border-l2);padding:12px 20px 16px;}',
      '.dsh-queue-reorder-remoteComposerInner{display:flex;align-items:flex-end;gap:8px;max-width:860px;margin:0 auto;}',
      '.dsh-queue-reorder-remoteTextarea{flex:1;min-height:44px;max-height:160px;resize:vertical;padding:9px 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;}',
      '.dsh-queue-reorder-remoteButton{display:inline-flex;align-items:center;justify-content:center;flex:none;min-height:32px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer;}',
      '.dsh-queue-reorder-remoteButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);}',
      '.dsh-queue-reorder-remoteButton:disabled{opacity:.45;cursor:default;}',
      '.dsh-queue-reorder-remoteButtonPrimary{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary);color:#fff;}',
    ].join('\n')

    function RemoteSessionsIcon(props) {
      const size = typeof props?.size === 'number' && props.size > 0 ? props.size : 16
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'M3 12h18' }),
        h('path', { d: 'M12 3c2.6 3.2 4 6.2 4 9s-1.4 5.8-4 9c-2.6-3.2-4-6.2-4-9s1.4-5.8 4-9z' }),
      )
    }

    function remoteSessionRowTitle(session, t) {
      return session !== null && session !== undefined && typeof session.title === 'string' && session.title.trim() !== ''
        ? session.title : t('remoteSession.untitled')
    }

    function remoteSessionFirstPrompt(transcript) {
      if (transcript === null || transcript === undefined || transcript.status !== 'ready' || !Array.isArray(transcript.items)) return ''
      const item = transcript.items.find(entry => entry?.role === 'user' && typeof entry.text === 'string' && entry.text.trim() !== '')
      if (item === undefined) return ''
      const first = item.text.trim().split('\n')[0].trim()
      return first.length > 80 ? first.slice(0, 80) + '…' : first
    }

    function remoteSessionWhen(ms) {
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return ''
      try {
        const date = new Date(ms)
        const now = new Date()
        if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        return date.toLocaleDateString([], { month: 'numeric', day: 'numeric' })
      } catch { return '' }
    }

    const REMOTE_SESSIONS_COLLAPSED_KEY = 'dsh-better.remote-sessions.collapsed.v1'
    const REMOTE_SESSIONS_WORKSPACES_KEY = 'dsh-better.remote-sessions.expanded-workspaces.v1'
    const REMOTE_SESSION_LIST_TTL_MS = 15000
    const REMOTE_TRANSCRIPT_TTL_MS = 15000
    const REMOTE_TRANSCRIPT_CACHE_LIMIT = 40
    const remoteSessionListCache = new Map()
    const remoteTranscriptCache = new Map()
    function remoteTranscriptCacheKey(hostId, sessionId) {
      return hostId + '\u0000' + sessionId
    }
    function rememberRemoteTranscript(key, value) {
      remoteTranscriptCache.delete(key)
      remoteTranscriptCache.set(key, value)
      while (remoteTranscriptCache.size > REMOTE_TRANSCRIPT_CACHE_LIMIT) {
        const oldest = remoteTranscriptCache.keys().next().value
        if (oldest === undefined) break
        remoteTranscriptCache.delete(oldest)
      }
    }
    function readRemoteCollapsedHosts() {
      try {
        const raw = globalThis.localStorage?.getItem(REMOTE_SESSIONS_COLLAPSED_KEY)
        if (typeof raw !== 'string') return null
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return null
        return parsed.filter(value => typeof value === 'string')
      } catch { return null }
    }
    function readRemoteExpandedWorkspaces() {
      try {
        const raw = globalThis.localStorage?.getItem(REMOTE_SESSIONS_WORKSPACES_KEY)
        if (typeof raw !== 'string') return []
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed.filter(value => typeof value === 'string') : []
      } catch { return [] }
    }
    function remoteWorkspaceKey(hostId, cwd) {
      return hostId + '\u0000' + cwd
    }
    function remoteWorkspaceName(cwd) {
      if (typeof cwd !== 'string' || cwd.trim() === '') return ''
      const parts = cwd.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean)
      return parts.length > 0 ? parts[parts.length - 1] : cwd
    }

    function remoteNativeSessionUrl(center, host, selected, selfHostId) {
      if (center === null || center === undefined || host === null || host === undefined || selected === null) return ''
      if (host.hostId === selfHostId || host.webTunnel !== true) return ''
      const base = center.config?.centerUrl
      if (typeof base !== 'string' || base === '') return ''
      return base.replace(/\/+$/, '') + '/remote-ui-open/' + encodeURIComponent(host.hostId)
        + '?session=' + encodeURIComponent(selected.sessionId)
    }

    function RemoteSessionsPage(props) {
      const t = props.t
      const [center, setCenter] = useState(null)
      const [centerError, setCenterError] = useState('')
      const [hosts, setHosts] = useState(null)
      const [hostsError, setHostsError] = useState('')
      const [sessionsByHost, setSessionsByHost] = useState(() => {
        const initial = {}
        for (const [hostId, entry] of remoteSessionListCache) initial[hostId] = { status: 'ready', items: entry.items, error: '', fetchedAt: entry.fetchedAt, archivedCount: entry.archivedCount ?? 0 }
        return initial
      })
      const [query, setQuery] = useState('')
      const [selected, setSelected] = useState(null)
      const [transcript, setTranscript] = useState(null)
      const [refreshToken, setRefreshToken] = useState(0)
      const [promptText, setPromptText] = useState('')
      const [promptBusy, setPromptBusy] = useState(false)
      const [stopping, setStopping] = useState(false)
      const [notice, setNotice] = useState('')
      const [actionError, setActionError] = useState('')
      const [collapsedHosts, setCollapsedHosts] = useState(() => {
        const stored = readRemoteCollapsedHosts()
        return stored === null ? null : new Set(stored)
      })
      const [expandedWorkspaces, setExpandedWorkspaces] = useState(() => new Set(readRemoteExpandedWorkspaces()))
      const autoScrollRef = useRef(false)
      const transcriptRef = useRef(null)
      const loadsRef = useRef(new Set())
      const transcriptRequestSeqRef = useRef(0)
      const transcriptFetchingRef = useRef('')
      // A previously native-capable host must not drop the iframe for a brief tunnel blip.
      const nativeHostsRef = useRef(new Set())

      useEffect(() => {
        let alive = true
        Promise.resolve(props.loadRemoteCenter()).then(
          (value) => { if (alive) { setCenter(value); setCenterError('') } },
          (failure) => { if (alive) setCenterError(errorMessageOf(failure)) },
        )
        return () => { alive = false }
      }, [])

      const selfHostId = center !== null && center !== undefined && typeof center.hostId === 'string' ? center.hostId : ''
      const joined = selfHostId !== ''
      if (hosts !== null) {
        for (const host of hosts) {
          if (host.webTunnel === true) nativeHostsRef.current.add(host.hostId)
        }
      }
      const selectedHost = selected === null || hosts === null ? null : hosts.find(host => host.hostId === selected.hostId) ?? null
      const nativeHost = selectedHost !== null && (selectedHost.webTunnel === true || nativeHostsRef.current.has(selectedHost.hostId))
        ? { ...selectedHost, webTunnel: true } : selectedHost
      const nativeUrl = remoteNativeSessionUrl(center, nativeHost, selected, selfHostId)

      useEffect(() => {
        if (!joined) return undefined
        let alive = true
        const refresh = () => {
          Promise.resolve(props.loadRemoteCenterHosts()).then(
            (value) => { if (alive) { setHosts(Array.isArray(value.hosts) ? value.hosts : []); setHostsError('') } },
            (failure) => { if (alive) setHostsError(errorMessageOf(failure)) },
          )
        }
        refresh()
        const timer = setInterval(refresh, 5000)
        return () => { alive = false; clearInterval(timer) }
      }, [joined])

      const fetchHostSessions = async (hostId, options = {}) => {
        const force = options.force === true
        const cached = remoteSessionListCache.get(hostId)
        if (!force && cached !== undefined && Date.now() - cached.fetchedAt < REMOTE_SESSION_LIST_TTL_MS) {
          setSessionsByHost(previous => {
            const old = previous[hostId]
            if (old !== undefined && old.status === 'ready' && old.fetchedAt === cached.fetchedAt) return previous
            return { ...previous, [hostId]: { status: 'ready', items: cached.items, error: '', fetchedAt: cached.fetchedAt, archivedCount: cached.archivedCount ?? 0 } }
          })
          return
        }
        if (loadsRef.current.has(hostId)) return
        loadsRef.current.add(hostId)
        setSessionsByHost(previous => {
          const old = previous[hostId]
          if (old !== undefined && Array.isArray(old.items)) return { ...previous, [hostId]: { ...old, status: 'ready', refreshing: true, error: '' } }
          if (cached !== undefined) return { ...previous, [hostId]: { status: 'ready', items: cached.items, error: '', fetchedAt: cached.fetchedAt, archivedCount: cached.archivedCount ?? 0, refreshing: true } }
          return { ...previous, [hostId]: { status: 'loading', refreshing: true, error: '' } }
        })
        try {
          const value = await props.listRemoteCenterSessions(hostId)
          const items = (Array.isArray(value.items) ? value.items : []).filter(item =>
            item !== null && typeof item === 'object' && typeof item.sessionId === 'string' && item.sessionId !== ''
            && item.origin !== 'subagent' && item.origin !== 'side')
          const archivedCount = items.filter(item => item.archived === true).length
          const fetchedAt = Date.now()
          remoteSessionListCache.set(hostId, { items, fetchedAt, archivedCount })
          setSessionsByHost(previous => ({ ...previous, [hostId]: { status: 'ready', items, error: '', fetchedAt, refreshing: false, archivedCount } }))
        } catch (failure) {
          setSessionsByHost(previous => {
            const old = previous[hostId]
            if (old !== undefined && Array.isArray(old.items)) return { ...previous, [hostId]: { ...old, refreshing: false, error: errorMessageOf(failure), fetchedAt: Date.now() } }
            return { ...previous, [hostId]: { status: 'error', error: errorMessageOf(failure), refreshing: false, fetchedAt: Date.now() } }
          })
        } finally {
          loadsRef.current.delete(hostId)
        }
      }

      useEffect(() => {
        if (hosts === null) return
        const now = Date.now()
        for (const host of hosts) {
          if (host.online !== true) continue
          const state = sessionsByHost[host.hostId]
          if (state === undefined) void fetchHostSessions(host.hostId)
          else if ((state.status === 'ready' || state.status === 'error') && now - (state.fetchedAt ?? 0) >= REMOTE_SESSION_LIST_TTL_MS) void fetchHostSessions(host.hostId)
        }
      }, [hosts, sessionsByHost])

      useEffect(() => {
        if (collapsedHosts !== null || hosts === null || hosts.length === 0) return
        // First visit: start folded so a host with hundreds of sessions cannot flood the page.
        setCollapsedHosts(new Set(hosts.map(host => host.hostId)))
      }, [hosts, collapsedHosts])

      useEffect(() => {
        if (collapsedHosts === null) return
        try { globalThis.localStorage?.setItem(REMOTE_SESSIONS_COLLAPSED_KEY, JSON.stringify([...collapsedHosts])) } catch { /* storage unavailable */ }
      }, [collapsedHosts])

      useEffect(() => {
        try { globalThis.localStorage?.setItem(REMOTE_SESSIONS_WORKSPACES_KEY, JSON.stringify([...expandedWorkspaces])) } catch { /* storage unavailable */ }
      }, [expandedWorkspaces])

      useEffect(() => {
        if (selected === null || nativeUrl !== '') return undefined
        const hostId = selected.hostId
        const sessionId = selected.sessionId
        const key = remoteTranscriptCacheKey(hostId, sessionId)
        const cached = remoteTranscriptCache.get(key)
        const force = refreshToken !== 0
        const requestSeq = ++transcriptRequestSeqRef.current
        let alive = true
        if (cached !== undefined) {
          setTranscript({ hostId, sessionId, status: 'ready', items: cached.items, hasMore: cached.hasMore, error: '', olderBusy: false, fetchedAt: cached.fetchedAt })
        } else {
          setTranscript({ hostId, sessionId, status: 'loading', items: [], hasMore: false, error: '', olderBusy: false })
        }
        if (!force && cached !== undefined && Date.now() - cached.fetchedAt < REMOTE_TRANSCRIPT_TTL_MS) {
          return () => { alive = false }
        }
        transcriptFetchingRef.current = key
        Promise.resolve(props.readRemoteCenterSession({ hostId, sessionId })).then(
          (value) => {
            if (!alive || requestSeq !== transcriptRequestSeqRef.current) return
            const items = Array.isArray(value.items) ? value.items : []
            const hasMore = value.hasMore === true
            const fetchedAt = Date.now()
            rememberRemoteTranscript(key, { items, hasMore, cursor: typeof value.cursor === 'number' ? value.cursor : null, fetchedAt })
            setTranscript(previous => previous !== null && previous.hostId === hostId && previous.sessionId === sessionId
              ? { ...previous, status: 'ready', items, hasMore, error: '', olderBusy: false, fetchedAt }
              : previous)
          },
          (failure) => {
            if (!alive || requestSeq !== transcriptRequestSeqRef.current) return
            setTranscript(previous => {
              if (previous === null || previous.hostId !== hostId || previous.sessionId !== sessionId) return previous
              if (Array.isArray(previous.items) && previous.items.length > 0) return { ...previous, error: errorMessageOf(failure), olderBusy: false }
              return { hostId, sessionId, status: 'error', items: [], hasMore: false, error: errorMessageOf(failure), olderBusy: false }
            })
          },
        ).finally(() => {
          if (requestSeq === transcriptRequestSeqRef.current) transcriptFetchingRef.current = ''
        })
        return () => { alive = false }
      }, [selected?.hostId, selected?.sessionId, refreshToken, nativeUrl])

      useEffect(() => {
        if (selected === null || nativeUrl !== '') return undefined
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          const key = remoteTranscriptCacheKey(selected.hostId, selected.sessionId)
          if (transcriptFetchingRef.current === key) return
          const cached = remoteTranscriptCache.get(key)
          if (cached === undefined) return
          if (Date.now() - cached.fetchedAt < REMOTE_TRANSCRIPT_TTL_MS) return
          setRefreshToken(value => value + 1)
        }, 5000)
        return () => clearInterval(timer)
      }, [selected?.hostId, selected?.sessionId, nativeUrl])

      useEffect(() => {
        if (transcript === null || transcript.status !== 'ready' || autoScrollRef.current !== true) return
        const node = transcriptRef.current
        if (node === null) return
        node.scrollTop = node.scrollHeight
        autoScrollRef.current = false
      }, [transcript])

      const reloadHosts = () => {
        Promise.resolve(props.loadRemoteCenterHosts()).then(
          (value) => { setHosts(Array.isArray(value.hosts) ? value.hosts : []); setHostsError('') },
          (failure) => setHostsError(errorMessageOf(failure)),
        )
      }

      const refreshAll = () => {
        reloadHosts()
        setRefreshToken(value => value + 1)
        for (const host of hosts ?? []) {
          if (host.online === true) void fetchHostSessions(host.hostId, { force: true })
        }
      }

      const chooseSession = (host, session) => {
        if (host.hostId === selfHostId) {
          props.openLocalSession(session.sessionId)
          return
        }
        setNotice('')
        setActionError('')
        if (selected !== null && selected.hostId === host.hostId && selected.sessionId === session.sessionId) {
          setRefreshToken(value => value + 1)
          return
        }
        setRefreshToken(0)
        setPromptText('')
        setTranscript(null)
        setSelected({ hostId: host.hostId, sessionId: session.sessionId })
        autoScrollRef.current = true
      }

      const loadOlder = async () => {
        if (selected === null || transcript === null || transcript.status !== 'ready' || transcript.hasMore !== true || transcript.olderBusy === true) return
        const oldest = transcript.items.length > 0 ? transcript.items[0].seq : undefined
        if (typeof oldest !== 'number') return
        const hostId = selected.hostId
        const sessionId = selected.sessionId
        setTranscript(previous => previous !== null && previous.hostId === hostId && previous.sessionId === sessionId ? { ...previous, olderBusy: true, error: '' } : previous)
        try {
          const value = await props.readRemoteCenterSession({ hostId, sessionId, beforeSeq: oldest })
          setTranscript(previous => {
            if (previous === null || previous.hostId !== hostId || previous.sessionId !== sessionId) return previous
            const seen = new Set(previous.items.map(item => item.seq))
            const older = (Array.isArray(value.items) ? value.items : []).filter(item => !seen.has(item.seq))
            const next = { ...previous, items: [...older, ...previous.items], hasMore: value.hasMore === true, olderBusy: false }
            rememberRemoteTranscript(remoteTranscriptCacheKey(hostId, sessionId), { items: next.items, hasMore: next.hasMore, cursor: null, fetchedAt: Date.now() })
            return next
          })
        } catch (failure) {
          setTranscript(previous => previous !== null && previous.hostId === hostId && previous.sessionId === sessionId ? { ...previous, olderBusy: false, error: errorMessageOf(failure) } : previous)
        }
      }

      const sendPrompt = async () => {
        if (selected === null || promptBusy || promptText.trim() === '') return
        const hostId = selected.hostId
        const sessionId = selected.sessionId
        setPromptBusy(true)
        setNotice('')
        setActionError('')
        try {
          await props.sendRemoteCenterPrompt({ hostId, sessionId, text: promptText })
          setPromptText('')
          setNotice(t('remoteSession.sent'))
          remoteTranscriptCache.delete(remoteTranscriptCacheKey(hostId, sessionId))
          window.setTimeout(() => {
            autoScrollRef.current = true
            setRefreshToken(value => value + 1)
            void fetchHostSessions(hostId, { force: true })
          }, 1200)
        } catch (failure) {
          setActionError(t('remoteSession.sendFailed', { message: errorMessageOf(failure) }))
        } finally {
          setPromptBusy(false)
        }
      }

      const stopTurn = async () => {
        if (selected === null || stopping) return
        const hostId = selected.hostId
        const sessionId = selected.sessionId
        setStopping(true)
        setActionError('')
        try {
          await props.cancelRemoteCenterSession({ hostId, sessionId })
          setNotice(t('remoteSession.stopped'))
          remoteTranscriptCache.delete(remoteTranscriptCacheKey(hostId, sessionId))
          window.setTimeout(() => {
            setRefreshToken(value => value + 1)
            void fetchHostSessions(hostId, { force: true })
          }, 1000)
        } catch (failure) {
          setActionError(t('remoteSession.stopFailed', { message: errorMessageOf(failure) }))
        } finally {
          setStopping(false)
        }
      }

      const needle = query.trim().toLowerCase()
      const orderedHosts = hosts === null ? [] : [...hosts].sort((left, right) =>
        (left.hostId === selfHostId ? 0 : 1) - (right.hostId === selfHostId ? 0 : 1)
        || Number(right.online === true) - Number(left.online === true)
        || String(left.name ?? '').localeCompare(String(right.name ?? '')))
      const onlineCount = hosts === null ? 0 : hosts.filter(host => host.online === true).length
      const selectedMeta = selected === null || sessionsByHost[selected.hostId] === undefined
        ? null : (sessionsByHost[selected.hostId].items ?? []).find(session => session.sessionId === selected.sessionId) ?? null
      const selectedTitle = selected === null ? ''
        : (selectedMeta !== null ? remoteSessionRowTitle(selectedMeta, t) : (remoteSessionFirstPrompt(transcript) || t('remoteSession.untitled')))

      const toggleHost = (hostId) => setCollapsedHosts(previous => {
        const next = new Set(previous ?? [])
        if (next.has(hostId)) next.delete(hostId)
        else next.add(hostId)
        return next
      })
      const collapseAllHosts = () => setCollapsedHosts(new Set(orderedHosts.map(host => host.hostId)))
      const expandAllHosts = () => setCollapsedHosts(new Set())
      const allHostsCollapsed = collapsedHosts !== null && orderedHosts.length > 0
        && orderedHosts.every(host => collapsedHosts.has(host.hostId))
      const toggleWorkspace = (key) => setExpandedWorkspaces(previous => {
        const next = new Set(previous)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      })

      const renderSessionRow = (host, session) => h('button', {
        key: session.sessionId,
        type: 'button',
        className: 'dsh-queue-reorder-remoteSession',
        'aria-current': selected !== null && selected.hostId === host.hostId && selected.sessionId === session.sessionId ? 'true' : undefined,
        title: remoteSessionRowTitle(session, t) + (host.hostId === selfHostId ? '\n' + t('remoteSession.openLocal') : ''),
        onClick: () => chooseSession(host, session),
      },
        h('span', { className: 'dsh-queue-reorder-remoteSessionTop' },
          h('span', { className: 'dsh-queue-reorder-remoteSessionTitle' }, remoteSessionRowTitle(session, t)),
          session.running === true ? h('span', { className: 'dsh-queue-reorder-remoteRunTag' }, t('remoteSession.running')) : null,
        ),
        h('span', { className: 'dsh-queue-reorder-remoteSessionMeta' },
          [
            typeof session.title === 'string' && session.title.trim() !== '' ? '' : '#' + session.sessionId.slice(0, 8),
            remoteSessionWhen(session.updatedAt),
          ].filter(Boolean).join(' · ') || session.sessionId),
      )

      const renderHost = (host) => {
        const state = sessionsByHost[host.hostId]
        const allItems = state !== undefined && Array.isArray(state.items) ? state.items : []
        // Match the native DSH sidebar: archived sessions (including Mnemon idle-review
        // runs) stay hidden unless the user explicitly searches for them.
        const visibleItems = needle === '' ? allItems.filter(session => session.archived !== true) : allItems
        const archivedHidden = allItems.length - visibleItems.length
        const items = visibleItems
        const matched = needle === '' ? items : items.filter(session =>
          [session.title, session.cwd, session.sessionId].some(value => typeof value === 'string' && value.toLowerCase().includes(needle)))
        const collapsed = collapsedHosts !== null && collapsedHosts.has(host.hostId) && !(needle !== '' && matched.length > 0)
        const titled = items.filter(session => typeof session.title === 'string' && session.title.trim() !== '').length
        const hostName = host.name || host.hostId
        const bodyId = 'dsh-queue-reorder-remote-host-' + host.hostId
        const body = []
        if (state === undefined) {
          if (host.online === true) body.push(h('p', { key: 'loading', className: 'dsh-queue-reorder-remoteLoading' }, t('remoteSession.sessionsLoading')))
        } else if (state.status === 'loading') {
          body.push(h('p', { key: 'loading', className: 'dsh-queue-reorder-remoteLoading' }, t('remoteSession.sessionsLoading')))
        } else if (state.status === 'error') {
          body.push(h('div', { key: 'error' },
            h('p', { className: 'dsh-queue-reorder-remoteError' }, t('remoteSession.sessionsFailed', { message: state.error })),
            h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton', onClick: () => { void fetchHostSessions(host.hostId) } }, t('remoteSession.retry')),
          ))
        } else if (items.length === 0) {
          body.push(h('p', { key: 'empty', className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.noSessions')))
        } else if (matched.length === 0) {
          body.push(h('p', { key: 'nomatch', className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.noMatch')))
        } else {
          if (titled === 0) body.push(h('p', { key: 'old-host', className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.oldHost')))
          if (archivedHidden > 0) body.push(h('p', { key: 'archived-hidden', className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.archivedHidden', { n: archivedHidden })))
          const workspaceGroups = []
          const workspaceIndex = new Map()
          for (const session of matched) {
            const cwd = typeof session.cwd === 'string' ? session.cwd : ''
            let group = workspaceIndex.get(cwd)
            if (group === undefined) {
              group = { cwd, items: [] }
              workspaceIndex.set(cwd, group)
              workspaceGroups.push(group)
            }
            group.items.push(session)
          }
          const lastUpdated = (group) => group.items.reduce((max, session) => Math.max(max, typeof session.updatedAt === 'number' ? session.updatedAt : 0), 0)
          workspaceGroups.sort((left, right) => lastUpdated(right) - lastUpdated(left))
          body.push(h('div', { key: 'workspaces', className: 'dsh-queue-reorder-remoteWorkspaceList' }, workspaceGroups.map((group, index) => {
            const workspaceKey = remoteWorkspaceKey(host.hostId, group.cwd)
            const workspaceExpanded = expandedWorkspaces.has(workspaceKey)
              || (needle !== '' && group.items.length > 0)
              || (workspaceGroups.length === 1 && needle === '')
            const workspaceShown = group.items.slice(0, REMOTE_SESSION_ROW_LIMIT)
            const workspaceBodyId = bodyId + '-ws-' + index
            return h('section', { key: 'workspace-' + index, className: 'dsh-queue-reorder-remoteWorkspace', 'data-mmdb-remote-workspace': group.cwd },
              h('button', {
                type: 'button',
                className: 'dsh-queue-reorder-remoteWorkspaceHead',
                'aria-expanded': workspaceExpanded ? 'true' : 'false',
                'aria-controls': workspaceBodyId,
                'data-mmdb-workspace-toggle': workspaceKey,
                title: group.cwd || t('remoteSession.noWorkspace'),
                onClick: () => toggleWorkspace(workspaceKey),
              },
                h('span', { className: 'dsh-queue-reorder-remoteWorkspaceChevron' + (workspaceExpanded ? ' dsh-queue-reorder-remoteWorkspaceChevronOpen' : ''), 'aria-hidden': 'true' }, '▸'),
                h('span', { className: 'dsh-queue-reorder-remoteWorkspaceName' }, remoteWorkspaceName(group.cwd) || t('remoteSession.noWorkspace')),
                h('span', { className: 'dsh-queue-reorder-remoteWorkspaceCount' }, t('remoteSession.hostCount', { n: group.items.length })),
                group.cwd === '' ? null : h('span', { className: 'dsh-queue-reorder-remoteWorkspacePath', title: group.cwd }, group.cwd),
              ),
              h('div', { id: workspaceBodyId, className: 'dsh-queue-reorder-remoteWorkspaceBody', hidden: !workspaceExpanded },
                ...(workspaceExpanded ? workspaceShown.map(session => renderSessionRow(host, session)) : []),
              ),
              workspaceExpanded && group.items.length > workspaceShown.length
                ? h('p', { className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.showMoreCount', { total: group.items.length, shown: workspaceShown.length }))
                : null,
            )
          })))
        }
        const hostCount = state !== undefined && state.status === 'ready' ? t('remoteSession.hostCount', { n: items.length }) : ''
        const hostMeta = [host.online === true ? t('remoteSession.online') : t('remoteSession.offline'), hostCount].filter(Boolean).join(' · ')
        return h('section', { key: host.hostId, className: 'dsh-queue-reorder-remoteHostSection', 'data-mmdb-remote-host': host.hostId },
          h('button', {
            type: 'button',
            className: 'dsh-queue-reorder-remoteHostHead',
            'aria-expanded': collapsed ? 'false' : 'true',
            'aria-controls': bodyId,
            'data-mmdb-remote-host-toggle': host.hostId,
            title: collapsed ? t('remoteSession.expandHost', { name: hostName }) : t('remoteSession.collapseHost', { name: hostName }),
            onClick: () => toggleHost(host.hostId),
          },
            h('span', { className: 'dsh-queue-reorder-remoteHostChevron' + (collapsed ? '' : ' dsh-queue-reorder-remoteHostChevronOpen'), 'aria-hidden': 'true' }, '▸'),
            h('span', { className: 'dsh-queue-reorder-remoteDot' + (host.online === true ? ' dsh-queue-reorder-remoteDotOn' : '') }),
            h('span', { className: 'dsh-queue-reorder-remoteHostHeadName', title: hostName }, hostName),
            host.hostId === selfHostId ? h('span', { className: 'dsh-queue-reorder-remoteBadge' }, t('remoteSession.self')) : null,
            h('span', { className: 'dsh-queue-reorder-remoteHostMeta' }, hostMeta),
          ),
          h('div', { id: bodyId, className: 'dsh-queue-reorder-remoteHostBody', hidden: collapsed }, ...(collapsed ? [] : body)),
        )
      }

      const renderItem = (item) => {
        if (item === null || typeof item !== 'object') return null
        if (item.role === 'user') {
          return h('div', { key: 'u' + item.seq, className: 'dsh-queue-reorder-remoteMessage dsh-queue-reorder-remoteMessageUser' },
            h('span', { className: 'dsh-queue-reorder-remoteMessageRole' }, t('remoteSession.you')),
            h('div', { className: 'dsh-queue-reorder-remoteMessageText' }, typeof item.text === 'string' ? item.text : ''),
            typeof item.media === 'number' && item.media > 0
              ? h('span', { className: 'dsh-queue-reorder-remoteMessageNote' }, t('remoteSession.media', { n: item.media })) : null,
          )
        }
        if (item.role === 'assistant') {
          return h('div', { key: 'a' + item.seq, className: 'dsh-queue-reorder-remoteMessage dsh-queue-reorder-remoteMessageAssistant' },
            h('span', { className: 'dsh-queue-reorder-remoteMessageRole' }, t('remoteSession.assistant')),
            h('div', { className: 'dsh-queue-reorder-remoteMessageText' }, typeof item.text === 'string' ? item.text : ''),
          )
        }
        if (item.role === 'tool-call') {
          return h('details', { key: 'c' + item.seq, className: 'dsh-queue-reorder-remoteTool' },
            h('summary', null, t('remoteSession.toolCall', { name: item.name || 'tool' })),
            h('pre', { className: 'dsh-queue-reorder-remoteToolBody' }, typeof item.text === 'string' ? item.text : ''),
          )
        }
        if (item.role === 'tool-result') {
          return h('details', { key: 'r' + item.seq, className: 'dsh-queue-reorder-remoteTool' },
            h('summary', null, item.error === true ? t('remoteSession.toolFailed') : t('remoteSession.toolResult')),
            h('pre', { className: 'dsh-queue-reorder-remoteToolBody' }, typeof item.text === 'string' ? item.text : ''),
          )
        }
        return null
      }

      const sideContent = center === null
        ? h('p', { className: 'dsh-queue-reorder-remoteLoading' }, centerError === '' ? t('remoteSession.loadingCenter') : t('remoteSession.centerFailed', { message: centerError }))
        : !joined
          ? h('div', { className: 'dsh-queue-reorder-remoteNote' },
              h('p', null, t('remoteSession.notJoined')),
              h('p', null, t('remoteSession.settingsPath')),
            )
          : h(React.Fragment, null,
              h('div', { className: 'dsh-queue-reorder-remoteSearchWrap' },
                h('input', {
                  type: 'search',
                  className: 'dsh-queue-reorder-remoteSearch',
                  value: query,
                  placeholder: t('remoteSession.searchPlaceholder'),
                  'aria-label': t('remoteSession.searchPlaceholder'),
                  onChange: (event) => setQuery(event.currentTarget.value),
                }),
                h('button', {
                  type: 'button',
                  className: 'dsh-queue-reorder-remoteButton',
                  'data-mmdb-remote-toggle-all': '1',
                  disabled: hosts === null || hosts.length === 0,
                  title: allHostsCollapsed ? t('remoteSession.expandAll') : t('remoteSession.collapseAll'),
                  onClick: allHostsCollapsed ? expandAllHosts : collapseAllHosts,
                }, allHostsCollapsed ? t('remoteSession.expandAll') : t('remoteSession.collapseAll')),
              ),
              hosts === null
                ? h('p', { className: 'dsh-queue-reorder-remoteLoading' }, hostsError === '' ? t('remoteSession.loadingHosts') : t('remoteSession.hostsFailed', { message: hostsError }))
                : hosts.length === 0
                  ? h('p', { className: 'dsh-queue-reorder-remoteNote' }, t('remoteSession.noHosts'))
                  : h('div', { className: 'dsh-queue-reorder-remoteHostList' }, orderedHosts.map(renderHost)),
            )

      const legacyConversation = selected === null
        ? h('div', { className: 'dsh-queue-reorder-remoteWelcome' },
            h('div', { className: 'dsh-queue-reorder-remoteWelcomeMark' }, h(RemoteSessionsIcon, { size: 30 })),
            h('h2', null, t('remoteSession.pickTitle')),
            h('p', null, t('remoteSession.pickHint')),
          )
        : h(React.Fragment, null,
            h('header', { className: 'dsh-queue-reorder-remoteConvHead' },
              h('div', { className: 'dsh-queue-reorder-remoteConvTitleWrap' },
                h('h2', { className: 'dsh-queue-reorder-remoteConvTitle', title: selectedTitle }, selectedTitle),
                h('div', { className: 'dsh-queue-reorder-remoteConvMeta' },
                  h('span', null, selectedHost === null ? selected.hostId : (selectedHost.name || selected.hostId)),
                  selectedMeta !== null && typeof selectedMeta.cwd === 'string' && selectedMeta.cwd !== '' ? h('span', { title: selectedMeta.cwd }, selectedMeta.cwd) : null,
                  selectedMeta !== null && selectedMeta.running === true ? h('span', { className: 'dsh-queue-reorder-remoteRunTag' }, t('remoteSession.running')) : null,
                  transcript !== null && typeof transcript.fetchedAt === 'number'
                    ? h('span', { title: t('remoteSession.cachedHint') }, t('remoteSession.updatedAt', { time: remoteSessionWhen(transcript.fetchedAt) }))
                    : null,
                ),
              ),
              h('div', { className: 'dsh-queue-reorder-remoteConvActions' },
                h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton', disabled: transcript !== null && transcript.status === 'loading', onClick: () => setRefreshToken(value => value + 1) }, t('remoteSession.refreshTranscript')),
                selectedMeta !== null && selectedMeta.running === true
                  ? h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton', disabled: stopping, onClick: () => { void stopTurn() } }, stopping ? t('remoteSession.stopping') : t('remoteSession.stop'))
                  : null,
              ),
            ),
            h('div', { className: 'dsh-queue-reorder-remoteTranscript', ref: transcriptRef },
              transcript === null || transcript.status === 'loading'
                ? h('p', { className: 'dsh-queue-reorder-remoteLoading' }, t('remoteSession.loadingTranscript'))
                : transcript.status === 'error'
                  ? h('p', { className: 'dsh-queue-reorder-remoteError' }, t('remoteSession.transcriptFailed', { message: transcript.error }))
                  : h(React.Fragment, null,
                      transcript.hasMore === true
                        ? h('div', { className: 'dsh-queue-reorder-remoteOlderRow' },
                            h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton', disabled: transcript.olderBusy === true || transcript.items.length === 0, onClick: () => { void loadOlder() } },
                              transcript.olderBusy === true ? t('remoteSession.loadingOlder') : t('remoteSession.loadOlder')),
                          )
                        : null,
                      transcript.items.length === 0
                        ? h('p', { className: 'dsh-queue-reorder-remoteLoading' }, t('remoteSession.emptyTranscript'))
                        : h('div', { className: 'dsh-queue-reorder-remoteThread' }, transcript.items.map(renderItem)),
                      transcript.error !== '' ? h('p', { className: 'dsh-queue-reorder-remoteError' }, transcript.error) : null,
                    ),
            ),
            h('div', { className: 'dsh-queue-reorder-remoteComposer' },
              h('div', { className: 'dsh-queue-reorder-remoteComposerInner' },
                h('textarea', {
                  className: 'dsh-queue-reorder-remoteTextarea',
                  value: promptText,
                  placeholder: t('remoteSession.inputPlaceholder'),
                  'aria-label': t('remoteSession.inputPlaceholder'),
                  rows: 2,
                  onChange: (event) => setPromptText(event.currentTarget.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' && event.shiftKey !== true && event.nativeEvent?.isComposing !== true) {
                      event.preventDefault()
                      void sendPrompt()
                    }
                  },
                }),
                h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton dsh-queue-reorder-remoteButtonPrimary', disabled: promptBusy || promptText.trim() === '', onClick: () => { void sendPrompt() } },
                  promptBusy ? t('remoteSession.sending') : t('remoteSession.send')),
              ),
              notice !== '' ? h('p', { className: 'dsh-queue-reorder-remoteNote', role: 'status' }, notice) : null,
              actionError !== '' ? h('p', { className: 'dsh-queue-reorder-remoteError', role: 'alert' }, actionError) : null,
            ),
          )

      const conversation = nativeUrl !== ''
        ? h('iframe', {
            key: nativeUrl,
            className: 'dsh-queue-reorder-remoteNative',
            src: nativeUrl,
            title: selectedHost === null ? t('remoteSession.panel') : (selectedHost.name || selectedHost.hostId),
            'data-mmdb-remote-native': '1',
            allow: 'clipboard-read; clipboard-write; fullscreen',
            allowFullScreen: true,
          })
        : legacyConversation

      return h('div', { className: 'dsh-queue-reorder-remotePage', 'data-mmdb-remote-page': '1' },
        h('style', null, REMOTE_SESSIONS_CSS),
        h('header', { className: 'dsh-queue-reorder-remoteHead' },
          h('div', null,
            h('h1', null, t('remoteSession.panel')),
            h('p', null, t('remoteSession.pageDesc')),
          ),
          h('div', { className: 'dsh-queue-reorder-remoteHeadActions' },
            hosts === null ? null : h('span', { className: 'dsh-queue-reorder-remoteMetric' }, t('remoteSession.hostsOnline', { online: onlineCount, total: hosts.length })),
            h('button', { type: 'button', className: 'dsh-queue-reorder-remoteButton', disabled: !joined, onClick: refreshAll }, t('remoteSession.refreshAll')),
          ),
        ),
        h('div', { className: 'dsh-queue-reorder-remoteBody' },
          h('aside', { className: 'dsh-queue-reorder-remoteSide' }, sideContent),
          h('section', { className: 'dsh-queue-reorder-remoteConversation' }, conversation),
        ),
      )
    }

    function RemoteCenterControl(props) {
      const t = props.t
      const [state, setState] = useState(null)
      const [centerUrl, setCenterUrl] = useState('')
      const [code, setCode] = useState('')
      const [name, setName] = useState('')
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState('')
      const [hosts, setHosts] = useState(null)
      const [hostsError, setHostsError] = useState('')
      const [invite, setInvite] = useState('')
      const idPrefix = useId()

      useEffect(() => {
        let alive = true
        Promise.resolve(props.loadRemoteCenter()).then(
          (value) => {
            if (!alive) return
            setState(value)
            if (value !== null && value !== undefined && value.config !== null && value.config !== undefined) {
              setCenterUrl(value.config.centerUrl)
              setCode(value.config.code)
              setName(value.config.name)
            }
          },
          (failure) => { if (alive) setError(errorMessageOf(failure)) },
        )
        return () => { alive = false }
      }, [])

      const joined = state !== null && state !== undefined && typeof state.hostId === 'string' && state.hostId !== ''
      const centerKey = state !== null && state !== undefined && state.config !== null && state.config !== undefined ? state.config.centerUrl : ''

      useEffect(() => {
        if (!joined) return undefined
        let alive = true
        const refresh = () => {
          Promise.resolve(props.loadRemoteCenterHosts()).then(
            (value) => { if (alive) { setHosts(Array.isArray(value.hosts) ? value.hosts : []); setHostsError('') } },
            (failure) => { if (alive) setHostsError(errorMessageOf(failure)) },
          )
        }
        refresh()
        const timer = setInterval(refresh, 5000)
        return () => { alive = false; clearInterval(timer) }
      }, [joined, centerKey])

      if (state === null) return h('p', { className: ccc.meta }, error === '' ? t('remoteCenter.hostsLoading') : t('remoteCenter.hostsFailed', { message: error }))

      const joinCenter = async () => {
        if (busy !== '') return
        setBusy('join')
        setError('')
        setNotice('')
        try {
          const value = await props.saveRemoteCenter({ centerUrl, code, name })
          setState(value)
          if (value !== null && value !== undefined && value.config !== null && value.config !== undefined) {
            setCenterUrl(value.config.centerUrl)
            setCode(value.config.code)
            setName(value.config.name)
          }
          setNotice(t('remoteCenter.joined'))
        } catch (failure) {
          setError(t('remoteCenter.joinFailed', { message: errorMessageOf(failure) }))
        } finally {
          setBusy('')
        }
      }

      const copyInvite = async () => {
        const text = remoteCenterInviteText(centerUrl, code, name)
        setInvite(text)
        try {
          if (navigator.clipboard !== undefined && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(text)
          }
          setNotice(t('remoteCenter.copied'))
        } catch {
          setNotice(t('remoteCenter.copyFailed'))
        }
      }

      const field = (key, label, hint) => h('div', { className: rc.field, key },
        h('label', { className: rc.label, htmlFor: idPrefix + '-' + key }, label),
        h('input', {
          id: idPrefix + '-' + key,
          className: rc.input,
          type: 'text',
          value: key === 'centerUrl' ? centerUrl : key === 'code' ? code : name,
          placeholder: hint,
          onChange: (event) => {
            const value = event.currentTarget.value
            if (key === 'centerUrl') setCenterUrl(value)
            else if (key === 'code') setCode(value)
            else setName(value)
          },
        }),
      )

      const onlineCount = hosts === null ? 0 : hosts.filter(host => host.online === true).length
      const helpText = remoteCenterInviteText(centerUrl || '（中心点地址）', code || '（中心口令）', name || '（本机名）')

      return h('div', { className: ccc.wrap, 'data-mmdb-remote-center': '1' },
        h('div', { className: rc.head },
          h('div', { className: rc.title }, t('remoteCenter.title')),
          h('div', { className: rc.desc }, t('remoteCenter.desc')),
        ),
        h('div', { className: rc.grid },
          field('centerUrl', t('remoteCenter.centerUrl'), t('remoteCenter.centerUrlHint')),
          field('code', t('remoteCenter.code'), t('remoteCenter.codeHint')),
          field('name', t('remoteCenter.name'), t('remoteCenter.nameHint')),
        ),
        h('div', { className: rc.actions },
          h('button', { type: 'button', className: rc.button + ' ' + rc.primary, disabled: busy === 'join', onClick: () => void joinCenter() },
            busy === 'join' ? t('remoteCenter.joining') : t('remoteCenter.join'),
          ),
          h('button', { type: 'button', className: rc.button, onClick: () => void copyInvite() }, t('remoteCenter.copy')),
        ),
        error === '' ? null : h('p', { className: rc.error }, error),
        notice === '' ? null : h('p', { className: rc.status }, notice),
        h('p', { className: rc.status },
          joined ? t('remoteCenter.hostId', { hostId: state.hostId }) + ' · ' + centerKey : t('remoteCenter.notConnected'),
        ),
        invite === '' ? null : h('pre', { className: ccc.helpPre, 'data-mmdb-invite': '1' }, invite),
        h('div', { className: ccc.section },
          h('button', { type: 'button', className: rc.button + ' ' + rc.primary, 'data-mmdb-open-sessions': '1', disabled: !joined, onClick: () => props.openRemoteSessions() },
            t('remoteCenter.openRemoteSessions')),
          h('p', { className: ccc.meta }, t('remoteCenter.openRemoteSessionsHint')),
        ),
        hosts === null ? null : h('div', { className: ccc.section },
          h('div', { className: rc.label }, t('remoteCenter.hosts', { online: onlineCount, total: hosts.length })),
          hostsError === '' ? null : h('p', { className: rc.error }, t('remoteCenter.hostsFailed', { message: hostsError })),
          hosts.length === 0 ? h('p', { className: ccc.meta }, t('remoteCenter.noHosts')) : hosts.map(host => h('div', { key: host.hostId, className: ccc.host },
            h('span', { className: ccc.hostName }, host.name || host.hostId),
            host.hostId === state.hostId ? h('span', { className: ccc.tag }, t('remoteCenter.self')) : null,
            h('span', { className: ccc.meta }, host.online === true ? t('remoteCenter.online') : t('remoteCenter.offline')),
          )),
        ),
        h('details', { className: ccc.help },
          h('summary', null, t('remoteCenter.helpToggle')),
          h('h4', null, t('remoteCenter.help.deployTitle')),
          h('ol', null,
            h('li', null, t('remoteCenter.help.deploy1')),
            h('li', null, t('remoteCenter.help.deploy2')),
            h('li', null, t('remoteCenter.help.deploy3')),
          ),
          h('h4', null, t('remoteCenter.help.connectTitle')),
          h('ol', null,
            h('li', null, t('remoteCenter.help.connect1')),
            h('li', null, t('remoteCenter.help.connect2')),
            h('li', null, t('remoteCenter.help.connect3')),
          ),
          h('h4', null, t('remoteCenter.help.controlTitle')),
          h('ol', null,
            h('li', null, t('remoteCenter.help.control1')),
            h('li', null, t('remoteCenter.help.control2')),
            h('li', null, t('remoteCenter.help.control3')),
          ),
          h('h4', null, t('remoteCenter.help.copyTitle')),
          h('pre', { className: ccc.helpPre }, helpText),
        ),
      )
    }

    function DshBetterPanel(props) {
      const t = props.t
      return h('div', { className: 'dsh-queue-reorder-betterPanel', 'data-dsh-better-panel': '1' },
        h('style', null, CSS + '\n' + BETTER_PANEL_CSS),
        h('header', { className: 'dsh-queue-reorder-betterHeader' },
          h('h1', { className: 'dsh-queue-reorder-betterTitle' }, t('dshBetter.title')),
          h('p', { className: 'dsh-queue-reorder-betterSubtitle' }, t('dshBetter.subtitle')),
        ),
        h('section', { className: 'dsh-queue-reorder-betterCard', 'data-mmdb-card': 'approval' },
          h('h2', { className: 'dsh-queue-reorder-betterCardTitle' }, t('dshBetter.section.approval')),
          h(ApprovalReviewControl, props),
          h(ApprovalAnalysisControl, props),
        ),
        h('section', { className: 'dsh-queue-reorder-betterCard', 'data-mmdb-card': 'input' },
          h('h2', { className: 'dsh-queue-reorder-betterCardTitle' }, t('dshBetter.section.input')),
          h(QueueSubmitControl, props),
        ),
        h('section', { className: 'dsh-queue-reorder-betterCard', 'data-mmdb-card': 'remote' },
          h('h2', { className: 'dsh-queue-reorder-betterCardTitle' }, t('dshBetter.section.remote')),
          h(RemoteDeploymentControl, props),
          h(RemoteCenterControl, props),
        ),
        h('section', { className: 'dsh-queue-reorder-betterCard', 'data-mmdb-card': 'remote-enhancements' },
          h('h2', { className: 'dsh-queue-reorder-betterCardTitle' }, t('dshBetter.section.remoteEnhance')),
          h(RemoteEnhancementControl, props),
        ),
      )
    }

    function QueueReorderBundleConfig(props) {
      return h(DshBetterPanel, props)
    }


    function ApprovalReviewDetail({ callId, sessionId, useChat, t, loadApprovalAnalysis }) {
      const toolName = useChat(snapshot => {
        const call = approvalCallRoot(snapshot, callId)
        return call?.name ?? call?.call?.name
      })
      const argsRaw = useChat(snapshot => {
        const call = approvalCallRoot(snapshot, callId)
        return call?.argsRaw ?? call?.call?.argsRaw
      })
      const [analysis, setAnalysis] = useState(null)
      const [analysisLoading, setAnalysisLoading] = useState(false)
      const analysisLoaderRef = useRef(loadApprovalAnalysis)
      analysisLoaderRef.current = loadApprovalAnalysis
      const isCommandTool = toolName === 'bash' || toolName === 'pwsh' || toolName === 'terminal_send' || toolName === 'run_code'

      useEffect(() => {
        let active = true
        setAnalysis(null)
        if (!isCommandTool || typeof analysisLoaderRef.current !== 'function'
          || typeof sessionId !== 'string' || sessionId === '' || typeof callId !== 'string' || callId === '') {
          setAnalysisLoading(false)
          return undefined
        }
        setAnalysisLoading(true)
        Promise.resolve(analysisLoaderRef.current({ sessionId, callId })).then(
          (value) => {
            if (!active) return
            setAnalysis(value !== null && typeof value === 'object' ? value : null)
            setAnalysisLoading(false)
          },
          () => {
            if (!active) return
            setAnalysis(null)
            setAnalysisLoading(false)
          },
        )
        return () => { active = false }
      }, [callId, sessionId, isCommandTool])

      const style = h('style', null, CSS)
      const args = approvalArgsObject(argsRaw)
      if (args === null) {
        return h(React.Fragment, null, style,
          h('div', { className: arc.root, 'data-approval-review': 'pending' },
            h('p', { className: arc.pending }, t('approval.unavailable')),
          ),
        )
      }
      // plugin_manager always asks DSH for danger-full-access for this one call; its tool
      // schema has no sandbox_permissions field, so recover that fact from the tool identity.
      const mode = approvalString(args.sandbox_permissions) || (toolName === 'plugin_manager' ? 'danger-full-access' : '')
      const view = describeApprovalCall(toolName, args, argsRaw, t)
      const modeLabel = approvalModeText(mode, t)
      const risk = analysis !== null && ['low', 'medium', 'high'].includes(analysis.severity)
        ? analysis.severity
        : view.risk
      const riskClass = risk === 'low' ? arc.riskLow
        : risk === 'medium' ? arc.riskMedium
          : risk === 'high' ? arc.riskHigh : arc.riskUnknown
      const pretty = prettyApprovalArgs(argsRaw)
      const rawRows = [
        h('div', { key: 'tool' },
          h('span', { className: arc.rawLabel }, t('approval.raw.tool')),
          h('span', null, toolName || 'tool'),
        ),
        h('div', { key: 'args' },
          h('span', { className: arc.rawLabel }, t('approval.raw.args')),
          h('pre', { className: arc.rawPre }, clipApprovalText(pretty, 8000) || t('approval.noArgs')),
        ),
      ]
      if (view.why !== '') {
        rawRows.push(h('div', { key: 'why' },
          h('span', { className: arc.rawLabel }, t('approval.raw.why')),
          h('span', null, view.why),
        ))
      }
      let analysisBlock = null
      if (analysis !== null) {
        const steps = Array.isArray(analysis.steps) ? analysis.steps : []
        const reads = Array.isArray(analysis.reads) ? analysis.reads : []
        const changes = Array.isArray(analysis.changes) ? analysis.changes : []
        const evidence = Array.isArray(analysis.evidence) ? analysis.evidence : []
        const isRules = analysis.mode === 'rules'
        const mechanical = analysis.mechanical !== null && typeof analysis.mechanical === 'object' ? analysis.mechanical : null
        const findings = Array.isArray(mechanical?.findings) ? mechanical.findings : []
        const confidence = ['high', 'medium', 'low'].includes(analysis.confidence) ? analysis.confidence : 'medium'
        const riskClassOf = value => value === 'low' ? arc.riskLow
          : value === 'medium' ? arc.riskMedium
            : value === 'high' ? arc.riskHigh : arc.riskUnknown
        const meta = []
        if (!isRules) {
          meta.push(t(analysis.source === 'custom' ? 'approval.ai.source.custom' : 'approval.ai.source.session'))
          if (typeof analysis.provider === 'string' && analysis.provider !== '' && typeof analysis.model === 'string' && analysis.model !== '') {
            meta.push(`${analysis.provider}/${analysis.model}`)
          }
          meta.push(t(`approval.ai.confidence.${confidence}`))
        }
        const head = [
          h('span', { key: 'label', className: arc.aiLabel }, isRules ? t('approval.ai.rulesLabel') : t('approval.ai.label')),
          ...meta.map((text, index) => h('span', { key: `meta-${index}`, className: arc.aiMeta }, text)),
        ]
        const body = [
          h('div', { key: 'head', className: arc.aiHead }, head),
          h('p', { key: 'summary', className: arc.aiSummary }, analysis.summary),
        ]
        if (typeof analysis.attention === 'string' && analysis.attention !== '') {
          body.push(h('p', { key: 'attention', className: arc.aiWatch }, t('approval.ai.attention', { text: analysis.attention })))
        }
        if (steps.length > 0) {
          body.push(h('div', { key: 'steps' }, 
            h('div', { className: arc.kicker }, t('approval.ai.steps')),
            h('ol', { className: arc.aiSteps }, steps.map((step, index) => h('li', { key: index }, step))),
          ))
        }
        if (reads.length > 0 || changes.length > 0) {
          body.push(h('div', { key: 'facts' },
            reads.length === 0 ? null : h('p', { className: arc.aiFact },
              h('strong', null, `${t('approval.ai.reads')} `), reads.join(' · '),
            ),
            changes.length === 0 ? null : h('p', { className: arc.aiFact },
              h('strong', null, `${t('approval.ai.changes')} `), changes.join(' · '),
            ),
          ))
        }
        if (evidence.length > 0) {
          body.push(h('div', { key: 'evidence' },
            h('div', { className: arc.kicker }, t('approval.ai.evidence')),
            h('ul', { className: arc.aiEvidence }, evidence.map((item, index) => {
              const where = [typeof item.file === 'string' && item.file !== '' ? item.file.split(/[\\/]/).pop() : '', Number.isSafeInteger(item.line) ? t('approval.ai.line', { line: item.line }) : ''].filter(Boolean).join(' · ')
              return h('li', { key: index },
                where === '' ? null : h('span', { className: arc.aiEvidenceWhere }, where),
                typeof item.code === 'string' && item.code !== '' ? h('code', { className: arc.aiEvidenceCode }, item.code) : null,
                typeof item.meaning === 'string' && item.meaning !== '' ? h('span', { className: arc.aiEvidenceMeaning }, item.meaning) : null,
              )
            })),
          ))
        }
        if (findings.length > 0) {
          body.push(h('div', { key: 'findings', 'data-approval-findings': String(findings.length) },
            h('div', { className: arc.kicker }, t('approval.ai.findings')),
            h('ul', { className: arc.findingsList }, findings.map((finding, index) => {
              const findingSeverity = ['low', 'medium', 'high'].includes(finding.severity) ? finding.severity : 'medium'
              const where = [typeof finding.file === 'string' && finding.file !== '' ? finding.file.split(/[\\/]/).pop() : '', Number.isSafeInteger(finding.line) ? t('approval.ai.line', { line: finding.line }) : ''].filter(Boolean).join(' · ')
              return h('li', { key: index, className: arc.finding },
                h('div', { className: arc.findingHead },
                  h('span', { className: `${arc.badge} ${riskClassOf(findingSeverity)}` },
                    h('span', { className: arc.dot, 'aria-hidden': 'true' }),
                    t(`approval.risk.${findingSeverity}`),
                  ),
                  h('strong', { className: arc.findingTitle }, finding.title || ''),
                  where === '' ? null : h('span', { className: arc.findingWhere }, where),
                ),
                typeof finding.message === 'string' && finding.message !== '' ? h('p', { className: arc.findingMessage }, finding.message) : null,
                typeof finding.code === 'string' && finding.code !== '' ? h('code', { className: arc.findingCode }, finding.code) : null,
              )
            })),
          ))
        } else if (isRules) {
          body.push(h('p', { key: 'no-findings', className: arc.aiNote }, t('approval.ai.noFindings')))
        }
        if (typeof analysis.fallbackReason === 'string' && analysis.fallbackReason !== '') {
          body.push(h('p', { key: 'fallback', className: arc.aiNote }, t('approval.ai.fallback', { reason: analysis.fallbackReason })))
        }
        body.push(h('p', { key: 'note', className: arc.aiNote }, isRules ? t('approval.ai.rulesNote') : t('approval.ai.note')))
        analysisBlock = h('div', {
          className: arc.ai,
          'data-approval-analysis': 'ready',
          'data-approval-analysis-mode': isRules ? 'rules' : 'model',
        }, body)
      } else if (analysisLoading && isCommandTool) {
        analysisBlock = h('div', { className: arc.ai, 'data-approval-analysis': 'loading' },
          h('p', { className: arc.aiLoading }, t('approval.ai.loading')),
        )
      }
      return h(React.Fragment, null, style,
        h('div', {
          className: arc.root,
          'data-approval-review': risk,
          'data-approval-tool': toolName || '',
        },
          h('div', { className: arc.tags },
            h('span', { className: `${arc.badge} ${riskClass}` },
              h('span', { className: arc.dot, 'aria-hidden': 'true' }),
              t(`approval.risk.${risk}`),
            ),
            view.readonly ? h('span', { className: arc.chip }, t('approval.readonly')) : null,
            modeLabel === '' ? null : h('span', { className: `${arc.chip} ${arc.mode}` }, t('approval.modeChip', { mode: modeLabel })),
          ),
          analysis === null ? h('div', { className: arc.block },
            h('div', { className: arc.kicker }, t('approval.section.action')),
            h('div', { className: arc.action }, view.action),
            h('p', { className: arc.effect }, view.effect),
          ) : null,
          analysisBlock,
          view.preview === '' ? null : h('div', { className: arc.block },
            h('div', { className: arc.kicker }, view.previewLabel || t('approval.section.preview')),
            h('pre', { className: arc.preview }, view.preview),
          ),
          !view.readonly && view.why !== '' && analysis === null ? h('p', { className: arc.meta }, view.why) : null,
          h('div', { className: arc.scope },
            h('div', { className: arc.scopeTitle }, t('approval.section.scope')),
            h('p', { className: arc.scopeText }, approvalScopeText(mode, t)),
            h('p', { className: arc.next }, t('approval.next')),
          ),
          h('details', { className: arc.raw },
            // The native approval card treats plain Enter as "allow". Declaring the button
            // role keeps Enter on this disclosure local (the browser toggles it) instead of
            // accidentally approving the pending request.
            h('summary', { role: 'button' }, t('approval.raw')),
            h('div', { className: arc.rawBody }, rawRows),
          ),
        ),
      )
    }

    const MESSAGE_DELETE_MARKER = 'queueReorderDelete'
    const MESSAGE_DELETE_VERSION = 1
    const MESSAGE_DELETE_CSS = `
.dsh-queue-reorder-deletionAnchor{display:none!important;}
[data-queue-reorder-hidden]{display:none!important;}
.dsh-queue-reorder-deleteAction,.dsh-queue-reorder-editAction{display:grid;flex:none;place-items:center;width:24px;height:24px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}
.dsh-queue-reorder-deleteAction:hover:not(:disabled),.dsh-queue-reorder-editAction:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-deleteAction:focus-visible,.dsh-queue-reorder-editAction:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-deleteAction:disabled,.dsh-queue-reorder-editAction:disabled{cursor:default;opacity:0.45;}
`

    const MESSAGE_EDIT_CSS = `
.dsh-queue-reorder-editDialog{width:min(620px,calc(100vw - 32px));}
.dsh-queue-reorder-editField{display:flex;flex-direction:column;gap:6px;}
.dsh-queue-reorder-editLabel{font-size:13px;font-weight:500;color:var(--dsw-alias-label-primary);}
.dsh-queue-reorder-editTextarea{box-sizing:border-box;width:100%;min-height:160px;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);outline:none;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-family:Inter,var(--dsw-font-family);font-size:14px;line-height:1.6;resize:vertical;}
.dsh-queue-reorder-editTextarea:focus{border-color:var(--dsw-alias-state-business-primary);outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px;}
.dsh-queue-reorder-editTextarea:disabled{opacity:.7;}
.dsh-queue-reorder-editNote{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary);}
.dsh-queue-reorder-editOptions{display:flex;flex-direction:column;gap:8px;}
.dsh-queue-reorder-editOption{display:flex;flex-direction:column;gap:3px;width:100%;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:Inter,var(--dsw-font-family);text-align:left;cursor:pointer;}
.dsh-queue-reorder-editOption strong{font-size:13px;font-weight:600;line-height:20px;}
.dsh-queue-reorder-editOption span{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);}
.dsh-queue-reorder-editOption:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-interactive-bg-hover);}
.dsh-queue-reorder-editOption:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-editOption:disabled{cursor:default;opacity:.5;}
.dsh-queue-reorder-editOptionRewind{border-left:2px solid var(--dsw-alias-state-warn-primary,var(--dsw-alias-state-business-primary));}
.dsh-queue-reorder-editOptionFork{border-left:2px solid var(--dsw-alias-state-business-primary);}
.dsh-queue-reorder-editFooter{display:flex;align-items:center;justify-content:flex-end;gap:8px;}
@media (max-width:560px){.dsh-queue-reorder-editTextarea{min-height:120px;}}
`

    function reorderDraftAttachmentIds(ids, sourceId, targetId, place) {
      if (sourceId === targetId || !ids.includes(sourceId) || !ids.includes(targetId)) return null
      const next = ids.filter(id => id !== sourceId)
      const targetIndex = next.indexOf(targetId)
      if (targetIndex < 0) return null
      next.splice(targetIndex + (place === 'after' ? 1 : 0), 0, sourceId)
      return next
    }

    const IMAGE_REORDER_CSS = `
.dsh-queue-reorder-imageDragAnchor{display:none!important;}
[data-queue-reorder-image-id]{cursor:grab;}
[data-queue-reorder-image-id]:active{cursor:grabbing;}
[data-queue-reorder-image-thumb] img{-webkit-user-drag:none;user-select:none;}
[data-queue-reorder-image-dragging]{opacity:0.45;}
[data-queue-reorder-drop='before']{box-shadow:inset 3px 0 0 var(--dsw-alias-state-business-primary, var(--dsw-alias-label-primary));}
[data-queue-reorder-drop='after']{box-shadow:inset -3px 0 0 var(--dsw-alias-state-business-primary, var(--dsw-alias-label-primary));}
`

    /** Enable pointer drag-reorder on the draft image thumbnails of the composer. */
    function ComposerImageReorder({ readDraftImages, reorderDraftImages, notify, t }) {
      const anchorRef = useRef(null)
      useEffect(() => {
        const anchor = anchorRef.current
        const scope = anchor?.closest('[data-conversation-session]')
        if (scope === null || scope === undefined) return undefined
        let card = null
        let dragId = null
        let drop = null
        let frame
        const clearDrop = () => {
          if (card !== null) {
            for (const item of card.querySelectorAll('[data-queue-reorder-drop]')) item.removeAttribute('data-queue-reorder-drop')
          }
          drop = null
        }
        const finishDrag = () => {
          if (card !== null) {
            for (const item of card.querySelectorAll('[data-queue-reorder-image-dragging]')) item.removeAttribute('data-queue-reorder-image-dragging')
          }
          dragId = null
          clearDrop()
        }
        const sync = () => {
          frame = undefined
          card = scope.querySelector('[data-composer-card]')
          if (card === null) return
          const byPreview = new Map()
          for (const image of readDraftImages()) {
            if (typeof image.previewUrl === 'string' && image.previewUrl !== '') byPreview.set(image.previewUrl, image)
          }
          const marked = new Set()
          for (const img of card.querySelectorAll('img')) {
            const match = byPreview.get(img.getAttribute('src') ?? '')
            if (match === undefined) continue
            const thumb = img.closest('button')
            if (thumb === null || thumb === undefined || !card.contains(thumb)) continue
            thumb.setAttribute('data-queue-reorder-image-id', match.id)
            thumb.setAttribute('draggable', 'true')
            thumb.setAttribute('data-queue-reorder-image-thumb', '')
            img.setAttribute('draggable', 'false')
            marked.add(thumb)
          }
          for (const item of card.querySelectorAll('[data-queue-reorder-image-id]')) {
            if (marked.has(item)) continue
            if (dragId !== null && item.getAttribute('data-queue-reorder-image-id') === dragId) dragId = null
            item.removeAttribute('data-queue-reorder-image-id')
            item.removeAttribute('draggable')
            item.removeAttribute('data-queue-reorder-image-thumb')
            item.removeAttribute('data-queue-reorder-drop')
            item.removeAttribute('data-queue-reorder-image-dragging')
          }
        }
        const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(sync) }
        const imageItemOf = (event) => {
          const target = event.target instanceof Element ? event.target : null
          const item = target?.closest('[data-queue-reorder-image-id]')
          return item !== null && item !== undefined && scope.contains(item) ? item : null
        }
        const dropTargetOf = (event) => {
          const item = imageItemOf(event)
          if (item === null) return null
          const rect = item.getBoundingClientRect()
          return {
            id: item.getAttribute('data-queue-reorder-image-id'),
            place: event.clientX > rect.left + rect.width / 2 ? 'after' : 'before',
          }
        }
        const setDrop = (target) => {
          if (target === null) { clearDrop(); return }
          if (drop !== null && drop.id === target.id && drop.place === target.place) return
          clearDrop()
          drop = target
          const item = [...scope.querySelectorAll('[data-queue-reorder-image-id]')]
            .find(candidate => candidate.getAttribute('data-queue-reorder-image-id') === target.id)
          if (item !== undefined) item.setAttribute('data-queue-reorder-drop', target.place)
        }
        const onDragStart = (event) => {
          const item = imageItemOf(event)
          if (item === null) return
          dragId = item.getAttribute('data-queue-reorder-image-id')
          item.setAttribute('data-queue-reorder-image-dragging', '')
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move'
            try { event.dataTransfer.setData('text/plain', dragId) } catch {}
          }
        }
        const onDragOver = (event) => {
          if (dragId === null) return
          event.preventDefault()
          event.stopPropagation()
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
          const target = dropTargetOf(event)
          setDrop(target !== null && target.id !== dragId ? target : null)
        }
        const onDragEnter = (event) => {
          if (dragId === null) return
          event.preventDefault()
          event.stopPropagation()
        }
        const onDragLeave = (event) => {
          if (dragId === null) return
          event.stopPropagation()
          if (event.relatedTarget instanceof Node && scope.contains(event.relatedTarget)) return
          clearDrop()
        }
        const onDrop = (event) => {
          if (dragId === null) return
          event.preventDefault()
          event.stopPropagation()
          const source = dragId
          const target = dropTargetOf(event) ?? drop
          finishDrag()
          if (target === null || target.id === source) return
          if (!reorderDraftImages(source, target.id, target.place)) notify('error', t('imageDrag.reorderFailed'))
          schedule()
        }
        const onDragEnd = () => { if (dragId !== null) { finishDrag(); schedule() } }
        const observer = new MutationObserver(schedule)
        observer.observe(scope, { childList: true, subtree: true })
        scope.addEventListener('dragstart', onDragStart)
        scope.addEventListener('dragenter', onDragEnter)
        scope.addEventListener('dragover', onDragOver)
        scope.addEventListener('dragleave', onDragLeave)
        scope.addEventListener('drop', onDrop)
        scope.addEventListener('dragend', onDragEnd)
        sync()
        return () => {
          observer.disconnect()
          if (frame !== undefined) cancelAnimationFrame(frame)
          scope.removeEventListener('dragstart', onDragStart)
          scope.removeEventListener('dragenter', onDragEnter)
          scope.removeEventListener('dragover', onDragOver)
          scope.removeEventListener('dragleave', onDragLeave)
          scope.removeEventListener('drop', onDrop)
          scope.removeEventListener('dragend', onDragEnd)
        }
      }, [readDraftImages, reorderDraftImages, notify, t])
      return h('span', { ref: anchorRef, className: 'dsh-queue-reorder-imageDragAnchor', 'aria-hidden': 'true' },
        h('style', null, IMAGE_REORDER_CSS))
    }

    function createMessageDeletionView(ctx, sessionId) {
      const binding = ctx.sessions.binding(sessionId)
      if (binding === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no binding`)
      const listeners = new Set()
      let stop
      let snapshot = { turns: [], replies: [] }
      const same = (left, right) => left.length === right.length && left.every((value, index) => value === right[index])
      const refresh = () => {
        const turns = new Set()
        const replies = new Set()
        for (const entry of binding.eventSource.getSnapshot().entries) {
          if (entry.type !== 'event') continue
          const event = entry.event
          if (event.type !== 'system/message') continue
          const marker = event.data?.message?.source?.[MESSAGE_DELETE_MARKER]
          if (marker === null || typeof marker !== 'object' || marker.version !== MESSAGE_DELETE_VERSION
            || !Number.isSafeInteger(marker.turn)) continue
          if (marker.kind === 'user-turn') turns.add(marker.turn)
          else if (marker.kind === 'assistant-reply') replies.add(marker.turn)
        }
        const next = {
          turns: [...turns].sort((a, b) => a - b),
          replies: [...replies].sort((a, b) => a - b),
        }
        if (same(next.turns, snapshot.turns) && same(next.replies, snapshot.replies)) return
        snapshot = next
        for (const listener of [...listeners]) listener()
      }
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          listeners.add(listener)
          if (stop === undefined) {
            stop = binding.eventSource.subscribe(refresh)
            refresh()
          }
          return () => {
            listeners.delete(listener)
            if (listeners.size === 0 && stop !== undefined) {
              stop()
              stop = undefined
            }
          }
        },
      }
    }

    /** Hide transcript rows whose messages were removed from the model surface. */
    function MessageDeletionHider({ messageDeletions }) {
      const state = useSyncExternalStore(messageDeletions.subscribe, messageDeletions.getSnapshot)
      const anchorRef = useRef(null)
      useEffect(() => {
        const anchor = anchorRef.current
        const scope = anchor?.closest('[data-conversation-session]')
        if (scope === null || scope === undefined) return undefined
        let frame
        const apply = () => {
          frame = undefined
          const hiddenTurns = new Set(state.turns)
          const hiddenReplies = new Set(state.replies)
          for (const row of scope.querySelectorAll('[data-chat-turn]')) {
            const turn = Number(row.getAttribute('data-chat-turn'))
            let hide = hiddenTurns.has(turn)
            if (!hide && hiddenReplies.has(turn)) {
              const kind = row.getAttribute('data-chat-flow-kind')
              hide = kind !== 'user' && kind !== 'steering' && kind !== 'turn-trigger'
            }
            if (hide) {
              if (!row.hasAttribute('data-queue-reorder-hidden')) row.setAttribute('data-queue-reorder-hidden', '')
            } else if (row.hasAttribute('data-queue-reorder-hidden')) {
              row.removeAttribute('data-queue-reorder-hidden')
            }
          }
        }
        apply()
        if (state.turns.length === 0 && state.replies.length === 0) return undefined
        const observer = new MutationObserver(() => {
          if (frame === undefined) frame = requestAnimationFrame(apply)
        })
        observer.observe(scope, { childList: true, subtree: true })
        return () => {
          observer.disconnect()
          if (frame !== undefined) cancelAnimationFrame(frame)
        }
      }, [state])
      return h('span', {
        ref: anchorRef,
        className: 'dsh-queue-reorder-deletionAnchor',
        'aria-hidden': 'true',
      }, h('style', null, MESSAGE_DELETE_CSS))
    }

    async function deleteMessageWithRetry(deleteMessage, messageId, target, wait = ms => new Promise(resolve => globalThis.setTimeout(resolve, ms))) {
      let failure
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          return await deleteMessage(messageId, target)
        } catch (error) {
          failure = error
          if (attempt === 0) await wait(180)
        }
      }
      throw failure
    }

    function MessageDeleteAction({ messageId, target, deleteMessage, notify, t }) {
      const [pending, setPending] = useState(false)
      const label = t(target === 'assistant-reply' ? 'message.deleteReply' : 'message.deleteUser')
      const run = useCallback(() => {
        if (pending) return
        setPending(true)
        deleteMessageWithRetry(deleteMessage, messageId, target)
          .then(() => notify('info', t(target === 'assistant-reply' ? 'message.deletedReply' : 'message.deletedUser')))
          .catch((error) => {
            console.warn('dsh-queue-reorder: message deletion failed', error)
            const reason = messageEditErrorText(error)
            notify('error', reason === '' ? t('message.deleteFailed') : `${t('message.deleteFailed')} ${reason}`)
          })
          .finally(() => setPending(false))
      }, [pending, messageId, target, deleteMessage, notify, t])
      return h('button', {
        type: 'button',
        className: 'dsh-queue-reorder-deleteAction',
        'aria-label': pending ? t('message.deleting') : label,
        title: label,
        'data-queue-reorder-delete': target,
        'data-message-id': messageId,
        disabled: pending,
        onClick: run,
      }, h(TrashIcon, { size: 14 }))
    }

    function AssistantDeleteAction(props) {
      return h(MessageDeleteAction, { ...props, target: 'assistant-reply' })
    }

    function UserDeleteAction(props) {
      return h(MessageDeleteAction, { ...props, target: 'user-turn' })
    }

    function findUserMessageContent(entries, messageId) {
      for (const entry of entries) {
        if (entry.type !== 'event') continue
        const event = entry.event
        if (event?.type === 'user/message' && event.surfaceOp === 'append'
          && event.data?.id === messageId && Array.isArray(event.data?.content)) return event.data.content
      }
      return null
    }

    function messageEditAttachmentCount(content) {
      return Array.isArray(content) ? content.filter(block => block !== null && typeof block === 'object' && block.type !== 'text').length : 0
    }

    function messageEditErrorText(failure) {
      if (failure !== null && typeof failure === 'object' && typeof failure.message === 'string') return failure.message
      return String(failure)
    }

    function MessageEditAction({
      messageId, readMessageContent, resendMessage, openSession, notify, t, useDocumentPortal,
    }) {
      const Portal = useDocumentPortal()
      const [open, setOpen] = useState(false)
      const [text, setText] = useState('')
      const [attachmentCount, setAttachmentCount] = useState(0)
      const [busy, setBusy] = useState(null)
      const [error, setError] = useState('')
      const textareaRef = useRef(null)
      const titleId = useId()
      const hintId = useId()
      const label = t('message.edit')

      const show = useCallback(() => {
        const content = readMessageContent(messageId)
        if (content === null) {
          notify('error', t('message.editNoContent'))
          return
        }
        setText(extractText(content))
        setAttachmentCount(messageEditAttachmentCount(content))
        setError('')
        setBusy(null)
        setOpen(true)
      }, [messageId, notify, readMessageContent, t])

      const close = useCallback(() => {
        if (busy !== null) return
        setOpen(false)
        setError('')
      }, [busy])

      useEffect(() => {
        if (!open) return undefined
        const timer = window.setTimeout(() => {
          if (textareaRef.current !== null) {
            textareaRef.current.focus()
            textareaRef.current.setSelectionRange(textareaRef.current.value.length, textareaRef.current.value.length)
          }
        }, 0)
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' || busy !== null) return
          event.preventDefault()
          event.stopPropagation()
          close()
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.clearTimeout(timer)
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, busy, close])

      const resend = useCallback(async (mode) => {
        if (busy !== null) return
        if (text.trim() === '' && attachmentCount === 0) {
          setError(t('message.editEmpty'))
          return
        }
        setBusy(mode)
        setError('')
        try {
          const result = await resendMessage(messageId, text, mode)
          if (mode === 'fork') {
            notify('info', t('message.editForked'))
            if (result?.childId) openSession(result.childId)
          }
          setOpen(false)
        } catch (failure) {
          console.warn('dsh-queue-reorder: resending edited message failed', failure)
          const reason = messageEditErrorText(failure)
          setError(t('message.editFailed', { reason }))
          notify('error', t('message.editFailed', { reason }))
        } finally {
          setBusy(null)
        }
      }, [attachmentCount, busy, messageId, notify, openSession, resendMessage, t, text])

      const dialog = open && h(Portal, null,
        h('style', null, MESSAGE_EDIT_CSS),
        h('div', {
          className: mc.backdrop,
          onMouseDown: (event) => { if (event.target === event.currentTarget) close() },
        },
          h('div', {
            className: `${mc.dialog} dsh-queue-reorder-editDialog`,
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': titleId,
            'aria-describedby': hintId,
            onMouseDown: event => event.stopPropagation(),
          },
            h('div', { className: mc.header },
              h('h2', { id: titleId, className: mc.title }, t('message.editTitle')),
              h('button', {
                type: 'button', className: mc.close, 'aria-label': t('message.editClose'),
                title: t('message.editClose'), disabled: busy !== null, onClick: close,
              }, h(CloseIcon)),
            ),
            h('div', { className: mc.body },
              h('label', { className: 'dsh-queue-reorder-editField' },
                h('span', { className: 'dsh-queue-reorder-editLabel' }, t('message.editLabel')),
                h('textarea', {
                  ref: textareaRef,
                  className: 'dsh-queue-reorder-editTextarea',
                  value: text,
                  rows: 6,
                  disabled: busy !== null,
                  onChange: event => setText(event.target.value),
                }),
              ),
              attachmentCount > 0 && h('p', { className: 'dsh-queue-reorder-editNote' },
                t('message.editAttachments', { count: attachmentCount })),
              h('p', { id: hintId, className: 'dsh-queue-reorder-editNote' }, t('message.editHint')),
              h('p', { className: 'dsh-queue-reorder-editNote' }, t('message.editRunning')),
              h('div', { className: 'dsh-queue-reorder-editOptions' },
                h('button', {
                  type: 'button', className: 'dsh-queue-reorder-editOption dsh-queue-reorder-editOptionRewind',
                  'data-queue-reorder-edit-mode': 'rewind', disabled: busy !== null, onClick: () => { void resend('rewind') },
                },
                  h('strong', null, busy === 'rewind' ? t('message.editSending') : t('message.editRewind')),
                  h('span', null, t('message.editRewindHint')),
                ),
                h('button', {
                  type: 'button', className: 'dsh-queue-reorder-editOption dsh-queue-reorder-editOptionFork',
                  'data-queue-reorder-edit-mode': 'fork', disabled: busy !== null, onClick: () => { void resend('fork') },
                },
                  h('strong', null, busy === 'fork' ? t('message.editSending') : t('message.editFork')),
                  h('span', null, t('message.editForkHint')),
                ),
              ),
              error !== '' && h('p', { className: mc.error, role: 'alert' }, error),
            ),
            h('div', { className: `${mc.footer} dsh-queue-reorder-editFooter` },
              h('button', {
                type: 'button', className: `${mc.button} dsh-queue-reorder-editCancel`,
                disabled: busy !== null, onClick: close,
              }, t('message.editCancel')),
            ),
          ),
        ),
      )

      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: `${mc.closeIcon ?? ''} dsh-queue-reorder-editAction`,
          'aria-label': label,
          title: label,
          'data-queue-reorder-edit': 'user',
          'data-message-id': messageId,
          'aria-haspopup': 'dialog',
          onClick: show,
        }, h(EditIcon, { size: 14 })),
        dialog,
      )
    }

    function SearchTrigger({ t }) {
      return h('button', {
        type: 'button',
        className: mc.trigger,
        'aria-label': t('search.open'),
        'aria-haspopup': 'dialog',
        title: t('search.open'),
        onClick: () => { if (searchOpenHandler !== null) searchOpenHandler('session') },
      }, h(SearchIcon), h('span', null, t('search.label')))
    }

    function apply(ctx) {
      return ctx.remote.$mount(REMOTE_CONTRIBUTION).then(async () => {
        const queueRemote = ctx.get('remote.queueReorder')
        if (queueRemote === undefined) throw new Error('queue-reorder: Remote namespace unavailable after mount')
        const remoteValue = (result, label) => {
          if (result === null || typeof result !== 'object' || result.ok !== true) {
            throw result?.error ?? new Error(`queue-reorder: ${label} failed without a result`)
          }
          return result.value
        }
        const draftImageViews = new Map()
        const draftImageViewFor = (sessionId) => {
          let view = draftImageViews.get(sessionId)
          if (view !== undefined) return view
          const actx = ctx.sessions.scope(sessionId)
          if (actx === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no scope`)
          const conversation = actx.get('conversation')
          if (conversation === undefined) throw new Error('queue-reorder: conversation service unavailable')
          const input = conversation.input.for(actx)
          const rollback = (ids) => {
            for (const id of input.state.getSnapshot().attachmentIds) input.removeAttachment(id)
            if (ids.length > 0) input.addAttachments(ids)
          }
          view = {
            readDraftImages() {
              const ids = input.state.getSnapshot().attachmentIds
              if (typeof conversation.resolveDraftAttachments !== 'function') return []
              const items = conversation.resolveDraftAttachments(ids)
              if (!Array.isArray(items)) return []
              return items.filter(item => item?.kind === 'image').map(item => ({ id: item.id, previewUrl: item.previewUrl }))
            },
            reorderDraftImages(sourceId, targetId, place) {
              const state = input.state.getSnapshot()
              if (state.phase === 'adjudicating' || state.phase === 'submitting' || state.phase === 'sending') return false
              const next = reorderDraftAttachmentIds(state.attachmentIds, sourceId, targetId, place)
              if (next === null) return true
              const before = state.attachmentIds.slice()
              const removed = []
              for (const id of before) {
                if (!input.removeAttachment(id)) {
                  if (removed.length > 0) input.addAttachments(removed)
                  return false
                }
                removed.push(id)
              }
              if (!input.addAttachments(next)) {
                rollback(before)
                return false
              }
              return true
            },
            notify(level, text) { input.notify(level, text) },
          }
          draftImageViews.set(sessionId, view)
          return view
        }
        const messageDeletionViews = new Map()
        const messageDeletionsFor = (sessionId) => {
          let view = messageDeletionViews.get(sessionId)
          if (view === undefined) {
            view = createMessageDeletionView(ctx, sessionId)
            messageDeletionViews.set(sessionId, view)
          }
          return view
        }
        const messageDeleteInjected = (sessionId) => {
          const actx = ctx.sessions.scope(sessionId)
          if (actx === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no scope`)
          const conversation = actx.get('conversation')
          if (conversation === undefined) throw new Error('queue-reorder: conversation service unavailable')
          return {
            messageDeletions: messageDeletionsFor(sessionId),
            deleteMessage: async (messageId, target) => {
              remoteValue(await queueRemote.deleteMessage({ sessionId, messageId, target }), 'delete message')
            },
            notify: (level, text) => { conversation.input.for(actx).notify(level, text) },
          }
        }
        const messageEditInjected = (sessionId) => {
          const actx = ctx.sessions.scope(sessionId)
          if (actx === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no scope`)
          const conversation = actx.get('conversation')
          if (conversation === undefined) throw new Error('queue-reorder: conversation service unavailable')
          return {
            readMessageContent: (messageId) => {
              const binding = ctx.sessions.binding(sessionId)
              if (binding === undefined) return null
              return findUserMessageContent(binding.eventSource.getSnapshot().entries, messageId)
            },
            resendMessage: async (messageId, text, mode) => (
              remoteValue(await queueRemote.resendMessage({ sessionId, messageId, text, mode }), 'resend edited message')
            ),
            openSession: (childId) => {
              const uiWorkspace = ctx.get('uiWorkspace')
              if (uiWorkspace === undefined) throw new Error('queue-reorder: workspace navigation unavailable')
              uiWorkspace.openSession(childId)
            },
            notify: (level, text) => { conversation.input.for(actx).notify(level, text) },
          }
        }
        const queueSubmitSettings = { enabled: true }
        try {
          const loaded = remoteValue(await queueRemote.getQueueSubmitSettings(), 'load queue submit settings')
          queueSubmitSettings.enabled = loaded.enabled !== false
        } catch (error) {
          console.warn('dsh-queue-reorder: queue submit settings unavailable; using default enabled', error)
        }
        const approvalReviewInjected = () => ({
          loadApprovalReviewSettings: async () => remoteValue(await queueRemote.getApprovalReviewSettings(), 'load approval review settings'),
          saveApprovalReviewSettings: async value => remoteValue(await queueRemote.setApprovalReviewSettings({ autoAllowReadOnly: value }), 'save approval review settings'),
          saveApprovalReviewAnalysis: async request => remoteValue(await queueRemote.setApprovalReviewSettings(request), 'save approval review analysis'),
        })
        const queueSubmitInjected = () => ({
          loadQueueSubmitSettings: async () => {
            const settings = remoteValue(await queueRemote.getQueueSubmitSettings(), 'load queue submit settings')
            queueSubmitSettings.enabled = settings.enabled !== false
            return settings
          },
          saveQueueSubmitSettings: async value => {
            const settings = remoteValue(await queueRemote.setQueueSubmitSettings({ enabled: value }), 'save queue submit settings')
            queueSubmitSettings.enabled = settings.enabled !== false
            return settings
          },
        })
        const remoteDeploymentInjected = () => ({
          loadRemoteDeployment: async () => remoteValue(await queueRemote.getRemoteDeployment(), 'load remote deployment'),
          saveRemoteDeployment: async config => remoteValue(await queueRemote.setRemoteDeploymentConfig(config), 'save remote deployment'),
          deployRemoteDeployment: async () => remoteValue(await queueRemote.deployRemoteDeployment(), 'deploy remote deployment'),
        })
        const openRemoteSessionsPanel = () => {
          const layout = typeof ctx.get === 'function' ? ctx.get('layout') : undefined
          if (layout === undefined || layout === null || typeof layout.selectPanel !== 'function') throw new Error('queue-reorder: layout navigation unavailable')
          layout.selectPanel(REMOTE_SESSIONS_PANEL)
        }
        const openLocalSession = (sessionId) => {
          const uiWorkspace = ctx.get('uiWorkspace')
          if (uiWorkspace === undefined) throw new Error('queue-reorder: workspace navigation unavailable')
          uiWorkspace.openSession(sessionId)
        }
        const remoteCenterInjected = () => ({
          loadRemoteCenter: async () => remoteValue(await queueRemote.getRemoteCenter(), 'load remote center'),
          saveRemoteCenter: async config => remoteValue(await queueRemote.setRemoteCenterConfig(config), 'save remote center'),
          loadRemoteCenterHosts: async () => remoteValue(await queueRemote.getRemoteCenterHosts(), 'load remote center hosts'),
          listRemoteCenterSessions: async hostId => remoteValue(await queueRemote.remoteCenterListSessions({ hostId }), 'list remote center sessions'),
          readRemoteCenterSession: async request => remoteValue(await queueRemote.remoteCenterReadSession(request), 'read remote center session'),
          sendRemoteCenterPrompt: async request => remoteValue(await queueRemote.remoteCenterSendPrompt(request), 'send remote center prompt'),
          cancelRemoteCenterSession: async request => remoteValue(await queueRemote.remoteCenterCancelSession(request), 'cancel remote center session'),
          openLocalSession,
          openRemoteSessions: openRemoteSessionsPanel,
        })
        const dshBetterSettingsInjected = () => ({ ...approvalReviewInjected(), ...queueSubmitInjected(), ...remoteDeploymentInjected(), ...remoteCenterInjected() })
        const bundleConfigInjected = dshBetterSettingsInjected
        const workspaceModelInjected = () => ({
          loadWorkspaceModel: async workspaceId => remoteValue(
            await queueRemote.getWorkspaceDefaultModel({ workspaceId }),
            'load workspace default model',
          ),
          saveWorkspaceModel: async request => remoteValue(
            await queueRemote.setWorkspaceDefaultModel(request),
            'save workspace default model',
          ),
        })
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'queue-reorder: dictionaries')
        ctx.effect(() => ctx.contextMenus.register({
          id: 'queue-reorder.workspace-default-model',
          target: 'workspace',
          order: 150,
          observe: () => [ctx.locale],
          resolve: ({ workspaceId, displayTitle, path }) => [{
            id: 'default-model',
            label: ctx.locale.bind(NS)('workspaceModel.menu'),
            run: () => {
              setWorkspaceModelDialogRequest({ workspaceId, title: displayTitle, path })
            },
          }],
        }), 'queue-reorder: workspace default model menu')
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'queue-reorder-workspace-default-model',
          order: 30,
          locale: NS,
          inject: workspaceModelInjected,
        }, WorkspaceModelDialog))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-better',
          order: 8,
          label: () => ctx.locale.bind(NS)('dshBetter.nav'),
          locale: NS,
          inject: dshBetterSettingsInjected,
        }, DshBetterPanel))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: REMOTE_SESSIONS_PANEL,
          locale: NS,
          inject: remoteCenterInjected,
        }, RemoteSessionsPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: REMOTE_SESSIONS_PANEL,
          order: 15,
          label: () => ctx.locale.bind(NS)('remoteSession.panel'),
          locale: NS,
        }, RemoteSessionsIcon))
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: PACKAGE,
          locale: NS,
          inject: bundleConfigInjected,
        }, QueueReorderBundleConfig))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'queue',
          order: 20,
          priority: -1,
          locale: NS,
          inject: (sessionId) => {
            const actx = ctx.sessions.scope(sessionId)
            if (actx === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no scope`)
            const conversation = actx.get('conversation')
            if (conversation === undefined) throw new Error('queue-reorder: conversation service unavailable')
            return {
              sessionId,
              updateQueue: (itemId, action) => conversation.updateQueue(itemId, action),
              notify: (level, text) => { conversation.input.for(actx).notify(level, text) },
              loadImage: attachment => ctx.uiConversation.imageUrl(sessionId, attachment),
              appendToDraft: (text) => {
                const binding = ctx.sessions.binding(sessionId)
                return binding !== undefined
                  && conversation.input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'append' }) === 'applied'
              },
              addAttachmentsToDraft: ids => conversation.input.for(actx).addAttachments(ids),
              focusComposer: () => { conversation.input.for(actx).focus() },
              prepareQueueDraft: async (content) => {
                const binding = ctx.sessions.binding(sessionId)
                if (binding === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no binding`)
                const files = []
                for (const { type, attachment } of queueAttachments(content)) {
                  if (type === 'image') {
                    const result = await binding.session.readAttachment(attachment)
                    if (result?.ok !== true) {
                      throw new Error(`queue-reorder: image attachment read failed: ${result?.error?.code ?? 'unknown'}: ${result?.error?.message ?? ''}`)
                    }
                    files.push(new File([result.value.data], attachment.name || 'image', { type: attachment.mediaType }))
                  } else {
                    const result = remoteValue(await queueRemote.readFileAttachment({ sessionId, attachment }), 'read file attachment')
                    files.push(new File([decodeBase64Bytes(result.data)], attachment.name, { type: '' }))
                  }
                }
                const uploadImages = binding.session.getSnapshot().subagent === null
                if (files.length === 0) {
                  return { text: extractText(content), ids: [], release: () => {} }
                }
                const drafts = conversation.createDrafts(sessionId, files, uploadImages)
                return {
                  text: extractText(content),
                  ids: drafts.map(draft => draft.id),
                  release: () => { conversation.releaseDraftAttachments(drafts) },
                }
              },
              moveQueueItem: async (itemId, toIndex) => {
                remoteValue(await queueRemote.move({ sessionId, itemId, toIndex }), 'reorder')
              },
              editQueueItem: async (itemId, text) => {
                remoteValue(await queueRemote.edit({ sessionId, itemId, text }), 'edit')
              },
              steerQueueItem: async (itemId) => {
                remoteValue(await queueRemote.steer({ sessionId, itemId }), 'steer')
              },
              submitFirstQueueItem: async () => {
                return remoteValue(await queueRemote.submitFirst({ sessionId }), 'submit first')
              },
              isSubmitFirstEnabled: () => queueSubmitSettings.enabled,
            }
          },
        }, QueueReorderDock))
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'queue-reorder-macros',
          order: 80,
          locale: NS,
          inject: (sessionId) => {
            const actx = ctx.sessions.scope(sessionId)
            if (actx === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no scope`)
            const conversation = actx.get('conversation')
            if (conversation === undefined) throw new Error('queue-reorder: conversation service unavailable')
            const input = conversation.input.for(actx)
            return {
              listMacros: async () => remoteValue(await queueRemote.listMacros(), 'list macros').items,
              saveMacro: async request => remoteValue(await queueRemote.saveMacro(request), 'save macro'),
              deleteMacro: async id => remoteValue(await queueRemote.deleteMacro({ id }), 'delete macro'),
              sendText: async (text) => { await conversation.send(text) },
              notify: (level, text) => { input.notify(level, text) },
              readInput: () => input.state.getSnapshot(),
              setDraft: (text) => { input.setDraft(text) },
            }
          },
        }, MacroManager))
        const shortcutFlags = {
          currentFree: true,
          allShiftFree: true,
        }
        const shortcuts = ctx.get('shortcuts')
        if (shortcuts !== undefined && typeof shortcuts.describeBinding === 'function') {
          try {
            shortcutFlags.currentFree = shortcuts.describeBinding({ code: 'KeyF', modifiers: ['primary'] }).conflicts.length === 0
            shortcutFlags.allShiftFree = shortcuts.describeBinding({ code: 'KeyF', modifiers: ['primary', 'shift'] }).conflicts.length === 0
          } catch (error) {
            console.warn('dsh-queue-reorder: shortcut conflict check failed', error)
          }
        }
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'queue-reorder-search',
          order: 21,
          locale: NS,
          inject: (sessionId) => ({
            searchSessions: async (request, signal) => remoteValue(await queueRemote.searchSessions(request, signal), 'search sessions'),
            openSession: (sessionId) => {
              const uiWorkspace = ctx.get('uiWorkspace')
              if (uiWorkspace === undefined) throw new Error('queue-reorder: workspace navigation unavailable')
              uiWorkspace.openSession(sessionId)
            },
            loadThrough: (seq) => {
              const binding = ctx.sessions.binding(sessionId)
              if (binding === undefined) throw new Error(`queue-reorder: session "${sessionId}" resolved no binding`)
              return binding.session.loadThrough(seq)
            },
            shortcutFlags,
          }),
        }, SearchPanel))
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'queue-reorder-search-trigger',
          order: 79,
          locale: NS,
        }, SearchTrigger))
        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions',
          id: 'queue-reorder-delete-reply',
          order: 30,
          locale: NS,
          inject: (sessionId) => messageDeleteInjected(sessionId),
        }, AssistantDeleteAction))
        ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
          name: 'conversation.chat.user-actions',
          id: 'queue-reorder-edit-user',
          order: 9,
          locale: NS,
          inject: (sessionId) => messageEditInjected(sessionId),
        }, MessageEditAction))
        ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
          name: 'conversation.chat.user-actions',
          id: 'queue-reorder-delete-user',
          order: 10,
          locale: NS,
          inject: (sessionId) => messageDeleteInjected(sessionId),
        }, UserDeleteAction))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'queue-reorder-message-deletions',
          order: 1,
          priority: -10,
          inject: (sessionId) => ({ messageDeletions: messageDeletionsFor(sessionId) }),
        }, MessageDeletionHider))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'queue-reorder-image-reorder',
          order: 2,
          priority: -11,
          locale: NS,
          inject: (sessionId) => draftImageViewFor(sessionId),
        }, ComposerImageReorder))
        ctx.slots.inject('conversation.approval.detail', () => ctx.slots.register({
          name: 'conversation.approval.detail',
          priority: -1,
          locale: NS,
          inject: () => ({
            loadApprovalAnalysis: async (request) => remoteValue(await queueRemote.getApprovalAnalysis(request), 'load approval analysis'),
          }),
        }, ApprovalReviewDetail))
      })
    }

    return {
      inject: ['slots', 'remote', 'locale', 'sessions', 'conversation', 'uiConversation', 'contextMenus'],
      apply,
      test: { createDoubleEnterGate, DOUBLE_ENTER_WINDOW_MS, decodeBase64Bytes, canEditQueueInComposer, queueEditReturnStep, describeApprovalCall, shouldCloseMacroOnEscape, findMacroForDraft, isMacroTriggerEnter, approvalCallRoot, reorderDraftAttachmentIds, normalizeRemoteEnhancements, readRemoteEnhancementSettings, REMOTE_ENHANCEMENTS_DEFAULTS, REMOTE_ENHANCEMENTS_STORAGE_KEY, findUserMessageContent, messageEditAttachmentCount, deleteMessageWithRetry, remoteNativeSessionUrl, RemoteSessionsPage, RemoteSessionsIcon },
    }
  },
})
