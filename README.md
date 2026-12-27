# dsh-queue-reorder

DSH 增强插件：排队消息双向拖动排序（带平滑动画）、队列图片点击全屏预览、输入框已有图片拖动排序、空闲队列中新输入优先提交、空输入框连按两次 `Enter` 提交队首、所有排队消息（含纯文本和附件）整条放回输入框编辑并在提交后回到原队列位置、直接删除错误的对话回复或用户消息（失败自动重试一次）、编辑已提交的用户消息并选择清除后续或分叉会话重发、会话搜索、流程宏、目标守卫、DSH 原生“会话默认权限”中的“自动审查 (EXP)”选项、可读的审批卡与 AI 读脚本代码解释命令、只读插件列表自动放行，、远程会话（直接嵌入对端完整 DSH 原生界面）和防御级“破甲”提示。

开源仓库：<https://github.com/xidear/dsh-queue-reorder>（MIT License）。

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
- 向下和向上拖动都可用：拖动事件监听挂在 `window` 上，不依赖 `setPointerCapture`。React 为了预览新顺序移动行节点时 Chromium 会丢 pointer capture，旧实现因此在中途取消拖动；现在即使 capture 被释放，也会在下次移动时自动重取并继续追踪。
- 其他行换位时用 FLIP 动画滑动（160ms，`cubic-bezier(0.2, 0, 0, 1)`），拖动行保持高亮；系统开启“减少动态效果”时不播放动画。
- 队列里的图片缩略图现在是按钮（`aria-label=点击预览图片`）：点击或键盘激活后用 DSH 共享的 `ImageLightbox` 全屏预览原图；按 `Escape`、点遮罩或点“关闭图片预览”都能关闭，关闭后焦点回到缩略图。已确认的队列图片和“发送中…”回显里的图片共用同一预览组件。

### 空输入框连按两次 `Enter` 提交队首

1. 在有排队消息时保持当前会话输入框为空，连续按两次 `Enter`（两次普通按键间隔不超过 600ms），即可把队列第一条立即提交进当前会话。
2. 运行中：队首走“插话发送”路径，在下一个步骤边界进入当前回合；其余排队消息留在队列里，随后按原顺序继续。
3. 空闲、刚点过 Stop 或重启后仍有排队消息：队首会开启一个新回合；剩余项会暂时让出队首位置并在队首被领取后原样放回，所以第一个步骤只领取队首，不会误把第二条一起带进本轮。
4. 手势只作用于真实获得焦点的空输入框（无文字、无附件、非输入法组词、无修饰键、非长按重复），且要求至少有一条 Host 已确认的排队消息；“发送中…”本地回显本身不会触发。命令菜单打开时仍由原生菜单处理 `Enter`。
5. 原生 `Cmd/Ctrl+Enter` 行为不变（运行中把所有排队消息一起插话发送）。队列下方不再显示说明文字。
6. 在 **设置 → DSH 增强 → 输入与队列 → 连按两次 Enter 提交队首**（插件详情页现在也显示同一个 DSH 增强面板）可打开/关闭该手势，默认开启；关闭后连按两次 `Enter` 不再提交队首。状态保存在 `$DSH_HOME/better-tools/queue-submit.json`。

底层新增 Host `queueReorder/submitFirst` 方法（请求体仅 `{ sessionId }`）：在 Host 侧原子读取 `next-turn` 队首、移出并立即提交，不依赖客户端猜测队首 ID。开关通过 `queueReorder/getQueueSubmitSettings` / `setQueueSubmitSettings` 读取与保存。

### 有旧队列时输入新消息并提交

点过 Stop、重启后恢复，或队列在空闲会话中仍有待发送消息时，直接输入一条新消息并按普通 `Enter`（或点发送）：**新输入的消息先进入当前会话运行，旧队列保持原顺序留在队列中**；新回合结束后，旧队列再按原顺序继续。不会再出现“想发新消息，却先把旧队首带进会话”的情况。

实现位于 Host 的 `installFollowupPriority(agent)`：DSH 原生 `agent.followup()` 会同步唤醒并领取队列，所以插件在空闲且 `next-turn` 非空时，先用持久 `agent/inbox/spliced` 暂时停放旧队列，调用原生 `followup` 让新消息优先被领取，随后把旧队列原样恢复到新消息之后（若新消息尚未领取则恢复到队首之下）。**刚点过 Stop、aborted turn 还在收敛（`agent.status` 仍为 running 且当前 signal 已 aborted）时也按同样规则优先**，避免收敛唤醒先领取旧队首；正常运行的回合仍追加到队尾。空队列、`next-turn` 中没有旧消息不受影响。空输入框连按两次 `Enter` 提交队首的行为也保持不变。

## 2. 所有排队消息都放回输入框编辑并回到原位置

