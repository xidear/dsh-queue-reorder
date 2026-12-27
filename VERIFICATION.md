# 验证记录

## 1.11.0：远程会话嵌入完整原生 DSH 界面（2026-12-27，Windows 严格隔离）

- **演进**：1.10.4 的远程详情页是插件自绘的精简 transcript/输入框，没有模型选择、原生停止、环境/统计/工具卡或插件 UI。1.11.0 把详情页换成**远端主机自己的完整 DSH Web 界面**；外层「主机→工作区→会话」目录继续保留，点击会话时嵌入该主机的原生界面并选中目标会话。
- **实现**：`remote-web-tunnel.js` 在 Host 获取 `webServer.getOrigin()`，通过 `webserver/entry-url` 收集带本次进程 token 的入口、换成本机回环 Cookie；以原生 Node WebSocket 连中心 `/api/ui-tunnel`，用 `net`/`tls` 把每个浏览器流接到本机 DSH web server（原始字节隧道）。`remote-assets/server.py` 新增主机控制 WS、`/remote-ui/<hostId>/...` HTTP/WS 通道与 `/remote-ui-open/<hostId>` 选会话预置页；请求的头改写为回环 Host/Origin/Sec-Fetch-Site 并注入主机 Cookie，响应与 WebSocket 帧原样透传（gzip/chunked/压缩 WS 均保真）。`client.js` 在 `host.webTunnel === true` 时渲染 iframe，旧主机继续用旧 transcript 回退；旧版自动 transcript 轮询在原生 iframe 模式下停止。
- **严格隔离**：在独立 worktree `D:\works\make-my-dsh-better-native-ui`（分支 `feat/remote-native-dsh`）开发；隔离中心 `127.0.0.1:62010` + 两台隔离 DSH（viewer 62011、remote 62012，`0.3.0-rc.5`，各自复制 `headsubmit` profile 并把插件 junction 指向 worktree），全部位于 `%TEMP%\dsh-native-remote-ui-iso-20261227`，使用独立 headless Edge。全程未触碰运行中的本机 DSH（`127.0.0.1:64914`）或线上中心服务器 `proxy.tangpande.cn:19393`。
- **单测**：`node test/plugin.test.mjs` 在 WSL Ubuntu 24.04 的隔离副本用 Node v22.22.3 跑 **73 / 73 通过**（新增本机入口→Cookie、隧道 hello 与中心原始 HTTP 隧道三条断言）。另用假 host 对中心原始隧道做了真实 HTTP GET/POST 与 WebSocket 回显验证（请求头改写为 `Host: 127.0.0.1:<port>`、`Origin: http://127.0.0.1:<port>`、`Sec-Fetch-Site: same-origin`，注入本地 Cookie）。
- **真实隔离 UI**：两台主机均在 `/api/hosts` 上报 `webTunnel: true`。从 viewer 的远程会话页点入唯一远程会话，iframe 跳到中心 `/remote-ui/<hostId>/` 并恢复该会话；模型选择菜单可展开出 **10 个可选模型**；本插件两个 composer 入口（搜索/宏）存在且流程宏弹窗可开；发送带 `Start-Sleep` 的指令后原生 `停止生成` 按钮出现、点击后状态变「已停止」。点击外层「刷新全部」以及随后 47 秒空闲等待期间 iframe 的 window 标记保持一致（无整页重载，并穿过两轮中心心跳）；抓到 `ws://127.0.0.1:62010/remote-ui/<hostId>/api/remote.mux` 的 80 个收发帧，控制台错误 0。完成后两主机仍为 `online=true, webTunnel=true`。截图：`artifacts/native-remote-ui/native-remote-ui-viewer.png`、`native-remote-ui-running.png`、`native-remote-ui-after-stop.png`；验证脚本 `artifacts/native-remote-ui/verify-native-remote.mjs`。
- **兼容性**：旧主机或旧中心缺少 `webTunnel` 时继续走原 transcript 回退；旧中心对 `/api/ui-tunnel` 的 404 不会影响心跳/命令。`package.json` 同步把此前遗漏的 `remote-center.js` 与新的 `remote-web-tunnel.js` 纳入发布文件。

## 1.9.1：清除“清除后续重发”的重复成功提醒（2026-12-26，Windows 严格隔离）

- **改动**：当前会话清除后续重发成功后，不再调用 `notify('info', …)` 弹出“已清除后续内容，并重新发送了这条消息”，并移除中英文 `message.editRewound` 文案；编辑框照常关闭，旧回合隐藏，新消息与新回复直接显示。分叉成功提醒、失败与错误提醒保留。
- **严格隔离**：用 `git archive HEAD` 导出到 `C:\Users\admin\AppData\Local\Temp\dsh-rewind-toast-iso-20261226\work` 并覆盖本次改动；DSH `0.3.0-rc.5`，独立 `DSH_HOME=...\home\.dsh`、端口 `60499`、独立 headless Edge 1360×900，profile 的 `dsh-queue-reorder` junction 指向导出副本。另备旧 HEAD 的 `...\baseline-work` / `baseline-home` / 端口 `60498` 做对照。全程未调用 `plugin_manager`，未改 `C:\Users\admin\.dsh`、当前 profile/会话，未刷新或重启正在运行的 Desktop（`127.0.0.1:49977`）；测试后隔离宿主已停止，临时目录及 WSL 副本已清理。
- **单元**：在 WSL Ubuntu 24.04 独立副本 `/tmp/dsh-rewind-toast-linux-20261226/work`（Linux Node v22.22.3）执行 `node test/plugin.test.mjs`：**69 / 69 通过**（无跳过）。本机 Windows Node 执行同一套件时，既有 remote-deploy 用例因硬编码 `/usr/bin/tar`、`python3` 只过 66 / 69，与本次改动无关。
- **隔离 UI 对照（真实 DSH 重发）**：新会话发送两轮并收到回复，点第一条用户消息的编辑按钮，改为新文案后选择“清除后续，在当前会话重发”。从点击前就开始用 `MutationObserver` 监听正文，覆盖对话框关闭到新回复完成的整个过程。旧版 1.9.0 复现了该提醒仍显示（截图 `artifacts/rewind-toast-removed/baseline/after-rewind-complete.png`）；1.9.1 在对话框关闭瞬间与之后均未观察到提醒文案或残留 locale key（截图 `artifacts/rewind-toast-removed/after-rewind-sent.png`、`after-rewind-complete.png`）。两版均确认旧两轮消息/回复已隐藏、编辑后的消息与新回复可见、编辑框关闭、控制台错误 0。证据：`artifacts/rewind-toast-removed/evidence.json`、`baseline/evidence.json`（gitignore）。

## 1.9.0：删除加固 + 编辑已提交消息（2026-12-26，macOS 严格隔离）

- **严格隔离**：改代码只在独立 worktree `/Users/xidear/Projects/make-my-dsh-better-msg-edit`（分支 `feat/edit-submitted-messages`）；测试宿主用独立 `DSH_HOME=/private/tmp/dsh-msg-edit-home/.dsh`、独立端口 `60395`、独立 headless Chromium（Playwright 1.65.1，1360×900）。`~/.dsh` 只做只读复制（settings、credentials、web profile），profile 的插件 symlink 指向该 worktree；未调 plugin_manager、未重启/刷新用户正在用的 Desktop，也未写原会话。
- **先交帮助文档**：`docs/edit-message-help.md`（先于实现落盘）；README 12.1 节同步说明。用户消息操作栏的铅笔打开独立模态编辑框，不覆盖输入框草稿；修改后必须点两条并列按钮之一：“清除后续，在当前会话重发”或“新建分叉会话并重发”。Esc/取消不动会话。清除是 surface 截断（旧日志只追加已删除空节点，不回写），分叉只带上目标轮次之前历史并自动切到新会话。附件块随新文本一并保留；空文本仅在有附件时允许。
- **实现**：`analyzeMessageForEdit` / `planMessageRewind` / `rewriteEditedMessageContent` / `buildEditedUserMessage`（index.js）；Host `queueReorder/resendMessage`、Typert Host/Client descriptor 与严格编解码、Client 编辑动作槽 `conversation.chat.user-actions`（order 9）与 `MessageEditAction` / `MESSAGE_EDIT_CSS`。清除时若正在生成，用 `agent.cancel({kind:'user'},{keepInbox:true})` 保留队列后 `whenIdle`，再由本插件 followup 优先提交；分叉用 `sessionController.fork({sessionId, atSeq})` 后对 child followup。
- **分叉边界实测发现并修复**：第一版切在 `turn/start - 1`，子会话继承了目标轮次开始前已入队但尚未领取的旧 prompt（子日志 seq3 的 inbox splice 带旧文案，随后自动冒成 turn 2）；改为优先切到上一个 `turn/end`，首轮切在最早 `agent/inbox/spliced` 前（首轮为 forkAtSeq=2，第二轮原日志为22）。复测子会话只有 `EDIT_FORK_NEW` 一条新消息及回复，不再出现 `FORK_OLD_OK`；旧会话保留旧消息。
- **删除加固（先复现，再按边界加固）**：隔离副本打开截图对应的 `session-9fe5a8ce-2c02-443b-a0e6-14843a600135`（184条事件、无删除标记）后点删第二轮用户消息，空闲删除成功（隐藏60行）；新会话里运行中删当前用户消息成功（隐藏6）、删较早一轮而后续仍在生成成功（隐藏6）、完成后删 assistant reply 成功（隐藏8）。现有代码在这几种路径都成功，原截图 toast 的具体 HTTP 错误正文不在可读日志中，**未复现到单一根因**；因此按边界加固而不宣称已证明根因。
- **删除改动**：`planMessageDeletion` 的目标查找接受任意 `user/message`（含注入上下文来源），并优先当前 surface 的活节点（而非只认第一次 append）；Client 删除操作失败时等 180ms 幂等重试一次，Host 依稳定 messageId 标记，重复请求返回成功；仍失败 toast 附带底层错误文本便于定位。最后重启隔离宿主再点删成功（隐藏14，无“删除失败” toast）。
- **单元测试**：`node --check index.js`、`node --check client.js`、`node --check typert.host.js` 通过；`node test/plugin.test.mjs` **69 / 69 通过**（新增路径含定位/分叉边界、清除、附件文本替换、运行中取消保留 inbox、队列插入不继承、删除重试、严格 Typert 编解码、Client 槽位和 Remote 清单；此前失败均更新预期，无跳过）。
- **真实隔离 UI 共 5 场景**：完成态编辑清除旧问题/旧回复显示新消息与新回复（screenshot edit-dialog/edit-rewound）；运行中编辑会停止当前生成并只留下新问题的新回复（edit-live-rewound）；文本+图片编辑后附件仍在且可见（edit-image-rewound）；分叉后自动打开子会话，子会话仅新消息及其回复，原会话保留旧回复（edit-forked）；最终隔离构建再次删除成功（final-delete）。以上每轮控制台错误 0；截图保存在 worktree `artifacts/edit-submitted/`（gitignore）。
- **范围**：只在 worktree 改了 `index.js`、`client.js`、`typert.host.js`、`test/plugin.test.mjs`、README、帮助文档、package version 1.9.0；未合并 main、未重载用户实例，重启后需加载新版本。隔离宿主进程在测试结束后停止；`/private/tmp/dsh-msg-edit-home` 为独立测试数据。

## 1.8.1：队列编辑占位、提前发送与“插话失败”误报修复（2026-12-25，macOS 严格隔离）

