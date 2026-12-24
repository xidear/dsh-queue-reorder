import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import qrcode from './remote-assets/qrcode.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ASSETS = path.join(HERE, 'remote-assets')
export const REMOTE_APP_VERSION = '2.0.0'
export const REMOTE_APP_PACKAGE = 'cn.binnarui.mmdbremote'
const DEFAULT_PORT = 19393
const CONFIG_KEYS = new Set(['domain', 'port', 'sshHost', 'sshUser', 'sshPort', 'sshKeyPath', 'dshUrl'])
const LOG_LIMIT = 80

export function remoteDeploymentDefaults() {
  return { domain: '', port: DEFAULT_PORT, sshHost: '', sshUser: '', sshPort: 22, sshKeyPath: '', dshUrl: '' }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hostOk(value) {
  return /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(value)
}

export function normalizeRemoteDeploymentConfig(value) {
  const input = value === undefined ? {} : value
  if (!isRecord(input)) throw new TypeError('queueReorder: remote deployment config must be an object')
  for (const key of Object.keys(input)) {
    if (!CONFIG_KEYS.has(key)) throw new TypeError('queueReorder: unexpected remote deployment config field "' + key + '"')
  }
  const defaults = remoteDeploymentDefaults()
  const text = (key) => (input[key] === undefined || input[key] === null ? '' : String(input[key]).trim())
  const domain = text('domain')
  if (domain !== '' && !hostOk(domain)) throw new TypeError('queueReorder: domain must be a host name without scheme, port or path')
  const sshHost = text('sshHost')
  if (sshHost !== '' && !hostOk(sshHost)) throw new TypeError('queueReorder: sshHost must be a host name or IP address')
  const sshUser = text('sshUser')
  if (sshUser.length > 64 || /\s/.test(sshUser)) throw new TypeError('queueReorder: sshUser must be a login name without spaces')
  const sshKeyPath = text('sshKeyPath')
  if (sshKeyPath.length > 512) throw new TypeError('queueReorder: sshKeyPath is too long')
  const dshUrl = text('dshUrl')
  if (dshUrl !== '' && !/^https?:\/\/[^\s]+$/.test(dshUrl)) throw new TypeError('queueReorder: dshUrl must start with http:// or https://')
  const numberField = (key, fallback) => {
    const raw = input[key] === undefined || input[key] === null || input[key] === '' ? fallback : Number(input[key])
    if (!Number.isInteger(raw) || raw < 1 || raw > 65535) throw new TypeError('queueReorder: ' + key + ' must be an integer between 1 and 65535')
    return raw
  }
  return {
    domain,
    port: numberField('port', defaults.port),
    sshHost,
    sshUser,
    sshPort: numberField('sshPort', defaults.sshPort),
    sshKeyPath,
    dshUrl,
  }
}

export function remoteDeploymentProblems(config) {
  const problems = []
  if (!config.domain) problems.push('请填写域名')
  if (!config.sshUser) problems.push('请填写 SSH 账号')
  return problems
}

export function remoteDeploymentUrl(config) {
  return 'http://' + config.domain + ':' + config.port + '/'
}

export function remoteQrSvg(text) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  return qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true })
}

export function defaultRemoteDeploymentFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'remote-deployment.json')
}

function expandHome(value) {
  if (value === '') return ''
  if (value === '~') return homedir()
  if (value.startsWith('~/')) return path.join(homedir(), value.slice(2))
  return value
}

function idleStatus() {
  return { phase: 'idle', step: '', startedAt: null, finishedAt: null, url: '', qrSvg: '', apkSha256: '', apkSize: 0, error: '', log: '' }
}