1. 在任意排队消息上点击编辑按钮。**纯文字消息和带图片/文件的消息现在都**会把文案和全部图片/文件一起放回主输入框；**原队列行不会消失，而是留在原位置作为占位**（显示“在输入框中编辑中…”），所以编辑期间队列条数与 Host 的 `next-turn` 一致，拖动 / 方向键重排照常可用。可以像平时发消息一样在主输入框里改文字、增删图片/文件后重新发送。队列行内不再有内联编辑框。
2. **输入框已有内容不会丢失**：不会覆盖现有草稿。排队消息的文字追加到已有文字之后，图片/文件追加到已有附件之后；输入框原有文字、引用、图片和文件都会保留。
3. 图片由 Client 通过 DSH 原生 `session.readAttachment` 读回，文件由 Host 的 `queueReorder/readFileAttachment` 读回，再交给输入框的附件栏重新生成可预览、可发送的草稿附件。输入框正在发送或恢复失败时给出提示，原队列占位不动。
4. **提交后替换占位并回到原位置**：编辑会把占位消息记下来（每条会话一个待归还槽位）。提交后，新消息仍由 DSH 原生发送逻辑进入 `next-turn` 尾部；插件根据 `pendingSubmissions` 的 requestId / 新 `rpcId` 认出这次提交，先移除占位，再用 `queueReorder/move` 把新消息移到**占位当前的索引**（编辑期间拖动过就按新位置；未改位不会多发请求），并在读屏区提示“已把编辑后的消息放回原位置”。附件和文本仍由 DSH 原生发送逻辑生成。
5. 如果提交时该会话已经是空闲（例如等待期间回合已结束），这条输入按 DSH 原生语义直接开始新回合，不会再进入 `next-turn` 队列；插件仍会移除占位。Ctrl/⌘+Enter 的 steer 路径通常也不经过 `next-turn`；插件在提交落地后移除占位，若 aborted turn 把 steer 回落进 `next-turn` 则仍按占位位置归还。
6. 如果用户把恢复出来的草稿清空（且没有附件）而不再提交，只取消“编辑中”标记，**原消息完整留在队列里**；之后发送的新消息仍按正常语义进入队尾，不会被误塞回旧位置。如果占位在编辑期间被领取、插话或删除，则放弃归还；新提交仍按正常发送路径处理。

旧的 Host `queueReorder/edit` 接口保留用于兼容和单测，但界面已不再使用行内编辑。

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
3. 也可以直接在输入框只输入宏名称（如 `提交测试`），按 `Enter` 或点发送按钮，就会直接发送该宏的指令内容，而不是把宏名称本身发出去。名称按首尾去空白后的完全一致匹配，区分大小写；输入框必须没有附件、未在输入法组词、命令菜单未打开。没有同名宏时仍按普通消息发送。
4. 可编辑已有宏或删除。宏保存在 `$DSH_HOME/better-tools/macros.json`，采用串行原子写入，重启后仍在。
5. 弹窗的 `Escape` 关闭只在非组词状态生效：用中文/日文等输入法组词时，按 `Esc` 取消候选不会再误关整个流程宏弹窗；结束组词后普通 `Esc` 仍可关闭。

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

补充：`queueReorder/steer` 不再因为 UI 与 Host 的瞬间竞态误报“插话发送失败”。如果该行已不在 `next-turn`（同一次往返里被领取或已经插话），按 DSH 原生会话层的口径视为成功；如果 turn 在点击后已经结束（`agent.status !== 'running'`）而该行仍在 `next-turn`，就把这一行移出并像 `submitFirst` 一样让它单独启动下一回合（其余队列停放在后），而不是报错。turn 仍在运行时保持原 next-step 行为。

## 8. 关闭 DSH 后队列是否丢失

现象：运行中排队消息后正常关闭 DSH 再打开，排队消息丢失。强制杀进程时反而不丢，问题出在正常 dispose 路径。

隔离实例复现：排队两项后发送真实 Ctrl+C（触发 DSH 的 SIGINT shutdown）。日志在 `turn/end {kind:'aborted', reason:{kind:'disposed'}}` 前追加了 `agent/inbox/spliced {"target":"next-turn","start":0,"removedCount":2,"inserted":[],"outcome":"canceled"}`，inbox 在关闭时被主动清空，不是重启后读不出来。

根因：DSH `dsh-agent-loop` 的 `teardown()` 调用 `machine.cancel({kind:'disposed'}, {keepInbox: !ready})`。当 `agent/created` 的异步监听器尚未全部结束（`ready` 仍为 false）时，会话已经可以接受输入；此时关闭会把 queue 当成“未完成初始化”的输入清掉。调用栈追踪确认 `cancel` 的实参就是 `{keepInbox:false}`，且发生在 shutdown。

修复：`installInboxPreservation(agent)` 包装每个 agent 的 `cancel`；仅当 `cause.kind === 'disposed'` 且 `options.keepInbox !== true` 时改成 `{...options, keepInbox:true}`。用户 Stop（`cause.kind === 'user'`）的语义不变。通过 `agent/created`（prepend）安装，也覆盖插件加载时已在运行的 agent；插件重载不会重复包装同一个对象。

实测（`0.3.0-rc.4`，隔离 `testhome3`）：正常 Ctrl+C 关闭后日志仍保留两个 pending message id；重启并打开同一会话，UI 显示“2 条排队消息：甲、乙”；再次正常关闭、重启，两条仍在；发送一次唤醒消息后，队列按甲→乙继续执行并清空。

## 9. DSH 原生“会话默认权限”增加“自动审查 (EXP)”

DSH 0.3.0-rc.4 原生“会话默认权限”下拉框只列出可配置预设，实验性的 `auto` 预设只能用于当前会话。本插件在保留原生设置控件的前提下，让 **设置 → 通用设置 → 会话默认权限** 的下拉框多出 **自动审查 (EXP)** 选项（需要已启用 `@deepseek-ai/dsh-experimental-auto-review`）；不再额外渲染自己的“新会话默认权限”下拉框，选择直接保存在 DSH 的 `permission.defaultPreset` 设置中。