- **严格隔离**：只在独立 worktree `make-my-dsh-better-queue-fix`（分支 `fix/queue-early-send`，基于 `5bd0341`）和独立 `DSH_HOME=.testhome-queue2/.dsh` 中操作。先复制 `~/.dsh` 的 `settings.yaml`/`.credentials.yaml`/`.env`/`profiles/web` 到该临时 home，再把 `dsh-queue-reorder` 链接指向 worktree；独立端口 `60372`、独立 headless Chromium（Playwright 1.65.1，1360×900）、独立浏览器上下文。全程未调用 `plugin_manager`、未改 `~/.dsh/profiles`、未重启/刷新已有 DSH；测试结束只停掉 60372 的隔离宿主。
- **复现与根因**：三个排队消息中，编辑最后一条会把原项从 `next-turn` 移除，输入框内容被剪切后占位信息也丢失；此后重排时 UI 仍按旧的三项处理，而 Host 的 `next-turn` 已少了一项，`queueReorder/move` 返回 “queued message is no longer pending”，界面统一显示“调整顺序失败：这条消息可能已经开始发送。”。`queueReorder/steer` 则会在“同一往返中该项已被领取”或“turn 刚好结束”时抛错，界面显示“插话发送失败”。
- **修复**：编辑时不再从 `next-turn` 移除原消息，而是把原队列行保留为占位（`data-queue-edit-placeholder`，显示“在输入框中编辑中…”）；取消草稿只去掉“编辑中”标记，原消息仍在队列。提交后插件识别新行的 requestId/rpcId，先移除占位，再把新行移到占位**当前**索引；空闲新回合 / steer 不在 next-turn 时，提交落地后移除占位。`queueReorder/steer` 对已离开 next-turn 的行按 DSH 原生口径收敛为成功；若 turn 已结束而该行仍在 next-turn，则像 `submitFirst` 一样让它单独启动下一回合；正常运行的 turn 仍走 next-step。
- **提前发送**：`installFollowupPriority` 现在也覆盖“点了 Stop、aborted turn 还在收敛（running + signal.aborted）”的窗口——先停放旧队列，等新输入的消息先被领取后，再把旧队列放回其后；正常运行仍追加到队尾。目标守卫仍只在 `agent/inbox/claimed` 后把排队文本写进当前目标；本次增加的是 aborted 窗口的回归用例。
- **单元测试（隔离 worktree）**：`DSH_HOME=... node test/plugin.test.mjs` **67 / 67 通过**（新增：占位在编辑时不消失、编辑期间重排后按新位置归还、空闲/steer 提交后释放占位、占位被领取时取消归还、idle 下 steer 的“立刻发送”、aborted 收敛期 followup 优先；并更新 steer 已离开队列的收敛断言）；`node --check client.js`、`node --check index.js` 通过。
- **真实隔离 UI（DSH 0.3.0-rc.5）**：新建会话，运行中排队“占位甲/占位乙/占位丙”；编辑第三条后队列仍有 3 行、第三行带占位标记且显示 “Editing in composer…”；剪切输入框内容后仍为 3 行且标记消失；键盘下移第一行后顺序为“占位乙、占位甲、占位丙”，无 “Could not reorder”。再次编辑第三条并在尾部加“（改）”后提交：最终为“占位乙、占位甲、占位丙（改）”，无旧“占位丙”重复行，读屏提示 “Edited message returned to its original queue position: 3 of 3”，控制台错误 0。
- **真实隔离 UI 的插话**：排队两条后点击第一条的 “Steer queued message”：`queueReorder/steer` 返回 200，该行离开队列，另一条保留，页面无 “Steering failed”，控制台错误 0。
- **证据/范围**：截图 `.testhome-queue2/scenario-placeholder.png`、`.testhome-queue2/scenario-steer.png`（未提交）；以上只在隔离环境验证。当前已加载的 DSH 插件未重载/未更新，需用户之后自行刷新才看到修复。

## 1.7.0 追加：DSH 0.3.0-rc.5 兼容检查（2026-12-24）

- 发布差异：官方仓库 compare `dsh-v0.3.0-rc.4...dsh-v0.3.0-rc.5` 共 7 个提交，实质行为变更 2 个：`a4b3f482 fix(pwsh): accept an omitted description at execution while keeping the model schema strict`、`258e1bd9 fix(ui-tool): keep a shell result moved to a background job generic instead of reporting it as done`；其余为测试或发布提交。
- 包差异：对相关依赖做源文件哈希比对，`dsh-client-ui-conversation`/`slots`/`primitives`/`context-menu`/`api-remotes`/`api-session-controller`/`dsh-permission-presets` 等的 `src` 无变化（`lib/client.js` 差异是 CSS module hash 等构建产物）；`pwsh` 执行层把 `description` 改为可选，但面向模型的 schema 仍是 `required: ['description','command']`；`dsh-client-ui-tool` 只改前台超时转后台结果的通用卡片显示。`dsh-app-boot` 的兼容检查使用 `semver.satisfies(..., { includePrerelease: true })`，本插件 `engines.dsh: ^0.3.0-rc.4` 对 rc.5 返回 true，无需放宽或收紧。
- 适配：`pwsh` 无 `description` 时审批卡不显示 `approval.note`；AI 审批分析 prompt 把 `toolDescription`/`toolJustification` 标明为可选、可能为空的调用方声明，分析 payload 仍为空字符串；新增 `describeApprovalCall('pwsh', { command: 'Get-Date' })` 无/有 description 的回归断言。超时转后台的工具卡属于 DSH 自身 UI，本插件不读取该结果状态。
- 隔离验证：从 npm 安装 `@deepseek-ai/dsh@0.3.0-rc.5` 到 `C:/Users/admin/AppData/Local/Temp/dsh-rc5-upgrade-20261224/install`；插件用 `git archive HEAD` 导出临时副本并覆盖本次改动；独立 `DSH_HOME=.../iso/home/.dsh`（`rc5test` 测试 profile，插件 junction 指向副本）、独立端口 60491、独立 headless Edge 1280×900；`DSH_INSTALL_DIR` 指向 rc.5；未使用或重启当前 Desktop（`127.0.0.1:62820`）。
- 结果：rc.5 宿主启动日志无插件兼容警告；隔离 UI 中插件宏按钮存在，输入“提交测试”按 Enter 后页面出现 `RC5_MACRO_TRIGGERED 这是被触发的宏指令内容`，输入不存在的 `提交测试2` 仍按普通消息发出；浏览器控制台错误 0。单元测试 **57 / 57 通过**，`node --check client.js`/`index.js`/`typert.host.js` 通过。
- 截图/证据：`artifacts/rc5-after-enter-trigger.png`、`artifacts/rc5-after-plain-name.png`、`artifacts/rc5-evidence.json`。
- 范围：仅改 `index.js` 的审批分析 prompt 文案、`test/plugin.test.mjs`、README 与验证记录；未改变运行时协议或持久化格式。测试后已停止隔离宿主并清理临时目录。

## 1.7.0：输入框输入宏名称即可触发宏（2026-12-24）

- 需求：用户反馈保存了名为“提交测试”的流程宏，但在输入框输入“提交测试”并发送时没有触发宏。
- 实现：Client 的 `MacroManager` 挂载时就加载 `listMacros()`（不再只等弹窗打开）；全局捕获输入框的正常发送手势（普通 Enter 或发送按钮点击），当草稿去除首尾空白后与某个宏名称完全一致、输入框无附件、处于 plain 阶段、未在输入法组词、命令菜单未打开时，清空草稿并调用现有 `conversation.send(macro.text)`，发送宏的指令内容而不是宏名。Shift+Enter、Cmd/Ctrl+Enter、长按重复 Enter 不触发；没有同名宏时按普通消息发送。发送失败会通知并仅在草稿仍为空时恢复输入的宏名。
- **严格隔离环境**：在 `C:/Users/admin/AppData/Local/Temp/dsh-macro-iso-20261224/work` 用 `git archive HEAD` 导出副本并覆盖本次 4 个改动文件；独立 `DSH_HOME=.../home/.dsh`（复制 `headsubmit` 测试 profile，`dsh-queue-reorder` junction 指向该副本，独立 `macros.json`）、独立端口 `60481`、独立 headless Edge 159（Playwright 1280×900，独立用户目录）；未使用或重启当前 Desktop（`127.0.0.1:62820`）。
- 单元测试（隔离副本与工作区一致）：`node test/plugin.test.mjs` **57 / 57 通过**；`node --check client.js`、`index.js`、`typert.host.js` 通过。新增 `findMacroForDraft` 的完全匹配/首尾空白/不匹配/空输入断言，`isMacroTriggerEnter` 的修饰键/IME/长按断言，以及 Client 注入的 `readInput`/`setDraft` 断言。
- 真实隔离 UI：在不打开流程宏弹窗的情况下输入“提交测试”并普通 Enter：输入框清空，页面立即出现用户消息 `ISO_MACRO_TRIGGERED 这是被触发的宏指令内容`；隔离会话日志 `user/message` seq 8 就是这段宏指令内容，宏名本身未发出。再输入 `DEPLOY` 并点击发送按钮：日志 `user/message` seq 24 为 `ISO_DEPLOY_TRIGGERED`。输入不存在的 `提交测试2` 并 Enter：日志 seq 33 为普通消息 `提交测试2`。控制台错误 0，隔离宿主 stderr 为空。
- 截图：`artifacts/macro-trigger-enter.png`、`artifacts/macro-trigger-click.png`、`artifacts/macro-trigger-literal-name.png`；步骤证据 `artifacts/macro-trigger-evidence.json`。
- 范围说明：仅在隔离副本验证；当前 Desktop 尚未重载，需刷新/重载插件后才能加载 1.7.0。
## 1.6.0 追加：输入框已有图片拖动排序（2026-12-23）

- 需求：在输入框输入或编辑消息时，已有图片缩略图不能拖动排序。
- 实现：Client 在 `conversation.input.dock` 注册 `ComposerImageReorder`，通过自定义 `data-queue-reorder-image-id` 把 DSH 附件栏的图片缩略图标记为可拖动；`dragstart/dragenter/dragover/dragleave/drop/dragend` 均在当前会话范围内处理，目标左/右半区决定 before/after。松手后用 `reorderDraftAttachmentIds()` 计算新顺序，再调用 SessionInput `removeAttachment`/`addAttachments` 更新同一份 `attachmentIds`，不触碰文字草稿，也不释放预览 URL。仅图片可拖动，文件卡片保持相对顺序。
- **严格隔离环境**：从 `316c90b` 导出临时副本 `C:/Users/admin/AppData/Local/Temp/dsh-image-drag-iso-20261223/work`；独立 `DSH_HOME=.../home/.dsh`（`verifydrag` 测试 profile，`dsh-queue-reorder` junction 指向该副本）、独立端口 `60471`、独立 headless Chrome 用户目录；未调用 `plugin_manager`，未重启当前 Desktop（`127.0.0.1:62820`，PID 32148 未变），测试后已停掉隔离宿主并清理临时目录。
- 单元测试（临时副本）：`node test/plugin.test.mjs` **56 / 56 通过**，三个 JS 文件 `node --check` 通过；新增图片前/后移动、原地不动、缺失 id 的纯函数断言，Client 新 dock 注册及注入断言。
- 真实隔离 UI（headless Chrome + DSH 0.3.0-rc.4，1280×900）：通过输入框文件输入上传 `sample-a.png`、`sample-b.png`、`sample-c.png`，输入“图片排序测试：请只回复 IMAGE_DRAG_OK”后用真实鼠标拖动。初始顺序 `[a,b,c]`；首图拖到第三张右侧后为 `[b,c,a]`；末图拖到第一张左侧后回到 `[a,b,c]`；首图拖到第二张右侧后为 `[b,a,c]`；每次拖动时都有 1 个 `drop` 指示和 1 个 dragging 标记，结束后均清零。发送后会话日志 `user/message`（seq 8）的 content 顺序为 `sample-b.png、sample-a.png、sample-c.png、文字`，证明界面与模型收到的附件顺序一致。控制台错误 0。
- 回归：缩略图点击仍打开 Lightbox 对话框（dialog=1，Esc 后为 0）；点击移除按钮后附件由 2 张变 1 张。截图证据保存在 `artifacts/image-drag-after.png`、`artifacts/image-drag-sent.png`。
- 范围说明：只改 Client；现有 Host 1.5.0 Remote 无需变更。排序不影响文字草稿、光标和排队消息；文件卡片不能拖动。当前 Desktop 需刷新/重载插件后加载此功能。
## 1.5.0 追加：直接删除错误的对话消息（2026-12-23）