function readDoc(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    if (isRecord(parsed)) {
      const config = normalizeRemoteDeploymentConfig(parsed.config === undefined ? {} : parsed.config)
      let last = isRecord(parsed.last) ? parsed.last : null
      if (last !== null && last.phase === 'running') last = { ...last, phase: 'idle', step: '' }
      return { version: 1, config, last }
    }
  } catch (error) {
    // A malformed settings file must not take the settings panel down; fall back to defaults.
  }
  return { version: 1, config: remoteDeploymentDefaults(), last: null }
}

function writeDoc(file, doc) {
  mkdirSync(path.dirname(file), { recursive: true })
  const temporary = file + '.' + process.pid + '.' + randomUUID() + '.tmp'
  writeFileSync(temporary, JSON.stringify(doc, null, 2), 'utf8')
  renameSync(temporary, file)
}

export function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: process.env })
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = options.timeoutMs === undefined ? null : setTimeout(() => {
      if (settled) return
      settled = true
      try { child.kill('SIGKILL') } catch {}
      reject(new Error('command timed out: ' + command))
    }, options.timeoutMs)
    child.stdout.on('data', chunk => { stdout += chunk.toString() })
    child.stderr.on('data', chunk => { stderr += chunk.toString() })
    child.on('error', error => { if (timer) clearTimeout(timer); if (!settled) { settled = true; reject(error) } })
    child.on('close', code => {
      if (timer) clearTimeout(timer)
      if (settled) return
      settled = true
      resolve({ code, stdout, stderr })
    })
    if (options.input !== undefined) child.stdin.end(options.input)
    else child.stdin.end()
  })
}

function pickHighest(dir) {
  const names = readdirSync(dir).filter(name => existsSync(path.join(dir, name)))
  names.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
  return names[0]
}

export function findAndroidSdk() {
  const candidates = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, path.join(homedir(), 'Library/Android/sdk'), '/opt/homebrew/share/android-commandlinetools']
  for (const candidate of candidates) {
    if (!candidate) continue
    const buildRoot = path.join(candidate, 'build-tools')
    const platformRoot = path.join(candidate, 'platforms')
    if (!existsSync(buildRoot) || !existsSync(platformRoot)) continue
    const buildVersion = pickHighest(buildRoot)
    const platformVersion = pickHighest(platformRoot)
    if (!buildVersion || !platformVersion) continue
    const buildTools = path.join(buildRoot, buildVersion)
    if (!existsSync(path.join(buildTools, 'aapt2')) || !existsSync(path.join(buildTools, 'd8'))) continue
    const androidJar = path.join(platformRoot, platformVersion, 'android.jar')
    if (!existsSync(androidJar)) continue
    return { buildTools, androidJar, buildVersion, platformVersion }
  }
  return null
}

function androidManifest() {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="' + REMOTE_APP_PACKAGE + '">',
    '  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" />',
    '  <uses-permission android:name="android.permission.INTERNET" />',
    '  <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
    '  <application android:label="DSH 增强远程" android:allowBackup="true" android:usesCleartextTraffic="true">',
    '    <activity android:name=".MainActivity" android:exported="true" android:configChanges="orientation|screenSize|keyboardHidden">',
    '      <intent-filter>',
    '        <action android:name="android.intent.action.MAIN" />',
    '        <category android:name="android.intent.category.LAUNCHER" />',
    '      </intent-filter>',
    '    </activity>',
    '  </application>',
    '</manifest>',
    '',
  ].join('\n')
}

