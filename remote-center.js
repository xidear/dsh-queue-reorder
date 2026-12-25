/**
 * MMDB Remote center membership: one central point, many DSH hosts that see and
 * drive each other through it. The center itself is the tiny Python server in
 * remote-assets/server.py (same server that serves the download page).
 *
 * Host side: joins the center with a code, heartbeats every few seconds, polls
 * commands (list sessions / send a prompt), executes them against the local
 * sessionController and posts the result back.
 */
import { readFileSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir, hostname } from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const MMDB_REMOTE_CENTER_CODE = 'CHANGE-ME-CENTER-CODE'
export const REMOTE_CENTER_HEARTBEAT_MS = 3000
export const REMOTE_CENTER_ONLINE_MS = 15000

export function defaultRemoteCenterFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'remote-center.json')
}

export function defaultRemoteCenterName() {
  try {
    return hostname() || 'DSH'
  } catch {
    return 'DSH'
  }
}

export function normalizeRemoteCenterConfig(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('queueReorder: remote center config must be an object')
  }
  for (const key of Object.keys(value)) {
    if (key !== 'centerUrl' && key !== 'code' && key !== 'name') {
      throw new TypeError(`queueReorder: unexpected remote center config field "${key}"`)
    }
  }
  let centerUrl = typeof value.centerUrl === 'string' ? value.centerUrl.trim() : ''
  if (centerUrl === '') throw new TypeError('queueReorder: remote center url is required')
  if (!/^https?:\/\//.test(centerUrl)) throw new TypeError('queueReorder: remote center url must start with http:// or https://')
  centerUrl = centerUrl.replace(/\/+$/, '')
  let parsed
  try {
    parsed = new URL(centerUrl)
  } catch {
    throw new TypeError('queueReorder: remote center url is not a valid URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new TypeError('queueReorder: remote center url must be http or https')
  const code = typeof value.code === 'string' ? value.code.trim() : ''
  if (code === '') throw new TypeError('queueReorder: remote center code is required')
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  return { centerUrl, code, name: name === '' ? defaultRemoteCenterName() : name }
}

async function postJson(fetchImpl, url, body, signal) {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  let payload = null
  try { payload = await response.json() } catch { payload = null }
  if (!response.ok) {
    const message = payload !== null && typeof payload === 'object' && typeof payload.error === 'string' ? payload.error : `HTTP ${response.status}`
    throw new Error(`queueReorder: remote center request failed: ${message}`)
  }
  return payload
}

async function getJson(fetchImpl, url, signal) {
  const response = await fetchImpl(url, { signal })
  let payload = null
  try { payload = await response.json() } catch { payload = null }
  if (!response.ok) throw new Error(`queueReorder: remote center request failed: HTTP ${response.status}`)
  return payload
}

export function createRemoteCenterMember(options = {}) {
  const file = options.file ?? defaultRemoteCenterFile()
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const heartbeatMs = options.heartbeatMs ?? REMOTE_CENTER_HEARTBEAT_MS
  const now = options.now ?? (() => Date.now())
  const sessions = options.sessionController ?? null
  let config = null
  let hostId = null
  const status = { connected: false, lastSeen: null, error: '' }
  let timer = null
  let ticking = false
  let started = false

  try {
    const doc = JSON.parse(readFileSync(file, 'utf8'))
    if (doc !== null && typeof doc === 'object') {
      if (doc.config !== undefined && doc.config !== null) config = normalizeRemoteCenterConfig(doc.config)
      if (typeof doc.hostId === 'string' && doc.hostId !== '') hostId = doc.hostId
    }
  } catch (error) {
    if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') {
      // Corrupt state: keep going with a clean slate; a reconnect rewrites it.
    }
  }

  async function writeDoc() {
    await mkdir(path.dirname(file), { recursive: true })
    const temporary = `${file}.${process.pid}.${randomUUID()}.tmp`
    await writeFile(temporary, JSON.stringify({ version: 1, config, hostId }, null, 2), 'utf8')
    await rename(temporary, file)
  }

  async function join() {
    if (config === null) throw new Error('queueReorder: remote center is not configured')
    const payload = await postJson(fetchImpl, `${config.centerUrl}/api/join`, {
      code: config.code,
      name: config.name,
      hostId: hostId ?? undefined,
      platform: process.platform,
    }, AbortSignal.timeout(8000))
    if (payload === null || typeof payload !== 'object' || typeof payload.hostId !== 'string' || payload.hostId === '') {
      throw new Error('queueReorder: remote center returned no hostId')
    }
    hostId = payload.hostId
    await writeDoc()
    status.error = ''
    status.connected = true
    status.lastSeen = now()
    return hostId
  }

  function sessionSummary(item) {
    const summary = {
      sessionId: String(item.sessionId ?? ''),
      running: item.running === true,
      agentAvailable: item.agentAvailable === true,
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : 0,
    }
    if (typeof item.cwd === 'string' && item.cwd !== '') summary.cwd = item.cwd
    if (typeof item.blank === 'boolean') summary.blank = item.blank
    const title = item.projections?.title?.value ?? item.projections?.title
    if (typeof title === 'string' && title !== '') summary.title = title
    return summary
  }

  async function execute(command) {
    const controller = sessions
    if (controller === null || controller === undefined) throw new Error('queueReorder: session controller is unavailable')
    const signal = AbortSignal.timeout(15000)
    if (command.type === 'sessions.list') {
      const value = await controller.list({}, signal)
      return { items: (value.items ?? []).map(sessionSummary) }
    }
    if (command.type === 'session.prompt') {
      const payload = command.payload ?? {}
      if (typeof payload.sessionId !== 'string' || payload.sessionId === '') throw new Error('queueReorder: remote prompt needs a sessionId')
      if (typeof payload.text !== 'string' || payload.text.trim() === '') throw new Error('queueReorder: remote prompt needs text')
      await controller.prompt({
        requestId: randomUUID(),
        sessionId: payload.sessionId,
        mode: payload.mode === 'steer' ? 'steer' : 'queue',
        content: [{ type: 'text', text: payload.text }],
      }, signal)
      return { accepted: true }
    }
    if (command.type === 'session.cancel') {
      const payload = command.payload ?? {}
      await controller.cancel({ sessionId: payload.sessionId }, signal)
      return { accepted: true }
    }
    throw new Error(`queueReorder: unknown remote center command "${command.type}"`)
  }

  async function tick() {
    if (config === null || hostId === null || ticking) return
    ticking = true
    try {
      const payload = await postJson(fetchImpl, `${config.centerUrl}/api/heartbeat`, { hostId, name: config.name }, AbortSignal.timeout(8000))
      status.connected = true
      status.lastSeen = now()
      status.error = ''
      const commands = Array.isArray(payload?.commands) ? payload.commands : []
      for (const command of commands) {
        try {
          const data = await execute(command)
          await postJson(fetchImpl, `${config.centerUrl}/api/result`, { hostId, id: command.id, ok: true, data }, AbortSignal.timeout(8000))
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          try {
            await postJson(fetchImpl, `${config.centerUrl}/api/result`, { hostId, id: command.id, ok: false, error: message }, AbortSignal.timeout(8000))
          } catch { /* the command stays unanswered; the center marks it stale */ }
        }
      }
    } catch (error) {
      status.connected = false
      status.error = error instanceof Error ? error.message : String(error)
    } finally {
      ticking = false
    }
  }

  function start() {
    if (started) return
    started = true
    if (config !== null && hostId !== null) {
      timer = setInterval(() => { void tick() }, heartbeatMs)
      if (typeof timer.unref === 'function') timer.unref()
      void tick()
    }
  }

  function stop() {
    if (timer !== null) clearInterval(timer)
    timer = null
    started = false
  }

  return {
    getState() {
      return {
        config: config === null ? null : { ...config },
        hostId,
        status: { ...status },
      }
    },
    async saveConfig(request) {
      const next = normalizeRemoteCenterConfig(request)
      if (config === null || next.centerUrl !== config.centerUrl) hostId = null
      config = next
      await writeDoc()
      await join()
      start()
      void tick()
      return this.getState()
    },
    async fetchHosts() {
      if (config === null) throw new Error('queueReorder: remote center is not configured')
      const payload = await getJson(fetchImpl, `${config.centerUrl}/api/hosts`, AbortSignal.timeout(8000))
      return { hosts: Array.isArray(payload?.hosts) ? payload.hosts : [], selfHostId: hostId }
    },
    async request(hostId_, type, payload, waitMs = 12000) {
      if (config === null) throw new Error('queueReorder: remote center is not configured')
      const command = await postJson(fetchImpl, `${config.centerUrl}/api/command`, { hostId: hostId_, type, payload }, AbortSignal.timeout(8000))
      if (command === null || typeof command !== 'object' || typeof command.id !== 'string') throw new Error('queueReorder: remote center returned no command id')
      const deadline = now() + waitMs
      while (now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 250))
        const result = await getJson(fetchImpl, `${config.centerUrl}/api/result?id=${encodeURIComponent(command.id)}`, AbortSignal.timeout(8000))
        if (result?.status === 'done') {
          if (result.ok === true) return result.data
          throw new Error(result.error || 'queueReorder: remote command failed')
        }
      }
      throw new Error('queueReorder: remote command timed out')
    },
    start,
    stop,
    tick,
  }
}
