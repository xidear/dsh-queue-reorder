# MMDB Remote 连接手册（给其他机器）

这份手册讲的是：**别的电脑 / 手机 / 另一套 DSH 怎么连上这台已经部署好的服务端**——也就是 make my dsh better 的「MMDB Remote」下载服务。

## 服务地址

**<http://proxy.tangpande.cn:19393/>**

> 必须用 `http://`，**不是 `https://`**。这个服务只讲 HTTP；拿 HTTPS 去连，浏览器会报 SSL 错误，服务端日志里是 `Bad request syntax ('\x16\x03\x01…')`。

这是**下载页 + APK**，不是 SSH 隧道，也不是旧的 DSH Remote 多主机。它做三件事：

1. 打开网页 → 看到二维码和「下载 Android APK」按钮；
2. 手机扫码 → 打开同一个页面 → 下载 APK；
3. APK 内置 `http://proxy.tangpande.cn:19393/`，装完打开就是这张页面，不用再填服务器。

## 30 秒版

| 你在哪 | 做什么 |
| --- | --- |
| 电脑浏览器 | 打开 <http://proxy.tangpande.cn:19393/>，点「下载 Android APK」 |
| 手机 | 相机 / 浏览器扫页面上的二维码 → 打开同一页面 → 下载并安装 APK |
| 命令行 | `curl -fsS http://proxy.tangpande.cn:19393/health` |
| Android 终端 | `adb install -r app.apk`，再开「DSH 增强远程」应用 |

## 连不上？先看三个前提

1. **这台机器要有 IPv6。** `proxy.tangpande.cn` 只有 AAAA 记录（`240e:33e:3d32:cd01:2221:4cff:fe94:b17`），没有 A 记录；`curl -4` 必然失败。
2. **19393/tcp 能出站。**
3. **URL 用 `http://`**（不是 https）。

一键自检：`sh check-connect.sh`（macOS / Linux；Windows 见 client.md）。

## 文档

- [client.md](client.md) —— 按设备的连接方法、全部端点、下载与校验
- [troubleshooting.md](troubleshooting.md) —— 连不上时逐项排查
- [server-admin.md](server-admin.md) —— 服务端 SSH 运维、日志、改端口、重部署
- [check-connect.sh](check-connect.sh) —— 在要连接的机器上跑的自检脚本

## 这台服务器上是什么（2026-12-25 实测）

| 项 | 值 |
| --- | --- |
| 域名 / DNS | proxy.tangpande.cn，只有 AAAA（无 A） |
| 端口 | 19393 TCP（HTTP） |
| 主机 | proxy · Debian 13 (trixie) · SSH 用户 `xidear` · LAN IPv4 192.168.1.2（不对外） |
| 服务 | `systemd --user` 的 `mmdb-remote.service`（enabled + active；Linger=yes） |
| 监听 | Python 3 标准库 ThreadingHTTPServer，`*:19393`（IPv6 双栈） |
| 服务端文件 | `~/.local/share/mmdb-remote/` 下的 `server.py` `index.html` `qr.svg` `app.apk` `app-info.json` |
| APK | `cn.binnarui.mmdbremote` · versionName 2.0.0 · versionCode 29969200 · minSdk 26 / targetSdk 35 · 12707 字节 |
| APK SHA-256 | `c053b3caaae6a53e7e8e1f6ef2ae59e90d0af354fe918cbffe87b201c6e1934e` |
| APK 证书 | `CN=MMDB Remote`，证书 SHA-256 `5c869e87bbee2386234f08fda5e3e6c3ed39a95ade1f2648ab73455dd490ac72`（调试签名） |
| APK 内置地址 | `START_URL=http://proxy.tangpande.cn:19393/` |

## 安全提示

- 这个服务**没有登录**，知道 URL 的人都能看页面、下载 APK。别把它当私密入口。
- 全程明文 HTTP，别在上面传敏感数据。
- SSH 是另一条路：只有 `xidear` 的 SSH 凭据能登服务器（见 server-admin.md）。