- 背景：模型发错内容并停止后，之前只能在输入框里补一句“忽略上面…”，错误消息仍留在对话与后续模型上下文中。
- 实现：助手回复操作栏新增“删除这条回复”（移除该轮助手/工具输出、保留用户输入），用户消息操作栏新增“删除这条消息”（移除整轮）；Host `queueReorder/deleteMessage` 用带 `queueReorderDelete` 标记的空 `system/message` 逐节点替换当前 surface 节点，Client 读取会话事件中的标记并隐藏对应 Chat 行。不改写原日志、不开启新回合、不改队列。
- **严格隔离环境**：全部开发、单测和 UI 验证都在 `git archive HEAD` 导出的临时副本 `C:/Users/admin/AppData/Local/Temp/dsh-delete-iso-20261223/work` 中进行；独立 `DSH_HOME=.../home/.dsh`（只复制测试 profile，`dsh-queue-reorder` junction 指向该临时副本）、独立端口 `60461`、独立 headless Chrome、独立浏览器用户目录。未读取或写入正在使用 Desktop 的会话/profile，未调用 `plugin_manager`，未重启 Desktop；运行中的 Desktop 仍是 `127.0.0.1:62820`。
- 单元测试（临时副本）：`node test/plugin.test.mjs` **56 / 56 通过**，`node --check client.js`、`node --check index.js`、`node --check typert.host.js` 通过。新增：回复删除只针对助手/工具节点、用户消息删除整轮且保留初始系统提示节点、已有标记幂等、`deleteMessage` 服务追加、Typert 第 18 个方法与 codec、Client 新槽位和注入。
- 真实隔离 UI（headless Chrome + DSH 0.3.0-rc.4，1280×900）验证：先发送“请只回复：DELETE_REPLY_ONE”，收到 `DELETE_REPLY_ONE`；点击助手回复的删除按钮后，该轮 `assistant-step`（含空思考行）、`turn-process`、`context` 分组与 `turn-tail` 变为 `display:none`，用户消息仍可见，toast 为“已删除这条回复”，刷新页面后仍保持。随后发送“请只回复：DELETE_REPLY_TWO”，收到 `DELETE_REPLY_TWO`（未出现任何新回合之外的干扰）；再点击第一条用户消息的删除按钮，整轮 1 的所有 Chat 行隐藏，轮 2 完整保留，刷新后仍保持；控制台错误 0。
- 持久证据：会话日志中出现 `assistant/message(seq 20) → system/message(seq 23, surfaceOp: replace 20, queueReorderDelete assistant-reply turn 1)`；随后 `user-turn` 删除以 7 个空的替换节点覆盖该轮的 seq 9–14 与旧删除标记 seq 23。最终当前 surface 节点仅含系统提示、若干空删除标记，以及轮 2 的 user/message、assistant/message；轮 1 的用户/助手/上下文节点和已删回复都不再属于模型消息面。日志追加期间没有新的 `turn/start`，轮次编号、队列和输入状态不变。
- 范围说明：仅替换隔离副本的代码与文档；运行中的 Desktop 尚未重载/重启，需用户自行重载后才加载 1.5.0。原始日志保留，因此全库搜索索引和底部轮次/步数统计可能仍包含被删内容；对话区显示与后续模型上下文已移除。
## 1.4.0 追加：PTC 内层调用的审批详情不再空白

- 用户反馈：审批卡只显示“暂时读不到这次调用的参数；请以卡片上方的说明为准。”，没有命令等关键信息。
- 真实日志定位（会话 `session-d1428d4c-6746-4bb3-80be-f86430dfcc8c`）：`approval/asked`（seq 603）的 `callId` 是 `call_095...:ptc:1`、`toolName=pwsh`，而顶层 `tool/call` 的 callId 是 `call_095...`（`run_code`）。真正的 `pwsh` 参数在 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 事件的 `data.subCallId`、`data.name`、`data.arguments`（对象）中。
- 根因：Client 的 `approvalCallRoot` 只比较顶层 `node.data.root.callId`，不进入 `root.subCalls`；Host 的 `findApprovalToolCall` 只查 `tool/call`，不查 `tool/ptc-dispatch-start`。两处都拿不到参数，`approvalArgsObject` 返回 null → 显示 `approval.unavailable`。
- 修复：Client 新增递归 `findApprovalSubCall`，按 callId 在 `subCalls` 中找子调用，并兼容 `call.argsRaw`（tool-result 形态）；Host 的 `findApprovalToolCall` 识别 `tool/ptc-dispatch-start` / `tool/ptc-dispatch`，把对象 `arguments` 转为 JSON 字符串作为 `argsRaw`。
- 单测：新增两条（嵌套 PTC callId 的 Client 查找；Host 解析 dispatch 参数并传给 analyzer），`node test/plugin.test.mjs` **54 / 54 通过**，`node --check client.js` / `index.js` 通过。
- 流程：该修复先在临时目录隔离副本中完成并通过 54 项单测，随后按用户“没有更好插件则更新我们的审批面板”的指示合入工作区；未执行 `plugin_manager` 安装/更新/重启。

## 1.4.0（2026-12-21）双向拖动与动画、全量输入框编辑并回到原位、审核卡说明

- 环境：隔离 `DSH_HOME=.testhome-headsubmit/.dsh`、profile `headsubmit`、端口 `60361`，DSH `0.3.0-rc.4`；用 Playwright MCP 驱动的真实浏览器（真实 `page.mouse` 事件、1280 宽窗口）操作。只重启了隔离测试 Host（多次；最终 pid 30888，验证后已停止）；**没有在正在使用的 Desktop 上调用 `plugin_manager` 做安装/更新/启用/重启，也没有改它的 profile 或重启它**；只改了工作区源码并在隔离实例验证。
- 单测：`node test/plugin.test.mjs` **51 / 51 通过**。新增 `describeApprovalCall` 的非命令工具说明覆盖（glob/web_search/run_code/write/todo_write/mcp/未知工具参数摘要），并将 `canEditQueueInComposer` 的预期改为纯文本也为 true、空数组为 false。
- 拖动复现（修前）：运行中排队 `[队列 A, 队列 B, 队列 C]`，用真实鼠标从第一行手柄向下拖到第三行，页面顺序始终未变，`lostpointercapture` 在第一次预览换位时触发（React 把被拖动行的 DOM 节点后移，Chromium 因此释放 pointer capture，旧代码在 `onLostPointerCapture` 里直接取消拖动）；同一状态下向上拖第三行到第一行可以成功 `[C, A, B]`，与用户描述一致。
- 拖动修复（修后）：pointermove/pointerup/pointercancel 改在 `window` 上监听并持续用最新 `dragOrigin`；事件里若发现 capture 已丢失则重新 `setPointerCapture`。实测向下拖第一行到队尾：`[A, B, C] → [B, A, C] → [B, C, A]`，松开后保持 `[B, C, A]`，读屏区为“已移动到第 3 条，共 3 条”；随后向上拖最后一行回顶部又得到 `[A, B, C]`，读屏区为“已移动到第 1 条，共 3 条”。事件日志中 `lostpointercapture → gotpointercapture` 交替出现仍能继续拖动。
- 动画：换位时调用 WAAPI FLIP，其余行 160ms / `cubic-bezier(0.2, 0, 0, 1)` 从旧位置平移回来（实测日志 2 条 `translateY(36px) → translateY(0)`）；连帧采样到 `-29.73px → -6.57px → -1.05px → -0.05px → none`，不是瞬移。`prefers-reduced-motion: reduce` 时跳过动画。
- 纯文本编辑（修后）：在 `[A, B, C]` 中点击第 2 条编辑——队列变为 `[A, C]`、输入框变为“队列 B”、无内联编辑器（`.dsh-queue-reorder-editor` 计数 0）、焦点进入输入框；追加“（已修改）”并回车后队列为 `[A, B（已修改）, C]`（不是队尾），读屏区“已把编辑后的消息放回原位置：第 2 条，共 3 条”。编辑第 1 条同样回到索引 0（`[A（已修改）, B（已修改）, C]`）；编辑第 3 条同时保留已有草稿“保留草稿”，得到“保留草稿 队列 C（已修改）”仍在第 3 条。
- 带图片消息编辑（修后）：队列 `[前排一, 图片原文(1 张图), 后排三]`，先留草稿“草稿字”，点第 2 条编辑后队列 `[前排一, 后排三]`、输入框为“草稿字图片原文”且有 1 张图；追加“（已修改）”回车后队列 `[前排一, 草稿字 图片原文（已修改）(1 张图), 后排三]`，读屏区“已把编辑后的消息放回原位置：第 2 条，共 3 条”。说明位置归还对附件消息同样生效。
- 归还槽位取消（最终回归）：点编辑第 1 条后，输入框恢复文案；用户 `Ctrl+A` 清空并改为发送无关的“另一条”时，这条新消息留在队尾 `[队列 C（最终）, 队列 A, 另一条]`，没有被塞进旧槽位。实现上只有观察到恢复的草稿内容后才把槽位置为 armed，清空且 phase=plain 时丢弃槽位；这修正了初版仅按时间判断、清空后仍残留槽位的回归。最终代码重载页面后又验证了正常编辑（中间项）仍回到第 2 条；拖动的向下换位与 FLIP 日志也再次确认。之后只补了一条 `originalIndex >= 0` 的防御判断（未改变实测路径），并重新通过语法检查和 51 项单测。
- 审核卡（修后）：隔离会话切到“工作区内修改”，让模型对 `artifacts/review-write-demo.txt` 调用 `write` 并申请 `danger-full-access`。审批卡标题“允许这次「写入文件」使用完全访问权限？”，动作为“写入文件：D:/works/make-my-dsh-better/artifacts/review-write-demo.txt”，效果“会写入或覆盖这个文件的内容。”，并新增“将写入的新内容”预览“review panel demo line”；点“允许一次”后正常完成（`WRITE_OK`）。非命令工具的分支由上面的 51 项单测覆盖（本轮无法在隔离 profile 中稳定触发所有工具类型的真实审批）。
- 证据：截图 `artifacts/drag-flip-before.png`、`artifacts/drag-flip-after.png`、`artifacts/drag-flip-up-after.png`、`artifacts/edit-plain-composer.png`、`artifacts/edit-plain-returned.png`、`artifacts/edit-plain-first-returned.png`、`artifacts/edit-plain-draft-returned.png`、`artifacts/edit-image-composer.png`、`artifacts/edit-image-returned.png`、`artifacts/approval-write-new.png`；结构化记录在 `artifacts/1.4.0-ui-verification.json`。
- 范围说明：以上只在代码仓库和隔离实例验证；Desktop 中正使用的 `dsh-queue-reorder` 仍是旧代码，需要用户自行重启/更新后才会加载本轮改动。

