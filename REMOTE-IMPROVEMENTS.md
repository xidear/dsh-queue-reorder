> 2026-12-25：旧 ds-harness-remote（Desktop profile 插件、状态、proxy-cf 上的旧 server/gateway）已清理；新 MMDB Remote 一键部署见 README 第 13 节。

# Remote 模式的改进空间

2026-12-24 调研，同日实现首版。DSH Desktop `0.3.0-rc.5`，上游 `ds-harness-remote` `0.6.12`（当时 npm 最新版）已 fork 到 `0.6.13` 基线，改动在本地 `~/projects/ds-harness-remote` 的 `feature/multi-remote-fast` 分支。

## 已实现首版（2026-12-24）

- fork 新增 `packages/plugin/src/remote-enhancements.ts`：默认开启、可关的浏览器偏好，及精简历史/会话预加载执行器。
- fork 新增控制端点 `history.configure`（转调上游 `remote.history.configure`）和 `devices.prewarm`（用 `withToolRemote` 提前连接其他主机，不换当前目标）。
- fork 在侧栏底部新增本机 + 最多 N 台在线远程主机的标签条（rc.5 实际渲染的是侧栏 `RemoteWorkspaceAction`，旧版 header 也同步适配）；当前 DSH 变体仍是**同时显示多台主机、同时只有一个活跃目标**，切换仍走原 `mode.set` 的整页重载。真正多路并行会话需要拆 DSH 的单一 gateway，留作后续。
- `make-my-dsh-better` 的通用设置新增“Remote 多主机与加速”图形卡：总开关、多主机数量、预加载会话数、精简历史、过滤成功工具输出、预连接刷新间隔，全部有默认值，可一键恢复默认。
- 验证：fork 的 `check`、`build` 通过；完整插件测试 148 个文件通过（1884 passed / 5 skipped，含 4 个新增 Remote 增强用例与 2 个新控制端点用例）；`make-my-dsh-better` 的 55 项 Node 测试通过。
- 隔离端到端：用全新 `DSH_HOME` 启动 rc.5 web profile，只链接 fork 与 make-my-dsh-better。真实页面默认渲染 `Local` + `DESKTOP-LCNHGGG` 标签条，点击后成功切到远程并正确高亮；POST `history.configure` 返回 `{applied:true}`，POST `devices.prewarm` 返回 `{ok:true}`。设置卡真实点击验证了默认开启、总开关关闭后子项禁用、刷新仍持久化、恢复默认值为 3 台/2 会话/30 秒。
- 桌面 profile 已把 `ds-harness-remote` 从 0.6.12 切到本地 fork 的 0.6.13（有备份）；现有 DSH 未重启，所以主窗口要在下次重开 DSH 后才加载新 Host 端控制端点。Windows 主机仍是 0.6.12，已验证兼容。

## 结论

两个痛点都是真的，而且都不是现成设置项：

1. **本地/远程互斥是结构限制**：Remote 把整套 Harness 前台的唯一目标换成了某一个远端。`dist/client.js` 的 `switchMode()` 在 `mode.set` 后直接 `page.location.reload()`；`dist/index.js` 的 `ClientModeRuntime.setMode()` 平时只有一个 `connected`，切回本地先 `leaveRemote()`。因此目前是在两个全局目标之间切换，不是两套目标并排。
2. **没有预加载，历史加载也不能并行**：DSH 会话 store 的共享库 `dsh-api-session-controller/lib/types/client/sessions/session.js` 里，`Session.open()` 是一个会话一份 `openPromise`；`loadOlder()` 也只有一个 `olderRequest`。核心包里没有会话历史 `prefetch`。选中会话才 `doOpen()`，没有悬停、邻接会话或后台预热。

不过“载入历史”并不是“载入整个会话”：同文件第 20-21 行的常量是 `PAGE_MESSAGES = 50`、`HISTORY_PAGE_OPTIONS = { maxMessages: 500, turnWindow: { minMessages: 50, minTurns: 2 } }`；`doOpen()` 只取尾部窗口，之后才按需 `loadOlder()`。问题在于 `陵园通知和推广` 虽只有 4 轮，却有 341 步、约 3,800 条事件，尾部窗口本身也能被一个巨型 turn 塞满。

## 实测数字（2026-12-24 晚，Mac → Windows `DESKTOP-LCNHGGG`）

