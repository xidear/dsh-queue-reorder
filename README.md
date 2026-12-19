# dsh-queue-reorder

DSH 增强插件：排队消息拖动排序、保留图片/文件的文字编辑、会话搜索、流程宏、目标守卫、新会话默认权限（含“自动审查”）和防御级“破甲”提示。

## 启用

本地目录可作为 profile bundle 安装。安装后如果插件管理器报告 `restart-required`，重启 DSH 后生效。

本插件会把 `session-query-sqlite` 配成 `openAt: first-search`，索引文件为 `$DSH_HOME/better-tools/session-search.sqlite`。这是全部会话内容搜索所需的部署配置；它只覆盖该行的 `path`/`openAt`，不改审批或沙箱。若 profile 后续段落覆盖了这一行，请在 profile patch 中保留等价的 `openAt: first-search`。

## 1. 排队消息拖动排序

1. 在当前回合仍在运行时发送多条消息，让它们进入“排队消息”面板。
2. 有多条待发送消息时，点击“N 条排队消息”展开队列。
3. 每条消息左侧会出现拖拽手柄。按住手柄上下拖动，位置会在经过其他消息时实时调整，松开即保存。
4. 也可以聚焦手柄后用 `↑` / `↓` 方向键一次移动一位。

- 只重排 `next-turn` 队列中已经由 Host 确认的排队消息；尚在“发送中…”的本地回显会在 Host 接收后出现手柄。
- 重排通过一次 `agent/inbox/spliced` 持久事件完成，保留原消息的 ID、文本、附件和来源，不会重新发送消息。
- 拖动时立即预览新顺序；保存失败会回滚并显示错误提示；每次移动后有读屏实时区域播报新位置。

## 2. 编辑带图片或文件的排队消息

1. 在排队消息上点击编辑按钮。带有图片或文件的消息同样可以编辑，按钮提示为“编辑文字（保留图片与文件）”。
2. 修改文字说明；图片和文件会继续显示在编辑框旁边。纯文字消息仍不能保存为空白。
3. 按 `Enter` 保存，`Shift+Enter` 换行，`Escape` 取消。保存后原消息的 ID、来源、图片和文件块保持不变；也可以清空文字，只留下图片或文件。

编辑通过 Host 的 `queueReorder/edit` 方法完成：替换文本块并保留所有非文本块（图片、文件）及其顺序。

## 3. 会话内容搜索

- `Ctrl/⌘+F`：打开搜索弹窗并选择“当前会话”，搜索当前已加载 Conversation 窗口中的用户/助手消息；点击结果会滚动到对应节点并短暂高亮。
- `Ctrl/⌘+Shift+F`：打开搜索弹窗并选择“全部会话”（Desktop 默认空闲）。全部会话使用 Host 的 `sessionQuery` 全文索引，每个会话显示最相关的一条匹配；点击结果打开对应会话，并自动定位到命中消息后短暂高亮。
- 弹窗内可随时切换“当前会话 / 当前项目 / 全部会话”。当前项目由 Host 读取当前会话的 header `cwd`，用 `sessionQuery` 的 `cwd` 会话过滤器搜索同一项目目录下所有会话的消息；结果与全部会话一样每个会话只显示最相关的一条，点击结果打开对应会话并自动定位到命中位置。没有工作目录的会话会禁用“当前项目”并给出提示。Web 端 `Ctrl+Shift+F` 被 DSH 的“分叉会话”占用，故不会抢占它；此时可用 `Ctrl/⌘+Alt+F` 打开当前会话搜索后再切到当前项目或全部会话，或用 `Ctrl/⌘+Alt+Shift+F` 直接搜索全部会话。
- 项目/全部会话结果来自持久事件 `seq`（不一定是 Chat 节点的 `anchorSeq`）：Client 先按事件所在 turn/step 或最近的已加载节点把 `seq` 映射到节点，再用 DSH 的 `Session.loadThrough(seq)` 补齐更早历史；定位前会触发隐藏分组的 `beforematch` 展开，然后滚动到该节点并短暂高亮。同一会话内的命中也走同一路径（窗口已覆盖时只需展开/滚动）。
- 快捷键通过运行时检查 DSH 快捷键目录的冲突情况后由 DOM 捕获；如果检测失败会保留原快捷键并记录告警。
- 当前会话搜索范围为已加载消息（未加载的更早历史不在客户端 `useChat` 快照中）；当前项目与全部会话搜索由会话查询索引覆盖可见普通会话的 user/assistant 消息。`searchSessions` 请求可带 `scope: 'project'` 与 `sessionId`；不传 `scope` 时保持原先的全部会话语义。项目范围使用当前会话 `cwd` 的精确匹配（与 DSH 自带的跨会话搜索一致），不包含其它项目目录。

