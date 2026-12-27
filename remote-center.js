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
import { createRemoteWebTunnel } from './remote-web-tunnel.js'

export const MMDB_REMOTE_CENTER_CODE = 'CHANGE-ME-CENTER-CODE'
export const REMOTE_CENTER_HEARTBEAT_MS = 3000
export const REMOTE_CENTER_ONLINE_MS = 15000
export const REMOTE_CENTER_HISTORY_MAX_MESSAGES = 30

const HISTORY_TEXT_BUDGET = 160000
const HISTORY_TEXT_LIMITS = { user: 8000, assistant: 8000, 'tool-call': 2000, 'tool-result': 2500 }

function historyText(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') parts.push(block.text)
  }
  return parts.join('\n')
}

function clipHistoryText(value, limit) {
  return value.length > limit ? value.slice(0, limit) + '\n…（已截断）' : value
}

/**
 * Turn one session history page into a compact, read-only transcript. Tool streams
 * and provider replay data are omitted; text is clipped so a page fits the center.
 * @param records - `sessionController.events()` records, oldest first.
 */
export function summarizeRemoteHistory(records) {
  const items = []
  for (const record of Array.isArray(records) ? records : []) {
    const event = record?.type === 'event' ? record.event : record
    if (event === null || typeof event !== 'object') continue
    if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') continue
    const seq = typeof event.seq === 'number' ? event.seq : 0
    const time = typeof event.time === 'number' ? event.time : 0
    const data = event.data ?? {}
    if (event.type === 'user/message') {
      // DSH records injected context (files, skills, reminders) as user/message too.
      if (data.source?.kind !== 'user') continue
      const blocks = Array.isArray(data.content) ? data.content : []
      const text = historyText(blocks)
      const media = blocks.filter(block => block !== null && typeof block === 'object' && block.type !== 'text').length
      if (text.trim() === '' && media === 0) continue
      items.push({ seq, time, role: 'user', text: clipHistoryText(text, HISTORY_TEXT_LIMITS.user), media })
    } else if (event.type === 'assistant/message') {
      const blocks = Array.isArray(data.message?.content) ? data.message.content : []
      const text = historyText(blocks)
      if (text.trim() === '') continue
      items.push({ seq, time, role: 'assistant', text: clipHistoryText(text, HISTORY_TEXT_LIMITS.assistant) })
    } else if (event.type === 'tool/call') {
      const args = typeof data.arguments === 'string' ? data.arguments : JSON.stringify(data.arguments ?? '')
      items.push({
        seq, time, role: 'tool-call', name: String(data.name ?? 'tool'), callId: String(data.callId ?? ''),
        text: clipHistoryText(args, HISTORY_TEXT_LIMITS['tool-call']),
      })
    } else if (event.type === 'tool/result') {
      const message = data.message ?? {}
      const text = historyText(message.content)
      if (text.trim() === '') continue
      items.push({
        seq, time, role: 'tool-result', callId: String(message.toolCallId ?? ''), error: message.isError === true,
        text: clipHistoryText(text, HISTORY_TEXT_LIMITS['tool-result']),
      })
    }
  }
  // Keep the newest contiguous suffix: a heavy tool page must not bloat center state.
  let start = items.length
  let used = 0
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const cost = items[index].text.length + 160
    if (used + cost > HISTORY_TEXT_BUDGET) break
    used += cost
    start = index
  }
  return { items: items.slice(start), omitted: start }
}

/**
 * Project one controller list row. DSH carries the title under projections.values.title,
 * not at the top level; without that only a session id prefix can be shown.
 */
export function summarizeRemoteSession(item) {
  const summary = {
    sessionId: String(item.sessionId ?? ''),
    running: item.running === true,
    agentAvailable: item.agentAvailable === true,
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : 0,
  }
  const candidates = [item.projections?.values?.title, item.projections?.title?.value, item.projections?.title]
  for (const title of candidates) {
    if (typeof title === 'string' && title.trim() !== '') { summary.title = title; break }
  }
  if (typeof item.cwd === 'string' && item.cwd !== '') summary.cwd = item.cwd
  if (typeof item.blank === 'boolean') summary.blank = item.blank
  if (typeof item.archived === 'boolean') summary.archived = item.archived
  if (typeof item.origin === 'string') summary.origin = item.origin
  if (typeof item.parentSessionId === 'string') summary.parentSessionId = item.parentSessionId
  return summary
}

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
  const webTunnel = typeof options.localWeb === 'function'
    ? createRemoteWebTunnel({
        getCenterUrl: () => config?.centerUrl ?? '',
        getHostId: () => hostId ?? '',
        getCode: () => config?.code ?? '',
        getLocalWeb: options.localWeb,
        WebSocketImpl: options.webSocketImpl,
        onWarn: options.webTunnelWarn,
      })
    : null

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

  async function execute(command) {
    const controller = sessions
    if (controller === null || controller === undefined) throw new Error('queueReorder: session controller is unavailable')
    const signal = AbortSignal.timeout(15000)
    if (command.type === 'sessions.list') {
      const value = await controller.list({}, signal)
      const archivedIds = new Set(Array.isArray(controller.archivedSessionIds) ? controller.archivedSessionIds : [])
      return { items: (value.items ?? []).map(item => {
        const summary = summarizeRemoteSession(item)
        if (archivedIds.has(summary.sessionId)) summary.archived = true
        return summary
      }) }
    }
    if (command.type === 'session.history') {
      const payload = command.payload ?? {}
      if (typeof payload.sessionId !== 'string' || payload.sessionId === '') throw new Error('queueReorder: remote history needs a sessionId')
      if (typeof controller.events !== 'function') throw new Error('queueReorder: this host does not expose session history')
      const beforeSeq = payload.beforeSeq
      if (beforeSeq !== undefined && (!Number.isSafeInteger(beforeSeq) || beforeSeq < 0)) throw new Error('queueReorder: remote history beforeSeq must be a non-negative integer')
      const requested = Number.isSafeInteger(payload.maxMessages) && payload.maxMessages > 0 ? payload.maxMessages : REMOTE_CENTER_HISTORY_MAX_MESSAGES
      const maxMessages = Math.min(50, Math.max(1, requested))
      const value = await controller.events({
        address: { kind: 'session', sessionId: payload.sessionId },
        ...(beforeSeq === undefined ? {} : { beforeSeq }),
        maxMessages,
      }, signal)
      const transcript = summarizeRemoteHistory(value.records)
      return {
        sessionId: payload.sessionId,
        cursor: typeof value.cursor === 'number' ? value.cursor : null,
        hasMore: value.hasMore === true || transcript.omitted > 0,
        items: transcript.items,
      }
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
      webTunnel?.start()
    }
  }

  function stop() {
    if (timer !== null) clearInterval(timer)
    timer = null
    started = false
    webTunnel?.stop()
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
      webTunnel?.restart()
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