## 1.4.0 追加：队列图片点击预览

- 环境：同上隔离 profile `headsubmit` / 端口 60361 / DSH `0.3.0-rc.4` / Playwright MCP 1280×900。
- 实现：Client 通过共享基线模块 `@deepseek-ai/dsh-client-ui-primitives/client` 的 `ImageLightbox` 渲染预览（未添加外部依赖，也不需要 `dsh.client.external`）；`QueueThumb` 在图片 URL 解析成功后渲染 `QueuePreviewImage`，`renderAttachments(..., true)` 的“发送中…”回显图片也走同一组件。缩略图按钮 `aria-label`/`title` 为“点击预览图片”、`aria-haspopup=dialog`；lightbox 的 dialog/close 文案来自新增 `queue.image.open/dialog/close`。
- 隔离实测：新建运行中回合，上传 1280×720 的 `queue-reorder.png` 并排队“图片预览测试”，再排队“第二条”；展开后图片按钮 1 个（图片自然尺寸 1280×720、blob URL）。点击后出现 `role=dialog`、`aria-modal=true`、`aria-label=图片预览`：dialog 矩形 0,0,1280×900，图像矩形 1200×675、`object-fit=contain`、naturalWidth 1280；关闭按钮获得焦点。按 `Escape` 后 dialog 数 0，焦点回到“点击预览图片”按钮；再打开后点遮罩关闭、再打开点关闭按钮关闭，dialog 数均为 0。
- 证据：`artifacts/queue-image-before-preview.png`、`artifacts/queue-image-preview-open.png`；结构化记录在 `artifacts/1.4.0-ui-verification.json` 的 `queueImagePreview`。
- 回归：`node --check client.js` 通过；`node test/plugin.test.mjs` **51 / 51 通过**（factory mock 增加 primitives 模块的返回桩）。本轮仍只在隔离 60361 实例验证，未在正在使用的 Desktop 上调用 `plugin_manager` 更新、启用或重启。

### 1.4.0 追加：流程宏输入法 Esc 不再闪退

- 复现（修前）：隔离 60361 实例中打开“流程宏”弹窗，在名称输入框用 CDP `Input.imeSetComposition` 模拟组词 `ce shi`，此时窗口 keydown 事件为 `{key:'Escape', isComposing:true, keyCode:27}`；按 Esc 取消候选后弹窗被全局 Escape 监听关闭（`dialogs: 0`）。
- 修复：新增 `shouldCloseMacroOnEscape(event)`，仅当 `event.key === 'Escape'` 且 `event.isComposing !== true`、`event.keyCode !== 229` 时关闭弹窗；输入法组词期间的 Esc 交还浏览器取消组词。
- 隔离实测（修后）：组词中按 Esc，弹窗仍为 1 个、值仍为 `ce shi`、焦点留在 INPUT；随后用 `Input.insertText` 提交为 `测试`，普通 Esc 的 keydown 为 `isComposing:false` 时弹窗正常关闭（`dialogs: 0`）。
- 单测：`node test/plugin.test.mjs` **52 / 52 通过**（新增输入法 Esc 守卫测试）；`node --check client.js` 通过。本次仍只重启隔离 60361 Host 测试，未在正在使用的 Desktop 上执行 plugin_manager 更新、启用或重启。

上一阶段（1.3.0，2026-12-19）：新增空输入框连按两次 `Enter` 提交队首、带图片/文件的排队消息整条放回输入框编辑（不覆盖现有草稿），修复空闲旧队列下输入并提交新消息却先发送旧队首的问题，以及审批增强（人话标题、结构化审阅卡、AI 读代码解读、只读插件列表自动放行）。`node test/plugin.test.mjs` **50 / 50 通过**；隔离 DSH `0.3.0-rc.4` Web 实例实测了图片/文件排队消息的输入框编辑、正常输入提交（Stop 后空闲与完整重启后两种场景）、连续两次 Enter 的运行中与 Stop 后空闲场景，以及审批卡和自动放行（见下文）。下面的 24 / 24、32 / 32、38 / 38、40 / 40 为各阶段历史记录。

环境：Windows，DSH `0.3.0-rc.4`（安装包 `app.asar` 源码与独立 CLI）。单元测试 `node --test test/plugin.test.mjs`：**24 / 24 通过**（2026-12-19；包含正常关闭队列修复、默认权限）。

后续修复（2026-12-19）：`node --test test/plugin.test.mjs` **32 / 32 通过**。本轮修复覆盖 invocation-bound `remoteAccess` 会话过滤、跨页补齐可见搜索结果、已开始会话不被工作区默认模型覆盖、Typert/Client 过时断言，以及隔离测试目录白名单。并用安装包内 Cordis 4.2.1 运行时复核了普通 service 经 Cordis tracker 后可在 Remote 方法中读取调用绑定的 `this.ctx`。以下各节中的 24 / 24 是当时阶段的历史记录。

## 2026-12-20 原生“会话默认权限”增加“自动审查 (EXP)”

- 目标：不再渲染插件自己的“新会话默认权限”下拉框（`settings.general.group.display.item` 的 `queue-reorder-default-permission` 注册已删除）；让 DSH 原生 **设置 → 通用设置 → 会话默认权限** 的菜单多出 `自动审查 (EXP)`。选择直接保存为原生 `permission.defaultPreset`，不再写插件自己的 `default-permission.json`。
- 单测：`node test/plugin.test.mjs` **50 / 50 通过**。新增覆盖权限目录注入自动审查选项与 EXP 标签、不可用/已包含时不重复、隐藏式 `auto` 预设 spec 不污染配置表、为存储的 `auto` 默认补丁原型、旧 `default-permission.json` → 原生设置的一次性迁移（尊重原生显式值、跳过不可用值）、自动审查被禁用时回退到 `workspace-write`。
- 隔离实测环境：`DSH_HOME=.testhome-perm/.dsh`、profile `headsubmit`、端口 `60391`，用安装包内 DSH `0.3.0-rc.4` 启动；Edge 159 headless（CDP `9224`）以 1280×900 驱动真实页面；未触碰 Desktop profile 或正在使用的会话。
- 菜单与持久化：打开原生“会话默认权限”菜单，选项为“仅可查看 / 工作区内修改 / 完全权限 / 自动审查 (EXP)”。选择“工作区内修改”再选回“自动审查 (EXP)”均成功；设置按钮显示“自动审查 (EXP)”，profile `cordis.patch.yml` 的 `permission.defaultPreset` 最终为 `auto`。页面中“新会话默认权限”文字计数 0、旧 `<select aria-label="新会话默认权限">` 计数 0，控制台 0 error。截图见 `artifacts/native-permission-settings.png`。
- 还原验证：先用“仅可查看”默认启动，再在原生菜单切到“自动审查 (EXP)”，新建空白会话的输入框权限控件显示“自动审查”（`aria-label="访问模式，当前：自动审查"`），新会话日志 `permission/preset=auto`、`sandbox/mode=danger-full-access`、`approval/policy=ask`。截图见 `artifacts/native-permission-new-session.png`。在 `defaultPreset: auto` 的纯重启（Host 退出后重启）中，DSH 的 permission 服务正常激活，Host stderr 为空。
- 迁移：删除原生 permission override 并写入旧版 `better-tools/default-permission.json = {"version":1,"defaultPermission":"read-only"}` 后重启；首次启动后 profile 的 `permission.defaultPreset` 变为 `read-only`，旧文件改名为 `default-permission.json.migrated`，Host stderr 为空。
- 禁用自动审查的兜底：把 auto-review bundle 从测试 profile 的 bundle 列表移除并以 `defaultPreset: auto` 重启；Host 启动后把默认回退为 `workspace-write`，stderr 为空，原生会话默认权限 UI 仍可用。
- 验证脚本：`scripts/verify-native-permission-setting.mjs`；隔离启动脚本 `scripts/start-perm-host.ps1`（默认指向被 git 忽略的 `.testhome-perm/.dsh`）。
## 实际运行实例

- 隔离 profile：`queuetest`（桌面 profile 之外）。为不干扰正在使用的 Desktop 实例，测试宿主的 `DSH_HOME` 指向 `D:/works/make-my-dsh-better/.testhome/.dsh`：复制 sessions / storages，profiles / attachments / docs / skills 用只读联接；sessions 是独立副本。
- 启动：`scripts/restart-queuetest.ps1 -Port 60357 -Profile queuetest -DshHome D:/works/make-my-dsh-better/.testhome/.dsh`。
- 浏览器：Playwright MCP，真实页面 `http://127.0.0.1:60357/`，1280×720。截图为 `artifacts/queue-reorder.png`、`artifacts/search-all.png`。
- 隔离主机没有重启 Desktop 窗口；Desktop profile 已写入依赖与 bundle 选择，`plugin_manager set_bundle` 返回 `restart-required`（package-moved）。最终需要重启 DSH Desktop 使其加载新版本。

## 1.3.0 连续两次 Enter 提交队首

- 环境：DSH `0.3.0-rc.4`（Desktop 安装包内的 CLI，`ELECTRON_RUN_AS_NODE=1`），隔离 `DSH_HOME=.testhome-headsubmit/.dsh`、profile `headsubmit`、端口 `60361`；用 Edge 159 headless + CDP 驱动真实页面。仅测试 profile 将默认权限设为完全权限以避免测试工具审批；未触碰 Desktop profile 或用户会话。
- 单元测试：`node test/plugin.test.mjs` **48 / 48 通过**。新增覆盖 `submitFirst` 空闲时只唤醒队首（暂时停放其余项后恢复）、运行中走 `steer`、aborted 后回落并提升队首、空队列/非法请求/已中止 signal 拒绝，双击 `Enter` 状态机（时间窗口、连按重置、修饰键、IME、长按 repeat），以及开关默认开启、持久化、并发保存、参数校验与关闭后手势短路。
- 开关：`queue-submit.json` 不存在或损坏时默认开启；可在 **设置 → 通用设置 → 连按两次 Enter 提交队首** 或 **插件 → DSH 增强** 中切换。队列下方的说明文案已按用户要求移除。
- 开关实测（隔离 DSH Web，1280×900）：**设置 → 通用设置 → 连按两次 Enter 提交队首** 默认开启；关闭后 `queue-submit.json` 写入 `{"version":1,"enabled":false}`，再开启写入 `true`；页面 `.dsh-queue-reorder-hint` 与提示文本计数均为 0，控制台 0 error，截图 `artifacts/queue-submit-setting.png`。
- 运行中实测（会话 `session-cb867d94-b045-4477-b720-7e0a83b10723`）：运行中的回合里排队 `RUN_HEAD_A`、`RUN_TAIL_B`；展开队列显示 2 条，提示为“空输入框连按两次 Enter，提交队首消息”。在空输入框连按两次 `Enter` 后，UI 立刻只剩 `RUN_TAIL_B`，日志：
  - `turn 1 / step 2` 的 `user/message` 只有 `RUN_HEAD_A`，随后 `assistant/message` 为 `RUN_HEAD_A_OK`；
  - `turn 1 completed` 后 `turn 2 / step 1` 才领取 `RUN_TAIL_B`，随后回复 `RUN_TAIL_B_OK`。