function androidMainActivity(serverUrl) {
  return [
    'package cn.binnarui.mmdbremote;',
    '',
    'import android.app.Activity;',
    'import android.app.DownloadManager;',
    'import android.content.Context;',
    'import android.net.Uri;',
    'import android.os.Bundle;',
    'import android.os.Environment;',
    'import android.webkit.DownloadListener;',
    'import android.webkit.WebSettings;',
    'import android.webkit.WebView;',
    'import android.webkit.WebViewClient;',
    'import android.widget.Toast;',
    '',
    '/** Minimal WebView shell generated by make-my-dsh-better; the server URL is baked in at deploy time. */',
    'public class MainActivity extends Activity {',
    '    static final String START_URL = ' + JSON.stringify(serverUrl) + ';',
    '    private WebView web;',
    '',
    '    @Override',
    '    protected void onCreate(Bundle savedInstanceState) {',
    '        super.onCreate(savedInstanceState);',
    '        web = new WebView(this);',
    '        WebSettings settings = web.getSettings();',
    '        settings.setJavaScriptEnabled(true);',
    '        settings.setDomStorageEnabled(true);',
    '        settings.setDatabaseEnabled(true);',
    '        settings.setLoadWithOverviewMode(true);',
    '        settings.setUseWideViewPort(true);',
    '        web.setWebViewClient(new WebViewClient());',
    '        web.setDownloadListener(new DownloadListener() {',
    '            @Override',
    '            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {',
    '                try {',
    '                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));',
    '                    request.setMimeType("application/vnd.android.package-archive");',
    '                    request.setTitle("DSH 增强远程");',
    '                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);',
    '                    request.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, "dsh-better-remote.apk");',
    '                    DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);',
    '                    manager.enqueue(request);',
    '                    Toast.makeText(MainActivity.this, "APK 下载中，完成后点通知安装", Toast.LENGTH_LONG).show();',
    '                } catch (Exception error) {',
    '                    Toast.makeText(MainActivity.this, "下载失败: " + error.getMessage(), Toast.LENGTH_LONG).show();',
    '                }',
    '            }',
    '        });',
    '        setContentView(web);',
    '        if (savedInstanceState != null) web.restoreState(savedInstanceState);',
    '        else web.loadUrl(START_URL);',
    '    }',
    '',
    '    @Override',
    '    protected void onSaveInstanceState(Bundle outState) {',
    '        super.onSaveInstanceState(outState);',
    '        if (web != null) web.saveState(outState);',
    '    }',
    '',
    '    @Override',
    '    public void onBackPressed() {',
    '        if (web != null && web.canGoBack()) web.goBack();',
    '        else super.onBackPressed();',
    '    }',
    '}',
    '',
  ].join('\n')
}

