# 客户端连接（任何电脑 / 手机）

服务地址固定是：**<http://proxy.tangpande.cn:19393/>**

先确认三件事：

1. 这台机器有 IPv6 出口（`proxy.tangpande.cn` 只有 AAAA 记录）；
2. 19393/tcp 能出站；
3. 用 `http://`，不是 HTTPS。

## 1. 浏览器（macOS / Linux / Windows / 手机通用）

打开：

```text
http://proxy.tangpande.cn:19393/
```

页面内容：标题「DSH 增强 · 远程」、本服务器地址、二维码、「下载 Android APK」按钮、APK 的 SHA-256 与生成时间。页面本身就是下载入口，没有登录。

> 浏览器如果自动把 http 升级成 https（Chrome 的 HTTPS-First 之类），会连不上。手动在地址栏输入带 `http://` 的完整地址，或选「继续访问 http 网站」。

## 2. Android 手机

### 扫码

用系统相机 / 浏览器扫码（二维码内容就是 `http://proxy.tangpande.cn:19393/`）→ 打开同一个下载页 → 点「下载 Android APK」。

如果手机浏览器是微信 / QQ 等内置浏览器、下载被拦，右上角选「在系统浏览器打开」或复制链接到 Chrome / 系统浏览器。

### 安装

- 下载得到 `app.apk`（服务端响应头文件名 `dsh-better-remote.apk`）。
- 首次安装会要求允许「安装未知应用」——给浏览器（或文件管理器）这个权限。
- 装完桌面出现 **「DSH 增强远程」**：包名 `cn.binnarui.mmdbremote`，versionName `2.0.0`，versionCode `29969200`，minSdk 26（Android 8.0+），targetSdk 35，大小 12707 字节。
- 打开 APP：它内置 `START_URL = http://proxy.tangpande.cn:19393/`，直接加载下载页，**不用再填服务器**（没有输入表单）。
- APP 权限：`INTERNET`、`REQUEST_INSTALL_PACKAGES`（页面里再次点下载时用系统 DownloadManager），允许明文 HTTP（`usesCleartextTraffic=true`）。

### adb（USB 调试）

```sh
adb install -r app.apk
adb shell am start -n cn.binnarui.mmdbremote/.MainActivity
adb shell pm path cn.binnarui.mmdbremote     # /data/app/.../base.apk
```

覆盖安装报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE` 时先 `adb uninstall cn.binnarui.mmdbremote` 再装。

### 校验 APK

```sh
# macOS / Linux
shasum -a 256 app.apk           # 或 sha256sum app.apk
# 应为：
# c053b3caaae6a53e7e8e1f6ef2ae59e90d0af354fe918cbffe87b201c6e1934e
```

Windows PowerShell：

```powershell
Get-FileHash .\app.apk -Algorithm SHA256
```

签名证书（`apksigner verify --print-certs app.apk`）：`CN=MMDB Remote`，证书 SHA-256 `5c869e87bbee2386234f08fda5e3e6c3ed39a95ade1f2648ab73455dd490ac72`（调试证书，不是商店发布证书）。

## 3. 命令行（macOS / Linux）

```sh
BASE=http://proxy.tangpande.cn:19393
curl -fsS "$BASE/health"                 # {"status": "ok", "service": "mmdb-remote"}
curl -fsS "$BASE/app-info.json"
curl -fsS -o app.apk "$BASE/app.apk"
curl -fsS -o qr.svg "$BASE/qr.svg"
```

如果报 `Could not resolve host` 或连不上：`curl -6 -v -m 10 "$BASE/health"` 看卡在哪一步，再查 [troubleshooting.md](troubleshooting.md)。

## 4. Windows PowerShell

```powershell
$base = 'http://proxy.tangpande.cn:19393'
Invoke-RestMethod "$base/health"
Invoke-RestMethod "$base/app-info.json"
Invoke-WebRequest "$base/app.apk" -OutFile app.apk
(Get-FileHash .\app.apk -Algorithm SHA256).Hash
Test-NetConnection proxy.tangpande.cn -Port 19393
```

## 5. 端点清单

| 方法 + 路径 | 返回 | 说明 |
| --- | --- | --- |
| `GET /`（或 `/index.html`） | text/html; charset=utf-8（13193 B） | 下载页，内嵌 SVG 二维码 |
| `GET /app.apk` | application/vnd.android.package-archive（12707 B） | 附件名 `dsh-better-remote.apk` |
| `GET /qr.svg` | image/svg+xml（11727 B） | 下载页二维码（内容 = 服务地址） |
| `GET /app-info.json` | JSON | app、package、version、versionCode、serverUrl、dshUrl、apkSha256、apkSize、builtAt |
| `GET /health` | `{"status":"ok","service":"mmdb-remote"}` | 存活检查，无鉴权 |
| 其它路径 | `404 not found` | 只有上面 5 个路由 |

`HEAD` 同 `GET`（不返回 body）。响应头带 `Cache-Control: no-store`，`Server: MMDBRemote/1.0 Python/3.13.5`。

`app-info.json` 当前样例：

```json
{
  "app": "DSH 增强远程",
  "package": "cn.binnarui.mmdbremote",
  "version": "2.0.0",
  "versionCode": 29969200,
  "serverUrl": "http://proxy.tangpande.cn:19393/",
  "dshUrl": "",
  "apkSha256": "c053b3caaae6a53e7e8e1f6ef2ae59e90d0af354fe918cbffe87b201c6e1934e",
  "apkSize": 12707,
  "builtAt": "2026/12/25 06:40:56"
}
```

## 6. 只有 IPv4 的机器

`proxy.tangpande.cn` 没有 A 记录，`curl -4` / 只有 IPv4 的网络到不了。可选：

- 换一个 IPv6 网络（手机蜂窝网络通常有）；先用 `curl -6 -m 5 http://proxy.tangpande.cn:19393/health` 或浏览器打开页面确认。
- 在双栈机器上做转发，例如：
  ```sh
  socat TCP4-LISTEN:19393,fork TCP6:proxy.tangpande.cn:19393
  # 然后在这台 IPv4 机器打开 http://127.0.0.1:19393/
  ```
- 在双栈机器上建 SSH 隧道给本机（本机仍要能 SSH 到 proxy；如果本机连不上 SSH，就用上一台双栈机转发）：
  ```sh
  ssh -N -L 127.0.0.1:19393:127.0.0.1:19393 xidear@proxy.tangpande.cn
  # 然后 http://127.0.0.1:19393/
  ```
- 在别的能连的机器下载好的 `app.apk`，拷过来安装（APK 里的地址仍是 proxy 的，页面还是需要 IPv6）。

## 7. HTTPS？

服务端只讲 HTTP：`https://proxy.tangpande.cn:19393/` 会得到 SSL 错误，服务端日志里是 `Bad request syntax ('\x16\x03\x01 …')`。想上 HTTPS 需要自己在前面加反代（见 server-admin.md），当前没有。

## 8. 这不是什么

- 不是 SSH / VPN 隧道，不会给你 DSH 的会话或文件访问权。
- 不是旧的 **DSH Remote 多主机**（那套已在 2026-12-25 清理）。
- 它只是 **下载页 + 内置地址的 Android WebView APK**。页面和 APK 都是公开可读的：不要放敏感内容靠它保密。