1. 打开 **设置 → 通用设置 → 会话默认权限**，选择“自动审查 (EXP)”。之后每个新会话都会从 `auto` 开始；已经开始对话的现有会话保持原来的权限，当前会话仍可在输入框权限菜单里切换。
2. DSH 的 `catalog.defaultOptions` 原本只枚举配置表中的预设（不含 `auto`）；插件在 Host 侧把实时可用的 `auto` 加入该列表，并将标签显示为“自动审查 (EXP)”。同时兼容 DSH 启动时 `defaultPreset: "auto"` 的构造检查，以及自动审查集成较晚注册的时序。
3. 升级后首次启动会把旧版 `$DSH_HOME/better-tools/default-permission.json` 中的值迁移到原生设置（若用户已在原生设置中明确选过默认值，则以原生设置为准），并把旧文件改名为 `default-permission.json.migrated`。
4. 若之后禁用自动审查（`auto` 不在可用预设中），当前默认会退回“工作区内修改”并写 Host 告警；原生权限选择与新建会话不会被阻塞。
## 10. 本地文件链接路径（按操作系统）

为避免模型把 Windows 绝对路径也写成 `/D:/...`，插件通过 `systemPrompt.section` 增加一段路径规范提示（`queue-reorder:file-link-paths`，order 955）：

- Windows 盘符路径写成 `D:/dir/file.png`，前面不加 `/`；
- POSIX 路径写成 `/home/user/file.png`，保留前导 `/`；
- UNC 路径写成 `//server/share/file.png`。

链接目标和图片目标都遵循同一规则。该提示只影响之后生成的 Markdown 链接，不改写历史消息、合法 URL 或命令示例。

## 11. 审批增强：看得懂、能区分轻重的放行

原生审批卡把 `允许本次操作使用 danger-full-access 权限：plugin_manager {"action":"list_plugins","limit":100}. Profile changes persist across sessions; installed Host code runs outside the workspace sandbox.` 整段显示成一行，普通用户看不出实际要做什么，往往只能盲点“允许一次”。本插件不改变 DSH 的审批策略或授权语义，做了以下增强：

1. **人话标题**：Host 在 `approval/request` 上以前置监听补全 `displayReason`。沙箱升权请求的标题变为“允许这次「列出已安装的插件」使用完全访问权限？”；会按 `plugin_manager` 的实际 action、`bash`/`pwsh`/`run_code`、文件读写等工具生成中英文标题。传给模型和审计日志的原始 `reason` 不变；非沙箱升权（如 Auto review 的 `ask`）不接管标题，但仍会做下面的代码分析。
2. **结构化审阅卡**：Client 以 `priority: -1` 注册 `conversation.approval.detail`，覆盖原生只显示 shell 命令的详情。卡片现在包括：
   - 风险徽标与标签：低风险 / 需留意 / 高风险 / 请核对，“操作只读”，以及“本次授权：完全访问 / 工作区写入 …”；
   - “这次要做什么”：按 `plugin_manager` 的 action、`bash`/`pwsh` 命令、`write`/`edit`/`apply_patch`、`terminal_send` 等把参数翻成动作与影响；
   - “实际内容”：命令原文、补丁或要输入终端的文字；
   - “这次放行什么”：明确只影响本次调用、可以读写工作区外文件（完全访问时），不改变当前会话权限模式；并说明拒绝的后果；
   - “技术详情”：可展开查看工具名、原始 JSON 参数和工具给出的理由。`<summary>` 声明为按钮，按 `Enter` 只会展开详情而不会误触原生“允许”快捷键。
   - **PTC 内层调用也读取真实参数**：`run_code` 里再调用 `pwsh` 等 PTC 子调用时，审批 callId 带 `:ptc:N` 后缀（如 `call_xxx:ptc:1`）。Client 会递归 `root.subCalls` 按 callId 找对应子调用（并兼容 `call.argsRaw`），Host 会从 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 的 `subCallId` 取参数；修复前只认顶层 `tool/call`，卡片会退化到“暂时读不到这次调用的参数”。
   - 风险是根据动作类型与命令关键词给出的提示，不代替你的判断，也不会自动决定（自动放行见下条）；有 AI 解读时徽标会改用 AI 判断的严重程度。
   - **非命令工具也有具体说明**：不再对大多数工具只说“请结合说明和原始参数判断”。`glob` / `grep`（模式与目录）、`web_search` / `web_fetch`（查询与网址）、`read_image`、`skill`、`todo_write`、`ask_user_question`、`subagent` / `subagent_fork`、`send_message`、`schedule_create` / `schedule_edit`、目标工具、`cua`、`run_code` 和 MCP `mcp__<server>__<tool>` 都有各自的“这是做什么、会不会改本地文件”的说明；`write` / `edit` 还会把“将写入的新内容”直接展示出来。
   - **未知工具保留真实参数摘要**：没有专门说明的工具会把最多两个关键参数（如 `file_path=…`、`query=…`）写进“这次要做什么”，并把实际 JSON 放在“参数”区，而不是只让你自行点开命令详情。只读工具（列子代理、列任务、读目标等）会标“低风险 / 操作只读”，说明“只读取信息，不会修改文件”。
