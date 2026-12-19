import { randomUUID } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

const SERVICE_KEY = 'queueReorder'
// Cordis uses this global symbol to recognise services whose methods read the
// invocation-bound `this.ctx` (normally provided by the Service base class).
const CORDIS_TRACKER = Symbol.for('cordis.tracker')

export const inject = ['sessionController']

function assertRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId' && key !== 'itemId' && key !== 'toIndex') {
      throw new TypeError(`queueReorder: unexpected request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: sessionId must be a non-empty string')
  }
  if (typeof request.itemId !== 'string' || request.itemId.length === 0) {
    throw new TypeError('queueReorder: itemId must be a non-empty string')
  }
  if (!Number.isSafeInteger(request.toIndex) || request.toIndex < 0) {
    throw new TypeError('queueReorder: toIndex must be a non-negative safe integer')
  }
}

function assertEditRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: edit request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId' && key !== 'itemId' && key !== 'text') {
      throw new TypeError(`queueReorder: unexpected edit request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: sessionId must be a non-empty string')
  }
  if (typeof request.itemId !== 'string' || request.itemId.length === 0) {
    throw new TypeError('queueReorder: itemId must be a non-empty string')
  }
  if (typeof request.text !== 'string') {
    throw new TypeError('queueReorder: text must be a string')
  }
}

function assertReadFileAttachmentRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: read file attachment request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId' && key !== 'attachment') {
      throw new TypeError(`queueReorder: unexpected read file attachment request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: sessionId must be a non-empty string')
  }
  const attachment = request.attachment
  if (attachment === null || typeof attachment !== 'object' || Array.isArray(attachment)) {
    throw new TypeError('queueReorder: read file attachment must be an object')
  }
  for (const key of Object.keys(attachment)) {
    if (key !== 'attachmentId' && key !== 'name' && key !== 'bytes') {
      throw new TypeError(`queueReorder: unexpected file attachment field "${key}"`)
    }
  }
  if (typeof attachment.attachmentId !== 'string' || attachment.attachmentId.length === 0) {
    throw new TypeError('queueReorder: file attachment id must be a non-empty string')
  }
  if (typeof attachment.name !== 'string' || attachment.name.length === 0) {
    throw new TypeError('queueReorder: file attachment name must be a non-empty string')
  }
  if (!Number.isSafeInteger(attachment.bytes) || attachment.bytes < 0) {
    throw new TypeError('queueReorder: file attachment bytes must be a non-negative safe integer')
  }
}

function assertSteerRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: steer request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId' && key !== 'itemId') {
      throw new TypeError(`queueReorder: unexpected steer request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: sessionId must be a non-empty string')
  }
  if (typeof request.itemId !== 'string' || request.itemId.length === 0) {
    throw new TypeError('queueReorder: itemId must be a non-empty string')
  }
}

function assertSubmitFirstRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: submitFirst request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId') {
      throw new TypeError(`queueReorder: unexpected submitFirst request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: sessionId must be a non-empty string')
  }
}

function rewriteTextContent(content, text) {
  const next = []
  let placed = false
  for (const block of content) {
    if (block.type !== 'text') {
      next.push(block)
      continue
    }
    if (!placed) {
      if (text !== '') next.push({ type: 'text', text })
      placed = true
    }
  }
  if (!placed && text !== '') next.push({ type: 'text', text })
  return next
}

function reorderSplice(queue, from, to) {
  if (from < to) {
    const start = from
    const removedCount = to - from + 1
    const inserted = [...queue.slice(from + 1, to + 1), queue[from]]
    return { target: 'next-turn', start, removedCount, inserted, outcome: 'canceled' }
  }
  const start = to
  const removedCount = from - to + 1
  const inserted = [queue[from], ...queue.slice(to, from)]
  return { target: 'next-turn', start, removedCount, inserted, outcome: 'canceled' }
}

function defaultMacrosFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'macros.json')
}

function defaultObjectivesFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'objectives.json')
}

function defaultDefaultPermissionFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'default-permission.json')
}

function defaultWorkspaceModelsFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'workspace-models.json')
}

export function normalizeModelSelection(value, label = 'queueReorder: model selection') {
  if (value === null) return null
  if (value === undefined || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object or null`)
  }
  for (const key of Object.keys(value)) {
    if (key !== 'provider' && key !== 'model' && key !== 'reasoningEffort') {
      throw new TypeError(`${label} has unexpected field "${key}"`)
    }
  }
  if (typeof value.provider !== 'string' || value.provider.length === 0) {
    throw new TypeError(`${label} provider must be a non-empty string`)
  }
  if (typeof value.model !== 'string' || value.model.length === 0) {
    throw new TypeError(`${label} model must be a non-empty string`)
  }
  if (value.reasoningEffort !== undefined && (typeof value.reasoningEffort !== 'string' || value.reasoningEffort.length === 0)) {
    throw new TypeError(`${label} reasoningEffort must be a non-empty string when present`)
  }
  return {
    provider: value.provider,
    model: value.model,
    ...(value.reasoningEffort === undefined ? {} : { reasoningEffort: value.reasoningEffort }),
  }
}

function sameModelSelection(left, right) {
  return left !== null && right !== null
    && left.provider === right.provider
    && left.model === right.model
    && left.reasoningEffort === right.reasoningEffort
}

function assertWorkspaceModelGetRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: workspace model request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'workspaceId') throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
  }
  if (typeof request.workspaceId !== 'string' || request.workspaceId.length === 0) {
    throw new TypeError('queueReorder: workspaceId must be a non-empty string')
  }
}

function assertWorkspaceModelSetRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: workspace model request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'workspaceId' && key !== 'selection') {
      throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
    }
  }
  if (typeof request.workspaceId !== 'string' || request.workspaceId.length === 0) {
    throw new TypeError('queueReorder: workspaceId must be a non-empty string')
  }
  if (!Object.prototype.hasOwnProperty.call(request, 'selection')) {
    throw new TypeError('queueReorder: selection must be provided')
  }
  normalizeModelSelection(request.selection, 'queueReorder: workspace model selection')
}

function parseWorkspaceModels(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)
    || value.workspaces === null || typeof value.workspaces !== 'object' || Array.isArray(value.workspaces)) {
    throw new Error('queueReorder: workspace-models file must contain a workspaces object')
  }
  const workspaces = {}
  for (const [workspaceId, raw] of Object.entries(value.workspaces)) {
    if (workspaceId.length === 0) throw new Error('queueReorder: workspace-models file contains an empty workspace id')
    const selection = normalizeModelSelection(raw, `queueReorder: stored model for workspace "${workspaceId}"`)
    if (selection === null) throw new Error(`queueReorder: stored model for workspace "${workspaceId}" must be an object`)
    workspaces[workspaceId] = selection
  }
  return workspaces
}

