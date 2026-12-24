# 服务端运维（proxy.tangpande.cn:19393）

MMDB Remote 下载站跑在 **proxy** 上，用户 `xidear`，用户级 systemd。它是 make my dsh better 的「设置 → DSH 增强 → 远程访问 → 一键部署 / 更新服务端」部署出来的。

## 1. SSH

```sh
ssh xidear@proxy.tangpande.cn          # 域名只有 AAAA，走 IPv6
ssh -6 xidear@240e:33e:3d32:cd01:2221:4cff:fe94:b17
```

- 端口 22，账号 `xidear`（不是 root）；需要 `~/.ssh/id_ed25519` 或有权限的 ssh-agent。DSH 一键部署用的就是这个账号 + 私钥（路径缺省 `~/.ssh/id_ed25519`）。
- 主机 `proxy` · Debian 13 (trixie) · `python3` 3.13.5（`/usr/bin/python3`）· LAN IPv4 `192.168.1.2`（不对外，公网只有 IPv6）。
- 只有 IPv4 的机器连 SSH 也一样连不上；见 client.md 第 6 节。

## 2. 服务

单元文件：`~/.config/systemd/user/mmdb-remote.service`

```ini
[Unit]
Description=MMDB Remote download site (make-my-dsh-better)
After=network-online.target

[Service]
Type=simple
WorkingDirectory=%h/.local/share/mmdb-remote
ExecStart=/usr/bin/python3 %h/.local/share/mmdb-remote/server.py --root %h/.local/share/mmdb-remote --port 19393
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target
```

常用命令（`/run/user/<uid>` 是 `systemctl --user` 必须的）：

```sh
export XDG_RUNTIME_DIR=/run/user/$(id -u)

systemctl --user is-enabled mmdb-remote.service    # enabled
systemctl --user is-active  mmdb-remote.service    # active
systemctl --user status    mmdb-remote.service --no-pager -l | head -30
systemctl --user restart   mmdb-remote.service
systemctl --user stop      mmdb-remote.service
journalctl --user -u mmdb-remote -n 50 --no-pager   # 最近日志（每个 HTTP 请求一行）
journalctl --user -u mmdb-remote -f                  # 实时
ss -ltnp | grep 19393                              # LISTEN *:19393 python3
curl -fsS http://127.0.0.1:19393/health
```

- 监听：`*:19393`（IPv6 双栈，`IPV6_V6ONLY=0`；IPv6 绑定失败会退回 `0.0.0.0`）。
- 自启：`systemctl --user is-enabled` = enabled，`loginctl show-user xidear -p Linger` = `Linger=yes`（不然退出登录后用户服务会停）。
- 进程挂掉会自动重启（`Restart=on-failure`）。

## 3. 文件

```text
~/.local/share/mmdb-remote/
├── server.py        # Python 3 标准库 ThreadingHTTPServer，无第三方依赖
├── index.html       # 下载页（内嵌二维码 SVG + 下载按钮 + SHA/时间）
├── qr.svg           # 下载页二维码（内容 = 服务地址）
├── app.apk          # APK（12707 B，内置 START_URL = http://proxy.tangpande.cn:19393/）
├── app-info.json    # app / package / version / versionCode / serverUrl / apkSha256 / apkSize / builtAt
└── ._*              # macOS 打包时带上的 AppleDouble，可忽略（不是路由）
```

单元文件 `~/.config/systemd/user/mmdb-remote.service` 指向 `server.py`（`--root ~/.local/share/mmdb-remote --port 19393`）。
**状态/配置**不在服务器上：在发起部署那台 DSH 的 `$DSH_HOME/better-tools/remote-deployment.json`（desktop 是 `~/.dsh/better-tools/`，company 是 `~/Projects/deepseek_harness/runtime/harness/dsh-home/better-tools/`）。里面存 config + 最近一次的 url/qrSvg/apkSha256/apkSize/reachable/log。

## 4. 路由（server.py）

