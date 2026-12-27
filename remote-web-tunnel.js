import { connect as connectTcp } from 'node:net'
import { connect as connectTls } from 'node:tls'

const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 15000
const WATCHDOG_INTERVAL_MS = 5000
const SERVER_IDLE_TIMEOUT_MS = 45000

function serviceOf(ctx, name) {
  if (ctx === null || ctx === undefined) return undefined
  return typeof ctx.get === 'function' ? ctx.get(name) : ctx[name]
}

/**
 * Discover this DSH host's own Web UI origin and exchange its one-process launch
 * token for a browser login cookie. Called only in the Host plugin; the token
 * itself never leaves this process except in the single loopback login request.
 */
export async function localDshWebConnection(ctx, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const webServer = serviceOf(ctx, 'webServer')
  if (webServer === undefined || webServer === null || typeof webServer.getOrigin !== 'function') return null
  let origin
  try { origin = webServer.getOrigin() } catch { return null }
  origin = origin.replace(/\/+$/, '')
  const entries = []
  if (typeof ctx.emit !== 'function') return null
  try { ctx.emit(webServer, 'webserver/entry-url', origin + '/', entries) } catch { return null }
  let launchUrl = ''
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (typeof entry?.url !== 'string') continue
    try {
      const url = new URL(entry.url)
      const expected = new URL(origin)
      if (url.origin === expected.origin && url.pathname === '/'
        && url.searchParams.getAll('token').length === 1 && url.searchParams.get('token') !== '') {
        launchUrl = url.href
        break
      }
    } catch { /* not a usable entry */ }
  }
  if (launchUrl === '') return null
  const response = await fetchImpl(launchUrl, { redirect: 'manual', ...(options.previousCookie ? { headers: { cookie: options.previousCookie } } : {}) })
  const setCookies = typeof response.headers?.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers?.get?.('set-cookie') ?? '']
  const cookies = setCookies.map(value => String(value).split(';', 1)[0].trim()).filter(value => /^[^=;]+=/.test(value))
  try { await response.body?.cancel?.() } catch { /* body already finished */ }
  if (cookies.length === 0) return null
  return { origin, cookie: cookies.join('; ') }
}

/**
 * Maintain an outbound WS tunnel to the center. Browser HTTP/WebSocket bytes are
 * relayed through it to this Host's own loopback DSH Web server.
 */