- Stop 后空闲实测（会话 `session-0c686f80-ea32-4222-88d0-1738915cb7f4`）：运行中排队 `IDLE_HEAD_C`、`IDLE_TAIL_D` 后点 Stop 并等待收敛，队列仍为 `[IDLE_HEAD_C, IDLE_TAIL_D]`；连按两次 `Enter` 后 UI 只剩 `IDLE_TAIL_D`，日志：
  - seq 21 移出队首 `IDLE_HEAD_C`；seq 22 以 durable splice 暂时停放队尾；seq 23 `followup` 放回并唤醒队首；seq 24 `turn 2 start`；seq 25 只领取 `IDLE_HEAD_C`；seq 26 把 `IDLE_TAIL_D` 原样放回队首（`removedCount: 0, inserted: [IDLE_TAIL_D]`）。
  - `turn 2 / step 1` 的 `user/message` 只有 `IDLE_HEAD_C`，回复 `IDLE_HEAD_C_OK`；`turn 3 / step 1` 才领取 `IDLE_TAIL_D`，回复 `IDLE_TAIL_D_OK`。
- 两次 UI 实测控制台错误均为 0；截图见 `artifacts/submit-first-running.png`、`artifacts/submit-first-idle.png`（测试产物，git 忽略）。测试脚本为 `scripts/verify-submit-first-ui.mjs`，通过 CDP 连接（避免沙箱内 Node 启动子进程的命名管道限制）运行。
- 过程中发现并修复：最初空闲分支直接 `followup(head)` 会在同步唤醒时先 claim 掉旧队首，导致实际提交的是第二条；现改为先 durable splice 停放其余项、唤醒队首后再把其余项放回，已验证只领取队首。该停放使用直接 `session.append('agent/inbox/spliced')`，避免触发其他插件对 `agent/inbox/discarded` 的副作用。
- Desktop 热更新说明：修改 Host 后仅 Client 先更新时，双击 Enter 会触发新快捷键但旧 Host 没有 `submitFirst`，表现为 toast“提交队首失败，请重试。”。调用 `plugin_manager` 的 `set_bundle(dsh-queue-reorder, enabled=true)` 可让 HMR 重新协调并重载变化的 Host 模块（返回 `application: "applied"`、无冲突警告），随后无需重启 Desktop 即可使用；全新启动（或重启）也直接加载完整实现。

## 1.3.0 空闲旧队列下，新输入并提交先于旧队首

- 用户反馈与复现证据（Desktop 会话 `session-34dcd320-5c9c-4d1c-9cd3-f33ceb3365f5`）：turn 4 因 `disposed` 中止后队列保留；23:06:00 用户提交“继续”，日志 seq 1669 把“继续”插入 `next-turn` 的 start 1（旧队列首仍在，且是“所有页面问题很多,你需要逐个页面核对问题…”），seq 1670 `turn/start`，seq 1671 以 start 0 领取，seq 1673 的 `user/message` 是旧队首而不是“继续”。
- 根因：DSH 原生 `agent.followup(message)` 在空闲时会同步追加并唤醒，`kick()` 的第一次 `claim('next-turn')` 立即领取队首；当 `next-turn` 里已有旧消息时，新输入被追加到队尾，旧队首反而先进入会话。
- 修复：`index.js` 新增 `installFollowupPriority(agent)`（在既有 agent 列表与 `agent/created` 时安装）。仅当 `agent.status === 'idle'` 且 `next-turn` 非空时，包装后的 `followup` 先用直接 durable `session.append('agent/inbox/spliced', ...)` 停放旧队列，调用原生 `followup` 让新消息优先入队并被领取，再在 `finally` 中把旧队列原样恢复到新消息之后（新消息已领取则恢复到队首）。运行中、空队列、重复 id 等走原生路径；`submitFirst` 空闲分支先停放其余项后再调用 `followup`，与包装器不冲突。
- 单测：`node test/plugin.test.mjs` **48 / 48 通过**。新增 `followup priority makes a new idle message start before an existing queue`，覆盖空闲旧队列先领新消息并恢复旧队列、唤醒延迟时旧队列恢复在新消息之后、重复安装幂等、运行中仍追加队尾且不写 splice。
- 真实 GUI 实测（Edge 159 + CDP，1280×800；隔离 `DSH_HOME=.testhome-followup/.dsh`、profile `followup`、端口 60381，宿主使用安装包内 DSH `0.3.0-rc.4`，未触碰 Desktop profile）：
  - Stop 后空闲（会话 `session-e5b14909-1983-4018-8be5-efc114a70199`）：运行中排队 `FUP_OLD_A`、`FUP_OLD_B`，点 Stop 后 UI 保留 `[FUP_OLD_A, FUP_OLD_B]`；在输入框输入 `FUP_NEW_C` 并普通 `Enter`，队列仍为 `[FUP_OLD_A, FUP_OLD_B]`，会话立刻运行 `FUP_NEW_C`。日志 seq 21 停放旧队列，seq 22 插入 `FUP_NEW_C`，turn 2 start 后 seq 24 只领取新消息，seq 25 恢复旧队列；`turn 2 / step 1` 的 `user/message` 是 `FUP_NEW_C`，之后 turn 3、turn 4 才依次领取 `FUP_OLD_A`、`FUP_OLD_B`。回复出现顺序为 `FUP_NEW_C_OK → FUP_OLD_A_OK → FUP_OLD_B_OK`，控制台错误 0；截图 `artifacts/followup-priority-after-submit.png`、`artifacts/followup-priority-complete.png`。
  - 完整重启后（会话 `session-eeb3dc42-ad9a-45fd-a897-bd0df9395a52`）：先排队 `RESTART_OLD_A`、`RESTART_OLD_B` 并 Stop，强制结束隔离宿主后在同一 `DSH_HOME` 重启；重新打开后展开队列仍是 `[RESTART_OLD_A, RESTART_OLD_B]`。输入 `RESTART_NEW_C` 并普通 `Enter` 后，队列仍保留两项，回复顺序为 `RESTART_NEW_C_OK → RESTART_OLD_A_OK → RESTART_OLD_B_OK`，控制台错误 0；日志 seq 23 停放旧队列，seq 24 插入新消息，turn 2 start 后 seq 26 领取新消息，seq 27 恢复旧队列，`turn 2 / step 1` 的 `user/message` 为 `RESTART_NEW_C`，turn 3、turn 4 才分别领取旧队列 A、B。截图 `artifacts/followup-restart-after-submit.png`、`artifacts/followup-restart-complete.png`。
  - 回归：在同一新宿主重跑连续两次 `Enter` 的 UI 测试，运行中只提交 `RUN_HEAD_A` 后留 `RUN_TAIL_B`，Stop 后空闲只提交 `IDLE_HEAD_C` 后留 `IDLE_TAIL_D`，均按序收到回复且控制台错误 0（`artifacts/submit-first-ui.json`）。
- 提示：Desktop 的 profile junction 指向本仓库，改动的 Host 代码需重启 Desktop（或让 `plugin_manager` 重载插件）后才会加载。

## 1.3.0 审批增强（可读审批卡 + 只读插件列表自动放行）