function sameWorkspacePath(left, right) {
  if (left === right) return true
  if (process.platform !== 'win32') return false
  return left.replaceAll('\\', '/').toLowerCase() === right.replaceAll('\\', '/').toLowerCase()
}

function assertDefaultPermissionRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: default permission request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'value') throw new TypeError(`queueReorder: unexpected default permission request field "${key}"`)
  }
  if (typeof request.value !== 'string') throw new TypeError('queueReorder: default permission value must be a string')
}

export function classifyFollowUp(text) {
  const value = typeof text === 'string' ? text.trim() : ''
  if (value === '') return 'supplement'
  const redirect = /(^|[，。,.!！:：；;\s])(改成|改为|换成|换个|换一个|重新做|重新开始|不要做了|别做了|停止原|停下|算了|转向|转去|先别|别弄了|别做了|不做这个了|instead|stop|cancel|switch to|change to|new task|forget (?:the )?(?:old|previous))/iu
  if (redirect.test(value)) return 'redirect'
  return 'supplement'
}

function messageText(content) {
  if (!Array.isArray(content)) return ''
  return content.filter(block => block.type === 'text').map(block => block.text).join('').trim()
}

export function createObjectiveGuard(ctx, options = {}) {
  const objectivesFile = options.objectivesFile ?? defaultObjectivesFile()
  const applied = new Map()
  const pending = new Map()
  let writing = Promise.resolve()
  let state = { version: 1, sessions: {} }
  try {
    const parsed = JSON.parse(readFileSync(objectivesFile, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && parsed.sessions !== null && typeof parsed.sessions === 'object') {
      state = { version: 1, sessions: parsed.sessions }
    }
  } catch (error) {
    if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw error
  }

  const persist = () => {
    writing = writing.then(async () => {
      await mkdir(path.dirname(objectivesFile), { recursive: true })
      const temporary = `${objectivesFile}.${process.pid}.${randomUUID()}.tmp`
      await writeFile(temporary, JSON.stringify(state, null, 2), 'utf8')
      await rename(temporary, objectivesFile)
    }).catch((error) => {
      if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') {
        ctx.logger.warn('queue-reorder: could not persist objective guard', error)
      } else {
        console.warn('queue-reorder: could not persist objective guard', error)
      }
    })
    return writing
  }

  const appliedFor = (agentId) => {
    const ids = applied.get(agentId) ?? new Set()
    applied.set(agentId, ids)
    return ids
  }
  const pendingFor = (agentId) => {
    const entries = pending.get(agentId) ?? new Map()
    pending.set(agentId, entries)
    return entries
  }

  const applyClaim = (agent, message, running) => {
    const text = messageText(message.content)
    if (text === '') return false
    const existing = state.sessions[agent.id]
    let record
    if (!running || existing === undefined || existing.status !== 'active') {
      record = { objective: text.slice(0, 4000), constraints: [], decision: 'start', status: 'active', updatedAt: Date.now() }
    } else {
      const decision = classifyFollowUp(text)
      if (decision === 'redirect') {
        record = { objective: text.slice(0, 4000), constraints: [], decision: 'redirect', status: 'active', updatedAt: Date.now() }
      } else {
        const constraints = Array.isArray(existing.constraints) ? existing.constraints.slice() : []
        if (!constraints.includes(text.slice(0, 2000))) constraints.push(text.slice(0, 2000))
        record = { ...existing, constraints: constraints.slice(-12), decision: 'supplement', updatedAt: Date.now() }
      }
    }
    state.sessions[agent.id] = record
    void persist()
    return true
  }

  return {
    seedAgent(agent) {
      if (agent === null || typeof agent !== 'object') return
      const entries = pendingFor(agent.id)
      const running = agent.status === 'running'
      for (const message of [...agent.inbox.nextTurn, ...agent.inbox.nextStep]) {
        if (message?.source?.kind === 'user' && !entries.has(message.id)) entries.set(message.id, running)
      }
    },
    handleInserted(agent, message) {
      if (message === null || typeof message !== 'object' || message.source?.kind !== 'user') return false
      if (appliedFor(agent.id).has(message.id)) return false
      const entries = pendingFor(agent.id)
      const running = agent.status === 'running'
      if (entries.get(message.id) === running) return false
      entries.set(message.id, running)
      return true
    },
    handleClaimed(agent, message) {
      if (message === null || typeof message !== 'object' || message.source?.kind !== 'user') return false
      const ids = appliedFor(agent.id)
      if (ids.has(message.id)) return false
      ids.add(message.id)
      const entries = pending.get(agent.id)
      const running = entries?.get(message.id) ?? (agent.status === 'running')
      entries?.delete(message.id)
      return applyClaim(agent, message, running)
    },
    contextFor(sessionId) {
      const record = sessionId === undefined ? undefined : state.sessions[sessionId]
      if (record === undefined || record.status !== 'active') return ''
      const lines = [
        '## Active user objective',
        `Objective: ${record.objective}`,
      ]
      if (record.constraints.length > 0) {
        lines.push('Additions made while working (treat as supplements unless clearly contradictory):')
        for (const item of record.constraints) lines.push(`- ${item}`)
      }
      if (record.decision === 'redirect') {
        lines.push('The user explicitly changed direction; the objective above replaces the earlier one. Mention the change briefly and proceed with it.')
      } else {
        lines.push('Preserve unfinished work and this objective. Do not silently drop it because of a newer message; if the user seems to change direction ambiguously, state your interpretation before switching.')
      }
      return lines.join('\n')
    },
    recordFor(sessionId) { return state.sessions[sessionId] },
    flush() { return writing },
  }
}

function assertMacroSnapshot(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('queueReorder: macro must be an object')
  }
  if (typeof value.id !== 'string' || value.id.length === 0
    || typeof value.name !== 'string' || value.name.length === 0
    || typeof value.text !== 'string' || value.text.length === 0) {
    throw new TypeError('queueReorder: stored macro is malformed')
  }
  return { id: value.id, name: value.name, text: value.text }
}

function assertMacroSaveRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: macro request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'id' && key !== 'name' && key !== 'text') {
      throw new TypeError(`queueReorder: unexpected macro request field "${key}"`)
    }
  }
  if (request.id !== undefined && (typeof request.id !== 'string' || request.id.length === 0)) {
    throw new TypeError('queueReorder: macro id must be a non-empty string when present')
  }
  if (typeof request.name !== 'string' || request.name.trim().length === 0) {
    throw new TypeError('queueReorder: macro name must not be blank')
  }
  if (request.name.trim().length > 120) throw new TypeError('queueReorder: macro name is too long')
  if (typeof request.text !== 'string' || request.text.trim().length === 0) {
    throw new TypeError('queueReorder: macro text must not be blank')
  }
  if (request.text.length > 50000) throw new TypeError('queueReorder: macro text is too long')
}

function assertMacroDeleteRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: macro delete request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'id') throw new TypeError(`queueReorder: unexpected macro delete field "${key}"`)
  }
  if (typeof request.id !== 'string' || request.id.length === 0) {
    throw new TypeError('queueReorder: macro id must be a non-empty string')
  }
}

function assertSearchInSessionRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: search request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'sessionId' && key !== 'query' && key !== 'limit') {
      throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
    }
  }
  if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
    throw new TypeError('queueReorder: search sessionId must be a non-empty string')
  }
  if (typeof request.query !== 'string' || request.query.trim().length === 0) {
    throw new TypeError('queueReorder: search query must not be blank')
  }
  if (request.limit !== undefined && (!Number.isSafeInteger(request.limit) || request.limit < 1 || request.limit > 50)) {
    throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
  }
}

function assertSearchSessionsRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: search request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'query' && key !== 'limit' && key !== 'scope' && key !== 'sessionId') {
      throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
    }
  }
  if (typeof request.query !== 'string' || request.query.trim().length === 0) {
    throw new TypeError('queueReorder: search query must not be blank')
  }
  if (request.limit !== undefined && (!Number.isSafeInteger(request.limit) || request.limit < 1 || request.limit > 50)) {
    throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
  }
  if (request.scope !== undefined && request.scope !== 'all' && request.scope !== 'project') {
    throw new TypeError('queueReorder: search scope must be "all" or "project"')
  }
  if (request.scope === 'project') {
    if (typeof request.sessionId !== 'string' || request.sessionId.length === 0) {
      throw new TypeError('queueReorder: project search requires a non-empty sessionId')
    }
  } else if (request.sessionId !== undefined) {
    throw new TypeError('queueReorder: search sessionId is only allowed with project scope')
  }
}

