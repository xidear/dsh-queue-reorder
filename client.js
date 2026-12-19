window.__ModuleLoader__.load({
  id: 'dsh-queue-reorder',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } = React

    const NS = 'queueReorder'
    const PACKAGE = 'dsh-queue-reorder'
    const EMPTY_QUEUE = []
    const EMPTY_MACRO_FORM = { id: undefined, name: '', text: '' }
    const QUEUE_TEXT_FACTS = { collapseWhitespace: true, trimWhitespace: true }
    let searchOpenHandler = null
    let pendingSearchJump = null

    const zh = {
      'queue.count': '{n} 条排队消息',
      'queue.sending': '发送中…',
      'queue.image': '排队消息图片',
      'queue.file': '排队文件 {name}',
      'queue.edit': '编辑排队消息',
      'queue.edit.unsupported': '包含非文本内容，暂不支持编辑',
      'queue.save': '保存排队消息',
      'queue.cancelEdit': '取消编辑',
      'queue.remove': '删除排队消息',
      'queue.steer': '插话发送',
      'queue.steer.unavailable': '仅运行中可插话发送',
      'queue.editFailed': '编辑失败：这条消息可能已经开始发送。',
      'queue.removeFailed': '删除失败：这条消息可能已经开始发送。',
      'queue.steerFailed': '插话发送失败，请重试。',
      'queue.edit.attachmentsHint': '编辑文字（保留图片与文件）',
      'queue.edit.attachmentsPlaceholder': '输入说明文字，图片与文件会保留',
      'queue.dragHandle': '拖动调整第 {position} 条排队消息（共 {total} 条）',
      'queue.dragHint': '拖动调整顺序，或用上下方向键移动',
      'queue.reorderFailed': '调整顺序失败：这条消息可能已经开始发送。',
      'queue.moved': '已移动到第 {position} 条，共 {total} 条',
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
      'permissions.title': '新会话默认权限',
      'permissions.description': '由增强插件自动应用，覆盖原生默认；尚未开始对话的空白会话同步更新，已开始对话的会话不受影响。',
      'permissions.follow': '跟随 DSH 设置',
      'permissions.followHint': '当前 DSH 原生默认：{name}。',
      'permissions.preset.readOnly': '仅可查看',
      'permissions.preset.workspaceWrite': '工作区内修改',
      'permissions.preset.fullAccess': '完全权限',
      'permissions.preset.auto': '自动审查',
      'permissions.autoBadge': 'EXP',
      'permissions.loading': '加载中…',
      'permissions.saving': '保存中…',
      'permissions.retry': '重试',
      'permissions.loadFailed': '加载默认权限失败。',
      'permissions.saveFailed': '保存失败：{message}',
      'permissions.unavailable': '当前不可用',
      'permissions.unavailableHint': '当前选择的权限模式不可用，新会话将沿用 DSH 默认。',
      'permissions.confirmTitle': '确认启用完全权限？',
      'permissions.confirmDescription': '启用完全权限后，新会话将减少确认步骤，并且可以直接执行更多操作，包括敏感操作、文件修改或外部命令。仅建议在你信任后续任务时使用。',
      'permissions.confirmEnable': '设为默认',
      'permissions.autoConfirmTitle': '确认启用自动审查（实验）？',
      'permissions.autoConfirmDescription': '自动审查不使用沙箱。每次原生工具调用和 PTC 内层调用前，都会由与当前 agent 相同的模型进行审查；审查拒绝的调用由你批准或拒绝。此功能仍属实验性，可能误放行或误拒绝，并会消耗额外 token。',
      'permissions.autoConfirmEnable': '设为默认',
      'permissions.cancel': '取消',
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
    }

    const en = {
      'queue.count': '{n} queued messages',
      'queue.sending': 'Sending…',
      'queue.image': 'Queued message image',
      'queue.file': 'Queued file {name}',
      'queue.edit': 'Edit queued message',
      'queue.edit.unsupported': 'Contains non-text content; editing is not supported yet',
      'queue.save': 'Save queued message',
      'queue.cancelEdit': 'Cancel editing',
      'queue.remove': 'Remove queued message',
      'queue.steer': 'Steer queued message',
      'queue.steer.unavailable': 'Steering is available only while the agent is running',
      'queue.editFailed': 'Edit failed: this message may have already started sending.',
      'queue.removeFailed': 'Removal failed: this message may have already started sending.',
      'queue.steerFailed': 'Steering failed. Try again.',
      'queue.edit.attachmentsHint': 'Edit text (keeps images and files)',
      'queue.edit.attachmentsPlaceholder': 'Add message text; images and files are kept',
      'queue.dragHandle': 'Drag queued message {position} of {total} to reorder',
      'queue.dragHint': 'Drag to reorder, or use the up and down arrow keys',
      'queue.reorderFailed': 'Could not reorder: this message may have already started sending.',
      'queue.moved': 'Moved to position {position} of {total}',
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
      'permissions.title': 'Default permission for new sessions',
      'permissions.description': 'Applied by the better tools plugin instead of the native default. Blank sessions update too; conversations already started are unchanged.',
      'permissions.follow': 'Follow DSH setting',
      'permissions.followHint': 'The native DSH default is currently {name}.',
      'permissions.preset.readOnly': 'Read Only',
      'permissions.preset.workspaceWrite': 'Workspace Write',
      'permissions.preset.fullAccess': 'Full access',
      'permissions.preset.auto': 'Auto review',
      'permissions.autoBadge': 'EXP',
      'permissions.loading': 'Loading…',
      'permissions.saving': 'Saving…',
      'permissions.retry': 'Retry',
      'permissions.loadFailed': 'Could not load the default permission.',
      'permissions.saveFailed': 'Could not save: {message}',
      'permissions.unavailable': 'unavailable',
      'permissions.unavailableHint': 'The selected permission mode is unavailable; new sessions will use the DSH default.',
      'permissions.confirmTitle': 'Enable Full access?',
      'permissions.confirmDescription': 'Full access lets new sessions reduce confirmation steps and perform more actions directly, including sensitive operations, file changes, or external commands. Only use it when you trust subsequent tasks.',
      'permissions.confirmEnable': 'Set as default',
      'permissions.autoConfirmTitle': 'Enable Auto review (experimental)?',
      'permissions.autoConfirmDescription': 'Auto review runs without a sandbox. Before every native tool call and PTC inner call, the same model as the current agent reviews whether to allow it; you approve or reject each call it denies. This feature is experimental, can allow or deny the wrong calls, and uses extra tokens.',
      'permissions.autoConfirmEnable': 'Set as default',
      'permissions.cancel': 'Cancel',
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
.dsh-queue-reorder-listDragging{user-select:none;}
.dsh-queue-reorder-row{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:4px 5px 4px 12px;border-radius:var(--dsw-radius-md);}
.dsh-queue-reorder-rowWithHandle{gap:8px;padding-left:5px;}
.dsh-queue-reorder-row + .dsh-queue-reorder-row{box-shadow:inset 0 1px 0 var(--dsw-alias-border-l1);}
.dsh-queue-reorder-rowDragging{position:relative;z-index:1;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary);}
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
.dsh-queue-reorder-preview{flex:1 1 auto;min-width:0;font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);color:var(--dsw-alias-label-primary-dimmed);}
.dsh-queue-reorder-actions{display:flex;flex:none;align-items:center;gap:8px;}
.dsh-queue-reorder-status{flex:none;color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xs-13);white-space:nowrap;}
.dsh-queue-reorder-action{display:grid;flex:none;place-items:center;width:28px;height:28px;padding:0;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}
.dsh-queue-reorder-action:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));outline-offset:-2px;}
.dsh-queue-reorder-action:disabled{cursor:default;opacity:0.45;}
.dsh-queue-reorder-editor{box-sizing:border-box;flex:1 1 auto;min-width:0;min-height:28px;max-height:127px;margin:0;padding:3px 8px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);outline:none;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);font-family:Inter, var(--dsw-font-family);overflow-y:auto;resize:none;}
.dsh-queue-reorder-editor:focus{border-color:var(--dsw-alias-state-business-primary);}
.dsh-queue-reorder-srOnly{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}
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
    const defaultPermissionSetRequestSchema = {
      parse(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('queueReorder: default permission request must be an object')
        for (const key of Object.keys(value)) {
          if (key !== 'value') throw new TypeError(`queueReorder: unexpected default permission request field "${key}"`)
        }
        if (typeof value.value !== 'string') throw new TypeError('queueReorder: default permission value must be a string')
        return { value: value.value }
      },
    }
    const defaultPermissionSetRequestCodec = {
      mode: 'strict',
      typeSymbol: 'dsh-queue-reorder#DefaultPermissionSetRequest',
      create: () => defaultPermissionSetRequestSchema,
      jsonSchema: {
        type: 'object',
        properties: { value: { type: 'string' } },
        required: ['value'],
        additionalProperties: false,
      },
    }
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
    const defaultPermissionResultCodec = macroResultCodec('DefaultPermissionState')
    const workspaceModelResultCodec = macroResultCodec('WorkspaceModelState')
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
        id: `${PACKAGE}#queueReorder/getDefaultPermission`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'getDefaultPermission',
        description: 'Read the plugin default permission for new sessions and the currently selectable permission presets.',
        invocation: { kind: 'direct' },
        parameters: [],
        result: defaultPermissionResultCodec,
      }, {
        id: `${PACKAGE}#queueReorder/setDefaultPermission`,
        service: 'queueReorder',
        namespace: 'queueReorder',
        method: 'setDefaultPermission',
        description: 'Persist the default permission that the plugin applies when a new session starts.',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: defaultPermissionSetRequestCodec,
          strictCodec: defaultPermissionSetRequestCodec,
        }],
        cancellation: { parameter: 'signal' },
        result: defaultPermissionResultCodec,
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

    function CheckIcon({ size = 14 }) {
      return h('svg', iconProps(size, '0 0 16 16'), iconPath('M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4'))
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

    function QueueThumb({ attachment, loadImage, label }) {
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
        : h('img', { className: css.thumb, src: url, alt: label })
    }

    function QueueInlineEditor({ value, label, onChange, onSave, onCancel, placeholder }) {
      const ref = useRef(null)
      useLayoutEffect(() => {
        const node = ref.current
        if (node === null) return
        const fit = () => {
          node.style.height = 'auto'
          node.style.height = `${node.scrollHeight + node.offsetHeight - node.clientHeight}px`
        }
        fit()
        const observer = new ResizeObserver(fit)
        observer.observe(node)
        return () => { observer.disconnect() }
      }, [value])
      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          onCancel()
          return
        }
        const composing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
        if (event.key !== 'Enter' || event.shiftKey || composing) return
        event.preventDefault()
        onSave()
      }
      return h('textarea', {
        ref,
        autoFocus: true,
        rows: 1,
        className: css.editor,
        'aria-label': label,
        placeholder,
        value,
        onChange: event => onChange(event.currentTarget.value),
        onKeyDown,
      })
    }

    function QueueReorderDock({
      useSession, useProjection, updateQueue, notify, loadImage, appendToDraft, moveQueueItem, editQueueItem, steerQueueItem, renderFactorySlot, t,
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
      const [editing, setEditing] = useState(null)
      const [busy, setBusy] = useState(null)
      const [collapsed, setCollapsed] = useState(true)
      const [drag, setDrag] = useState(null)
      const [moving, setMoving] = useState(null)
      const [optimistic, setOptimistic] = useState(null)
      const [announcement, setAnnouncement] = useState('')
      const dragOrigin = useRef(null)
      const listRef = useRef(null)
      const optimisticTimer = useRef(null)
      const listId = useId()
      const cancelEdit = useCallback(() => { setEditing(null) }, [])
      const changeEdit = useCallback((text) => {
        setEditing(current => current === null ? null : { ...current, text })
      }, [])

      useEffect(() => {
        if (rowCount === 0 && !collapsed) setCollapsed(true)
        if (editing === null || busy === editing.id || (queueMutable && queue.some(row => row.id === editing.id))) return
        if (queueMutable && editing.text.trim() !== '' && editing.text !== editing.original && !appendToDraft(editing.text)) {
          notify('error', t('queue.editFailed'))
        }
        setEditing(null)
      }, [appendToDraft, busy, collapsed, editing, notify, queue, queueMutable, rowCount, t])

      useEffect(() => {
        if (drag !== null && !queue.some(row => row.id === drag.itemId)) {
          dragOrigin.current = null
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

      const requestMove = useCallback(async (itemId, targetIndex) => {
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
          setAnnouncement(t('queue.moved', { position: targetIndex + 1, total: queue.length }))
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

      const saveEdit = useCallback(async () => {
        if (editing === null || (editing.text.trim() === '' && editing.hasNonText !== true)) return
        setBusy(editing.id)
        try {
          await editQueueItem(editing.id, editing.text)
          cancelEdit()
        } catch (error) {
          console.warn('dsh-queue-reorder: queue edit failed', error)
          notify('error', t('queue.editFailed'))
        } finally {
          setBusy(current => current === editing.id ? null : current)
        }
      }, [cancelEdit, editQueueItem, editing, notify, t])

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

      const commitEdit = useCallback(() => { void saveEdit() }, [saveEdit])

      if (rowCount === 0) return null

      const interactionActive = queueMutable && (editing !== null || busy !== null || moving !== null || drag !== null)
      const expanded = !collapsed || interactionActive
      const listVisible = rowCount === 1 || expanded
      const orderingBusy = moving !== null || optimistic !== null
      const showHandles = queueMutable && queue.length > 1

      const startPointerDrag = (event, row, index) => {
        if (event.button !== 0 || busy !== null || orderingBusy || drag !== null || editing !== null) return
        const button = event.currentTarget
        button.focus({ preventScroll: true })
        try {
          button.setPointerCapture(event.pointerId)
        } catch (error) {
          console.warn('dsh-queue-reorder: pointer capture unavailable', error)
        }
        dragOrigin.current = { itemId: row.id, pointerId: event.pointerId }
        setDrag({ itemId: row.id, targetIndex: index })
        event.preventDefault()
      }

      const movePointerDrag = (event) => {
        const origin = dragOrigin.current
        if (origin === null || origin.pointerId !== event.pointerId || drag === null || drag.itemId !== origin.itemId) return
        const list = listRef.current
        if (list === null) return
        const listRect = list.getBoundingClientRect()
        if (event.clientY < listRect.top + 18) list.scrollTop = Math.max(0, list.scrollTop - 10)
        else if (event.clientY > listRect.bottom - 18) list.scrollTop += 10
        const rows = list.querySelectorAll('[data-queue-row]')
        let targetIndex = 0
        for (const element of rows) {
          if (element.getAttribute('data-queue-row') === origin.itemId) continue
          const rect = element.getBoundingClientRect()
          if (event.clientY > rect.top + rect.height / 2) targetIndex += 1
        }
        targetIndex = Math.max(0, Math.min(rows.length - 1, targetIndex))
        setDrag(current => current === null || current.itemId !== origin.itemId || current.targetIndex === targetIndex
          ? current
          : { itemId: origin.itemId, targetIndex })
      }

      const finishPointerDrag = (event, cancelled) => {
        const origin = dragOrigin.current
        if (origin === null || event.pointerId !== origin.pointerId) return
        dragOrigin.current = null
        const targetIndex = drag !== null && drag.itemId === origin.itemId ? drag.targetIndex : -1
        try {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
        } catch (error) {
          console.warn('dsh-queue-reorder: pointer release unavailable', error)
        }
        setDrag(null)
        if (cancelled || targetIndex < 0) return
        const originalIndex = queue.findIndex(row => row.id === origin.itemId)
        if (originalIndex >= 0 && originalIndex !== targetIndex) void requestMove(origin.itemId, targetIndex)
      }

      const cancelLostPointer = () => {
        if (dragOrigin.current === null) return
        dragOrigin.current = null
        setDrag(null)
      }

      const handleKeyDown = (event, row, index) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        if (busy !== null || orderingBusy || drag !== null || editing !== null) return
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
              ? h('img', { key: `pending:${index}`, className: css.thumb, src: attachment.previewUrl, alt: t('queue.image') })
              : h(QueueThumb, { key: `${attachment.attachmentId}:${index}`, attachment, loadImage, label: t('queue.image') }))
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
        const text = extractText(row.content)
        const hasNonText = row.content.some(block => block.type !== 'text')
        const steerHint = running ? undefined : t('queue.steer.unavailable')
        const isEditing = editing !== null && editing.id === row.id
        const showHandle = showHandles && !isEditing
        const isDragging = drag !== null && drag.itemId === row.id
        const className = [css.row, showHandle ? css.rowWithHandle : '', isDragging ? css.rowDragging : ''].filter(Boolean).join(' ')
        return h('li', {
          key: row.id,
          className,
          'data-queue-row': row.id,
          'data-queue-index': String(displayIndex),
        },
          showHandle && h('button', {
            type: 'button',
            className: css.handle,
            'aria-label': t('queue.dragHandle', { position: displayIndex + 1, total: displayQueue.length }),
            'aria-keyshortcuts': 'ArrowUp ArrowDown',
            title: t('queue.dragHint'),
            disabled: busy !== null || orderingBusy || editing !== null || (drag !== null && drag.itemId !== row.id),
            onPointerDown: event => startPointerDrag(event, row, displayIndex),
            onPointerMove: movePointerDrag,
            onPointerUp: event => finishPointerDrag(event, false),
            onPointerCancel: event => finishPointerDrag(event, true),
            onLostPointerCapture: cancelLostPointer,
            onKeyDown: event => handleKeyDown(event, row, displayIndex),
          }, h(GripIcon)),
          rowCount === 1 && h('span', { className: css.lead, 'aria-hidden': true }, h(QueueIcon)),
          isEditing
            ? h(React.Fragment, null,
              attachments.length > 0 ? renderAttachments(attachments, false) : null,
              h(QueueInlineEditor, {
                value: editing.text,
                label: t('queue.edit'),
                placeholder: hasNonText ? t('queue.edit.attachmentsPlaceholder') : undefined,
                onChange: changeEdit,
                onSave: commitEdit,
                onCancel: cancelEdit,
              }),
            )
            : h(React.Fragment, null,
              attachments.length > 0 ? renderAttachments(attachments, false) : null,
              h('span', { className: css.preview }, renderFactorySlot('conversation.user.text', {
                text: extractText(row.content),
                facts: QUEUE_TEXT_FACTS,
                interactive: false,
                ellipsis: true,
              })),
            ),
          queueMutable && h('div', { className: css.actions },
            isEditing
              ? h(React.Fragment, null,
                h('button', {
                  key: 'save',
                  type: 'button',
                  className: css.action,
                  'aria-label': t('queue.save'),
                  title: t('queue.save'),
                  disabled: busy !== null || moving !== null || (editing.text.trim() === '' && editing.hasNonText !== true),
                  onClick: () => { void saveEdit() },
                }, h(CheckIcon)),
                h('button', {
                  key: 'cancel',
                  type: 'button',
                  className: css.action,
                  'aria-label': t('queue.cancelEdit'),
                  title: t('queue.cancelEdit'),
                  disabled: busy !== null || moving !== null,
                  onClick: cancelEdit,
                }, h(CloseIcon)),
              )
              : h(React.Fragment, null,
                h('button', {
                  key: 'edit',
                  type: 'button',
                  className: css.action,
                  'aria-label': t('queue.edit'),
                  title: hasNonText ? t('queue.edit.attachmentsHint') : t('queue.edit'),
                  disabled: busy !== null || moving !== null || drag !== null,
                  onClick: () => setEditing({ id: row.id, text, original: text, hasNonText }),
                }, h(EditIcon)),
                h('button', {
                  key: 'remove',
                  type: 'button',
                  className: css.action,
                  'aria-label': t('queue.remove'),
                  title: t('queue.remove'),
                  disabled: busy !== null || moving !== null || drag !== null,
                  onClick: () => { void applyAction(row.id, { kind: 'remove' }, t('queue.removeFailed')) },
                }, h(TrashIcon)),
                h('button', {
                  key: 'steer',
                  type: 'button',
                  className: css.action,
                  'aria-label': t('queue.steer'),
                  title: steerHint ?? t('queue.steer'),
                  disabled: busy !== null || moving !== null || drag !== null || !running,
                  onClick: () => { void steerItem(row.id) },
                }, h(SendIcon)),
              ),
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

    function MacroManager({ t, useDocumentPortal, listMacros, saveMacro, deleteMacro, sendText, notify }) {
      const [open, setOpen] = useState(false)
      const [items, setItems] = useState([])
      const [loading, setLoading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [sendingId, setSendingId] = useState(null)
      const [error, setError] = useState('')
      const [form, setForm] = useState(EMPTY_MACRO_FORM)
      const triggerRef = useRef(null)
      const nameRef = useRef(null)
      const titleId = useId()
      const Portal = useDocumentPortal()

      const close = useCallback(() => {
        setOpen(false)
        setError('')
        setForm(EMPTY_MACRO_FORM)
        window.setTimeout(() => { if (triggerRef.current !== null) triggerRef.current.focus() }, 0)
      }, [])

      useEffect(() => {
        if (!open) return undefined
        let alive = true
        setLoading(true)
        setError('')
        listMacros().then(
          (result) => { if (alive) setItems(Array.isArray(result) ? result : []) },
          (failure) => {
            if (!alive) return
            console.warn('dsh-queue-reorder: macro list failed', failure)
            setError(t('macro.listFailed'))
          },
        ).finally(() => { if (alive) setLoading(false) })
        return () => { alive = false }
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        const handleKey = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          close()
        }
        window.addEventListener('keydown', handleKey, true)
        return () => { window.removeEventListener('keydown', handleKey, true) }
      }, [open, close])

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

    const PERMISSION_LABEL_KEYS = {
      'read-only': 'permissions.preset.readOnly',
      'workspace-write': 'permissions.preset.workspaceWrite',
      'danger-full-access': 'permissions.preset.fullAccess',
      'auto': 'permissions.preset.auto',
    }

    function permissionPresetLabel(value, option, t) {
      const key = PERMISSION_LABEL_KEYS[value]
      if (key !== undefined) {
        const label = t(key)
        return value === 'auto' ? `${label} (${t('permissions.autoBadge')})` : label
      }
      return option !== undefined && typeof option.name === 'string' && option.name !== '' ? option.name : value
    }

    function nativePermissionFollowHint(snapshot, t) {
      const nativeOption = snapshot.options.find(option => option.value === snapshot.nativeDefault)
      if (nativeOption === undefined) return ''
      const nativeLabel = permissionPresetLabel(nativeOption.value, nativeOption, t)
      return nativeLabel === '' ? '' : t('permissions.followHint', { name: nativeLabel })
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

    function DefaultPermissionControl({ t, loadDefaultPermission, saveDefaultPermission }) {
      const [status, setStatus] = useState('loading')
      const [snapshot, setSnapshot] = useState(null)
      const [loadError, setLoadError] = useState('')
      const [saveError, setSaveError] = useState('')
      const [pending, setPending] = useState(null)
      const [saving, setSaving] = useState(false)
      const selectId = useId()
      const descId = useId()
      const loaderRef = useRef(loadDefaultPermission)
      loaderRef.current = loadDefaultPermission
      const saverRef = useRef(saveDefaultPermission)
      saverRef.current = saveDefaultPermission

      const load = useCallback(() => {
        let active = true
        setStatus('loading')
        setLoadError('')
        setSaveError('')
        loaderRef.current().then(
          (next) => {
            if (!active) return
            setSnapshot(next)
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

      const save = useCallback(async (value) => {
        setSaving(true)
        setSaveError('')
        try {
          const next = await saverRef.current(value)
          setSnapshot(next)
          setPending(null)
          setStatus('ready')
        } catch (failure) {
          setSaveError(errorMessageOf(failure))
        } finally {
          setSaving(false)
        }
      }, [])

      const style = h('style', null, CSS)
      const title = h('div', { className: pc.title }, t('permissions.title'))
      if (status === 'loading') {
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc }, t('permissions.description'))),
            h('select', { className: pc.select, disabled: true, 'aria-label': t('permissions.title') },
              h('option', null, t('permissions.loading')),
            ),
          ),
        )
      }
      if (status === 'loadError' || snapshot === null) {
        const detail = loadError === '' ? t('permissions.loadFailed') : `${t('permissions.loadFailed')} ${loadError}`
        return h(React.Fragment, null, style,
          h('div', { className: pc.row },
            h('div', { className: pc.text }, title, h('p', { className: pc.desc, role: 'alert' }, detail)),
            h('button', { type: 'button', className: pc.button, onClick: load }, t('permissions.retry')),
          ),
        )
      }

      const options = snapshot.options.slice()
      const storedValue = snapshot.value
      const unavailable = storedValue !== '' && !snapshot.available
      if (unavailable && !options.some(option => option.value === storedValue)) {
        options.push({ value: storedValue, name: storedValue, unavailable: true })
      }
      const shownValue = pending === null ? storedValue : pending.value
      const followHint = storedValue === '' ? nativePermissionFollowHint(snapshot, t) : ''
      const baseDescription = `${t('permissions.description')}${followHint === '' ? '' : ` ${followHint}`}`
      const description = unavailable
        ? `${baseDescription} ${t('permissions.unavailableHint')}`
        : baseDescription
      const select = h('select', {
        id: selectId,
        className: pc.select,
        value: shownValue,
        disabled: saving,
        'aria-describedby': descId,
        onChange(event) {
          const value = event.currentTarget.value
          setSaveError('')
          if (saving) return
          if (value === storedValue) {
            setPending(null)
            return
          }
          if (value === 'auto' || value === 'danger-full-access') {
            setPending({ value })
            return
          }
          setPending(null)
          void save(value)
        },
      },
        h('option', { value: '' }, t('permissions.follow')),
        options.map((option) => {
          const label = permissionPresetLabel(option.value, option, t)
          return h('option', {
            key: option.value,
            value: option.value,
            disabled: option.unavailable === true,
          }, option.unavailable === true ? `${label} (${t('permissions.unavailable')})` : label)
        }),
      )

      let confirmation = null
      if (pending !== null) {
        const isAuto = pending.value === 'auto'
        const confirmTitle = t(isAuto ? 'permissions.autoConfirmTitle' : 'permissions.confirmTitle')
        confirmation = h('div', { className: pc.confirm, role: 'group', 'aria-label': confirmTitle },
          h('p', { className: pc.confirmTitle }, confirmTitle),
          h('p', { className: pc.confirmDesc }, t(isAuto ? 'permissions.autoConfirmDescription' : 'permissions.confirmDescription')),
          h('div', { className: pc.confirmActions },
            h('button', {
              type: 'button',
              className: pc.button,
              disabled: saving,
              onClick: () => { setPending(null); setSaveError('') },
            }, t('permissions.cancel')),
            h('button', {
              type: 'button',
              className: `${pc.button} ${pc.primary}`,
              disabled: saving,
              onClick: () => { void save(pending.value) },
            }, saving ? t('permissions.saving') : t(isAuto ? 'permissions.autoConfirmEnable' : 'permissions.confirmEnable')),
          ),
        )
      }

      return h(React.Fragment, null, style,
        h('div', { className: pc.row },
          h('div', { className: pc.text },
            h('label', { htmlFor: selectId, className: pc.title }, t('permissions.title')),
            h('p', { id: descId, className: pc.desc }, description),
          ),
          select,
        ),
        saveError === '' ? null : h('p', { className: `${pc.error} ${pc.inlineError}`, role: 'alert' },
          t('permissions.saveFailed', { message: saveError }),
        ),
        confirmation,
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
      return ctx.remote.$mount(REMOTE_CONTRIBUTION).then(() => {
        const queueRemote = ctx.get('remote.queueReorder')
        if (queueRemote === undefined) throw new Error('queue-reorder: Remote namespace unavailable after mount')
        const remoteValue = (result, label) => {
          if (result === null || typeof result !== 'object' || result.ok !== true) {
            throw result?.error ?? new Error(`queue-reorder: ${label} failed without a result`)
          }
          return result.value
        }
        const defaultPermissionInjected = () => ({
          loadDefaultPermission: async () => remoteValue(await queueRemote.getDefaultPermission(), 'load default permission'),
          saveDefaultPermission: async value => remoteValue(await queueRemote.setDefaultPermission({ value }), 'save default permission'),
        })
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
        ctx.slots.inject('settings.general.group.display.item', () => ctx.slots.register({
          name: 'settings.general.group.display.item',
          id: 'queue-reorder-default-permission',
          order: 1,
          locale: NS,
          inject: defaultPermissionInjected,
        }, DefaultPermissionControl))
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: PACKAGE,
          locale: NS,
          inject: defaultPermissionInjected,
        }, DefaultPermissionControl))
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
              updateQueue: (itemId, action) => conversation.updateQueue(itemId, action),
              notify: (level, text) => { conversation.input.for(actx).notify(level, text) },
              loadImage: attachment => ctx.uiConversation.imageUrl(sessionId, attachment),
              appendToDraft: (text) => {
                const binding = ctx.sessions.binding(sessionId)
                return binding !== undefined
                  && conversation.input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'append' }) === 'applied'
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
            return {
              listMacros: async () => remoteValue(await queueRemote.listMacros(), 'list macros').items,
              saveMacro: async request => remoteValue(await queueRemote.saveMacro(request), 'save macro'),
              deleteMacro: async id => remoteValue(await queueRemote.deleteMacro({ id }), 'delete macro'),
              sendText: async (text) => { await conversation.send(text) },
              notify: (level, text) => { conversation.input.for(actx).notify(level, text) },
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
      })
    }

    return {
      inject: ['slots', 'remote', 'locale', 'sessions', 'conversation', 'uiConversation', 'contextMenus'],
      apply,
    }
  },
})