export function createRemoteWebTunnel(options) {
  const WebSocketImpl = options.WebSocketImpl ?? globalThis.WebSocket
  let started = false
  let socket = null
  let retryTimer = null
  let retryMs = RETRY_MIN_MS
  let generation = 0
  let localWeb = null
  let watchdogTimer = null
  let lastServerSeen = 0
  const streams = new Map()
  const watchdogIntervalMs = options.watchdogIntervalMs ?? WATCHDOG_INTERVAL_MS
  const serverIdleTimeoutMs = options.serverIdleTimeoutMs ?? SERVER_IDLE_TIMEOUT_MS

  function warn(message, error) {
    if (typeof options.onWarn === 'function') options.onWarn(message, error)
  }

  function send(payload) {
    if (socket === null || socket.readyState !== 1) return false
    try { socket.send(JSON.stringify(payload)); return true } catch (error) { warn('queue-reorder: remote web tunnel send failed', error); return false }
  }

  function sendEof(id, stream) {
    if (stream.eofSent) return
    stream.eofSent = true
    send({ t: 'eof', id })
  }

  function closeStreams() {
    for (const stream of streams.values()) {
      try { stream.socket?.destroy() } catch { /* already closed */ }
    }
    streams.clear()
  }

  function schedule() {
    if (!started || retryTimer !== null) return
    const wait = retryMs + Math.floor(Math.random() * Math.max(1, Math.floor(retryMs / 4)))
    retryMs = Math.min(RETRY_MAX_MS, retryMs * 2)
    retryTimer = setTimeout(() => { retryTimer = null; void connect() }, wait)
    if (typeof retryTimer.unref === 'function') retryTimer.unref()
  }

  function openLocalStream(id, baseOrigin) {
    const url = new URL(baseOrigin)
    const host = url.hostname
    const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80))
    const stream = { socket: null, eofSent: false }
    const onSocket = url.protocol === 'https:'
      ? connectTls({ host, port, rejectUnauthorized: false })
      : connectTcp({ host, port })
    stream.socket = onSocket
    streams.set(id, stream)
    onSocket.setNoDelay?.(true)
    onSocket.on('data', chunk => { send({ t: 'data', id, b: chunk.toString('base64') }) })
    onSocket.on('end', () => { sendEof(id, stream) })
    onSocket.on('close', () => {
      sendEof(id, stream)
      if (streams.get(id) === stream) streams.delete(id)
    })
    onSocket.on('error', () => {
      send({ t: 'eof', id })
      stream.eofSent = true
      if (streams.get(id) === stream) streams.delete(id)
    })
  }

  function receive(raw) {
    let message
    try { message = JSON.parse(typeof raw === 'string' ? raw : String(raw)) } catch { return }
    if (message === null || typeof message !== 'object' || typeof message.id !== 'string') return
    const id = message.id
    if (message.t === 'open') {
      closeStream(id)
      openLocalStream(id, localWeb.origin)
      return
    }
    const stream = streams.get(id)
    if (stream === undefined) return
    if (message.t === 'data') {
      try { stream.socket.write(Buffer.from(String(message.b ?? ''), 'base64')) } catch { /* socket closed */ }
    } else if (message.t === 'eof') {
      try { stream.socket.end() } catch { /* socket closed */ }
    } else if (message.t === 'close') {
      closeStream(id)
    }
  }

  function closeStream(id) {
    const stream = streams.get(id)
    if (stream === undefined) return
    streams.delete(id)
    try { stream.socket?.destroy() } catch { /* already closed */ }
  }

  async function connect() {
    if (!started || socket !== null) return
    const centerUrl = options.getCenterUrl?.() ?? ''
    const hostId = options.getHostId?.() ?? ''
    const code = options.getCode?.() ?? ''
    if (centerUrl === '' || hostId === '') { schedule(); return }
    if (typeof WebSocketImpl !== 'function') { schedule(); return }
    const seq = ++generation
    try {
      if (localWeb === null) localWeb = await options.getLocalWeb?.() ?? null
      if (!started || seq !== generation) return
      if (localWeb === null) { schedule(); return }
      const url = new URL(centerUrl)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      url.pathname = '/api/ui-tunnel'
      url.search = ''
      url.hash = ''
      url.searchParams.set('hostId', hostId)
      url.searchParams.set('code', code)
      const ws = new WebSocketImpl(url.href)
      socket = ws
      lastServerSeen = Date.now()
      if (watchdogTimer !== null) clearInterval(watchdogTimer)
      watchdogTimer = setInterval(() => {
        if (!started || seq !== generation || socket !== ws) return
        if (Date.now() - lastServerSeen <= serverIdleTimeoutMs) return
        socket = null
        generation += 1
        if (watchdogTimer !== null) clearInterval(watchdogTimer)
        watchdogTimer = null
        try { ws.close() } catch { /* ignore */ }
        closeStreams()
        schedule()
      }, watchdogIntervalMs)
      if (typeof watchdogTimer.unref === 'function') watchdogTimer.unref()
      ws.addEventListener('open', () => {
        if (!started || seq !== generation) { try { ws.close() } catch { /* ignore */ } return }
        lastServerSeen = Date.now()
        retryMs = RETRY_MIN_MS
        try { ws.send(JSON.stringify({ t: 'hello', origin: localWeb.origin, cookie: localWeb.cookie })) } catch (error) { warn('queue-reorder: remote web tunnel hello failed', error) }
      })
      ws.addEventListener('message', (event) => {
        lastServerSeen = Date.now()
        if (started && seq === generation) receive(event.data)
      })
      ws.addEventListener('close', () => {
        if (socket === ws) socket = null
        if (watchdogTimer !== null) clearInterval(watchdogTimer)
        watchdogTimer = null
        closeStreams()
        if (started && seq === generation) schedule()
      })
      ws.addEventListener('error', () => { /* close follows */ })
    } catch (error) {
      warn('queue-reorder: remote web tunnel connect failed', error)
      socket = null
      schedule()
    }
  }

  return {
    start() {
      if (started) return
      started = true
      retryMs = RETRY_MIN_MS
      void connect()
    },
    stop() {
      started = false
      generation += 1
      if (retryTimer !== null) clearTimeout(retryTimer)
      retryTimer = null
      if (watchdogTimer !== null) clearInterval(watchdogTimer)
      watchdogTimer = null
      const ws = socket
      socket = null
      try { ws?.close() } catch { /* ignore */ }
      closeStreams()
    },
    restart() {
      const wasStarted = started
      this.stop()
      if (wasStarted) this.start()
    },
    getState() {
      return { started, connected: socket !== null && socket.readyState === 1, origin: localWeb?.origin ?? '' }
    },
  }
}