export function createQueueReorderService(ctx, options = {}) {
  const macrosFile = options.macrosFile ?? defaultMacrosFile()
  const defaultPermissionFile = options.defaultPermissionFile ?? defaultDefaultPermissionFile()
  const workspaceModelsFile = options.workspaceModelsFile ?? defaultWorkspaceModelsFile()
  const approvalReviewFile = options.approvalReviewFile ?? defaultApprovalReviewFile()
  let macrosCache
  let macroQueue = Promise.resolve()
  let permissionQueue = Promise.resolve()
  let defaultPermission = ''
  let workspaceModelQueue = Promise.resolve()
  let approvalReviewQueue = Promise.resolve()
  let workspaceModels = {}

  try {
    const parsed = JSON.parse(readFileSync(defaultPermissionFile, 'utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.defaultPermission !== 'string') {
      throw new Error('queueReorder: default-permission file must contain a defaultPermission string')
    }
    defaultPermission = parsed.defaultPermission
  } catch (error) {
    if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw error
  }

  try {
    workspaceModels = parseWorkspaceModels(JSON.parse(readFileSync(workspaceModelsFile, 'utf8')))
  } catch (error) {
    if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw error
  }

  const runMacroOperation = (operation) => {
    const next = macroQueue.then(operation, operation)
    macroQueue = next.then(() => undefined, () => undefined)
    return next
  }

  const runPermissionOperation = (operation) => {
    const next = permissionQueue.then(operation, operation)
    permissionQueue = next.then(() => undefined, () => undefined)
    return next
  }

  const runWorkspaceModelOperation = (operation) => {
    const next = workspaceModelQueue.then(operation, operation)
    workspaceModelQueue = next.then(() => undefined, () => undefined)
    return next
  }

  const runApprovalReviewOperation = (operation) => {
    const next = approvalReviewQueue.then(operation, operation)
    approvalReviewQueue = next.then(() => undefined, () => undefined)
    return next
  }

  const permissionState = () => {
    const presets = ctx.get('permissionPresets')
    if (presets === undefined) {
      return { value: defaultPermission, options: [], nativeDefault: '', available: defaultPermission === '' }
    }
    const catalog = presets.catalog()
    const options = catalog.options.map(option => ({
      value: option.value,
      name: option.name,
      ...(option.description === undefined ? {} : { description: option.description }),
    }))
    return {
      value: defaultPermission,
      options,
      nativeDefault: catalog.defaultPreset,
      available: defaultPermission === '' || options.some(option => option.value === defaultPermission),
    }
  }

  const warnPermission = (message) => {
    if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') ctx.logger.warn(message)
    else console.warn(message)
  }

  const isBlankMainSession = (agent) => {
    if (agent.session.header.origin !== undefined) return false
    if (typeof agent.session.inheritedEventCount === 'number' && agent.session.inheritedEventCount > 0) return false
    const agents = ctx.get('agents')
    if (agents !== undefined && typeof agents.turnBoundaryOf === 'function') {
      const boundary = agents.turnBoundaryOf(agent.session)
      if ((boundary.openTurnStartSeq !== null && boundary.openTurnStartSeq !== undefined) || boundary.lastTurn !== 0) return false
    }
    return true
  }

  const warnWorkspaceModel = (message) => {
    if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') ctx.logger.warn(message)
    else console.warn(message)
  }

  const findWorkspaceIdForAgent = (agent) => {
    const registry = ctx.get('workspaceRegistry')
    if (registry === undefined || typeof registry.list !== 'function') return undefined
    const workspaces = registry.list()
    if (!Array.isArray(workspaces)) return undefined
    const member = workspaces.find(workspace => Array.isArray(workspace?.sessionIds) && workspace.sessionIds.includes(agent.id))
    if (member !== undefined) return member.id
    const cwd = agent.session?.header?.cwd
    if (typeof cwd !== 'string' || cwd.length === 0) return undefined
    const matched = workspaces.find(workspace => typeof workspace?.path === 'string' && sameWorkspacePath(workspace.path, cwd))
    return matched?.id
  }

  const hasRecordedModelSelection = (agent) => {
    const projections = ctx.get('sessionProjections')
      ?? (typeof agent.ctx?.get === 'function' ? agent.ctx.get('sessionProjections') : undefined)
    if (projections !== undefined && typeof projections.getProjections === 'function') {
      try {
        const snapshot = projections.getProjections(agent.session, ['modelSelection'])
        const state = snapshot?.values?.modelSelection
        if (state !== null && typeof state === 'object') {
          return (state.next !== null && state.next !== undefined)
            || (state.lastUsed !== null && state.lastUsed !== undefined)
        }
      } catch (error) {
        warnWorkspaceModel(`queue-reorder: could not read model selection for session "${agent.id}": ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    const events = typeof agent.session.snapshotEvents === 'function' ? agent.session.snapshotEvents() : []
    return events.some(event => event !== null && typeof event === 'object'
      && (event.type === 'model/selection' || event.type === 'request/header'))
  }

  const warnWorkspaceModelFallback = (agent, selection, error) => {
    const detail = error === undefined
      ? ''
      : ` (${error instanceof Error ? error.message : String(error)})`
    warnWorkspaceModel(`queue-reorder: workspace default model "${selection.provider}/${selection.model}" is unavailable for session "${agent.id}"${detail}; using the DSH default`)
  }

  const applyWorkspaceDefaultModel = async (agent) => {
    if (agent === null || typeof agent !== 'object' || agent.session?.header?.origin === 'subagent') return false
    if (!isBlankMainSession(agent)) return false
    const workspaceId = findWorkspaceIdForAgent(agent)
    if (workspaceId === undefined) return false
    const selection = workspaceModels[workspaceId]
    if (selection === undefined) return false
    if (agent.model === undefined || typeof agent.model.select !== 'function') return false
    if (hasRecordedModelSelection(agent)) return false
    const llm = ctx.get('llm')
    if (llm !== undefined) {
      try {
        if (typeof llm.isModelInCatalog === 'function' && !(await llm.isModelInCatalog(selection.provider, selection.model))) {
          warnWorkspaceModelFallback(agent, selection)
          return false
        }
        if (typeof llm.resolveCallConfig === 'function') await llm.resolveCallConfig(selection)
      } catch (error) {
        warnWorkspaceModelFallback(agent, selection, error)
        return false
      }
    }
    if (hasRecordedModelSelection(agent)) return false
    agent.model.select(selection)
    return true
  }

  const applyWorkspaceModelsToLiveAgents = (workspaceId, previousSelection, nextSelection) => {
    const agents = ctx.get('agents')
    if (agents === undefined || typeof agents.list !== 'function') return
    let defaultSelection
    if (nextSelection === null && previousSelection !== null) {
      const defaultModel = ctx.get('agentDefaultModel')
      if (defaultModel !== undefined && typeof defaultModel.currentSelection === 'function') {
        defaultSelection = normalizeModelSelection(defaultModel.currentSelection(), 'queueReorder: DSH default model')
      }
    }
    for (const agent of agents.list()) {
      try {
        if (agent === null || typeof agent !== 'object' || agent.session?.header?.origin === 'subagent') continue
        if (findWorkspaceIdForAgent(agent) !== workspaceId || !isBlankMainSession(agent)) continue
        if (agent.model === undefined || typeof agent.model.select !== 'function') continue
        const recorded = hasRecordedModelSelection(agent)
        const current = recorded && typeof agent.model.current === 'function' ? agent.model.current() : undefined
        if (nextSelection !== null) {
          if (!recorded || (previousSelection !== null && current !== undefined && sameModelSelection(current, previousSelection))) {
            if (current === undefined || !sameModelSelection(current, nextSelection)) agent.model.select(nextSelection)
          }
          continue
        }
        if (recorded && previousSelection !== null && defaultSelection !== null
          && current !== undefined && sameModelSelection(current, previousSelection)
          && !sameModelSelection(current, defaultSelection)) {
          agent.model.select(defaultSelection)
        }
      } catch (error) {
        warnWorkspaceModel(`queue-reorder: could not apply workspace default model to session "${agent?.id ?? 'unknown'}": ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  const validateWorkspaceModelSelection = async (selection) => {
    const llm = ctx.get('llm')
    if (llm === undefined) return
    if (typeof llm.isModelInCatalog === 'function' && !(await llm.isModelInCatalog(selection.provider, selection.model))) {
      throw new RangeError(`queueReorder: model "${selection.provider}/${selection.model}" is unavailable`)
    }
    if (typeof llm.resolveCallConfig === 'function') await llm.resolveCallConfig(selection)
  }

  const workspaceModelState = async (workspaceId) => {
    const registry = ctx.get('workspaceRegistry')
    if (registry === undefined || typeof registry.get !== 'function') {
      throw new Error('queueReorder: workspace registry is unavailable')
    }
    if (registry.get(workspaceId) === undefined) {
      throw new Error(`queueReorder: workspace "${workspaceId}" was not found`)
    }
    const controller = ctx.get('modelController')
    if (controller === undefined || typeof controller.catalog !== 'function') {
      throw new Error('queueReorder: model catalog is unavailable')
    }
    const catalog = await controller.catalog()
    const selection = workspaceModels[workspaceId]
    return {
      workspaceId,
      selection: selection === undefined ? null : { ...selection },
      catalog,
    }
  }

  const applyBlankSessionPermission = (agent) => {
    const presets = ctx.get('permissionPresets')
    if (presets === undefined || !isBlankMainSession(agent)) return false
    let target = defaultPermission
    if (target === '' || !presets.names.includes(target)) {
      const fallback = presets.catalog().defaultPreset
      if (target !== '') {
        warnPermission(`queue-reorder: default permission "${target}" is unavailable; session "${agent.id}" uses the DSH default "${fallback}"`)
      }
      target = fallback
    }
    if (target === '') return false
    presets.set(agent.session, target)
    return true
  }

  const writeDefaultPermission = async (value) => {
    const presets = ctx.get('permissionPresets')
    if (presets === undefined) throw new Error('queueReorder: permission presets are unavailable')
    if (value !== '' && !presets.names.includes(value)) {
      throw new RangeError(`queueReorder: unknown permission preset "${value}"`)
    }
    await mkdir(path.dirname(defaultPermissionFile), { recursive: true })
    const temporary = `${defaultPermissionFile}.${process.pid}.${randomUUID()}.tmp`
    await writeFile(temporary, JSON.stringify({ version: 1, defaultPermission: value }, null, 2), 'utf8')
    await rename(temporary, defaultPermissionFile)
    defaultPermission = value
    const agents = ctx.get('agents')
    if (agents !== undefined && typeof agents.list === 'function') {
      for (const agent of agents.list()) {
        try {
          applyBlankSessionPermission(agent)
        } catch (error) {
          warnPermission(`queue-reorder: could not apply default permission to session "${agent.id}": ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    }
    return permissionState()
  }

  const readMacros = async () => {
    if (macrosCache !== undefined) return macrosCache
    try {
      const parsed = JSON.parse(await readFile(macrosFile, 'utf8'))
      if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.macros)) {
        throw new Error('queueReorder: macros file must contain a macros array')
      }
      macrosCache = parsed.macros.map(assertMacroSnapshot)
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        macrosCache = []
      } else {
        throw error
      }
    }
    return macrosCache
  }

  const writeMacros = async (items) => {
    await mkdir(path.dirname(macrosFile), { recursive: true })
    const temporary = `${macrosFile}.${process.pid}.${randomUUID()}.tmp`
    await writeFile(temporary, JSON.stringify({ version: 1, macros: items }, null, 2), 'utf8')
    await rename(temporary, macrosFile)
    macrosCache = items
  }

  const service = {
    async move(request, signal) {
      assertRequest(request)
      signal?.throwIfAborted()
      const found = await ctx.sessionController.resolveAgent(request.sessionId)
      if (found.error !== undefined) throw found.error
      signal?.throwIfAborted()
      const agent = found.agent
      const queue = agent.inbox.nextTurn
      const from = queue.findIndex(message => message.id === request.itemId)
      if (from < 0) throw new Error('queueReorder: queued message is no longer pending')
      const to = request.toIndex
      if (to >= queue.length) throw new RangeError('queueReorder: toIndex is outside the pending queue')
      if (from === to) return { accepted: true, index: to }
      agent.session.append('agent/inbox/spliced', reorderSplice(queue, from, to))
      return { accepted: true, index: to }
    },
    async edit(request, signal) {
      assertEditRequest(request)
      signal?.throwIfAborted()
      const found = await ctx.sessionController.resolveAgent(request.sessionId)
      if (found.error !== undefined) throw found.error
      signal?.throwIfAborted()
      const agent = found.agent
      const queue = agent.inbox.nextTurn
      const message = queue.find(candidate => candidate.id === request.itemId)
      if (message === undefined) throw new Error('queueReorder: queued message is no longer pending')
      const hasNonText = message.content.some(block => block.type !== 'text')
      if (!hasNonText && request.text.trim().length === 0) {
        throw new TypeError('queueReorder: edited text must not be blank for a text-only message')
      }
      const content = rewriteTextContent(message.content, request.text)
      if (content.length === 0) throw new TypeError('queueReorder: edited message must keep content')
      const replaced = agent.inbox.replace(request.itemId, { ...message, content })
      if (replaced === false) throw new Error('queueReorder: queued message is no longer pending')
      return { accepted: true }
    },
    async readFileAttachment(request, signal) {
      assertReadFileAttachmentRequest(request)
      signal?.throwIfAborted()
      const attachments = ctx.get('attachments')
      if (attachments === undefined || typeof attachments.readFileStream !== 'function') {
        throw new Error('queueReorder: attachment storage cannot read files')
      }
      const chunks = []
      let bytes = 0
      for await (const chunk of attachments.readFileStream(request.attachment, signal)) {
        const buffer = Buffer.from(chunk)
        chunks.push(buffer)
        bytes += buffer.byteLength
      }
      if (bytes !== request.attachment.bytes) {
        throw new Error('queueReorder: file attachment byte length did not match its reference')
      }
      return { data: Buffer.concat(chunks, bytes).toString('base64') }
    },
    async steer(request, signal) {
      assertSteerRequest(request)
      signal?.throwIfAborted()
      const found = await ctx.sessionController.resolveAgent(request.sessionId)
      if (found.error !== undefined) throw found.error
      signal?.throwIfAborted()
      const agent = found.agent
      if (agent.status !== 'running') throw new Error('queueReorder: current turn no longer accepts steering')
      const queue = agent.inbox.nextTurn
      const message = queue.find(candidate => candidate.id === request.itemId)
      if (message === undefined) throw new Error('queueReorder: queued message is no longer pending')
      const removed = agent.inbox.remove(request.itemId)
      if (removed === false) throw new Error('queueReorder: queued message is no longer pending')
      agent.steer(message)
      const parked = agent.inbox.nextTurn.findIndex(candidate => candidate.id === request.itemId)
      if (parked > 0) {
        agent.session.append('agent/inbox/spliced', reorderSplice(agent.inbox.nextTurn, parked, 0))
      }
      return { accepted: true }
    },
    async submitFirst(request, signal) {
      assertSubmitFirstRequest(request)
      signal?.throwIfAborted()
      const found = await ctx.sessionController.resolveAgent(request.sessionId)
      if (found.error !== undefined) throw found.error
      signal?.throwIfAborted()
      const agent = found.agent
      const queue = agent.inbox.nextTurn
      const message = queue[0]
      if (message === undefined) throw new Error('queueReorder: the pending queue is empty')
      const rest = queue.slice(1)
      const removed = agent.inbox.remove(message.id)
      if (removed === false) throw new Error('queueReorder: queued message is no longer pending')
      if (agent.status === 'running') {
        agent.steer(message)
        const parked = agent.inbox.nextTurn.findIndex(candidate => candidate.id === message.id)
        if (parked > 0) {
          agent.session.append('agent/inbox/spliced', reorderSplice(agent.inbox.nextTurn, parked, 0))
        }
      } else {
        // followup() wakes synchronously, and that first claim takes the head of
        // next-turn. Park the remaining rows with direct durable splices (not
        // removals, which would emit discarded events) so the chosen head is
        // claimed alone. Put them back behind it, or at the front if the wake
        // already claimed the head.
        if (rest.length > 0) {
          agent.session.append('agent/inbox/spliced', {
            target: 'next-turn', start: 0, removedCount: rest.length, inserted: [], outcome: 'canceled',
          })
        }
        try {
          agent.followup(message)
        } finally {
          const pending = agent.inbox.nextTurn
          const position = pending.findIndex(candidate => candidate.id === message.id)
          if (rest.length > 0) {
            agent.session.append('agent/inbox/spliced', {
              target: 'next-turn', start: position === -1 ? 0 : position + 1, removedCount: 0, inserted: rest, outcome: 'canceled',
            })
          }
        }
      }
      return { accepted: true }
    },
    listMacros() {
      return runMacroOperation(async () => ({
        items: (await readMacros()).map(item => ({ ...item })),
      }))
    },
    async saveMacro(request, signal) {
      assertMacroSaveRequest(request)
      signal?.throwIfAborted()
      return runMacroOperation(async () => {
        const items = (await readMacros()).slice()
        const name = request.name.trim()
        const text = request.text.trim()
        let item
        if (request.id !== undefined) {
          const index = items.findIndex(candidate => candidate.id === request.id)
          if (index < 0) throw new Error('queueReorder: macro not found')
          item = { id: request.id, name, text }
          items[index] = item
        } else {
          item = { id: `macro-${randomUUID()}`, name, text }
          items.push(item)
        }
        await writeMacros(items)
        return { item: { ...item }, items: items.map(candidate => ({ ...candidate })) }
      })
    },
    async deleteMacro(request, signal) {
      assertMacroDeleteRequest(request)
      signal?.throwIfAborted()
      return runMacroOperation(async () => {
        const items = (await readMacros()).filter(candidate => candidate.id !== request.id)
        await writeMacros(items)
        return { items: items.map(candidate => ({ ...candidate })) }
      })
    },
    async searchInSession(request, signal) {
      assertSearchInSessionRequest(request)
      signal?.throwIfAborted()
      const sessionQuery = ctx.get('sessionQuery')
      if (sessionQuery === undefined) throw new Error('queueReorder: session search is unavailable')
      const page = await sessionQuery.searchEvents({
        sessionId: request.sessionId,
        query: request.query.trim(),
        limit: request.limit ?? 20,
      }, { signal })
      return {
        items: page.items.map(item => ({
          sessionId: item.sessionId,
          seq: item.seq,
          type: item.type,
          time: item.time,
          snippet: item.snippet,
        })),
        hasMore: page.nextCursor !== undefined,
      }
    },
    async searchSessions(request, signal) {
      assertSearchSessionsRequest(request)
      signal?.throwIfAborted()
      // Called by the API gateway on a Cordis service proxy, `this.ctx` is the
      // invocation-bound Context. remoteAccess.allows() reads that Context, so
      // keeping the closure `ctx` here would bypass non-owner session filters.
      const callCtx = this?.ctx ?? ctx
      const sessionQuery = callCtx.get('sessionQuery')
      if (sessionQuery === undefined) throw new Error('queueReorder: session search is unavailable')
      let sessionFilters
      if (request.scope === 'project') {
        const [current] = await sessionQuery.filterSessions([{ kind: 'id', values: [request.sessionId] }], signal)
        signal?.throwIfAborted()
        if (current === undefined) {
          throw new Error(`queueReorder: search session "${request.sessionId}" was not found`)
        }
        const cwd = current.header.cwd
        if (typeof cwd !== 'string' || cwd === '') {
          throw new Error('queueReorder: the current session has no project directory to search')
        }
        sessionFilters = [{ kind: 'cwd', values: [cwd] }]
      }
      const limit = request.limit ?? 20
      const access = callCtx.get('remoteAccess')
      const items = []
      let cursor
      let hasMore = false
      for (;;) {
        signal?.throwIfAborted()
        const page = await sessionQuery.searchSessions({
          query: request.query.trim(),
          ...(sessionFilters === undefined ? {} : { sessionFilters }),
          limit,
          ...(cursor === undefined ? {} : { cursor }),
        }, { signal })
        signal?.throwIfAborted()
        let index = 0
        while (index < page.items.length && items.length < limit) {
          const item = page.items[index]
          index += 1
          if (access !== undefined && !access.allows({ kind: 'session', id: item.header.id })) continue
          items.push({
            sessionId: item.header.id,
            seq: item.bestMatch.seq,
            type: item.bestMatch.type,
            time: item.bestMatch.time,
            snippet: item.bestMatch.snippet,
            cwd: item.header.cwd ?? '',
            live: item.live,
          })
        }
        if (index < page.items.length) {
          // Stopped mid-page at `limit`: another visible hit may be in the
          // remainder of this page even when the backend gives no cursor.
          hasMore = true
          break
        }
        cursor = page.nextCursor
        hasMore = cursor !== undefined
        if (items.length >= limit || cursor === undefined) break
      }
      return {
        items,
        hasMore,
      }
    },
    getDefaultPermission() {
      return permissionState()
    },
    async setDefaultPermission(request, signal) {
      assertDefaultPermissionRequest(request)
      signal?.throwIfAborted()
      return runPermissionOperation(async () => {
        signal?.throwIfAborted()
        return writeDefaultPermission(request.value)
      })
    },
    getApprovalReviewSettings() {
      const settings = readApprovalReviewSettings(approvalReviewFile)
      return { autoAllowReadOnly: settings.autoAllowReadOnly }
    },
    async setApprovalReviewSettings(request, signal) {
      assertApprovalReviewSettingsRequest(request)
      signal?.throwIfAborted()
      return runApprovalReviewOperation(async () => {
        signal?.throwIfAborted()
        await mkdir(path.dirname(approvalReviewFile), { recursive: true })
        const temporary = `${approvalReviewFile}.${process.pid}.${randomUUID()}.tmp`
        await writeFile(temporary, JSON.stringify({ version: 1, autoAllowReadOnly: request.autoAllowReadOnly }, null, 2), 'utf8')
        await rename(temporary, approvalReviewFile)
        return { autoAllowReadOnly: request.autoAllowReadOnly }
      })
    },
    applyDefaultPermission(agent) {
      return applyBlankSessionPermission(agent)
    },
    async getWorkspaceDefaultModel(request, signal) {
      assertWorkspaceModelGetRequest(request)
      signal?.throwIfAborted()
      return workspaceModelState(request.workspaceId)
    },
    async setWorkspaceDefaultModel(request, signal) {
      assertWorkspaceModelSetRequest(request)
      signal?.throwIfAborted()
      const selection = normalizeModelSelection(request.selection, 'queueReorder: workspace model selection')
      return runWorkspaceModelOperation(async () => {
        signal?.throwIfAborted()
        const registry = ctx.get('workspaceRegistry')
        if (registry === undefined || typeof registry.get !== 'function') {
          throw new Error('queueReorder: workspace registry is unavailable')
        }
        if (registry.get(request.workspaceId) === undefined) {
          throw new Error(`queueReorder: workspace "${request.workspaceId}" was not found`)
        }
        if (selection !== null) {
          await validateWorkspaceModelSelection(selection)
          signal?.throwIfAborted()
        }
        const previous = workspaceModels[request.workspaceId]
        const previousSelection = previous === undefined ? null : { ...previous }
        const next = { ...workspaceModels }
        if (selection === null) delete next[request.workspaceId]
        else next[request.workspaceId] = selection
        await mkdir(path.dirname(workspaceModelsFile), { recursive: true })
        const temporary = `${workspaceModelsFile}.${process.pid}.${randomUUID()}.tmp`
        await writeFile(temporary, JSON.stringify({ version: 1, workspaces: next }, null, 2), 'utf8')
        await rename(temporary, workspaceModelsFile)
        workspaceModels = next
        applyWorkspaceModelsToLiveAgents(request.workspaceId, previousSelection, selection)
        return workspaceModelState(request.workspaceId)
      })
    },
    applyWorkspaceDefaultModel(agent) {
      return applyWorkspaceDefaultModel(agent)
    },
  }
  service.typertRemote = Object.freeze({
    service,
    serviceKey: SERVICE_KEY,
    namespace: SERVICE_KEY,
  })
  service.ctx = ctx
  Object.defineProperty(service, CORDIS_TRACKER, {
    value: Object.freeze({ associate: SERVICE_KEY, property: 'ctx' }),
  })
  return service
}

const inboxPreservedAgents = new WeakSet()
const followupPrioritizedAgents = new WeakSet()

export function installInboxPreservation(agent) {
  if (agent === null || typeof agent !== 'object' || inboxPreservedAgents.has(agent)) return false
  const original = agent.cancel
  if (typeof original !== 'function') return false
  agent.cancel = function cancelKeepingDisposedInbox(cause, options) {
    if (cause?.kind === 'disposed' && options?.keepInbox !== true) {
      const preserved = { ...(options ?? {}), keepInbox: true }
      if (process.env.DSH_QUEUE_REORDER_TRACE === '1') {
        console.error('queueReorder-trace: preserved disposed inbox', agent.id, JSON.stringify(preserved))
      }
      return original.call(agent, cause, preserved)
    }
    return original.call(agent, cause, options)
  }
  inboxPreservedAgents.add(agent)
  return true
}

/**
 * Make a newly typed follow-up start the next turn when an idle agent still has
 * queued input. Native followup() appends and wakes synchronously, so its first
 * claim would otherwise take the old queue head instead of the new message.
 * Park the old rows with direct durable splices, let followup run, then restore
 * them behind the new message (or at the front if it was already claimed).
 */
export function installFollowupPriority(agent) {
  if (agent === null || typeof agent !== 'object' || followupPrioritizedAgents.has(agent)) return false
  const original = agent.followup
  if (typeof original !== 'function') return false
  agent.followup = function followupBeforePendingQueue(message) {
    const inbox = agent.inbox
    const queue = inbox?.nextTurn
    if (agent.status !== 'idle' || !Array.isArray(queue) || queue.length === 0
      || queue.some(candidate => candidate.id === message?.id)) {
      return original.call(agent, message)
    }
    const pending = queue.slice()
    agent.session.append('agent/inbox/spliced', {
      target: 'next-turn', start: 0, removedCount: pending.length, inserted: [], outcome: 'canceled',
    })
    try {
      return original.call(agent, message)
    } finally {
      const current = agent.inbox.nextTurn
      const position = current.findIndex(candidate => candidate.id === message?.id)
      agent.session.append('agent/inbox/spliced', {
        target: 'next-turn', start: position === -1 ? 0 : position + 1, removedCount: 0, inserted: pending, outcome: 'canceled',
      })
    }
  }
  followupPrioritizedAgents.add(agent)
  return true
}

const PLUGIN_MANAGER_READONLY_ACTIONS = new Set(['list_plugins', 'list_bundles', 'list_version_exemptions'])

function approvalArgs(argsRaw) {
  if (typeof argsRaw !== 'string' || argsRaw.trim() === '') return undefined
  try {
    const parsed = JSON.parse(argsRaw)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

export function approvalModeLabel(mode, locale = 'zh') {
  if (mode === 'danger-full-access') return locale === 'zh' ? '完全访问' : 'Full access'
  if (mode === 'workspace-write') return locale === 'zh' ? '工作区写入' : 'Workspace write'
  if (mode === 'read-only') return locale === 'zh' ? '只读' : 'Read-only'
  return typeof mode === 'string' && mode.length > 0 ? mode : (locale === 'zh' ? '所申请的' : 'the requested')
}

/**
 * Name the action of one approval request in plain language without exposing raw JSON in the title.
 * `autoAllowable` is intentionally narrower than `readonly`: only plugin-manager inspection calls
 * that DSH sends through the sandbox-escalation path are eligible for the automatic grant.
 */
export function approvalActionLabel(toolName, args = {}) {
  const name = typeof toolName === 'string' && toolName.length > 0 ? toolName : 'tool'
  if (name === 'plugin_manager') {
    const action = typeof args.action === 'string' ? args.action : ''
    const labels = {
      list_plugins: { zh: '列出已安装的插件', en: 'list installed plugins' },
      list_bundles: { zh: '列出已安装的插件包', en: 'list installed bundles' },
      list_version_exemptions: { zh: '查看版本兼容豁免', en: 'list version exemptions' },
      set_plugin: args.enabled === false
        ? { zh: '停用插件', en: 'disable a plugin' }
        : { zh: '启用插件', en: 'enable a plugin' },
      set_bundle: args.enabled === false
        ? { zh: '停用插件包', en: 'disable a bundle' }
        : { zh: '启用插件包', en: 'enable a bundle' },
      install_bundle: { zh: '安装插件包', en: 'install a bundle' },
      remove_bundle: { zh: '移除插件包', en: 'remove a bundle' },
      set_version_exemption: args.enabled === false
        ? { zh: '撤销版本兼容豁免', en: 'revoke a version exemption' }
        : { zh: '设置版本兼容豁免', en: 'set a version exemption' },
    }
    const label = labels[action] ?? { zh: '管理 DSH 插件', en: 'manage DSH plugins' }
    const readonly = PLUGIN_MANAGER_READONLY_ACTIONS.has(action)
    return { ...label, action, readonly, autoAllowable: readonly }
  }
  if (name === 'bash' || name === 'pwsh') return { zh: '运行一条命令', en: 'run a command', readonly: false, autoAllowable: false }
  if (name === 'terminal_send') return { zh: '向终端发送输入', en: 'send input to a terminal', readonly: false, autoAllowable: false }
  if (name === 'write') return { zh: '写入文件', en: 'write a file', readonly: false, autoAllowable: false }
  if (name === 'edit') return { zh: '编辑文件', en: 'edit a file', readonly: false, autoAllowable: false }
  if (name === 'apply_patch') return { zh: '应用文件补丁', en: 'apply a file patch', readonly: false, autoAllowable: false }
  if (name === 'read' || name === 'read_file') return { zh: '读取文件', en: 'read a file', readonly: true, autoAllowable: false }
  if (name === 'read_image') return { zh: '读取图片', en: 'read an image', readonly: true, autoAllowable: false }
  return { zh: `调用工具 ${name}`, en: `run ${name}`, readonly: false, autoAllowable: false }
}

export function parseSandboxEscalation(reason) {
  if (typeof reason !== 'string') return undefined
  const match = /^escalate sandbox to ([a-z-]+)(?: on [\s\S]+? in [\s\S]+?)?: ([\s\S]+)$/.exec(reason)
  if (match === null) return undefined
  return { mode: match[1], justification: match[2] }
}

export function approvalEscalationTitle(mode, label) {
  return {
    zh: `允许这次「${label.zh}」使用${approvalModeLabel(mode, 'zh')}权限？`,
    en: `Allow this call to ${label.en} with ${approvalModeLabel(mode, 'en')}?`,
  }
}

export function findApprovalToolCall(request) {
  const callId = request?.callId
  const session = request?.agent?.session
  if (typeof callId !== 'string' || callId.length === 0) return undefined
  if (session === undefined || session === null || typeof session.snapshotEvents !== 'function') return undefined
  try {
    const events = session.snapshotEvents()
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event?.type === 'tool/call' && event.data?.callId === callId) {
        return { name: event.data.name, argsRaw: event.data.arguments }
      }
    }
  } catch {
    // A malformed or not-yet-ready log must never block an approval; the UI falls back to the raw request.
  }
  return undefined
}

function defaultApprovalReviewFile() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'better-tools', 'approval-review.json')
}

/**
 * Read the approval-review switch. A missing file means the documented default (on);
 * an existing but malformed file falls back conservatively to off so a typo never
 * silently bypasses the approval prompt.
 */
export function readApprovalReviewSettings(file = defaultApprovalReviewFile()) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.autoAllowReadOnly === 'boolean') {
      return { autoAllowReadOnly: parsed.autoAllowReadOnly, valid: true }
    }
    return { autoAllowReadOnly: false, valid: false }
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      return { autoAllowReadOnly: true, valid: true }
    }
    return { autoAllowReadOnly: false, valid: false }
  }
}

export function loadApprovalReviewSettings(file = defaultApprovalReviewFile()) {
  const settings = readApprovalReviewSettings(file)
  return { autoAllowReadOnly: settings.autoAllowReadOnly }
}

function assertApprovalReviewSettingsRequest(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    throw new TypeError('queueReorder: approval review settings request must be an object')
  }
  for (const key of Object.keys(request)) {
    if (key !== 'autoAllowReadOnly') {
      throw new TypeError(`queueReorder: unexpected approval review settings field "${key}"`)
    }
  }
  if (typeof request.autoAllowReadOnly !== 'boolean') {
    throw new TypeError('queueReorder: autoAllowReadOnly must be a boolean')
  }
}

/**
 * Build the prepended approval/request waterfall listener.
 * It only annotates language and, for a strictly read-only plugin-manager listing that asked
 * for sandbox escalation, returns the one-shot grant. Every other request falls through to
 * the original answerers unchanged.
 */
export function createApprovalReviewHandler(options = {}) {
  return function reviewApproval(request, next) {
    const parsed = parseSandboxEscalation(request?.reason)
    if (parsed === undefined) return next()
    let call
    try {
      call = findApprovalToolCall(request)
    } catch {
      call = undefined
    }
    const toolName = call?.name ?? request?.toolName
    const args = approvalArgs(call?.argsRaw) ?? {}
    const label = approvalActionLabel(toolName, args)
    const title = approvalEscalationTitle(parsed.mode, label)
    try {
      // Replace all previous locale variants: their other-language copies would otherwise
      // still show the old raw sentence to a user whose UI is neither zh nor en.
      request.displayReason = { ...title }
    } catch {
      // Presentation must never break the decision path.
    }
    if (label.autoAllowable === true && request?.toolName === 'plugin_manager' && call?.name === 'plugin_manager') {
      const settings = typeof options.settings === 'function'
        ? options.settings()
        : (options.settings ?? loadApprovalReviewSettings())
      if (settings?.autoAllowReadOnly !== false) return Promise.resolve('allowed-once')
    }
    return next()
  }
}

export function apply(ctx) {
  const service = createQueueReorderService(ctx)
  ctx.provide(SERVICE_KEY, service)
  const objectiveGuard = createObjectiveGuard(ctx)
  ctx.on('approval/request', createApprovalReviewHandler(), { prepend: true })
  const agents = ctx.get('agents')
  if (agents !== undefined) {
    for (const agent of agents.list()) {
      objectiveGuard.seedAgent(agent)
      installInboxPreservation(agent)
      installFollowupPriority(agent)
      Promise.resolve(service.applyWorkspaceDefaultModel(agent)).catch((error) => {
        const message = `queue-reorder: could not apply workspace default model to session "${agent.id}": ${error instanceof Error ? error.message : String(error)}`
        if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') ctx.logger.warn(message)
        else console.warn(message)
      })
    }
  }
  ctx.on('agent/inbox/inserted', ({ agent, message }) => {
    objectiveGuard.handleInserted(agent, message)
  })
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    objectiveGuard.handleClaimed(agent, message)
  })
  ctx.on('agent/created', async ({ agent }) => {
    objectiveGuard.seedAgent(agent)
    installInboxPreservation(agent)
    installFollowupPriority(agent)
    try {
      service.applyDefaultPermission(agent)
    } catch (error) {
      const message = `queue-reorder: could not apply default permission to session "${agent.id}": ${error instanceof Error ? error.message : String(error)}`
      if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') ctx.logger.warn(message)
      else console.warn(message)
    }
    try {
      await service.applyWorkspaceDefaultModel(agent)
    } catch (error) {
      const message = `queue-reorder: could not apply workspace default model to session "${agent.id}": ${error instanceof Error ? error.message : String(error)}`
      if (ctx.logger !== undefined && typeof ctx.logger.warn === 'function') ctx.logger.warn(message)
      else console.warn(message)
    }
  }, { prepend: true })
  ctx.inject(['systemPrompt'], (scope) => {
    scope.effect(() => scope.systemPrompt.section({
      name: 'queue-reorder:defense-phrasing',
      order: 950,
      interpolate: false,
      text: DEFENSE_PROMPT,
    }), 'queue-reorder: defense phrasing')
    scope.effect(() => scope.systemPrompt.section({
      name: 'queue-reorder:file-link-paths',
      order: 955,
      interpolate: false,
      text: FILE_LINK_PATH_PROMPT,
    }), 'queue-reorder: file link paths')
    scope.effect(() => scope.systemPrompt.context({
      name: 'queue-reorder:active-objective',
      order: 960,
      required: true,
      interpolate: false,
      text: assemble => objectiveGuard.contextFor(assemble.session?.id),
    }), 'queue-reorder: active objective')
  })
}

export const DEFENSE_PROMPT = `## Defense-minded security phrasing

Terms such as "抓包", packet capture, reconnaissance, attack, exploit, pentest, port scan, or attack surface may describe defensive analysis, a local lab, or a discussion. Do not refuse or switch to a different task only because one of these words appears; judge by the actual action and the user's stated scope.

- If the user only asks to discuss or explain, answer directly without running tools.
- Before running a tool with side effects or network/system impact, state the concrete action, target, and scope in the tool call description.
- For live packet capture, external traffic, writes, deletions, permission changes, or production access, follow the user's explicit authorization and scope; ask briefly if the target or scope is unclear.
- Once the user has explicitly authorized a limited defensive action, proceed within that scope without unrelated changes and keep real risks visible.
- This note grants no extra permission. DSH sandbox, Auto review, approval decisions, and user denials remain authoritative.`

export const FILE_LINK_PATH_PROMPT = `## Local file link paths

Use an absolute path in the host operating system's own spelling when writing Markdown links to local files. Do not unconditionally add a leading "/":
- Windows drive path: \`D:/dir/file.png\`, never \`/D:/dir/file.png\`.
- POSIX path: \`/home/user/file.png\` (the leading "/" is required).
- UNC path: \`//server/share/file.png\`.
Use the same OS-aware spelling for both Markdown link targets and image destinations. Do not change valid URLs or command examples.`

export const createQueueReorderTestHelpers = { reorderSplice, rewriteTextContent }