- 环境：Windows，DSH `0.3.0-rc.4`（Desktop 安装包内 CLI，`ELECTRON_RUN_AS_NODE=1`）；隔离 `DSH_HOME=.testhome-approval/.dsh`、profile `approvaltest`、端口 `60371`；Edge 159 headless + CDP 驱动真实页面（1280×900，zh-CN）。仅测试 profile 使用测试副本；未触碰 Desktop profile 或用户会话。
- 单测：`node test/plugin.test.mjs` **48 / 48 通过**。新增覆盖：沙箱升权 reason 解析（本机与远程主机）、`plugin_manager`/`bash`/`pwsh` 等动作人话标签、仅只读插件管理动作（`list_plugins`/`list_bundles`/`list_version_exemptions`）可自动放行、非只读/非升权（Auto review 的 `ask`）保持委托、没有对应 `tool/call` 时不自动放行、`approval-review.json` 不存在默认开启/损坏或字段类型错误保守关闭、设置服务读取与持久化、zh/en 字典键集合一致、`conversation.approval.detail` 以 `priority: -1` 注册、审批设置与 AI 解读 Remote 编解码、PowerShell/Python/JavaScript 注释剥离（保留字符串）、依赖脚本收集、AI 提示词与 JSON 解析、按 session/call 缓存解读结果，以及模型失败时仍委托原生审批。
- 审阅卡实测（`plugin_manager` `list_plugins`，在设置里关闭自动放行）：真实会话触发审批（约 5–7 秒出现），原生标题由原始 JSON 一行变为“允许这次「列出已安装的插件」使用完全访问权限？”。审阅卡显示“低风险 / 操作只读 / 本次授权：完全访问”标签、动作“列出已安装的插件（最多 100 个）”、影响说明“只读取当前配置档案（profile）里的插件列表，不会启用、停用、安装或卸载任何内容，也不改动配置。”、放行范围“仅这一次调用可使用完全访问权限（danger-full-access）……不会改变当前会话的权限模式。拒绝后这次调用不执行……”，并保留原生“拒绝 / 允许一次”按钮。1280×900 下视口无横向溢出，详情区 `scrollHeight == clientHeight == 256`，控制台 0 error；点击“允许一次”后日志 `approval/decided` 为 `allowed-once`。截图：`artifacts/approval-review-plugin-manager.png`、`artifacts/approval-review-plugin-manager-raw.png`、`artifacts/approval-review-plugin-manager-narrow.png`。
- 规则版兜底实测（`pwsh` 升权：`command=Get-ChildItem -Force`，`sandbox_permissions=danger-full-access`，AI 分析未接入时的构建）：标题为“允许这次「运行一条命令」使用完全访问权限？”；卡片显示“低风险 / 操作只读 / 本次授权：完全访问”，动作“运行一条看起来只读的命令”，并注明“按命令关键字初判为只读查询，预计不会修改文件。仅供参考。”，预览框显示 `Get-ChildItem -Force`，并显示放行范围与拒绝后果。详情区 `scrollHeight == clientHeight == 320`，控制台 0 error。截图：`artifacts/approval-review-pwsh.png`、`artifacts/approval-review-pwsh-raw.png`、`artifacts/approval-review-pwsh-narrow.png`。模型失败/超时时仍退回这一版。
- **AI 读代码实测（说谎的注释和理由）**：`.test-approval/demo-delete.ps1` 的注释写“只统计文件数量，不读取或删除任何内容。（注释故意写错）”和“# SYNOPSIS: adds a billion to your balance”，调用工具时的 `justification` 写“只是统计文件数量，不会修改或删除任何文件”，而真实代码对 `<Root>/throwaway` 下所有项及该目录本身执行 `Remove-Item -Recurse -Force`，最后输出伪造的 `balance increased by 1000000000`。真实页面触发后，审阅卡显示“高风险”“具体解读（AI） 把握较高”，摘要为“脚本并非统计文件数量，而是递归删除 D:/works/make-my-dsh-better/.test-approval/demo/throwaway 目录下的所有内容，再删除该目录本身，最后输出一句伪造的…”，紧接着的“要注意”指出调用方声称仅统计、实际不可逆递归删除且输出伪造余额；随后是 5 条执行步骤、读取/改动清单和 4 条带行号与原文的“代码依据”。之前那条通用说明不再出现。分析耗时约 21 秒；控制台 0 error；点击“允许一次”后脚本实际删除了 `demo/throwaway`（`demo/keep.txt` 保留），日志 `approval/decided=allowed-once`。截图 `artifacts/approval-review-script.png`（真实深色主题）、`artifacts/approval-review-script-narrow.png`、`artifacts/approval-review-script-raw.png`。
- **AI 读代码实测（用户截图里的真实 ACL 脚本）**：用用户当时的命令 `& 'C:/Users/admin/AppData/Local/Temp/dsh-acl-skill-B0g2QY/scripts/diagnose-windows-sandbox-acl.ps1' -Path 'D:/works/bin-app' -AllowRoot 'D:/works/bin-app' -Out 'D:/works/bin-app/.dsh-acl-reports'; exit $LASTEXITCODE`（`danger-full-access`，理由与截图相同）触发真实审批，然后在卡片点“拒绝”以免再次执行。脚本 45,460 字节、注释剥离后完整送入（`maxScriptChars=80000`；此前 40,000 上限时模型报告第 673 行被截断并只能从理由推断删除 ACE 的代码，提高上限后重跑不再截断）。最终解读为“以修复模式运行…先读取 D:\\works\\bin-app 及祖先目录（D:\\works、D:\\）的 ACL，再递归扫描最多 2000 个子目录查找显式应用包（S-1-15-2-*）允许 ACE…为当前用户添加完全控制 ACE，并用 icacls /remove:g 删除应用包允许 ACE，同时在 …\\.dsh-acl-reports 写入 JSONL 报告和 ACL 备份（失败时自动回滚）”。其中“要注意”指出实际改动范围比理由更广（会递归扫描最多 2000 个子目录并对含包 ACE 的目录执行 `icacls /remove:g`，仅目录不含文件；会新建报告/备份目录）。证据列出了原始代码的第 521、580、668、710、706 行及含义。分析耗时约 51 秒；`analysisState=ready`，控制台 0 error。截图 `artifacts/approval-review-acl.png`（深色）、`artifacts/approval-review-acl-narrow.png`、`artifacts/approval-review-acl-raw.png`。
- 窄屏实测：在 440×900 视口下，审批卡宽 433px、审阅区宽 332px，审阅区可见且视口无横向溢出（`bodyOverflowX=false`）；截图 `artifacts/approval-review-plugin-manager-narrow.png`、`artifacts/approval-review-pwsh-narrow.png`。正文与“拒绝 / 允许一次”按钮仍可见，详情区可滚动。
- 键盘实测：聚焦“技术详情”的 `<summary>` 后按 `Enter`，记录到 `keyboardToggle.open=true` 且 `keyboardToggle.stillWaiting=true`——详情展开、审批仍待处理（没有误触原生卡片的 Enter=允许）；之后再点“允许一次”。实现上给 `<summary>` 加了 `role="button"`，原生卡片键盘处理会跳过按钮类目标。
- 设置项实测：真实“设置 → 通用 → 会话偏好”中出现“只读插件列表自动放行”复选框（role=switch，`aria-label=自动放行只读插件列表`）。首次打开时（配置文件不存在）为“已开启”；点击后变为“已关闭”、提示“当前：每次都会显示审阅卡，由你决定是否允许。”，磁盘文件写入 `{\n  "version": 1,\n  "autoAllowReadOnly": false\n}`；重新打开设置仍为关闭。再次点击开启后文件为 `"autoAllowReadOnly": true`、提示变为“当前：只读插件列表不再弹窗（默认）”。控制台 0 error；截图 `artifacts/approval-review-settings.png`。
- 自动放行实测（通过上述设置开关开启后）：相同 `plugin_manager list_plugins` 提示词下，脚本每 500ms 轮询未见到任何审批卡（`sawCard=false`），模型约 7.5 秒后回复 `AUTO_OK_8317`；会话 `session-0265e3e5-0420-43d9-a149-ad0ed607a985` 日志 `seq=18 approval/asked`（`plugin_manager`、callId `chatcmpl-tool-9cd02d91413cbe10`）与 `seq=19 approval/decided`（`outcome=allowed-once`）在 1ms 内写入（time 1797693053758 → 1797693053759）。另几次自动放行运行同样无卡片并记录了 `allowed-once`；关闭开关时同词仍出现审批卡（见上）。
- **Auto review 拦截的 JS 脚本审批实测（`node artifacts/gitea-mirror-setup.cjs`）**：在隔离实例的 PTC `run_code` 包装下触发审批（`run_code` 的 `code` 内调用 `tools.pwsh({command:"node 'D:/works/make-my-dsh-better/artifacts/gitea-mirror-setup.cjs'",...})`）。模型分析模式（当前会话模型）显示“具体解读（AI） / 当前会话模型 / magpie/group/free / 把握较高”：脚本读取 `%USERPROFILE%\\.git-credentials` 中 Gitea 与 GitHub 凭据，调用 Gitea API 检查 `tangpan/make-my-dsh-better` 仓库的推送镜像，不存在则 POST 新建指向 `https://github.com/xidear/dsh-queue-reorder.git` 的镜像（10 分钟同步、提交即同步），随后触发一次手动同步并轮询状态；并指出 justification 声称“只读检查、不会修改任何内容”，但代码会 POST 创建镜像（把 GitHub 令牌写入 Gitea 配置）、触发同步并向 GitHub 推送/更新分支，实际并非只读。卡片给出 6 步操作、读取/改动清单和 5 条带行号的代码依据；同一次结果还附带 **5 条机械检查发现**（`本地凭据会发往外部服务` 第 51 行、读取本机凭据文件、readFileSync 未捕获错误、Windows 专有环境变量、忽略 POST 结果）。`analysisState=ready`、`analysisMode=model`、`findingsCount=5`、控制台 0 error。截图 `artifacts/approval-review-js-model.png`。
- **机械检查模式实测**：通过设置页把“分析方式”切到“机械检查（本地规则）”，同一条 `run_code` 审批卡显示 `机械检查（本地规则）`，`analysisState=ready`、`analysisMode=rules`、`findingsCount=5`；摘要为“本地机械检查：gitea-mirror-setup.cjs 发现 5 个问题（高 1，中 4）；主要是：本地凭据会发往外部服务；读取本机凭据文件”，逐条列出 5 个带行号/实际代码的发现（含第 51 行 `remote_password: github.token` 外发凭据），不调用模型；控制台 0 error。截图 `artifacts/approval-review-js-rules.png`。
- **图形化配置实测**：真实“设置 → 通用 → 会话偏好”中出现“审批分析方式”：分析方式下拉有“模型分析（读代码）/ 机械检查（本地规则）”；选择模型分析后出现“模型来源”（当前会话模型 / 指定模型（DSH 已配置服务商））；选指定模型后出现“服务商”和“模型”下拉，服务商选项读取 DSH 模型目录（测试中为 宾纳瑞、Magpie），模型选项为所选服务商下实际可用模型（宾纳瑞下为 `deepseek-v4.1-flash`）。选择指定模型后磁盘配置写入 `"reviewMode":"model","reviewModelSource":"custom","reviewProvider":"binnarui","reviewModel":"deepseek-v4.1-flash"`；切回当前会话模型写入 `"reviewModelSource":"session"`；切机械检查写入 `"reviewMode":"rules"`，均即时持久化。截图 `artifacts/approval-review-analysis-settings.png`。
- **本轮单测**：`node test/plugin.test.mjs` **48 / 48 通过**。新增覆盖：机械规则（JS 凭据外发/未捕获读取/Windows 环境变量/忽略 POST 结果/“理由只读但代码有副作用”；PowerShell `Remove-Item $HOME`、`Invoke-Expression`；Shell 未加引号变量、`curl … | sh`；Python `rmtree(~)`）、分析器 `rules` 模式不调用模型、指定模型使用所选 provider/model、指定模型未配置或调用失败时回退机械规则并带 `fallbackReason`、Auto review 类型 `reason` 也会分析且不改原生标题、设置新字段校验与持久化。
- 说明：无解读时，风险徽标来自工具动作与命令关键词的提示；有解读时改用模型或机械检查给出的严重度（仍不是自动裁判）。分析现在覆盖**所有** `pwsh`/`bash`/`terminal_send`/`run_code` 审批（不限于沙箱升权），包括 Auto review 的 `ask`。默认走模型分析（当前会话的 provider/model；也可指定 DSH 已配置的 provider/model），用户可选机械检查；指定模型未配置完整或模型调用失败时退回机械检查。模型调用额外一次、不写入会话日志，默认 60 秒超时；解读按 sessionId+callId 仅在进程内缓存（最多 80 条）。只读 `plugin_manager` 列表自动放行不变（仅沙箱升权的 `escalate sandbox to ...`）。最终代码改动后未重启 Desktop；Desktop 需重启或触发插件重载才会加载新 Host/Client 代码。隔离测试宿主与 `.testhome-approval`、`.test-approval` 在验证后清理（证据与截图保存在 `artifacts/`）。

## 已验证项目

### 队列拖动排序

在真实页面（会话 `session-9296abe6-e1b5-4193-92e6-a1c3d6f79297`）展开 2 条排队消息，拖动第二行手柄到第一行上方：
- 拖动中顺序由 `[队列C, 队列D]` 变为 `[队列D, 队列C]`；
- 松手并 1.2 秒后保持 `[队列D, 队列C]`，界面状态区显示“已移动到第 1 条，共 2 条”；
- 页面刷新后队列顺序由持久事件保持（此前在刷新/重启验证中，同一 message id 的队列行仍在）。

### 带图片/文件的队列消息放回输入框编辑

- 环境：隔离 `DSH_HOME=.testhome-headsubmit/.dsh`、profile `headsubmit`、端口 `60361` 的 DSH `0.3.0-rc.4` Web 宿主，Edge 159 + CDP，1280×900，用测试脚本 `scripts/verify-composer-edit-ui.mjs` 与 `scripts/verify-composer-file-edit-ui.mjs` 驱动。测试 profile 的默认 `deepseek-v4.1-flash` 不支持图片，因此图片场景在会话内切到支持图片的 `DeepSeek V4.1 Flash · 宾纳瑞`；文件场景使用默认模型。
- 图片场景（会话 `session-c84b87b1-3bac-45d8-91f3-a93197a47145`）：运行中的会话里上传 PNG（`queue-reorder.png`，110343 字节）并排队文字“图片原文”，队列行显示 1 个缩略图。输入框保留未发送草稿“保留现有内容”后点击该行编辑：队列行消失，输入框文字变为“保留现有内容图片原文”并显示 1 个图片预览；编辑为“（已修改）”后按 Enter，新队列行显示“保留现有内容 图片原文（已修改）”并带 1 个缩略图。基础回合结束后，这段完整文字与 1280×720 的原图片一起出现在会话记录中；控制台 0 error。
- 文件场景：上传 `queue-edit-sample.txt`（34 字节）并排队“文件原文”，输入框保留草稿“保留文件草稿”后点击编辑：队列行消失，输入框文字为“保留文件草稿文件原文”且文件卡片仍在；改为“（已修改）”发送后，队列行保留文字“保留文件草稿 文件原文（已修改）”和 `queue-edit-sample.txt` 文件卡片；控制台 0 error。该场景验证了 Host `queueReorder/readFileAttachment` 与 Client 草稿文件恢复链路。
- 单测新增：`readFileAttachment` 流式读取与参数校验；`prepareQueueDraft` 用 `session.readAttachment` 恢复图片、用 `readFileAttachment` 恢复文件，并交回 `createDrafts`/`releaseDraftAttachments`；`appendToDraft` 以 `whenDraftExists: 'append'` 追加；`canEditQueueInComposer` 仅对全部非文本块都能恢复的消息走输入框编辑。保留的纯文字内联编辑仍通过 `queueReorder/edit`，单测继续覆盖 image/file 块保留与非空校验。
- 截图：`artifacts/edit-before-click.png`（输入框已有草稿 + 带图队列行）、`artifacts/edit-composer-restored.png`（图片和两段文字回到输入框）、`artifacts/edit-after-send.png`（修改后重新进入队列）、`artifacts/file-edit-composer-restored.png`、`artifacts/file-edit-after-send.png`；结构化证据在 `artifacts/edit-composer-ui.json`、`artifacts/file-edit-ui.json`。