3. **真正读代码的实际行为解读（`bash` / `pwsh` / `terminal_send` / PTC `run_code`）**：不再复述“工具给出的理由”，而是直接读命令和它调用的脚本代码，回答“具体会做什么”：
   - 对**所有**命令审批都生效，包括 Auto review 拦下后要求用户确认的调用（这类 `reason` 不是沙箱升权，以前的版本不会分析）。Host 从命令、参数或 `run_code` 的 `code` 中找出脚本文件（支持 `.js/.cjs/.mjs/.ts`、`.ps1/.psm1/.psd1`、`.py`、`.sh/.bash`、`.bat/.cmd`，以及脚本内部继续引用的脚本，最多 6 个），读取原始内容后**去掉注释、帮助块（如 PowerShell 的 `<# .SYNOPSIS ... #>`）**，保留字符串与行号（默认每个脚本最多 80,000 字符）。因此注释写“只统计数量”、理由写“不会删除任何文件”都不会影响判断。
   - 系统提示要求模型只以**可执行代码**为证据，把工具 `justification` / `description` 当作可能撒谎的声明：必须指出代码实际读/写了哪些路径、递归删除/覆盖/改权限等具体动作；若声明与代码不符，在“要注意”里直接指出；还要给出 2–6 步执行过程、读取与改动清单、`file:line + 实际代码 + 含义` 的证据、`low/medium/high` 严重度与置信度。
   - 审阅卡顶部先显示“具体解读（AI）”、一句实际行为总结、与理由不一致的“要注意”、执行步骤、读取/改动清单和带行号的代码依据；成功后不再显示“可能写入或删除文件、也可能访问网络”这类通用句子，并把实际命令原文放在解读下方。模型只读代码、不执行命令；解读由当前会话的 provider/model 生成（`ctx.llm.stream`，默认 60 秒超时，额外消耗一次模型调用，不写入会话日志），失败或超时时自动退回上面的规则版审阅卡，不阻塞审批。
4. **两种分析模式与图形化配置**（借鉴 OpenCodeReview 的“模型分析 / 机械检查”思路）：
   - 打开 **设置 → DSH 增强 → 审批与自动审查 → 审批分析方式**配置，无需手改文件。
   - **模型分析**：模型来源可选 **当前会话模型**（默认，跟随会话的 provider/model）或 **指定模型**（服务商、模型两个下拉框，选项来自 DSH 已配置的服务商目录）。指定模型未选完整、或模型不可用/超时/调用失败时，自动退回本地机械检查。无论哪种模型模式，卡片还会展示机械检查的发现。
   - **机械检查（本地规则）**：不调用模型，直接对剥离注释后的代码运行内置规则，给出问题、严重度、`文件 · 第 N 行` 和实际代码行。内置规则包括：读取本机 `.git-credentials` 等凭据、凭据经网络发往外部服务、依赖 `process.env.USERPROFILE` 等 Windows 专有变量、`readFileSync` 未捕获错误、忽略 POST/PUT/PATCH/DELETE 返回值、源码写死 token；`rm -rf $VAR` 未加引号、`rm -rf /|~|$HOME`、`curl … | sh`、`sudo`、`chmod 777`；PowerShell `Remove-Item -Recurse $HOME`、`Invoke-Expression`、ACL/DACL 修改；Python `shutil.rmtree(~)`、`subprocess(shell=True)`、`eval/exec`；以及“理由声称只读/不修改，但代码实际有删除、写入、权限或网络副作用”的矛盾检查。
   - 配置保存在 `$DSH_HOME/better-tools/approval-review.json` 的 `reviewMode`（`model`/`rules`）、`reviewModelSource`（`session`/`custom`）、`reviewProvider`、`reviewModel` 字段中，下一次审批生效；只有旧 `autoAllowReadOnly` 字段的文件自动沿用默认分析配置。机械规则只覆盖内置模式，模型也可能误判，所以两种模式都展示代码依据供核对。
5. **只读插件列表自动放行一次**：`plugin_manager` 的 `list_plugins`、`list_bundles`、`list_version_exemptions` 只读动作如果是在走沙箱升权审批（`reason` 为 `escalate sandbox to ...`），且对应 `tool/call` 也是 `plugin_manager`，Host 前置监听直接返回 `allowed-once`，不再弹无意义的卡片。仍然经过 `ctx.approval.request`：日志照旧写 `approval/asked` + `approval/decided`（`allowed-once`），`approval` 策略 `never` 仍先于监听器拒绝。Auto review 的 `ask` 不匹配 `escalate sandbox to`，因此不被自动放行。
   - 开关：打开 **设置 → DSH 增强 → 审批与自动审查 → 只读插件列表自动放行**即可看到当前有效状态并切换；默认开启。关闭后只读列表仍会显示上面的增强审阅卡。
   - 也可以直接改 `$DSH_HOME/better-tools/approval-review.json`：`{"autoAllowReadOnly": false}` 关闭。每次审批时读取，改后立即生效、无需重启。文件不存在时默认开启；文件存在但内容损坏或字段不是布尔值时**保守关闭**（不自动放行，下一次审批直接显示审阅卡）。
6. **保留原生回答语义**：不替换 `conversation.approval.card` Factory，保留原来的“拒绝 / 允许一次”、`Enter` 允许、`Esc` 拒绝、一次性授权、按钮禁用与竞态处理（仍由原生 UI 拥有）；插件只渲染详情，不参与作答。

### 社区审核 / 审批插件调研（2026-12-21，未安装）

结论：**社区里没有口碑和成熟度都足以直接取代本审核面板的“事实标准”插件**。DSH 插件生态整体还很年轻（2026-08 起才出现这批自动审批插件），星数最高的项目反而已停止更新并报告与 DSH 0.2.x/0.3.0 不兼容；其余项目主要是“自动替你做决定”的审批策略插件，不是把命令/参数解释清楚的审核界面。以下数据取自 GitHub API 与 npm registry：

