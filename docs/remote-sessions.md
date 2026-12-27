# MMDB Remote 多机互联（远程会话）

`dsh-queue-reorder` 自带一个中心点。多台 DSH 连上同一个中心点后，在左侧主导航的 **远程会话** 里打开其他已更新主机上的会话，右侧嵌入的是那台主机自己的完整原生 DSH Web 界面：模型选择、推理强度、停止生成、审批、附件、队列、统计、环境面板以及那台主机安装的插件都可用，并由原生 WebSocket 实时更新。旧版主机仍回退到精简对话页。

## 连接资料

- 中心地址、中心口令只保存在本机 `$DSH_HOME/better-tools/remote-center.json` 和各机的设置里，**不写进仓库**。
- 入口：设置 → DSH 增强 → 远程访问 → 多机互联。
- 每台机器点「加入中心点」后会得到一个 hostId；中心 `/api/hosts` 显示在线状态。
- 本机名称默认取 hostname。

## 界面（1.11.0）

- 左侧主导航有 **远程会话** 图标（地球），不藏在设置弹窗里。
- 左边按「主机 → 工作区 → 会话」分组：主机名、在线状态、会话数；工作区显示目录名 + 完整路径 + 会话数。
- 主机和工作区都可折叠；首次进入默认全部折叠，折叠/展开状态记在 localStorage；搜索时自动展开有匹配的主机和工作区。
- 搜索框旁有「折叠全部主机 / 展开全部主机」。
- 每个工作区最多显示最近 60 条并提示还有多少条。
- 点本机会话 → 用 DSH 原生会话页打开；点其他已更新主机的会话 → 右侧嵌入该主机的完整原生 DSH Web 界面。模型、推理强度、停止、审批、附件、队列、统计和该主机的全部插件都由原生界面提供；当前会话的更新由原生 WebSocket 实时推送，不再靠外层页面整包刷新。
- 旧版主机（`/api/hosts` 没有 `webTunnel: true`）还会落到精简对话回退：用户/助手文本、工具调用折叠、加载更早、发送纯文本和停止。
- 会话标题读 DSH list 行的 `projections.values.title`；旧版主机没回传标题时给出提示，并在未命名会话旁显示 `#sessionId 前 8 位` 与更新时间。
- **已归档会话默认隐藏**（和 DSH 原生侧栏一致）：`sessions.list` 会给归档会话打 `archived: true`（host 从 `workspaceRegistry.archivedSessionIds` 读取）；Mnemon 的 `Mnemon · Idle review` 自动审查会话本来就是已归档的，所以不会再刷满列表。主机展开后提示「已隐藏 N 条已归档会话」；在搜索框输入关键字时才连同已归档会话一起搜索显示。
- 设置里的「DSH 增强 → 远程访问」只保留连接配置、主机状态和「打开远程会话」按钮。

## 缓存、原生界面与实时更新

- 外层主机和会话目录继续用内存缓存：主机列表 5 秒轮询，会话列表按 hostId 缓存 15 秒，过期后后台刷新；它们只服务于左侧目录。
- 原生远程界面加载中心的 `/remote-ui/<hostId>/`；选会话时 `/remote-ui-open/<hostId>?session=...` 先把 `dsh.sessions.current` 写入该中心的 localStorage，再跳进原生界面。这个预置页没有令牌或敏感数据。
- 外层「刷新全部」只刷新主机/会话目录，不重载已经打开的原生 iframe；`webTunnel` 曾在本次页面会话中为 true 的主机，短暂断线重连时也不会把 iframe 切回旧 transcript。iframe 只在切换到另一个会话/主机时重新加载。
- 中心对原生界面只做**原始字节隧道**：重建请求头（Host/Origin 改成本机回环来源，Cookie 由主机侧提供）后原样转发请求和响应字节。gzip、chunked、流式响应和 `/api/remote.mux` WebSocket 都保持端到端，原生 DSH 的实时更新和停止生成因此直接可用。
- 旧版 transcript 回退仍保留原有 15 秒 TTL、5 秒轮询、`刷新对话`/`刷新全部` 和旧缓存逻辑；新版原生界面不使用它。
- 缓存只在当前客户端进程内存里，不写 localStorage，不跨设备共享。

## 实现

- `remote-assets/server.py`：原中心 API 之外新增 `/api/ui-tunnel` 主机 WebSocket 通道、`/remote-ui/<hostId>/...` 原始 HTTP/WebSocket 隧道和 `/remote-ui-open/<hostId>` 选会话预置页；`/api/hosts` 增加 `webTunnel` 能力标记。
- `remote-web-tunnel.js`：Host 侧发现 `webServer.getOrigin()`，通过 DSH 的 `webserver/entry-url` 事件取得本次进程的登录入口并换热成回环 Cookie；向中心建立隧道，用自己的本地 Tcp/TLS 连接把每个浏览器流接到本机 DSH Web server，断线自动重连。
- `remote-center.js`：在原心跳/命令逻辑旁启动和停止 Web UI 隧道。中心每 15 秒发 WebSocket Ping 和应用层 ping；45 秒没有收到任何帧就判为半开连接并断开，主机侧 45 秒没收到服务端消息也会重建连接。
- `index.js`：把本机 DSH Web 信息注入 `createRemoteCenterMember`。
- `client.js`：`RemoteSessionsPage` 注册到 `main` 的 `mmdb-remote-sessions` key 与 `sidebar.panellist` 图标；`host.webTunnel === true` 时右侧渲染原生 iframe，否则保留精简 transcript 回退。

## 安全边界

- 中心口令只在 `/api/join` 校验；hostId 是后续调用凭证，传输为明文 HTTP；中心 API 不鉴权。
- 本机 DSH 的启动 token 由 Host 自己兑换成回环 Cookie，只保存在本机内存并随隧道 hello 发给中心；中心只存在内存，不写中心状态文件或日志，也不放进 `/api/hosts`。
- 所有会话内容、请求和 WebSocket 字节仍经中心明文转发；只把中心放在可信网络/个人机器上。
- 仓库里不得写真实中心口令、SSH 私钥或 token；`npm run secrets:check` 会扫描。

## 验证

- `node test/plugin.test.mjs`：73 pass（含标题、归档、本机启动入口/回环 Cookie、隧道 hello 与中心原始 HTTP 隧道集成断言）。
- 2026-12-27 隔离真实 DSH（`0.3.0-rc.5`）：本地中心 + 两台隔离 DSH。远程会话页右侧成功加载原生界面，并选中了目标会话；模型选择菜单打开后有 10 个可选模型，插件按钮/流程宏弹窗存在，原生发送后 `停止生成` 可用并可成功停止；点击外层「刷新全部」以及随后 47 秒空闲等待期间 iframe 的 window 标记始终不变（没有整页重载，ping/心跳保持连接）；`/remote-ui/<hostId>/api/remote.mux` WebSocket 有实时帧，浏览器控制台错误 0。
- 2026-12-27 隔离 jsdom 冒烟：默认折叠、主机/工作区折叠、搜索展开、未命名会话提示、列表缓存复用、旧版 transcript 缓存/刷新、归档会话隐藏规则保持。
- 1.11.0 在独立 worktree 开发并验证；未用本机运行实例测试，也未更新或重启它。