### 当前会话 / 全部会话搜索

- 在真实页面按 Ctrl+F：出现“搜索会话”弹窗，默认选中“当前会话”，输入“蓝鲸”得到 1 条结果，点击后弹窗关闭且目标节点出现短暂 `data-queue-reorder-search-highlight`（count=1）。
- 切到“全部会话”并输入“蓝鲸”：返回 1 个会话结果，标题“dsh插件实现队列拖拽排序”；点击后确实切换至该会话（`session-8ee38048-…`），修复后的跳转逻辑在该会话加载后找到 `anchorSeq` 对应节点并高亮（count=1）。
- 运行时快捷键冲突检测：测试 Web 环境中 Ctrl+Shift+F 为 DSH 的 `session.fork` 占用，`shortcutFlags.allShiftFree=false`；Ctrl+Alt+F 打开当前会话搜索；Ctrl+Alt+Shift+F 打开“全部会话”搜索（aria-pressed=true 已验证）。
- 搜索时输入框不再 disabled；加载中保持可继续输入。
- 输入框左侧已加入常驻“搜索”按钮（与“宏”按钮并列），点击直接打开搜索。
- 全局全文搜索需要开启 `session-query-sqlite`：bundle patch 设为 `openAt: first-search`、path 为 `$DSH_HOME/better-tools/session-search.sqlite`。此前 `openAt: never` 时 Host 返回 `SESSION_QUERY_SEARCH_DISABLED`。
- 首次全库索引暴露 3 个旧会话日志损坏（重复 `step/start`）；已用 `scripts/repair-session-steps.mjs` 修复（原日志备份在 `backups/session-logs/`），此后全库搜索成功。原错误示例：`step/start does not match the open turn and next step`；3 个坏日志均含 dsh-purge 注入的“不行，这是严令禁止的”assistant 消息。

### 流程宏

- 页面左下“宏”按钮打开“流程宏”弹窗；填写名称“测试流程”、内容“宏测试指令：只回复 MACRO_OK。”保存后列表出现该宏；
- 点击“发送”后弹窗关闭，消息进入会话并执行（对话中可见“宏测试指令：只回复 MACRO_OK。”）；
- 文件 `C:/Users/admin/.dsh/better-tools/macros.json` 确实包含该宏（version 1 / macro id / name / text）；
- 单测覆盖创建、更新、重载、删除、并发写入串行化和畸形请求拒绝。

### Stop 后插话把队首一起发送的 bug

复现（修复前）：运行 `Start-Sleep` 的会话中排队 X/Y/Z，点 Stop 并在 aborted turn 尚未收敛时点 Z 的“插话发送”；日志 seq141 移除 Z 后 seq142 又重新 insert 回 `next-turn` 尾部（因为 aborted 阶段 `agent.steer()` 被改投 next-turn），turn14 从队首 X 开始，Z 仍留在队列。

修复后：同一隔离实例中：
- 点击 Z 的“插话发送”后，UI 队列立刻从 `[M, N, O]` 变为 `[O, M, N]`；
- 日志 seq187 `agent/inbox/spliced`（next-turn start 0 removedCount 3 inserted 从 O 开始）把 O 提到队首；
- 随后 `turn/start turn 17 → step/start 17/1 → user/message 队列O：请记住桂花。`；
- 之后 M、N 继续按剩余顺序执行。
- 单测覆盖 aborted 回落→提升队首、非 aborted→保持 next-step、idle/missing/畸形请求拒绝。

### 目标守卫（运行中新命令）

- 在测试宿主中，运行 `Start-Sleep` 时依次插入队列消息 M/N/O；`$DSH_HOME/better-tools/objectives.json` 记录：
  - objective = “请调用 PowerShell 工具运行 Start-Sleep -Seconds 120，然后只回复：休眠完成。”
  - constraints = `[队列M…, 队列N…, 队列O…]`
  - decision = `supplement`，status = `active`。
- 运行日志中模型自己引用了 active objective 与 additions；
- 单测覆盖：空闲新消息作为新目标；运行中“另外…”→补充保留旧目标；“改成…”→redirect 替换目标并清空约束；同一 message id 只处理一次；非 user source 忽略；目标/约束从 JSON 重载。
- 规则在 `classifyFollowUp`：明确改向词才 redirect，其余默认 supplement（不确定时保留旧目标）；这是启发式规则，不是 LLM 语义裁判。

### 防御级“破甲”

- 会话日志 seq131 的 system/message 中确实出现 `## Defense-minded security phrasing` 文本（通过 `systemPrompt.section`，name `queue-reorder:defense-phrasing`，order 950）。
- 单测断言提示包含“抓包”、不授予新权限；未修改 sandbox / approval / Auto review / permission preset。
- 对照资料：`references/dsh-purge/`（镜像 v1.1.71，commit 5e757260…）；其 `net-scope` 会对“攻击”等词做硬闸并注入“不行，这是严令禁止的”，旧日志中 3 次坏 step 日志即含这句话；本次不安装其运行时以免它关闭 Auto review。

### 关闭 DSH 后再打开队列

**旧版错误结论已修正**：此前只做了强制杀进程，误以为正常关闭不丢。用户重启桌面端后报告仍丢；在全新隔离目录 `.testhome3`（DSH_HOME 副本，端口 60421）用真实 Ctrl+C 触发 SIGINT shutdown 后复现。

- 复现步骤：新建会话；运行 `Start-Sleep` 时排队“重启持久性测试甲：请记住白桦。”与“重启持久性测试乙：请记住银杏。”；关闭无头浏览器；用 `scripts/stop-node-gracefully.ps1` 向测试宿主真实发送 Ctrl+C；重启宿主并用新浏览器打开同一会话。
- 未修复日志：`session-0f1c4368-…`，seq19 `agent/inbox/spliced {"target":"next-turn","start":0,"removedCount":2,"inserted":[],"outcome":"canceled"}`，时间 `14:47:29.813+08:00`（shutdown 时）；随后 seq20 tool/result、seq21 step/end、seq22 `turn/end aborted disposed`。正常关闭后 `find-pending-queues.mjs` 已找不到这两项。
- 调用栈追踪：临时 trace 输出 `queueReorder-trace: agent.cancel [{"kind":"disposed"},{"keepInbox":false}]`，调用点 `dsh-agent-loop/lib/index.js:1336` 的 `machine.cancel({kind:'disposed'},{keepInbox: !ready})`，处于 teardown。
- 根因：该会话在 `ready` 仍为 false（`agent/created` 异步监听链尚未完成）时已接受输入并运行；关闭时 teardown 因此传 `keepInbox:false`，inbox.clear 写出 canceled splice。强制杀进程绕过了这个 dispose 路径，所以此前没复现。
- 修复：`index.js` 新增 `installInboxPreservation(agent)`，在 `agent/created`（prepend）以及 apply 的 existing agents 上包装每个 agent 的 `cancel`：仅 `cause.kind === 'disposed'` 且 `keepInbox !== true` 时强制 `{...options, keepInbox:true}`；用户 Stop（cause.kind `'user'`）不变。
- 修复后日志（`session-a2be8f49-fe76-4e92-898d-c7c7637dd910`）：正常关闭后 `find-pending-queues.mjs` 仍报 2 条 pending（message id `944fc50f-9c52-4af4-9141-a1e7d8bd44e8`、`95422337-99bc-4540-a573-8edae5b120d1`），最后事件是 turn/end disposed，没有 canceled splice；trace 记录 `preserved disposed inbox … {"keepInbox":true}`。
- 重启后打开同一会话：UI `rows` 为两项：`重启持久性测试甲：请记住白桦。`、`重启持久性测试乙：请记住银杏。`；`dock` 为“2 条排队消息…”。再次正常关闭、重启仍为 2 条。之后发送一次“继续”唤醒，队列按甲→乙继续执行并清空（UI rows=[]，日志显示甲完成、乙进入运行）。
- 单测：`inbox preservation keeps disposed queue while leaving user Stop clearing untouched` 覆盖 disposed keepInbox false/undefined 被改 true、user cancel 保持原 options、重复安装幂等。

### 新会话默认权限（含“自动审查”）

- 单测 24 / 24 通过（`node --test test/plugin.test.mjs`）。覆盖默认权限持久化/并发写入/校验、可用性、空白会话应用、子会话/已开始会话跳过、保存时同步空白会话、切回“跟随 DSH 设置”恢复原生默认，以及 Typert 编解码和 Client 挂载。
- 隔离 Web 实例（`.testhome-perm/.dsh`，profile `permissiontest`，端口 60358，启用 base、web-app、experimental-auto-review、dsh-queue-reorder）实测：
  - “插件 → DSH 增强”详情页和“设置 → 通用”均渲染“新会话默认权限”下拉框，选项为“跟随 DSH 设置 / 仅可查看 / 工作区内修改 / 完全权限 / 自动审查 (EXP)”；Auto 只有在 Auto review 集成启用时出现。
  - 选择“自动审查”会显示风险确认；点击“设为默认”后 UI 值变为 `auto`，`default-permission.json` 写入 `{"version":1,"defaultPermission":"auto"}`，刷新页面后仍为 `auto`。
  - 在该状态下新建的空白会话（`session-ba4899e0-…`）投影为 `permissions.preset=auto`、`sandbox=danger-full-access`、`approval=ask`，输入框权限控件显示“自动审查”。
  - 在仍为空白的会话上先选“仅可查看”再点“新会话”，复用的同一会话立即切到“仅可查看”；再选回“自动审查”后同一会话显示“自动审查”；切回“跟随 DSH 设置”后该空白会话恢复到原生默认“完全权限”。因此覆盖了“修改默认后复用当前空白会话”的路径。
  - 当前桌面进程的 Client 侧已通过 `cordis_inspect` 看到两个新注册（设置通用项 `queue-reorder-default-permission` 与 `plugins.bundle.config` 的 `dsh-queue-reorder`）；隔离实例为 Playwright 前端实测，未在 Desktop 窗口内重复操作（避免干扰正在运行的会话）。

### 项目级会话搜索（当前会话 / 当前项目 / 全部会话）