| 插件 | Star | 最近推送 | 定位与注意点 |
| --- | ---: | --- | --- |
| [`moon09300731/dsh-approval-gate`](https://github.com/moon09300731/dsh-approval-gate) | 115 | 2026-08-20 | Flash 预判 + 白名单 + 人工审查视图/diff；星数最高，但 issue #25/#29/#30 报告在 DSH 0.2.x/0.3.0-rc.2 静默失效，且从 8 月起未再更新，不建议直接装到当前 `0.3.0-rc.4`。 |
| [`Jiao-XXX/dsh-auto-approve`](https://github.com/Jiao-XXX/dsh-auto-approve) | 25 | 2026-12-04 | 新增 `sandboxed-auto` 权限档：例行沙箱升权交分类模型，一次批准；危险/不确定/失败时回人工。仍保留沙箱边界；npm `dsh-auto-approve@0.8.0`。 |
| [`Letter2025/dsh-approval-llm`](https://github.com/Letter2025/dsh-approval-llm) | 8 | 2026-12-17 | `approve-for-me`：独立 reviewer 模型给 ALLOW / DENY / ESCALATE，不确定时回人工；npm `0.1.17` 活跃。作者自己声明 AI reviewer 是策略选择，不是安全保证。 |
| [`MoonlitDropOfBlood/dsh-agent-approval`](https://github.com/MoonlitDropOfBlood/dsh-agent-approval) | 6 | 2026-12-13 | 自动审批 Agent / 逐调用自动审查（Experimental）；功能多但更新频繁、配置面大。 |
| [`040822/dsh-codex-approval`](https://github.com/040822/dsh-codex-approval) | 3 | 2026-12-19 | 仿 Codex 的规则 + AI 三级风险自动审批；仍是审批决策引擎。 |

另：`Mingxi2077/dsh-plugin-review` 和 `hqa-shu/dsh-review-mode` 是代码质量 / 对话复盘类审查，不处理 `approval/request`，不能替代审批面板。若以后想要“少弹窗”，可先在隔离 profile 里试 `dsh-auto-approve` 或 `dsh-approval-llm`；它们可以和本插件的解释卡并存（都走 `approval/request` 应答链），但**本次仅调研，未安装任何插件**。

## 12. 直接删除错误的对话消息

发送错消息后不用再在输入框里说“忽略上面”。每条用户消息和每轮最后的助手回复旁都有垃圾桶按钮，点击即删除，不会开启新回合、不会停止当前回合，也不会改动排队消息或输入框草稿。

1. **删除这条回复**（助手消息操作栏）：删除该轮的全部助手/工具输出（包括工具调用结果、思考和最终回复），保留该轮的用户消息与后续轮次。适合删除刚刚发错的回答后重新提问。
2. **删除这条消息**（用户消息操作栏）：删除该用户消息所属的整轮内容（用户输入及该轮的助手/工具输出），其余轮次不受影响。
3. **模型不再看到被删内容**：Host 对每个要移除的当前 surface 节点追加一个空的 `system/message` 替换（`surfaceOp: replace`，`content: []`），并在 `message.source.queueReorderDelete` 中记录删除类型、轮次和消息 ID。替换保持原日志、轮次编号与其它消息的 ID 不变；下一轮请求由 DSH 的 `deriveMessages()` 生成，已删节点不会再进入模型上下文。初始系统提示节点始终保留。
4. **界面同步隐藏**：Client 订阅会话事件窗口，读取删除标记后按 `data-chat-turn` 隐藏对应的 Chat 行（回复删除仅隐藏非用户/非 steering 行，保留本轮用户输入）；刷新页面、重新打开会话后仍生效。Markdown 复制/分支等原生命令、队列 dock 和输入框不受影响。
5. **只增日志，不改写历史**：原始事件仍保留在会话日志中用于审计、分支与回放，所以全库搜索索引、轮次统计仍可能看到被删内容；它们不再显示在对话区，也不再进入模型上下文。

实现位于 Client 的 `conversation.chat.assistant-actions`、`conversation.chat.user-actions` 动作槽和 `conversation.input.dock` 隐藏器，以及 Host 的 `queueReorder/deleteMessage` Remote（请求体 `{ sessionId, messageId, target: 'assistant-reply' | 'user-turn' }`）。

## 12.1 编辑已提交的消息：清除后续 / 分叉会话

**帮助文档（先于实现定稿）**：[docs/edit-message-help.md](docs/edit-message-help.md)。每条已提交的用户消息左侧操作栏新增铅笔按钮；也可以对当前正在生成的这条消息操作。点开后是独立编辑框，不占用、不清空输入框草稿。

1. 修改正文后，编辑框同时提供两个必须由用户选择的重发按钮：
   - **清除后续，在当前会话重发**：从目标消息所在轮次开始，后续所有轮次被模型 surface 替换为空的已删除节点，界面隐藏这些轮次；然后在当前会话以新用户消息开始下一轮。旧日志保留、不回写。
   - **新建分叉会话并重发**：只复制目标轮次之前的已完成历史到新会话（不复制原来的待发送队列和旧问题），在新会话中首次发送编辑稿；原会话完整保留。
2. 清除模式下如果当前正在生成，Host 会先停止当前回合（排队消息保留）再截断并重发。分叉不打断原会话。新消息保留原消息的图片/文件附件，只替换文本；空文本只在仍有附件时允许。
3. 截断和分叉都用同一条消息的稳定 ID 在 Host 全量日志里定位，不依赖客户端加载窗口；分叉边界取上一个完成的轮次末（首轮取第一条 inbox splice 前），避免把旧用户消息及原待发队列带进子会话。请求经严格 Typert 方法 `queueReorder/resendMessage`（`{ sessionId, messageId, text, mode: 'rewind' | 'fork' }`），落盘后 Client 才关闭编辑框；分叉成功自动打开子会话。清除重发成功后直接显示新回合，不再额外弹出成功提醒；分叉成功仍提示已在新会话重发，失败仍显示原因。
4. 删除按钮同时加固：消息目标改为在 surface 中活节点优先，也接受注入上下文等 `user/message` 来源；一次删除失败会等待 180ms 自动重试一次（Host 按稳定 ID 幂等，不会重复删），仍失败时 toast 会带出底层错误文本以便定位。

## 13. 输入框中的图片拖动排序

在输入框已经有图片（正在输入文字或编辑草稿）时，可以直接拖动缩略图调整它们发送时的顺序，不需要先删除再重新添加。

1. 鼠标移到输入框顶部的图片缩略图上会显示抓手光标；按住在同一行图片之间左右拖动，目标缩略图左侧或右侧会出现插入线。松开后图片立即移动到新位置，顺序保存在草稿的附件顺序里，继续输入文字或发送都不会回退。
2. 拖动的图片会在目标图片之前或之后插入；文件附件卡片仍保留相对顺序且不能拖动。上传中的图片也带着自己的预览图参与排序；上传失败项仍可点击重试或移除。
3. **实际发送顺序**：排序通过 SessionInput 公开的 `removeAttachment` / `addAttachments` 更新同一份 `attachmentIds`（在同一事件内原子替换，不会释放浏览器预览对象）。因此输入框草稿、图片预览、移除按钮和发送给模型的附件块使用同一个顺序；文字草稿、光标、错误提示和 Upload/Lightbox 逻辑不变。
4. 实现不替换 DSH 的附件组件：`conversation.input.dock` 注册一个只负责交互的小组件，给当前会话输入框的缩略图添加 `draggable` 和 `data-queue-reorder-image-id`，用原生 HTML5 拖放事件计算新顺序并调用 Client 的 `reorderDraftImages`。提交中（adjudicating/submitting/sending）不可排序；失败会提示“图片排序失败，请重试。”。

## 14. Remote 多主机与加速（配合 fork，可选）

配合本仓库配套的 `ds-harness-remote` fork（`feature/multi-remote-fast`）使用。图形配置在 **设置 → DSH 增强 → Remote 多主机与加速**。默认全部开启，可随时用总开关关闭恢复原版行为。

| 能力 | 默认值 | 可选范围 | 说明 |
| --- | --- | --- | --- |
| Remote 增强总开关 | 开 | 开/关 | 关闭后不显示多主机条，也不预加载、不预连接、不精简历史。 |
| 多远程主机标签条 | 开 | 开/关 | 侧栏底部同时显示本机与最多 N 台在线远程主机，点击标签切换；当前仍只有一个活跃 Harness 目标。 |
| 同时显示的最多远程主机 | 3 | 1–5 | 多出的在线主机显示为 `+N`。 |
| 预加载最近会话 | 开 | 开/关 | Remote 连接后保留最近会话的尾部历史引用，点击时复用已下载的数据。 |
| 预加载会话数量 | 2 | 1–5 | 默认为最近 2 个会话。 |
| 精简远程历史 | 开 | 开/关 | 调 `remote.history.configure` 的精简模式（128 KiB 预算、长字段截到 512 字）。 |
| 过滤已成功的工具输出 | 开 | 开/关 | 仅精简历史开启时生效。 |
| 多主机后台预连接 | 开 | 开/关 | 为当前在线的远程主机预先建好 P2P 连接，配合 45 秒空闲池。 |
| 预连接刷新间隔 | 30 秒 | 10–120 秒 | 到达间隔前重新预热，避免切换时重新握手。 |

设置保存在该客户端浏览器的 `localStorage`（`dsh-better.remote-enhancements.v1`），通过 `storage` 事件跨窗口同步。图形设置、默认值和边界校验都在这套 DSH 增强插件里；fork 只读取同一份设置执行。

调研过程、源码依据和实测数字见 [REMOTE-IMPROVEMENTS.md](REMOTE-IMPROVEMENTS.md)。

## 13. DSH 增强面板与 MMDB Remote 一键部署

给其他机器的连接手册（浏览器 / 手机 / 命令行 / 排障 / 服务端运维）：[docs/remote-connect/README.md](docs/remote-connect/README.md)。

设置界面的左侧导航现在有一个单独的 **DSH 增强** 分区（插件详情页也显示同一个面板）。以前散落在 **设置 → 通用 → 会话偏好** 里的本插件选项（审批与自动审查、审批分析、连按两次 Enter 提交队首、Remote 多主机与加速）都搬进了这个面板；原生设置条目不再被本插件占用。原生“会话默认权限”下拉框里的 **自动审查 (EXP)** 选项仍由本插件注入（第 9 节），因为那是 DSH 原生的权限选择器。

### MMDB Remote

加入中心点后，**左侧主导航的「远程会话」** 是一个会话浏览入口：左边按「主机 → 工作区 → 会话」分组列出本机与所有在线 DSH 的会话（真实标题、目录、更新时间、运行中；已归档会话默认隐藏，与 DSH 原生侧栏一致，Mnemon 自动审查会话因此不会刷屏，搜索时才显示），可以搜索；主机和工作区分组都可折叠（默认折叠，状态记住，搜索自动展开匹配分组，另有全部折叠/展开按钮）。会话目录有 15 秒 TTL 的内存缓存。点本机会话用本机 DSH 原生会话页打开；点其他已更新主机的会话，右边直接嵌入那台主机自己的完整原生 DSH 界面（模型、推理强度、停止、审批、附件、队列、统计和那台主机的全部插件都可用，原生 WebSocket 实时更新，不再整页轮询刷新）。旧版主机未提供 `webTunnel` 时仍回退到精简对话页。详见 [docs/remote-sessions.md](docs/remote-sessions.md)。设置里的「DSH 增强 → 远程访问 → 多机互联」只保留连接配置、主机状态和「打开远程会话」按钮。

**设置 → DSH 增强 → 远程访问** 里填写服务器信息，然后点 **一键部署 / 更新服务端**：

| 字段 | 说明 |
| --- | --- |
| 域名 | 手机可访问的公网域名/主机，不带 `http://`、端口或路径 |
| 预期端口 | 新部署的下载站监听端口，默认 `19393` |
| SSH 主机（可选） | SSH 实际连的主机；留空用域名（两者可以不同） |
| SSH 账号 | 登录服务器的用户名 |
| SSH 端口 | 默认 22 |
| SSH 证书（私钥路径，可选） | 留空用 `~/.ssh/id_ed25519`；支持 `~/` 开头 |
| DSH 网页地址（可选） | 填了以后下载页会多一个“打开 DSH”按钮 |

部署流程（Host 进程执行，全部经本机 SSH 命令）：

1. 用 Android SDK 的 aapt2/javac/d8/apksigner 现场构建一个极小的 WebView APK（包名 `cn.binnarui.mmdbremote`，minSdk 26，targetSdk 35），**把服务器地址 `http://<域名>:<端口>/` 写死在 APK 的 `START_URL` 里**，所以安装后直接打开就是该服务器的页面，不用再填服务器。
2. 生成 `index.html`（下载页，内嵌 SVG 二维码和 APK 下载按钮）、`qr.svg`、`app-info.json`、Python 下载站 `server.py`，连同 APK 一起打包。
3. 经 SSH 把包解到服务器的 `~/.local/share/mmdb-remote/`，写 `~/.config/systemd/user/mmdb-remote.service` 并 `enable` + `restart`（用户级 systemd）。
4. 远端 `curl http://127.0.0.1:<端口>/health` 就绪后，本机再访问 `http://<域名>:<端口>/health` 复核；成功后设置面板显示下载页地址、二维码、APK 下载链接与部署日志。

下载站（`remote-assets/server.py`，只依赖 Python 3 标准库）监听 `::`（IPv6 双栈，失败回退 0.0.0.0），路由：`/`（下载页）、`/app.apk`、`/qr.svg`、`/app-info.json`、`/health`。HTTP 明文；需要 HTTPS 时请在它前面加反代。

状态保存在 `$DSH_HOME/better-tools/remote-deployment.json`（配置 + 最近一次部署的 URL、二维码 SVG、APK SHA-256/大小、日志）。部署由 Typert 方法 `getRemoteDeployment` / `setRemoteDeploymentConfig` / `deployRemoteDeployment` 提供；前端轮询 `getRemoteDeployment` 显示步骤进度。

本机前置条件：SSH 能免密登录目标机（BatchMode，密钥或 ssh-agent）、`ssh`/`tar`/`curl`、Java 21 的 `javac`、Android SDK（`ANDROID_HOME`，或 `/opt/homebrew/share/android-commandlinetools` / `~/Library/Android/sdk`）。服务器前置条件：`python3`、`systemctl --user`、已启用 linger（否则退出登录后服务会停）。APK 用仓库里的 `remote-assets/mmdb-remote-keystore.p12` 签名（调试证书，口令 `mmdbremote`）。

**已做并验证（2026-12-25）**：以 `proxy.tangpande.cn:19393`、SSH 账号 `xidear`（`~/.ssh/id_ed25519`）实际走完一次一键部署：APK 12707 字节、签名校验通过、`classes.dex` 里有 `http://proxy.tangpande.cn:19393/`；下载页 200、`/health` 返回 ok、`/app.apk` 的 SHA-256 与部署结果一致；远端 `mmdb-remote.service` 为 `enabled` + `active`。**已在 emulator-5556 上验证**：安装并启动 APK（标题“DSH 增强远程”），用 localhost 版测试 APK + `adb reverse` 实际渲染出下载页的二维码和下载按钮（该模拟器 DNS 当时不解析 `proxy.tangpande.cn`，未测域名直连）。**未验证**：真机扫码、HTTPS 反代、服务器重启后的自启。

旧 `ds-harness-remote`（Desktop profile 插件、`~/.dsh/ds-harness-remote` 状态、proxy-cf 上的旧 server/gateway）已于 2026-12-25 清理；备份在 `~/.dsh/backups/ds-harness-remote-state-20261225.tar.gz` 与服务器 `/home/xidear/dsh-remote-backup-20261225.tar.gz`。

### 安装状态（2026-12-25 更新）

- 全套 mmdb 只有这一个 npm 包，无额外 dependencies：`dsh-queue-reorder` **1.5.0**（link 到本仓库）。
- 已 link 的 profile：`~/.dsh/profiles/desktop`、`~/.dsh/profiles/web`、company 的 `dsh-home/profiles/company`。
- company web 已重启载入 1.5.0（含“DSH 增强”面板与 MMDB Remote），`--dump-config` 可见 `queue-reorder` 与 `session-query-sqlite` 的 `openAt: first-search` 补丁。
- 已把 `~/.dsh/better-tools/remote-deployment.json`（含 `proxy.tangpande.cn:19393` 的成功部署状态和二维码）复制到 company 的 `dsh-home/better-tools/`，company 面板打开也能直接看到二维码。

## 兼容性

Remote 模式下本地/远端互斥、缺少历史预加载的源码核对和实测见 [REMOTE-IMPROVEMENTS.md](REMOTE-IMPROVEMENTS.md)（2026-12-24，仅调研，尚未实现）。

针对 DSH `0.3.0-rc.4` 的 `conversation.input.dock`/`conversation.input.left`/`conversation.approval.detail` 槽位、`approval/request` 事件、`ctx.remote.$mount`、Typert Host 清单、`sessionQuery` 与会话日志事件编写。声明的最低版本为 `^0.3.0-rc.4`，该范围同时接受 `0.3.0-rc.5`（DSH 的版本检查启用 `includePrerelease`）。

已适配 DSH `0.3.0-rc.5`：其实际行为变化只有 `pwsh` 执行时允许省略 `description`（模型参数表仍要求）和前台命令超时转后台后的工具卡状态显示。审批卡与 AI 分析在没有 `description` 时不显示工具描述声明、也不把它当成事实；超时转后台的工具卡由 DSH 自带 UI 处理，本插件不依赖它的旧状态。
## 开发与测试

```sh
node --test test/*.test.mjs
```

测试覆盖：原语 splice 全范围、移动/编辑/steer、`submitFirst` 的空闲唤醒/运行中插话/aborted 回落与参数校验、空闲旧队列下新输入通过 `followup` 优先领取、双击 `Enter` 状态机、图片与文件块保留、带附件消息读回为草稿附件并追加到已有输入框草稿、`readFileAttachment` 流式读取、disposed inbox 保留与用户 Stop 语义、宏持久化与并发、会话搜索访问过滤、目标守卫规则与持久化、原生权限目录的自动审查选项/EXP 标签、旧默认权限迁移与不可用回退、Auto 预设原型补丁、本地文件链接路径提示、审批升权解析/人话标题/只读自动放行/设置关闭、脚本注释剥离与依赖脚本收集、机械检查规则（JS/PowerShell/Shell/Python）、模型/机械/指定模型与回退模式、Auto review 标题保持、审批分析设置校验与持久化、AI 解读提示词与 JSON 解析、分析缓存、连按两次 Enter 开关的默认开启与持久化、Typert 编解码和 Client 工厂挂载。`scripts/` 下另有开发期隔离测试、正常 Ctrl+C 关闭测试、日志诊断与修复脚本；`scripts/verify-submit-first-ui.mjs` 验证双击 Enter 的运行中/空闲场景，`scripts/verify-queue-submit-setting.mjs` 验证开关与提示文案移除，`scripts/verify-composer-edit-ui.mjs` 与 `scripts/verify-composer-file-edit-ui.mjs` 验证图片/文件消息回到输入框编辑及已有草稿保留，`scripts/verify-approval-ui.mjs` 验证审批卡、脚本 AI 解读与自动放行，`scripts/verify-approval-settings.mjs` 验证设置开关。

当前单元测试 73 项，运行：`node test/plugin.test.mjs`（或 `npm test`）。覆盖消息删除计划（回复只删助手/工具、用户消息删整轮且保留初始系统节点）、幂等标记与 `deleteMessage` 服务追加、已提交消息编辑的轮次定位/前后边界/清除后续/分叉边界/附件保留/运行中取消、一次删除重试、输入框图片在目标前/后移动的纯函数、Typert 和 Client 槽位挂载、远程会话的本机启动入口/回环 Cookie、WebSocket 隧道 hello 与中心原始 HTTP 隧道；`0.3.0-rc.5` 下 `pwsh` 省略 `description` 的审批详情也有回归断言。真实 DSH 隔离实例的空闲/运行中验证记录见 [VERIFICATION.md](VERIFICATION.md)。

插件包含 Host 入口、Typert 清单、Client 模块、本地化元数据和图标，可从本地目录安装为 profile bundle。

## 开源许可

本项目以 [MIT License](LICENSE) 开源，欢迎提交 Issue 与 Pull Request。

## 防泄漏约束

仓库里不得写入真实的中心口令、SSH 私钥、keystore 口令或 API token；连接资料只保存在各机的 `$DSH_HOME/better-tools/remote-center.json`（不入库），需要分享时私聊发送。仓库叠了这些约束：

1. 本地 hooks：每个 clone 执行一次 `npm run hooks:install`（等价 `git config core.hooksPath .githooks`）。`pre-commit` 扫描暂存区，`pre-push` 扫描 HEAD 和最新提交信息；也可手动 `npm run secrets:check`。
2. GitHub Actions：`.github/workflows/secret-scan.yml` 在 push / pull_request 上运行 `secret-scan`；main 的分支保护要求该检查通过、必须走分支/PR，且管理员也受约束。
3. GitHub 原生 Secret scanning + Push protection 已开启；扫描脚本额外覆盖 `mmdb-<至少 20 个字符>` 形态的中心口令、旧 `mmdb-remote-YYYY` 形态、私钥块、常见 Git 托管/云 token 与带凭据的 URL。

若扫描命中，先移出并轮换已经推过的凭据再提交；`CHANGE-ME-...`、example、test 等占位值会自动放过。
