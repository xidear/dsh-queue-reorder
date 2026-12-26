# MMDB Remote 多机互联（远程会话）

`dsh-queue-reorder` 自带一个中心点，多台 DSH 连上同一个中心点后，可以在左侧主导航的 **远程会话** 里看彼此的会话、读对话、发消息、停止当前回合。

## 连接资料

- 中心地址、中心口令只保存在本机 `$DSH_HOME/better-tools/remote-center.json` 和各机的设置里，**不写进仓库**。
- 入口：设置 → DSH 增强 → 远程访问 → 多机互联。
- 每台机器点「加入中心点」后会得到一个 hostId；中心 `/api/hosts` 显示在线状态。
- 本机名称默认取 hostname。

## 界面（1.10.4）

- 左侧主导航有 **远程会话** 图标（地球），不藏在设置弹窗里。
- 左边按「主机 → 工作区 → 会话」分组：主机名、在线状态、会话数；工作区显示目录名 + 完整路径 + 会话数。
- 主机和工作区都可折叠；首次进入默认全部折叠，折叠/展开状态记在 localStorage；搜索时自动展开有匹配的主机和工作区。
- 搜索框旁有「折叠全部主机 / 展开全部主机」。
- 每个工作区最多显示最近 60 条并提示还有多少条。
- 点本机会话 → 用 DSH 原生会话页打开；点其他 DSH 的会话 → 右边显示对话（用户/助手文本、工具调用与结果可折叠、加载更早、刷新对话）、底部输入框发消息、运行中可停止。
- 会话标题读 DSH list 行的 `projections.values.title`；旧版主机没回传标题时给出提示，并在未命名会话旁显示 `#sessionId 前 8 位` 与更新时间。
- **已归档会话默认隐藏**（和 DSH 原生侧栏一致）：`sessions.list` 会给归档会话打 `archived: true`（host 从 `workspaceRegistry.archivedSessionIds` 读取）；Mnemon 的 `Mnemon · Idle review` 自动审查会话本来就是已归档的，所以不会再刷满列表。主机展开后提示「已隐藏 N 条已归档会话」；在搜索框输入关键字时才连同已归档会话一起搜索显示。
- 设置里的「DSH 增强 → 远程访问」只保留连接配置、主机状态和「打开远程会话」按钮。

## 缓存

- 会话列表按 hostId 做内存缓存，TTL 15 秒；会话正文按 hostId+sessionId 做内存缓存，TTL 15 秒，最多 40 个会话（淘汰最旧）。
- 重进页面或切回已看过的会话时直接用缓存；过期时先显示旧数据，后台重新读取（stale-while-revalidate），不出现整页 loading 闪屏。
- 主机列表每 5 秒轮询；会话列表过期会在下一轮自动刷新；当前会话正文过期由 5 秒定时器触发后台刷新。右上角显示「更新于 HH:MM」。
- 「刷新全部」「刷新对话」强制读取；发送/停止后立即失效相关缓存并强制刷新；请求序号防止旧响应覆盖新选择。
- 缓存只在当前客户端进程内存里，不写 localStorage，不跨设备共享。

## 实现

- `remote-assets/server.py`：中心点 API（join/heartbeat/command/result/hosts），放行 `session.history`；命令结果 10 分钟过期。
- `remote-center.js`：host 侧成员，心跳并执行命令：`sessions.list`（读 `projections.values.title` 并给归档会话标 `archived`）、`session.history`（`ctx.sessionController.events`，只回传精简只读 transcript）、`session.prompt`、`session.cancel`。
- `index.js`：Typert 方法 `remoteCenterListSessions`、`remoteCenterReadSession`、`remoteCenterSendPrompt`、`remoteCenterCancelSession`。
- `typert.host.js` 与 client `REMOTE_CONTRIBUTION` 两边都登记 `remoteCenterReadSession`。
- `client.js`：`RemoteSessionsPage` 注册到 `main` 的 `mmdb-remote-sessions` key 与 `sidebar.panellist` 图标（order 15）；设置里 `RemoteCenterControl` 只做连接配置。

## 安全边界

- 中心口令只在 `/api/join` 校验；hostId 是后续调用凭证，传输为明文 HTTP；中心 API 不鉴权。
- 会话正文和工具输出也会经中心转发；只把中心放在可信网络/个人机器上。
- 仓库里不得写真实中心口令、SSH 私钥或 token；`npm run secrets:check` 会扫描。

## 验证

- `node test/plugin.test.mjs`：70 pass（含归档会话标记断言）。
- 2026-12-27 隔离 jsdom 冒烟：默认折叠、主机/工作区折叠、搜索展开、未命名会话提示、列表缓存复用、正文缓存复用、手动强制刷新、TTL 自动刷新均通过。
- 2026-12-27 隔离 jsdom 冒烟：归档的 Mnemon 审查会话默认不渲染、显示「已隐藏 N 条已归档会话」、主机计数只算可见会话、搜索 Mnemon 时才显示。
- 实机核对：mac 132 条会话中 90 条归档（其中 82 条 Mnemon 标题）均被标记；Windows 960 条中 326 条 `Mnemon · Idle review`（163 条 `mnemon-review-v1-*` + 163 条 `mnemon-review-owner-v1-*`）。
- 1.10.0 起本机 Desktop DSH 通过 Plugin Manager 热重载，PID 未变。