| 调用 | 耗时 |
| --- | ---: |
| `remote_list_hosts` | 0.58 s |
| `remote_list_workspaces` | 0.41 s（10 个工作区） |
| `remote_read_session(maxMessages: 1)` 小会话 | 6.5 s |
| 同上，大/中会话 | 6.5–9.5 s |
| 同一会话重复读 | 7.7 s（这条 remote 工具路径未显示热缓存） |
| 3 个会话并发读取总计 | 16.6 s（串行约 22 s；有并发能力但不是线性扩展） |

所以当前体验的瓶颈不是列表接口，也不是“没多开线程”这句字面意思，而是：选中会话后的首个历史窗口要等；每个会话一个首次请求；没有在用户点击前开始；并发收益被共享读取/传输路径吃掉一部分。

## 已有但桌面端没接的旁路

`ds-harness-remote` host 已有 `remote.history.configure` RPC 和 `compactHistory()`：支持 `{ compact: true }` 和 `{ compact: true, filterTools: true }`；预算 128 KiB，长字段默认截到 512 字符，并裁剪成功的普通工具输出。0.6.12 的桌面 `client.js` 没看到调用（搜索只命中 host 侧定义），`compactHistoryEnabled` 默认 false；上游 PR #1109 提到“Host 和移动端”协商。

这个方向只减少传输和渲染量，**不能消除 host 读取原历史的耗时**；应和更小的首屏窗口配合，先做原型验证再开开关。

## 如果吸收入 make-my-dsh-better

优先级建议：

- **P0，小而可验证：远端会话预热。** 在 Remote 的会话列表上，对 hover/即将点击的 1 个会话提前调用 `ctx.sessions.binding(sessionId).session.open()`；DSH 的 `open()` 幂等，点击时会复用在途 promise。必须限制并发和保留数量（避免远端事件流和内存常驻），并且只在 remote 模式或目标变更时启用。
- **P1：接上精简历史开关。** 连接成功后调用上游已有 `remote.history.configure`；先量首屏时间和内存，以及展开详情是否还按预期工作。这是上游已有代码，不是另写一套。
- **P2，大工程：按窗口/按会话保存目标。** 要做“左边本地、右边远端”或“同一窗口同开”，要把全局单个 `connected` 拆成多个 target，并让 `workspaces`/`sessions`/`connection` 的注入按窗口或手柄选择；`switchMode` 的整页 reload 也不能保留两套状态。只改 make-my-dsh-better 的 UI 层做不干净，优先给上游（或 fork remote 插件时）改。

结论：**不要整包抄 Remote，先吸收它缺的两件事：会话预热 + 精简历史；双目标等待上游做 per-window 或 per-session 多目标。**

### 复现入口

- `ds-harness-remote` 的 `dist/client.js`（`switchMode`）、`dist/index.js`（`ClientModeRuntime.setMode`、`remote.history.configure`）。
- 安装的 DSH `app.asar/dsh/node_modules/@deepseek-ai/dsh-api-session-controller/lib/types/client/sessions/session.js`（第 20-21、318、332、677 行附近）。
- 实测用的 Remote 工具：`remote_list_hosts`、`remote_list_workspaces`、`remote_read_session`。

### 许可与借鉴方式（2026-12-24 核对）

- `liguobao/ds-harness-remote` 是公开仓库；npm `ds-harness-remote@0.6.12` 的 `package.json` 标注 `license: MIT`，其 `LICENSE` 为 MIT，Copyright (c) 2026 DSH Remote contributors。GitHub 仓库的 license 字段同样是 MIT。
- 可以学习并在我们自己的 MIT 仓库里改写、复用；若复制了代码或大段实现，要保留 MIT 版权和许可声明，并在 `THIRD_PARTY_NOTICES.md` 注明来源仓库、版本/提交和 MIT。只借鉴思路也建议注明灵感来源。MIT 不提供商标授权，别把对方名字当自己的产品名。
- 包内的 `LICENSE-hostc` 是单独的 Apache-2.0（取自 `akazwz/hostc`，用于 `packages/plugin/src/hostc` 的 host-control tunnel 协议）；只有复制那个组件时才需要同时保留它。我们建议的“会话预热 / 精简历史”是另一部分，不涉及 hostc。