| 路径 | 内容 |
| --- | --- |
| `/` `/index.html` | index.html（text/html） |
| `/app.apk` | app.apk（attachment; filename="dsh-better-remote.apk"） |
| `/qr.svg` | qr.svg（image/svg+xml） |
| `/app-info.json` | app-info.json |
| `/health` | `{"status": "ok", "service": "mmdb-remote"}` |
| 其它 | 404 text/plain |

GET / HEAD。响应 `Cache-Control: no-store`。没有登录、没有目录列表。

## 5. 重新部署 / 改端口

推荐走 DSH 面板（本机）：
**设置 → DSH 增强 → 远程访问** → 改字段（域名 / 预期端口 / SSH 账号 / SSH 端口 / SSH 证书路径 / 可选 SSH 主机）→ **一键部署 / 更新服务端**。

它会：
1. 在发起部署的机器上用 Android SDK 重新生成 APK（内置新的 `http://<域名>:<端口>/`）；
2. 重新生成 index.html / qr.svg / app-info.json；
3. tar 经 SSH 解到 `~/.local/share/mmdb-remote/`（覆盖）；
4. 写 `~/.config/systemd/user/mmdb-remote.service`（新端口）→ `daemon-reload` → `enable` → `restart`；
5. 服务器上 `curl 127.0.0.1:<端口>/health`，再从本机 `curl http://<域名>:<端口>/health` 复核。

前置条件：发起部署的机器有 `ssh` `tar` `curl` + `javac`(JDK) + Android SDK（`ANDROID_HOME`，或 `/opt/homebrew/share/android-commandlinetools` / `~/Library/Android/sdk`）；目标是 `xidear` 能免密 SSH 登录。

只改端口不改别的：把「预期端口」改掉再点「一键部署 / 更新服务端」，成功后用新端口和新的二维码。**旧端口的 URL 会失效**（unit 里的 ExecStart 也变成新端口）。改完记得让客户端用新地址。

纯手工改端口（不推荐，正常请用面板）：

```sh
export XDG_RUNTIME_DIR=/run/user/$(id -u)
systemctl --user edit mmdb-remote.service   # 改 ExecStart 的 --port
systemctl --user daemon-reload && systemctl --user restart mmdb-remote.service
```

## 6. HTTPS（可选，目前没建）

服务端只讲 HTTP；`https://proxy.tangpande.cn:19393/` 会得到 SSL 错误（日志：`Bad request syntax ('\x16\x03\x01 …')`）。

服务器上仍有旧 remote 留下的材料（未使用）：
- `~/bin/proxy.tangpande.cn.fullchain.cer` 与 `~/bin/proxy.tangpande.cn.key`（CN=proxy.tangpande.cn，到期 2027-03-06）
- `/usr/sbin/nginx` 1.26.3（当前没有进程用 19393 代理）

想做 HTTPS 的话，把 nginx 反代到 `127.0.0.1:19393`，把 443/19393 的 TLS 交给 nginx（注意证书要与域名匹配、acme 续期）。做完以后 **APK 里的 START_URL 也要跟着改成 https**（在 DSH 面板重部署一次）。当前 APK 内是 `http://`。

## 7. 安全 / 已知限制

- **无鉴权、明文 HTTP**：知道 URL 就能看页、下载 APK。别放秘密。
- APK 是调试签名（`CN=MMDB Remote`，keystore `remote-assets/mmdb-remote-keystore.p12`，口令 `mmdbremote`），不是应用商店发布证书。
- 同一时间只跑一个实例（端口独占）。
- 用了 `ThreadingHTTPServer`，可并发但不是生产级服务器；个人/小范围使用足够。
- 这个服务就是**下载页 + APK**，不是 DSH 的 Remote 会话隧道。

## 8. 排障入口

- 症状表：[troubleshooting.md](troubleshooting.md)
- 客户端连接：[client.md](client.md)
- 一键自检（在客户端机器）：`sh check-connect.sh`