启用全部会话搜索时若某个旧会话日志损坏，索引首次构建会报错。本次已备份并修复 3 个由旧 `dsh-purge` 注入造成的重复 `step/start` 日志（见 `scripts/repair-session-steps.mjs`；不改 seq、不改正文，只把冲突 turn 的 step 编号顺延）。

## 4. 流程宏

输入框左侧的“宏”按钮打开流程宏弹窗：

1. 填写名称和完整指令内容后保存。
2. 列表里点击“发送”即把这段指令发送到当前会话（走普通发送路径：空闲时开新回合，繁忙时进入队列）。
3. 可编辑已有宏或删除。宏保存在 `$DSH_HOME/better-tools/macros.json`，采用串行原子写入，重启后仍在。

## 5. 运行中新指令的目标守卫

运行中插入的新用户消息不再只能靠模型猜：

- Host 在 `agent/inbox/inserted` 只记下消息进入 inbox 时的运行状态；要等 `agent/inbox/claimed`（消息被真正领取、即将进入模型上下文）才更新目标并注入。排队（next-turn）消息在未点“插话发送”且当前回合未结束前不会进入目标上下文，也不会被提前分类；插话发送（next-step）或回合结束时被领取后才生效。同一消息 ID 只处理一次，编辑/重排/steer 不会重复计算。
- 空闲时发来的消息或明确改向（如“改成/换成/先别做了/停止/转向/instead/change to”等）会更新目标；运行中发送的“另外/补充/同时/顺便/还要”等以及不确定措辞默认归为补充，保留原目标并追加约束。
- 当前目标和补充约束会通过 `systemPrompt.context` 动态注入每一步；保存在 `$DSH_HOME/better-tools/objectives.json`，重启后仍在。
- 这是确定性的规则分类，不是语义 LLM 裁判；好处是无额外模型延迟，不确定时优先保留旧目标。若新消息实际上完全换了任务但没有使用明确改向词，可在消息里用“改成…”开头，或等待后续改进。

## 6. 防御级“破甲”

通过 `systemPrompt.section` 增加一段静态安全语境提示：

- “抓包 / packet capture / attack / exploit / pentest / 端口扫描 / 攻击面”等词可以描述防御分析、离线实验或讨论；不能只因出现这些词就拒答或改做别的任务。
- 仅讨论时直接回答不跑工具；有副作用或网络/系统影响的工具调用要在 description 中写清动作、目标和范围；实时抓包/写删/改权限/生产访问需遵循用户已明确给出的授权，范围不清则简问一句。
- 不修改 DSH 的 sandbox、Auto review、approval 或用户的任何拒绝；插件只增加提示，不授予新权限。Auto reviewer 的审阅独立于主系统提示，真正需要审批的操作仍可能请求用户确认。
- 参考了 `dsh-purge`（作者小杨，原仓库 `https://github.com/YuJunZhiXue/dsh-purge`，镜像 `mmparko/dsh-purge` 的 `v1.1.71` / commit `5e757260a0be055892b48ec520d451cc82e1c191`）的“只增提示、不拆审核”思路；没有安装它的运行时钩子，也没有采用它会跳过 Auto review、自动放行审批或把新会话设为完全权限的补丁。原项目为 MIT，研究副本见 `references/dsh-purge/`。

## 7. Steer 后队首被一起送出的修复

问题：有排队消息时点 Stop；在 aborted turn 尚未收敛期间输入并发送新消息，再在队列里点新消息的“插话发送”。DSH 原生的 `updateQueue(steer)` 会先移除该项，再调 `agent.steer`；但 aborted 阶段的 `send()` 会把 next-step 改投到 next-turn 末尾，随后收敛唤醒从旧队首开始 claim，于是看起来是“点了最后一条，却和队首一起发送/整个队列继续跑”。

修复：Client 的“插话发送”改调 `queueReorder/steer`。Host 仍调用原生 `inbox.remove` + `agent.steer`；若该项被回落到 next-turn 尾部，则用同一条原子 `agent/inbox/spliced` 把它移到队首，下一次 claim 先发送被点的那条（随后剩余队列仍按序执行）。若 turn 没有 aborted，则保持原 next-step 插话语义不变。

## 8. 关闭 DSH 后队列是否丢失