export async function buildRemoteApk(options) {
  const sdk = options.sdk ?? findAndroidSdk()
  if (sdk === null) throw new Error('未找到 Android SDK（需要 build-tools 与 platforms，可用 ANDROID_HOME 指定）')
  const runner = options.runner ?? runCommand
  const work = mkdtempSync(path.join(tmpdir(), 'mmdb-remote-apk-'))
  try {
    writeFileSync(path.join(work, 'AndroidManifest.xml'), androidManifest(), 'utf8')
    const sourceDir = path.join(work, 'src', 'cn', 'binnarui', 'mmdbremote')
    mkdirSync(sourceDir, { recursive: true })
    writeFileSync(path.join(sourceDir, 'MainActivity.java'), androidMainActivity(options.serverUrl), 'utf8')
    const aapt2 = path.join(sdk.buildTools, 'aapt2')
    const d8 = path.join(sdk.buildTools, 'd8')
    const zipalign = path.join(sdk.buildTools, 'zipalign')
    const apksigner = path.join(sdk.buildTools, 'apksigner')
    const versionCode = options.versionCode ?? Math.floor(Date.now() / 60000)
    const versionName = options.versionName ?? REMOTE_APP_VERSION
    const base = path.join(work, 'base.apk')
    const linked = await runner(aapt2, ['link', '-o', base, '-I', sdk.androidJar, '--manifest', path.join(work, 'AndroidManifest.xml'), '--version-code', String(versionCode), '--version-name', versionName, '--min-sdk-version', '26', '--target-sdk-version', '35'])
    if (linked.code !== 0) throw new Error('aapt2 link 失败: ' + linked.stderr.slice(0, 600))
    const obj = path.join(work, 'obj')
    mkdirSync(obj, { recursive: true })
    const javac = await runner('javac', ['-source', '11', '-target', '11', '-classpath', sdk.androidJar, '-d', obj, path.join(sourceDir, 'MainActivity.java')])
    if (javac.code !== 0) throw new Error('javac 失败: ' + javac.stderr.slice(0, 600))
    const classes = readdirSync(obj, { recursive: true }).filter(name => String(name).endsWith('.class')).map(name => path.join(obj, String(name)))
    const dexDir = path.join(work, 'dex')
    mkdirSync(dexDir, { recursive: true })
    const dexed = await runner(d8, ['--lib', sdk.androidJar, '--output', dexDir, ...classes])
    if (dexed.code !== 0) throw new Error('d8 失败: ' + (dexed.stderr || dexed.stdout).slice(0, 600))
    const zipped = await runner('/usr/bin/zip', ['-q', '-j', base, path.join(dexDir, 'classes.dex')])
    if (zipped.code !== 0) throw new Error('zip 失败: ' + zipped.stderr.slice(0, 300))
    const aligned = path.join(work, 'aligned.apk')
    const alignedResult = await runner(zipalign, ['-f', '4', base, aligned])
    if (alignedResult.code !== 0) throw new Error('zipalign 失败: ' + alignedResult.stderr.slice(0, 300))
    const signed = await runner(apksigner, ['sign', '--ks', path.join(ASSETS, 'mmdb-remote-keystore.p12'), '--ks-pass', 'pass:mmdbremote', '--out', options.outFile, aligned])
    if (signed.code !== 0) throw new Error('apksigner 失败: ' + (signed.stderr || signed.stdout).slice(0, 600))
    const bytes = readFileSync(options.outFile)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    return { path: options.outFile, sha256, size: bytes.length, versionCode, versionName }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function renderRemotePage(options) {
  const url = options.url
  const qrSvg = options.qrSvg
  const apkSha256 = options.apkSha256
  const apkSize = options.apkSize
  const builtAt = options.builtAt
  const dshUrl = options.dshUrl === undefined ? '' : options.dshUrl
  const link = dshUrl !== '' ? '<p class="open"><a class="btn primary" href="' + escapeHtml(dshUrl) + '">打开 DSH</a></p>' : ''
  return [
    '<!doctype html>',
    '<html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>DSH 增强 · 远程下载</title>',
    '<style>',
    'body{margin:0;background:#0f1523;color:#e8edfb;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}',
    'main{max-width:520px;margin:0 auto;padding:28px 20px 48px}',
    'h1{font-size:22px;margin:0 0 4px}p{color:#b5c0dc;margin:8px 0}',
    '.card{background:#1a2239;border:1px solid #2c385a;border-radius:14px;padding:20px;margin:16px 0;text-align:center}',
    '.qr svg{width:min(70vw,300px);height:auto;background:#fff;padding:10px;border-radius:10px}',
    '.btn{display:inline-block;padding:12px 22px;border-radius:10px;text-decoration:none;color:#fff;background:#2d6cfe;font-weight:600}',
    '.btn.primary{background:#1f84ff}.open{margin:18px 0 0}',
    'code{background:#0a0f1c;border-radius:6px;padding:2px 6px;word-break:break-all;color:#cfe1ff}',
    'small{color:#8b99b8}.apk{font-size:22px;padding:14px 30px}',
    '</style></head><body><main>',
    '<h1>DSH 增强 · 远程</h1>',
    '<p>本服务器地址：<code>' + escapeHtml(url) + '</code></p>',
    '<div class="card"><div class="qr">' + qrSvg + '</div>',
    '<p>手机扫码打开本页，下载安装 APK。</p>',
    '<p><a class="btn apk" href="app.apk">下载 Android APK</a></p>',
    link,
    '<p><small>APK 已内置服务器地址，安装后无需再次填写。SHA-256: ' + escapeHtml(apkSha256.slice(0, 16)) + '… · ' + Math.round(apkSize / 1024) + ' KiB</small></p>',
    '</div>',
    '<p><small>生成时间：' + escapeHtml(builtAt) + '</small></p>',
    '</main></body></html>',
    '',
  ].join('\n')
}

function remoteUnit(port) {
  return [
    '[Unit]',
    'Description=MMDB Remote download site (make-my-dsh-better)',
    'After=network-online.target',
    '',
    '[Service]',
    'Type=simple',
    'WorkingDirectory=%h/.local/share/mmdb-remote',
    'ExecStart=/usr/bin/python3 %h/.local/share/mmdb-remote/server.py --root %h/.local/share/mmdb-remote --port ' + port,
    'Restart=on-failure',
    'RestartSec=2',
    '',
    '[Install]',
    'WantedBy=default.target',
    '',
  ].join('\n')
}

function sshArguments(config) {
  const args = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15', '-o', 'LogLevel=ERROR']
  const key = expandHome(config.sshKeyPath || path.join(homedir(), '.ssh', 'id_ed25519'))
  if (existsSync(key)) args.push('-i', key)
  args.push('-p', String(config.sshPort), config.sshUser + '@' + (config.sshHost || config.domain))
  return args
}

async function sshRun(runner, args, options) {
  const result = await runner('ssh', args, options || {})
  const text = (result.stderr || result.stdout || '').trim()
  if (result.code !== 0) throw new Error('SSH 命令失败（exit ' + result.code + '）: ' + text.slice(-800))
  return result
}

export async function deployRemoteServer(options) {
  const config = options.config
  const runner = options.runner ?? runCommand
  const builder = options.buildApk ?? buildRemoteApk
  const log = options.log ?? (() => {})
  const onProgress = options.onProgress ?? (() => {})
  const stage = mkdtempSync(path.join(tmpdir(), 'mmdb-remote-stage-'))
  try {
    const url = remoteDeploymentUrl(config)
    onProgress('构建 APK')
    log('构建 Android APK（内置 ' + url + '）')
    const apkPath = path.join(stage, 'app.apk')
    const apk = await builder({ serverUrl: url, outFile: apkPath, runner })
    log('APK 已生成：' + apk.size + ' bytes，sha256 ' + apk.sha256.slice(0, 16) + '...')
    const qrSvg = remoteQrSvg(url)
    const builtAt = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
    const page = renderRemotePage({ url, qrSvg, apkSha256: apk.sha256, apkSize: apk.size, builtAt, dshUrl: config.dshUrl || '' })
    writeFileSync(path.join(stage, 'index.html'), page, 'utf8')
    writeFileSync(path.join(stage, 'qr.svg'), qrSvg, 'utf8')
    writeFileSync(path.join(stage, 'app-info.json'), JSON.stringify({ app: 'DSH 增强远程', package: REMOTE_APP_PACKAGE, version: REMOTE_APP_VERSION, versionCode: apk.versionCode, serverUrl: url, dshUrl: config.dshUrl || '', apkSha256: apk.sha256, apkSize: apk.size, builtAt }, null, 2), 'utf8')
    writeFileSync(path.join(stage, 'server.py'), readFileSync(path.join(ASSETS, 'server.py')))
    const archive = path.join(stage, 'bundle.tgz')
    const tar = await runner('/usr/bin/tar', ['-czf', archive, '-C', stage, 'app.apk', 'index.html', 'qr.svg', 'app-info.json', 'server.py'])
    if (tar.code !== 0) throw new Error('打包部署文件失败: ' + tar.stderr.slice(0, 300))

    const ssh = sshArguments(config)
    onProgress('上传文件')
    log('上传到 ' + config.sshUser + '@' + (config.sshHost || config.domain) + ' ...')
    const upload = await sshRun(runner, [...ssh, 'mkdir -p "$HOME/.local/share/mmdb-remote" && tar -xzf - -C "$HOME/.local/share/mmdb-remote"'], { input: readFileSync(archive) })
    if (upload.stderr.trim() !== '') log(upload.stderr.trim())
    onProgress('配置 systemd 服务')
    const unitScript = [
      'set -e',
      'mkdir -p "$HOME/.config/systemd/user"',
      'cat > "$HOME/.config/systemd/user/mmdb-remote.service" <<\'UNIT\'',
      remoteUnit(config.port),
      'UNIT',
      'export XDG_RUNTIME_DIR=/run/user/$(id -u)',
      'systemctl --user daemon-reload',
      'systemctl --user enable mmdb-remote.service >/dev/null 2>&1 || true',
      'systemctl --user restart mmdb-remote.service',
    ].join('\n') + '\n'
    const applied = await sshRun(runner, [...ssh, 'bash -s'], { input: unitScript })
    if (applied.stdout.trim() !== '') log(applied.stdout.trim())
    onProgress('等待服务就绪')
    const probe = await sshRun(runner, [...ssh, 'for i in $(seq 1 20); do curl -fsS http://127.0.0.1:' + config.port + '/health && exit 0; sleep 1; done; echo "health check failed" >&2; exit 1'])
    log('远端健康检查：' + probe.stdout.trim())
    let reachable = true
    try {
      const local = await runner('/usr/bin/curl', ['-fsS', '-m', '6', url + 'health'])
      if (local.code !== 0) throw new Error(local.stderr)
    } catch (error) {
      reachable = false
      log('本机访问 ' + url + ' 失败（端口可能未对公网放行）: ' + (error instanceof Error ? error.message : String(error)))
    }
    return { url, qrSvg, apkSha256: apk.sha256, apkSize: apk.size, reachable, builtAt }
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

export function createRemoteDeploymentManager(options = {}) {
  const file = options.file ?? defaultRemoteDeploymentFile()
  const runner = options.runner ?? runCommand
  const builder = options.buildApk ?? buildRemoteApk
  let doc = readDoc(file)
  let active = null
  let jobPromise = null

  const snapshotOf = () => {
    if (active !== null) return { ...active }
    if (doc.last !== null) return { ...idleStatus(), ...doc.last }
    return idleStatus()
  }
  const appendLog = (state, line) => {
    const lines = (state.log === '' ? [] : state.log.split('\n'))
    lines.push(line)
    state.log = lines.slice(-LOG_LIMIT).join('\n')
  }

  return {
    getState() {
      return { config: { ...doc.config }, status: snapshotOf() }
    },
    async saveConfig(request) {
      const config = normalizeRemoteDeploymentConfig(request)
      doc = { ...doc, config }
      writeDoc(file, doc)
      return { config: { ...doc.config }, status: snapshotOf() }
    },
    startDeploy() {
      if (active !== null) return snapshotOf()
      const config = { ...doc.config }
      const problems = remoteDeploymentProblems(config)
      if (problems.length > 0) throw new Error('无法部署：' + problems.join('；'))
      active = { ...idleStatus(), phase: 'running', step: '准备部署', startedAt: Date.now() }
      const state = active
      appendLog(state, '开始部署 ' + remoteDeploymentUrl(config))
      jobPromise = (async () => {
        try {
          const result = await deployRemoteServer({
            config,
            runner,
            buildApk: builder,
            log: line => appendLog(state, line),
            onProgress: step => { state.step = step },
          })
          const finished = { ...state, ...result, phase: 'success', step: '部署完成', finishedAt: Date.now(), error: '' }
          doc = { ...doc, last: finished }
          writeDoc(file, doc)
          active = null
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          appendLog(state, '失败：' + message)
          const failed = { ...state, phase: 'error', step: '部署失败', finishedAt: Date.now(), error: message }
          doc = { ...doc, last: failed }
          try { writeDoc(file, doc) } catch {}
          active = null
        }
      })()
      return snapshotOf()
    },
    getJob() { return jobPromise },
  }
}