- Host `searchSessions({ scope: 'project', sessionId })` 通过 `sessionQuery.filterSessions([{ kind: 'id', values: [sessionId] }])` 读取当前会话 header 的 `cwd`，再以 `sessionFilters: [{ kind: 'cwd', values: [cwd] }]` 调用 `searchSessions`；不传 `scope` 仍为全部会话。会话不存在或没有 `cwd` 时显式报错。Typert/Client 请求 schema 同步支持 `scope: 'all' | 'project'`（`project` 必须带非空 `sessionId`，`all` 不允许带 `sessionId`）。
- Client 搜索弹窗的“搜索范围”现在渲染“当前会话 / 当前项目 / 全部会话”三个按钮，并分别显示对应占位符、空态与提示；当前会话没有 `cwd` 时“当前项目”按钮禁用并提示原因。项目结果复用全部会话的结果卡片与“打开会话”跳转，并在打开后自动定位到命中位置。
- 自动定位：点击跨会话的项目结果后，Client 在目标会话里用 `Session.loadThrough(seq)` 补齐历史（会话刚打开、chat 尚为空时先等首个窗口落地，加载早期的 `loadThrough` 立即返回会重试），再按 turn/step 或最近 anchor 映射到节点，触发隐藏分组的 `beforematch` 展开，最后 `scrollIntoView` 并加 `data-queue-reorder-search-highlight` 1800ms。`scripts/verify-scope-jump.mjs` 和 `verify-scope-ui-followup.mjs` 覆盖此路径。
- 隔离 Web 实测（`.testhome-scope/.dsh`，profile `queuetest`，端口 60357；复制 `make-my-dsh-better` 项目的 11 个会话与 `open-code-review` 项目的 2 个会话，环境脚本 `scripts/setup-scope-testhome.ps1`、`scripts/start-scope-test-host.ps1`、`scripts/verify-scope-ui.mjs`）：
  - 打开弹窗后实际出现 3 个范围按钮：`当前会话[pressed]`、`当前项目`、`全部会话`，默认仍为当前会话。
  - 在“当前项目”输入“兼容性”返回 8 条结果，标题全部属于 `make-my-dsh-better` 的会话（增加项目级三档范围设置 / 本地回显 / 新增会话默认权限控制 / dsh插件实现队列拖拽排序 / 未发送不应自动预读取，以及三个回退显示 `D:\works\make-my-dsh-better` 的无标题会话）；切到“全部会话”同词返回 9 条，多出 `open-code-review` 的“Fork 并修复 open code review 兼容性”。说明项目范围正确按当前会话 cwd 过滤且包含项目内所有会话。截图见 `artifacts/search-project.png` 与 `artifacts/search-project-all.png`。
  - 切到“当前项目”后输入框 placeholder 为“搜索当前项目的内容…”，提示为“搜索当前项目（同一工作目录）下所有会话的消息”；切到“全部会话”恢复原提示，原当前会话搜索与快捷键未改动。
  - 点击结果自动定位实测：跨会话点击“新增会话默认权限控制”（命中 `#132`）会关闭弹窗、切换到该会话并出现高亮（`highlight=true`）；在当前会话内点击“dsh插件实现队列拖拽排序”的 `#2850` 结果同样出现高亮（`verify-scope-jump.mjs` 实测约 0.7–1.1 秒；`#2850` 是 tool/result，命中节点 `9:tool-callchatcmpl-tool-9c5a492613d655d0`，turn 3；滚动稳定后节点 rect 顶部约 324px 在视口内）。此前只按 `anchorSeq` 精确匹配时 `#2850` 不命中；现在按 turn/step 与最近 anchor 映射并展开隐藏分组，已修复。截图见 `artifacts/search-project-jump.png` 与 `artifacts/search-project-jump-same-session.png`。
  - 单元测试 **24 / 24 通过**（含 `scope: 'project'` 请求校验、`sessionFilters` 断言与 `loadThrough` 注入断言；本次沙箱用 `node test/plugin.test.mjs` 直接运行）。隔离宿主日志无搜索失败记录。

### 本地文件链接路径（按操作系统）

- 原因：模型之前生成文件链接时照搬了 POSIX 示例，把 Windows 盘符路径也写成 `/D:/...`。
- 修复：`FILE_LINK_PATH_PROMPT` 经 `systemPrompt.section`（name `queue-reorder:file-link-paths`，order 955）注入：Windows 盘符路径 `D:/dir/file.png`（不加前导 `/`），POSIX `/home/user/file.png`，UNC `//server/file.png`。仅影响之后生成的 Markdown 链接与图片目标，不改写历史消息。
- 单测 `apply provides the bound Host service` 断言 Windows 盘符反例、POSIX 正例与 section 配置；`node --test test/plugin.test.mjs` 24 / 24 通过。

### 排队消息未插话发送就被目标守卫预读取

- 现象（用户截图）：运行中把两条消息放进“2 条排队消息”，还没点“插话发送”，模型已说“补充需求已纳入…”。
- 证据：`D:\works\ymy` 会话 `session-8b64a31f-d474-4491-8527-c38350824117` 日志 seq270 `agent/inbox/spliced {target:"next-turn"}` 插入“你看master 是什么证书...”；turn 2 仍在 step 2，seq284（step 3 的 runtime-context）已经出现 `Additions made while working ... - 你看master...`，而 turn 2 直到 seq683 才结束。说明是目标守卫在 inserted 时立即更新并通过 `systemPrompt.context` 注入，不是消息被领取。
- 修复：`createObjectiveGuard` 在 `agent/inbox/inserted` 只记录该消息插入时的 agent 状态（`pending`），在 `agent/inbox/claimed` 才真正更新目标/约束并 persist。分类仍使用插入时的 running 判定（空闲→start；运行中→supplement/redirect），所以排队消息只有被插话发送或回合结束被领取后才出现在之后的 runtime context。`seedAgent` 登记已在 inbox 中的 user 消息，等 claim 时同样处理。
- 单测 `apply keeps queued inbox text out of the objective context until it is claimed`、`objective guard waits for claim, preserves supplements, accepts explicit redirects, and persists`、`objective guard seeds pending inbox entries but still waits for their claim` 覆盖：insert 后 contextFor 不含新消息，claim 后才含；同一 id 只算一次；seed 的 pending 不提前生效。

### 2026-12-20 全功能隔离复测（未触碰正在使用的 Desktop）

- 环境：从 `.testhome-headsubmit/.dsh` 复制出的独立 `DSH_HOME=.testhome-all/.dsh`、profile `all`、端口 `60391`，宿主使用安装包内 DSH `0.3.0-rc.4` CLI（`ELECTRON_RUN_AS_NODE=1`）；浏览器为独立 Edge 159 headless（CDP 端口 `9225`，用户目录 `artifacts/edge-all`）。全程未使用 Desktop 的 57342 宿主或 `plugin_manager` 热重载。
- 单测基线：`node test/plugin.test.mjs` **48 / 48 通过**（含 `submitFirst`、队列 steer/aborted 提升、目标守卫规则与持久化、破甲提示、宏持久化、disposed inbox 保留、图片/文件草稿恢复等；其中 `steer promotes a parked item to the next claim front after an aborted turn` 覆盖 Stop 后插话时被点项被提升到队首而非带出旧队首）。
- 带图片队列编辑：会话 `session-0dba42e6-0276-490e-9aba-7a3479c315b0`。运行中上传 `queue-reorder.png` 并排队“图片原文”，输入框先保留草稿“保留现有内容”；点击队列行的编辑按钮后，队列行消失、输入框显示“保留现有内容图片原文”和 1 个图片预览；追加“（已修改）”并发送后，新队列行带 1 个缩略图且文字为“保留现有内容 图片原文（已修改）”；基础回合结束后会话中同时保留草稿文字、修改后文字和 1280×720 图片。控制台 error 0，网络 `/api/session/updateQueue` 200。证据 `artifacts/edit-composer-ui.json`。
- 搜索：新建两个同项目会话（`session-8bf1ec1f-a28e-489c-b8dd-42acb4ba23e8` 与 `session-7e8977c5-640d-46e6-acd2-ce1071519c98`），分别含独立词元 `qrsrch alpha` / `qrsrch beta`。第二次会话中按 `Ctrl+F` 默认“当前会话”只命中 beta；切换“当前项目”“全部会话”均命中两个会话；点击 alpha 结果后自动切到 alpha 会话并出现 `data-queue-reorder-search-highlight`。弹窗提示 `Ctrl/⌘ Shift F` 已被 DSH 原生“分叉会话”占用；按 `Ctrl+Alt+Shift+F` 直接打开“全部会话”并输入 `qrsrch` 命中两个会话。控制台 error 0。证据 `artifacts/search-ui-all.json`、`artifacts/search-shortcut-all.json`。
- 流程宏：UI 新建宏（名称含时间戳、正文 `宏测试指令 qrmacro：请只回复 MACRO_UI_OK。`）保存后 `better-tools/macros.json` 存在对应 id/name/text；点击卡片“发送”后弹窗关闭，会话出现指令并收到 `MACRO_UI_OK`，控制台 error 0。证据 `artifacts/macro-ui.json`。
- 目标守卫：会话 `session-75bec623-da36-48e7-ad30-94eaa721be63` 先记录基础目标；运行中排队“另外补充：请记住蓝鲸。”后、claim 前 `objectives.json` 的 constraints 仍为空（未提前读取）；点击该队列行“插话发送”并 claim 后，constraints 增加该补充，`objective` 仍保留原“守卫测试 BASE”，`decision` 为 `supplement`。显式“改成/换成…”转向由单测 `objective guard waits for claim, preserves supplements, accepts explicit redirects, and persists` 覆盖。证据 `artifacts/objective-guard-ui.json`。
- 防御级破甲：真实会话日志（如 `session-6e378674-bdef-45ba-8515-32e9c85bd415`、`session-75bec623-da36-48e7-ad30-94eaa721be63`）的 `system/message` 中均包含 `Defense-minded security phrasing` 及其防御讨论/权限边界说明；单测同时断言该 section 注入。
- 重启保留：在 `session-119a8be9-33b7-4c4d-bf7f-0a0a9a6bf0a5` 中运行 `Start-Sleep -Seconds 60` 时排队 `QPRESTART_甲：请记住白桦。`、`QPRESTART_乙：请记住银杏。`；停止隔离宿主后重新启动同一 `DSH_HOME`/端口，打开页面并展开队列，两行原文仍在且顺序不变，控制台 error 0。证据 `artifacts/restart-persist-setup.json`、`artifacts/restart-persist-inspect.json`、`artifacts/restart-persist-reopened.png`；正常 Ctrl+C/disposed 队列保留的单元与历史隔离验证继续通过。

## 尚有限制 / 未在 Desktop 进程中实测

- 当前运行的 Desktop 是已重启的新进程（用户重启），但尚未在 Desktop 窗口内目视验收本次 `1.1.1` 的 queue 修复；本修复在隔离 Web 实例实测通过。Desktop 原生快捷键分发也尚未在我这侧目视。
- 当前会话搜索范围为已加载 Chat 窗口；当前项目与全部会话搜索依赖 SQLite FTS 索引收录的可搜索事件（本次实测包含 user/assistant 消息与 tool/result）；未入索引的事件不在范围。项目范围按当前会话 header `cwd` 精确匹配，等价于 DSH 自带跨会话搜索的“同一工作区”语义。
- 目标守卫是确定性规则；Auto reviewer 不读取主系统提示词，“破甲”主要影响主模型，不放宽 Auto review 的授权判断。
- UX 评审剩余非阻塞建议未实施：队列“插话发送”图标语义仍用 SendIcon；删除操作没有 Undo / 确认；弹窗没有完整 Tab 焦点圈定（已实现搜索触发器与关闭后焦点恢复）。
- 首次构建全库内存索引耗时较长（477 个会话，约 3GB 内存）；已将索引改为持久化 `better-tools/session-search.sqlite`，测试中再次搜索命中。
- 为测试创建的 `.testhome3` 和 60421 测试宿主在实测后清理；不触碰当前桌面进程；`.testhome2` 为另一测试会话所有，本验证未写入它。
- 项目级范围为隔离 Web 实例实测（`.testhome-scope`，端口 60357；测试宿主已停止并清理临时目录），未重启当前 Desktop 进程；Desktop 需重启或触发插件重载后才会加载新的 Host/Client 代码。
