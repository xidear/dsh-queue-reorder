# 连接失败时怎么查（MMDB Remote）

服务：`http://proxy.tangpande.cn:19393/`（仅 IPv6，纯 HTTP）。按顺序做，通常前两步就能看出问题。

## 1. 在连不上的机器上

```sh
# 域名有没有 AAAA（应该只有 AAAA，A 为空）
dig +short AAAA proxy.tangpande.cn
dig +short A proxy.tangpande.cn

# 到底卡在 DNS、路由还是 HTTP
curl -6 -v -m 10 http://proxy.tangpande.cn:19393/health
```

Windows：`Resolve-DnsName proxy.tangpande.cn -Type AAAA`、`Test-NetConnection proxy.tangpande.cn -Port 19393`。

## 2. 在能 SSH 上服务器的地方

```sh
ssh -6 xidear@proxy.tangpande.cn '
  export XDG_RUNTIME_DIR=/run/user/$(id -u)
  systemctl --user is-active mmdb-remote.service
  ss -ltnp | grep 19393
  curl -fsS http://127.0.0.1:19393/health; echo
  journalctl --user -u mmdb-remote -n 20 --no-pager
'
```

正常：`active`；`LISTEN ... *:19393 ... python3`；`{"status": "ok", "service": "mmdb-remote"}`。

## 3. 症状 → 原因 → 处理

| 现象 | 最可能的原因 | 处理 |
| --- | --- | --- |
| 浏览器 `ERR_NAME_NOT_RESOLVED` / `curl: (6) Could not resolve host` | 没有 IPv6，或 DNS 没拿到 AAAA | `dig +short AAAA proxy.tangpande.cn` 应为 `240e:33e:3d32:cd01:2221:4cff:fe94:b17`；换有 IPv6 的网络（手机蜂窝通常有） |
| `ERR_ADDRESS_UNREACHABLE` / `curl: (7) Failed to connect ... after 0 ms` | 这台机器只有 IPv4 | `dig +short A proxy.tangpande.cn` 为空是正常的；用 IPv6 网络，或看 client.md 第 6 节的转发/隧道办法 |
| 浏览器 SSL 错误 / `ERR_SSL_PROTOCOL_ERROR` | 用了 `https://` | 改回 `http://proxy.tangpande.cn:19393/`（Chrome 自动升级 HTTPS 时手动输入 http 并「继续访问」） |
| 服务端日志 `code 400, message Bad request syntax ('\x16\x03\x01 …')` | 同上：TLS 握手打到了 HTTP 端口 | 同上，用 http |
| `curl: (7) Failed to connect ... after 30 s` / 超时 | 防火墙没放 19393，或服务不在 | 第 2 步看 `ss` / `systemctl`；客户端换网络再试 |
| 页面 404 / `404 not found` | 路径拼错 | 只有 `/` `/index.html` `/app.apk` `/qr.svg` `/app-info.json` `/health` |
| 页面能开但手机扫不出二维码 | 屏幕反光 / 缩放 | 直接浏览器输入地址；或电脑打开 `/qr.svg` 放大；二维码内容就是服务地址 |
| 微信/QQ 里点下载没反应 | 内置浏览器限制 | 右上角「在系统浏览器打开」；或复制链接到 Chrome |
| 手机提示「解析包时出现问题」 | 下载被截断 | 重新下载；比对 `app-info.json` 的 `apkSize`=12707 与 `apkSha256`；Android 须 8.0+ |
| `adb install` 报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | 之前装过同包名的别的签名版本 | `adb uninstall cn.binnarui.mmdbremote` 后再装 |
| APK 打开是白屏 | WebView 里这条网络没有 IPv6 | 手机浏览器试同一个 URL；换网络 |
| 页面能看到，但没有「打开 DSH」按钮 | 部署时 DSH 网页地址留空了（可选项） | 回 DSH「设置 → DSH 增强 → 远程访问」填好 DSH 网页地址再点「一键部署 / 更新服务端」 |
| `systemctl --user` 报 `Failed to connect to bus` | 缺 `XDG_RUNTIME_DIR` | `export XDG_RUNTIME_DIR=/run/user/$(id -u)` |
| 改完端口连不上 | 还开着旧端口的 URL | 用新端口；重部署成功后面板会显示新的下载页地址与二维码 |
| 服务器重启后服务不在 | linger / enabled 被改 | `loginctl show-user xidear -p Linger` 应为 `Linger=yes`；`systemctl --user is-enabled mmdb-remote.service` 应为 `enabled` |
| 服务端日志 `[Errno 98] Address already in use` | 端口被占用 | 回 DSH 面板换「预期端口」重新部署，或查 `ss -ltnp | grep <port>` |
| 访问很慢/偶发断 | 个人级下载站，单进程 ThreadingHTTPServer | 正常，重试即可；不要当生产 CDN 用 |

## 4. 要贴给别人看的诊断信息

```sh
# 客户端
uname -a; (dig +short AAAA proxy.tangpande.cn; dig +short A proxy.tangpande.cn) 2>/dev/null
curl -6 -v -m 10 http://proxy.tangpande.cn:19393/health 2>&1 | tail -20

# 服务端（能 SSH 的话）
ssh -6 xidear@proxy.tangpande.cn '
  export XDG_RUNTIME_DIR=/run/user/$(id -u)
  systemctl --user status mmdb-remote.service --no-pager -l | head -20
  ss -ltnp | grep 19393
  journalctl --user -u mmdb-remote -n 50 --no-pager | tail -20
'
```

## 5. 运维动作

重启服务、看日志、改端口、重新部署都在 [server-admin.md](server-admin.md)。