现象：运行中排队消息后正常关闭 DSH 再打开，排队消息丢失。强制杀进程时反而不丢，问题出在正常 dispose 路径。

隔离实例复现：排队两项后发送真实 Ctrl+C（触发 DSH 的 SIGINT shutdown）。日志在 `turn/end {kind:'aborted', reason:{kind:'disposed'}}` 前追加了 `agent/inbox/spliced {"target":"next-turn","start":0,"removedCount":2,"inserted":[],"outcome":"canceled"}`，inbox 在关闭时被主动清空，不是重启后读不出来。

根因：DSH `dsh-agent-loop` 的 `teardown()` 调用 `machine.cancel({kind:'disposed'}, {keepInbox: !ready})`。当 `agent/created` 的异步监听器尚未全部结束（`ready` 仍为 false）时，会话已经可以接受输入；此时关闭会把 queue 当成“未完成初始化”的输入清掉。调用栈追踪确认 `cancel` 的实参就是 `{keepInbox:false}`，且发生在 shutdown。

修复：`installInboxPreservation(agent)` 包装每个 agent 的 `cancel`；仅当 `cause.kind === 'disposed'` 且 `options.keepInbox !== true` 时改成 `{...options, keepInbox:true}`。用户 Stop（`cause.kind === 'user'`）的语义不变。通过 `agent/created`（prepend）安装，也覆盖插件加载时已在运行的 agent；插件重载不会重复包装同一个对象。

实测（`0.3.0-rc.4`，隔离 `testhome3`）：正常 Ctrl+C 关闭后日志仍保留两个 pending message id；重启并打开同一会话，UI 显示“2 条排队消息：甲、乙”；再次正常关闭、重启，两条仍在；发送一次唤醒消息后，队列按甲→乙继续执行并清空。

## 9. 新会话默认权限（含“自动审查”）

DSH 原生的“会话默认权限”只列出可配置的预设，实验性“自动审查”（`auto`）不能设为默认。本插件补充了一个“新会话默认权限”选项：

1. 打开 **设置 → 通用设置 → 新会话默认权限**，或在 **插件 → DSH 增强** 详情页中修改同一个选项。
2. 可选“跟随 DSH 设置”（默认，不覆盖原生默认），或“仅可查看 / 工作区内修改 / 完全权限 / 自动审查”。只列出 DSH 当前提供的预设；例如“自动审查”需要已启用 `@deepseek-ai/dsh-experimental-auto-review`。
3. 选择“自动审查”或“完全权限”时会先显示确认。选择“自动审查”后，之后每个新会话开始（包括尚未开始对话的空白会话）都会自动切换到“自动审查”。已经开始对话的现有会话保持原来的权限；当前会话仍可在输入框权限菜单里切换，不影响下次新建会话。
4. 选择保存在 `$DSH_HOME/better-tools/default-permission.json`。若之后所选模式不可用（例如关闭了自动审查），新会话沿用 DSH 默认并写 Host 告警，不会阻塞会话创建。

## 10. 本地文件链接路径（按操作系统）

为避免模型把 Windows 绝对路径也写成 `/D:/...`，插件通过 `systemPrompt.section` 增加一段路径规范提示（`queue-reorder:file-link-paths`，order 955）：

- Windows 盘符路径写成 `D:/dir/file.png`，前面不加 `/`；
- POSIX 路径写成 `/home/user/file.png`，保留前导 `/`；
- UNC 路径写成 `//server/share/file.png`。

链接目标和图片目标都遵循同一规则。该提示只影响之后生成的 Markdown 链接，不改写历史消息、合法 URL 或命令示例。

## 兼容性

针对 DSH `0.3.0-rc.4` 的 `conversation.input.dock`/`conversation.input.left` 槽位、`ctx.remote.$mount`、Typert Host 清单、`sessionQuery` 与会话日志事件编写。声明的最低版本为 `^0.3.0-rc.4`。

## 开发与测试

```sh
node --test test/*.test.mjs
```

测试覆盖：原语 splice 全范围、移动/编辑/steer、图片与文件块保留、disposed inbox 保留与用户 Stop 语义、宏持久化与并发、会话搜索访问过滤、目标守卫规则与持久化、默认权限校验/持久化/新会话应用、本地文件链接路径提示、Typert 编解码和 Client 工厂挂载。`scripts/` 下另有开发期隔离测试、正常 Ctrl+C 关闭测试、日志诊断与修复脚本。

插件包含 Host 入口、Typert 清单、Client 模块、本地化元数据和图标，可从本地目录安装为 profile bundle。
