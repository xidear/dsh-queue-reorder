export const QUEUE_REORDER_PACKAGE = 'dsh-queue-reorder'
export const QUEUE_REORDER_SERVICE = 'queueReorder'
export const QUEUE_REORDER_ENDPOINT = 'queueReorder/move'

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function createQueueReorderRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'itemId' && key !== 'toIndex') {
          throw new TypeError(`queueReorder: unexpected request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      if (typeof value.itemId !== 'string' || value.itemId.length === 0) {
        throw new TypeError('queueReorder: itemId must be a non-empty string')
      }
      if (!Number.isSafeInteger(value.toIndex) || value.toIndex < 0) {
        throw new TypeError('queueReorder: toIndex must be a non-negative safe integer')
      }
      return { sessionId: value.sessionId, itemId: value.itemId, toIndex: value.toIndex }
    },
  }
}

export function createQueueEditRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: edit request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'itemId' && key !== 'text') {
          throw new TypeError(`queueReorder: unexpected edit request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      if (typeof value.itemId !== 'string' || value.itemId.length === 0) {
        throw new TypeError('queueReorder: itemId must be a non-empty string')
      }
      if (typeof value.text !== 'string') {
        throw new TypeError('queueReorder: text must be a string')
      }
      return { sessionId: value.sessionId, itemId: value.itemId, text: value.text }
    },
  }
}

export function createQueueEditResultSchema() {
  return {
    parse(value) {
      if (!isRecord(value) || value.accepted !== true) {
        throw new TypeError('queueReorder: edit result must be accepted')
      }
      return { accepted: true }
    },
  }
}

export function createQueueSteerRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: steer request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'itemId') {
          throw new TypeError(`queueReorder: unexpected steer request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      if (typeof value.itemId !== 'string' || value.itemId.length === 0) {
        throw new TypeError('queueReorder: itemId must be a non-empty string')
      }
      return { sessionId: value.sessionId, itemId: value.itemId }
    },
  }
}

export function createQueueSubmitFirstRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: submitFirst request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId') throw new TypeError(`queueReorder: unexpected submitFirst request field "${key}"`)
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      return { sessionId: value.sessionId }
    },
  }
}

export function createMessageDeleteRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: deleteMessage request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'messageId' && key !== 'target') {
          throw new TypeError(`queueReorder: unexpected deleteMessage request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      if (typeof value.messageId !== 'string' || value.messageId.length === 0) {
        throw new TypeError('queueReorder: messageId must be a non-empty string')
      }
      if (value.target !== 'assistant-reply' && value.target !== 'user-turn') {
        throw new TypeError('queueReorder: target must be "assistant-reply" or "user-turn"')
      }
      return { sessionId: value.sessionId, messageId: value.messageId, target: value.target }
    },
  }
}

export function createMessageResendRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: resendMessage request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'messageId' && key !== 'text' && key !== 'mode') {
          throw new TypeError(`queueReorder: unexpected resendMessage request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) throw new TypeError('queueReorder: sessionId must be a non-empty string')
      if (typeof value.messageId !== 'string' || value.messageId.length === 0) throw new TypeError('queueReorder: messageId must be a non-empty string')
      if (typeof value.text !== 'string') throw new TypeError('queueReorder: resend text must be a string')
      if (value.mode !== 'rewind' && value.mode !== 'fork') throw new TypeError('queueReorder: resend mode must be "rewind" or "fork"')
      return { sessionId: value.sessionId, messageId: value.messageId, text: value.text, mode: value.mode }
    },
  }
}

export function createReadFileAttachmentRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: read file attachment request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'attachment') {
          throw new TypeError(`queueReorder: unexpected read file attachment request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: sessionId must be a non-empty string')
      }
      const attachment = value.attachment
      if (!isRecord(attachment)) throw new TypeError('queueReorder: read file attachment must be an object')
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
      return {
        sessionId: value.sessionId,
        attachment: { attachmentId: attachment.attachmentId, name: attachment.name, bytes: attachment.bytes },
      }
    },
  }
}

export function createMacroSaveRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: macro request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'id' && key !== 'name' && key !== 'text') {
          throw new TypeError(`queueReorder: unexpected macro request field "${key}"`)
        }
      }
      if (value.id !== undefined && (typeof value.id !== 'string' || value.id.length === 0)) {
        throw new TypeError('queueReorder: macro id must be a non-empty string when present')
      }
      if (typeof value.name !== 'string' || value.name.trim().length === 0) {
        throw new TypeError('queueReorder: macro name must not be blank')
      }
      if (value.name.trim().length > 120) throw new TypeError('queueReorder: macro name is too long')
      if (typeof value.text !== 'string' || value.text.trim().length === 0) {
        throw new TypeError('queueReorder: macro text must not be blank')
      }
      if (value.text.length > 50000) throw new TypeError('queueReorder: macro text is too long')
      return {
        ...(value.id === undefined ? {} : { id: value.id }),
        name: value.name,
        text: value.text,
      }
    },
  }
}

export function createMacroDeleteRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: macro delete request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'id') throw new TypeError(`queueReorder: unexpected macro delete field "${key}"`)
      }
      if (typeof value.id !== 'string' || value.id.length === 0) {
        throw new TypeError('queueReorder: macro id must be a non-empty string')
      }
      return { id: value.id }
    },
  }
}

export function createQueueReorderResultSchema() {
  return {
    parse(value) {
      if (!isRecord(value) || value.accepted !== true) {
        throw new TypeError('queueReorder: result must be accepted')
      }
      if (!Number.isSafeInteger(value.index) || value.index < 0) {
        throw new TypeError('queueReorder: result index must be a non-negative safe integer')
      }
      return { accepted: true, index: value.index }
    },
  }
}

const requestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueReorderRequest',
  description: 'Session, pending next-turn message, and its final zero-based position.',
  create: createQueueReorderRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      itemId: { type: 'string', minLength: 1 },
      toIndex: { type: 'integer', minimum: 0 },
    },
    required: ['sessionId', 'itemId', 'toIndex'],
    additionalProperties: false,
  },
})

const resultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueReorderResult',
  description: 'Whether the reorder committed and the message position after the move.',
  create: createQueueReorderResultSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      accepted: { type: 'boolean', const: true },
      index: { type: 'integer', minimum: 0 },
    },
    required: ['accepted', 'index'],
    additionalProperties: false,
  },
})

const editRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueEditRequest',
  description: 'Session, pending next-turn message, and its replacement text.',
  create: createQueueEditRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      itemId: { type: 'string', minLength: 1 },
      text: { type: 'string' },
    },
    required: ['sessionId', 'itemId', 'text'],
    additionalProperties: false,
  },
})

const editResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueEditResult',
  description: 'Whether the queued message text was updated.',
  create: createQueueEditResultSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      accepted: { type: 'boolean', const: true },
    },
    required: ['accepted'],
    additionalProperties: false,
  },
})

const steerRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueSteerRequest',
  description: 'Session and pending next-turn message selected for steering.',
  create: createQueueSteerRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      itemId: { type: 'string', minLength: 1 },
    },
    required: ['sessionId', 'itemId'],
    additionalProperties: false,
  },
})

const steerResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueSteerResult',
  description: 'Whether the selected queue item was accepted for steering.',
  create: createQueueEditResultSchema,
})

const submitFirstRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueSubmitFirstRequest',
  description: 'Session whose first pending next-turn message should be submitted now.',
  create: createQueueSubmitFirstRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
    },
    required: ['sessionId'],
    additionalProperties: false,
  },
})

const submitFirstResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueSubmitFirstResult',
  description: 'Whether the head of the pending queue was submitted to the session.',
  create: createQueueEditResultSchema,
})

const messageDeleteRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MessageDeleteRequest',
  description: 'Session, durable message id, and whether to delete its reply or whole turn.',
  create: createMessageDeleteRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      messageId: { type: 'string', minLength: 1 },
      target: { type: 'string', enum: ['assistant-reply', 'user-turn'] },
    },
    required: ['sessionId', 'messageId', 'target'],
    additionalProperties: false,
  },
})

const messageDeleteResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MessageDeleteResult',
  description: 'Whether the transcript message was removed from the model surface.',
  create: () => ({
    parse(value) {
      if (!isRecord(value) || value.deleted !== true || !Number.isSafeInteger(value.turn)
        || !Number.isSafeInteger(value.removed) || value.removed < 0) {
        throw new TypeError('queueReorder: invalid message deletion result')
      }
      return { deleted: true, turn: value.turn, removed: value.removed }
    },
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      deleted: { type: 'boolean', const: true },
      turn: { type: 'integer', minimum: 0 },
      removed: { type: 'integer', minimum: 0 },
    },
    required: ['deleted', 'turn', 'removed'],
    additionalProperties: false,
  },
})

const readFileAttachmentRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueReadFileAttachmentRequest',
  description: 'Session and durable file attachment reference whose stored bytes should be read.',
  create: createReadFileAttachmentRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      attachment: {
        type: 'object',
        properties: {
          attachmentId: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1 },
          bytes: { type: 'integer', minimum: 0 },
        },
        required: ['attachmentId', 'name', 'bytes'],
        additionalProperties: false,
      },
    },
    required: ['sessionId', 'attachment'],
    additionalProperties: false,
  },
})

const readFileAttachmentResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueReadFileAttachmentResult',
  description: 'Base64-encoded bytes of a stored file attachment.',
  create: () => ({
    parse(value) {
      if (!isRecord(value) || typeof value.data !== 'string') {
        throw new TypeError('queueReorder: read file attachment result must contain base64 data')
      }
      return { data: value.data }
    },
  }),
  jsonSchema: {
    type: 'object',
    properties: { data: { type: 'string' } },
    required: ['data'],
    additionalProperties: false,
  },
})

export const QUEUE_DELETE_MESSAGE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/deleteMessage`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'deleteMessage',
  description: 'Delete one transcript reply (its turn\'s assistant/tool output) or one user message\'s whole turn from the model-visible surface without starting a turn or changing the queue.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session, durable message id, and target (assistant-reply or user-turn).',
    wire: 'request',
    source: 'json',
    codec: messageDeleteRequestCodec,
    strictCodec: messageDeleteRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: messageDeleteResultCodec,
})

export const QUEUE_REORDER_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#${QUEUE_REORDER_ENDPOINT}`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'move',
  description: 'Move a pending next-turn message to another position without changing its identity or content.',
  invocation: { kind: 'direct' },
  parameters: [
    {
      name: 'request',
      description: 'Session, pending next-turn message, and its final zero-based position.',
      wire: 'request',
      source: 'json',
      codec: requestCodec,
      strictCodec: requestCodec,
    },
  ],
  cancellation: { parameter: 'signal' },
  result: resultCodec,
})

export const QUEUE_EDIT_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/edit`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'edit',
  description: 'Replace a pending next-turn message text while preserving its images, files, identity, and source.',
  invocation: { kind: 'direct' },
  parameters: [
    {
      name: 'request',
      description: 'Session, pending next-turn message, and its replacement text.',
      wire: 'request',
      source: 'json',
      codec: editRequestCodec,
      strictCodec: editRequestCodec,
    },
  ],
  cancellation: { parameter: 'signal' },
  result: editResultCodec,
})

export const QUEUE_STEER_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/steer`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'steer',
  description: 'Steer the selected queued item; if DSH parks it back in next-turn after an aborted turn, bring it to the claim front so it is sent before the old head.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session and pending next-turn message selected for steering.',
    wire: 'request',
    source: 'json',
    codec: steerRequestCodec,
    strictCodec: steerRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: steerResultCodec,
})

export const QUEUE_SUBMIT_FIRST_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/submitFirst`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'submitFirst',
  description: 'Submit the first pending next-turn message to the session now: start a turn when idle or steer when running, leaving the rest queued.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session whose first pending next-turn message should be submitted now.',
    wire: 'request',
    source: 'json',
    codec: submitFirstRequestCodec,
    strictCodec: submitFirstRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: submitFirstResultCodec,
})

export const QUEUE_READ_FILE_ATTACHMENT_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/readFileAttachment`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'readFileAttachment',
  description: 'Read the stored bytes of a durable file attachment so a queued message can be returned to the composer with all of its files.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session and durable file attachment reference to read.',
    wire: 'request',
    source: 'json',
    codec: readFileAttachmentRequestCodec,
    strictCodec: readFileAttachmentRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: readFileAttachmentResultCodec,
})

const messageResendResultCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MessageResendResult',
  description: 'Acceptance of an edited message; fork returns the new child session id.',
  create: () => ({
    parse(value) {
      if (!isRecord(value) || value.accepted !== true) throw new TypeError('queueReorder: invalid resend result')
      if (value.mode !== 'rewind' && value.mode !== 'fork') throw new TypeError('queueReorder: invalid resend mode')
      if (!Number.isSafeInteger(value.turn) || value.turn < 0 || !Number.isSafeInteger(value.removed) || value.removed < 0) {
        throw new TypeError('queueReorder: invalid resend counters')
      }
      if (value.mode === 'rewind' && value.childId !== null) throw new TypeError('queueReorder: rewind result must have null childId')
      if (value.mode === 'fork' && (typeof value.childId !== 'string' || value.childId.length === 0)) {
        throw new TypeError('queueReorder: fork result must name its child session')
      }
      return { accepted: true, mode: value.mode, turn: value.turn, removed: value.removed, childId: value.childId }
    },
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      accepted: { type: 'boolean', const: true },
      mode: { type: 'string', enum: ['rewind', 'fork'] },
      turn: { type: 'integer', minimum: 0 },
      removed: { type: 'integer', minimum: 0 },
      childId: { anyOf: [{ type: 'string', minLength: 1 }, { type: 'null' }] },
    },
    required: ['accepted', 'mode', 'turn', 'removed', 'childId'],
    additionalProperties: false,
  },
})

const messageResendRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MessageResendRequest',
  description: 'Submitted user message to edit, its replacement text, and whether to clear later history or fork a child.',
  create: createMessageResendRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      messageId: { type: 'string', minLength: 1 },
      text: { type: 'string' },
      mode: { type: 'string', enum: ['rewind', 'fork'] },
    },
    required: ['sessionId', 'messageId', 'text', 'mode'],
    additionalProperties: false,
  },
})

export const QUEUE_RESEND_MESSAGE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/resendMessage`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'resendMessage',
  description: 'Resend an edited submitted user message: clear that turn and all later history in place, or fork a new session from before the turn and send there.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Source session and submitted message, replacement text, and rewind/fork mode.',
    wire: 'request',
    source: 'json',
    codec: messageResendRequestCodec,
    strictCodec: messageResendRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: messageResendResultCodec,
})

const macroSaveRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MacroSaveRequest',
  description: 'A macro to create, or an existing macro id with its replacement name and instruction text.',
  create: createMacroSaveRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', minLength: 1 },
      name: { type: 'string', minLength: 1, maxLength: 120 },
      text: { type: 'string', minLength: 1, maxLength: 50000 },
    },
    required: ['name', 'text'],
    additionalProperties: false,
  },
})

const macroDeleteRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#MacroDeleteRequest',
  description: 'Identity of the macro to delete.',
  create: createMacroDeleteRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      id: { type: 'string', minLength: 1 },
    },
    required: ['id'],
    additionalProperties: false,
  },
})

function macroResultCodec(name) {
  return Object.freeze({
    mode: 'strict',
    typeSymbol: `dsh-queue-reorder#${name}`,
    create: () => ({ parse: value => value }),
  })
}

const macroListResultCodec = macroResultCodec('MacroListResult')
const macroSaveResultCodec = macroResultCodec('MacroSaveResult')
const macroDeleteResultCodec = macroResultCodec('MacroDeleteResult')

export const MACRO_LIST_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/listMacros`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'listMacros',
  description: 'List the locally saved prompt macros.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: macroListResultCodec,
})

export const MACRO_SAVE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/saveMacro`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'saveMacro',
  description: 'Create a prompt macro, or update a saved macro by id.',
  invocation: { kind: 'direct' },
  parameters: [
    {
      name: 'request',
      description: 'Macro id when updating, plus its name and instruction text.',
      wire: 'request',
      source: 'json',
      codec: macroSaveRequestCodec,
      strictCodec: macroSaveRequestCodec,
    },
  ],
  cancellation: { parameter: 'signal' },
  result: macroSaveResultCodec,
})

export const MACRO_DELETE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/deleteMacro`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'deleteMacro',
  description: 'Delete a saved prompt macro by id.',
  invocation: { kind: 'direct' },
  parameters: [
    {
      name: 'request',
      description: 'Identity of the macro to delete.',
      wire: 'request',
      source: 'json',
      codec: macroDeleteRequestCodec,
      strictCodec: macroDeleteRequestCodec,
    },
  ],
  cancellation: { parameter: 'signal' },
  result: macroDeleteResultCodec,
})

export function createSearchInSessionRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: search request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'query' && key !== 'limit') {
          throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
        }
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: search sessionId must be a non-empty string')
      }
      if (typeof value.query !== 'string' || value.query.trim().length === 0) {
        throw new TypeError('queueReorder: search query must not be blank')
      }
      if (value.limit !== undefined && (!Number.isSafeInteger(value.limit) || value.limit < 1 || value.limit > 50)) {
        throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
      }
      return { sessionId: value.sessionId, query: value.query, ...(value.limit === undefined ? {} : { limit: value.limit }) }
    },
  }
}

export function createSearchSessionsRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: search request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'query' && key !== 'limit' && key !== 'scope' && key !== 'sessionId') {
          throw new TypeError(`queueReorder: unexpected search request field "${key}"`)
        }
      }
      if (typeof value.query !== 'string' || value.query.trim().length === 0) {
        throw new TypeError('queueReorder: search query must not be blank')
      }
      if (value.limit !== undefined && (!Number.isSafeInteger(value.limit) || value.limit < 1 || value.limit > 50)) {
        throw new TypeError('queueReorder: search limit must be an integer from 1 to 50')
      }
      if (value.scope !== undefined && value.scope !== 'all' && value.scope !== 'project') {
        throw new TypeError('queueReorder: search scope must be "all" or "project"')
      }
      if (value.scope === 'project') {
        if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
          throw new TypeError('queueReorder: project search requires a non-empty sessionId')
        }
      } else if (value.sessionId !== undefined) {
        throw new TypeError('queueReorder: search sessionId is only allowed with project scope')
      }
      return {
        query: value.query,
        ...(value.limit === undefined ? {} : { limit: value.limit }),
        ...(value.scope === undefined ? {} : { scope: value.scope }),
        ...(value.scope === 'project' ? { sessionId: value.sessionId } : {}),
      }
    },
  }
}

const searchInSessionRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#SearchInSessionRequest',
  description: 'Current session id, literal full-text query, and optional result limit.',
  create: createSearchInSessionRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      query: { type: 'string', minLength: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 50 },
    },
    required: ['sessionId', 'query'],
    additionalProperties: false,
  },
})

const searchSessionsRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#SearchSessionsRequest',
  description: 'Literal full-text query, optional session result limit, and optional project scope with the current session id.',
  create: createSearchSessionsRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', minLength: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 50 },
      scope: { type: 'string', enum: ['all', 'project'] },
      sessionId: { type: 'string', minLength: 1 },
    },
    required: ['query'],
    additionalProperties: false,
  },
})

export const SEARCH_IN_SESSION_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/searchInSession`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'searchInSession',
  description: 'Search persisted messages in one session through the session query index.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session id, query text, and optional result limit.',
    wire: 'request',
    source: 'json',
    codec: searchInSessionRequestCodec,
    strictCodec: searchInSessionRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: macroResultCodec('SearchInSessionResult'),
})

export const SEARCH_SESSIONS_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/searchSessions`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'searchSessions',
  description: 'Search persisted messages across visible sessions, or across the current session\'s project directory, through the session query index.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Query text, optional result limit, and optional project scope with the current session id.',
    wire: 'request',
    source: 'json',
    codec: searchSessionsRequestCodec,
    strictCodec: searchSessionsRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: macroResultCodec('SearchSessionsResult'),
})

export function createWorkspaceModelGetRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: workspace model request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'workspaceId') throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
      }
      if (typeof value.workspaceId !== 'string' || value.workspaceId.length === 0) {
        throw new TypeError('queueReorder: workspaceId must be a non-empty string')
      }
      return { workspaceId: value.workspaceId }
    },
  }
}

export function normalizeWorkspaceModelSelection(value) {
  if (value === null) return null
  if (!isRecord(value)) throw new TypeError('queueReorder: workspace model selection must be an object or null')
  for (const key of Object.keys(value)) {
    if (key !== 'provider' && key !== 'model' && key !== 'reasoningEffort') {
      throw new TypeError(`queueReorder: workspace model selection has unexpected field "${key}"`)
    }
  }
  if (typeof value.provider !== 'string' || value.provider.length === 0) {
    throw new TypeError('queueReorder: workspace model selection provider must be a non-empty string')
  }
  if (typeof value.model !== 'string' || value.model.length === 0) {
    throw new TypeError('queueReorder: workspace model selection model must be a non-empty string')
  }
  if (value.reasoningEffort !== undefined && (typeof value.reasoningEffort !== 'string' || value.reasoningEffort.length === 0)) {
    throw new TypeError('queueReorder: workspace model selection reasoningEffort must be a non-empty string when present')
  }
  return {
    provider: value.provider,
    model: value.model,
    ...(value.reasoningEffort === undefined ? {} : { reasoningEffort: value.reasoningEffort }),
  }
}

export function createWorkspaceModelSetRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: workspace model request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'workspaceId' && key !== 'selection') {
          throw new TypeError(`queueReorder: unexpected workspace model request field "${key}"`)
        }
      }
      if (typeof value.workspaceId !== 'string' || value.workspaceId.length === 0) {
        throw new TypeError('queueReorder: workspaceId must be a non-empty string')
      }
      if (!Object.prototype.hasOwnProperty.call(value, 'selection')) {
        throw new TypeError('queueReorder: selection must be provided')
      }
      return { workspaceId: value.workspaceId, selection: normalizeWorkspaceModelSelection(value.selection) }
    },
  }
}

export function createApprovalReviewSettingsRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: approval review settings request must be an object')
      const keys = Object.keys(value)
      if (keys.length === 0) throw new TypeError('queueReorder: approval review settings request must contain at least one field')
      for (const key of Object.keys(value)) {
        if (!['autoAllowReadOnly', 'reviewMode', 'reviewModelSource', 'reviewProvider', 'reviewModel'].includes(key)) {
          throw new TypeError(`queueReorder: unexpected approval review settings field "${key}"`)
        }
      }
      if (Object.hasOwn(value, 'autoAllowReadOnly') && typeof value.autoAllowReadOnly !== 'boolean') {
        throw new TypeError('queueReorder: autoAllowReadOnly must be a boolean')
      }
      if (Object.hasOwn(value, 'reviewMode') && value.reviewMode !== 'model' && value.reviewMode !== 'rules') {
        throw new TypeError('queueReorder: reviewMode must be "model" or "rules"')
      }
      if (Object.hasOwn(value, 'reviewModelSource') && value.reviewModelSource !== 'session' && value.reviewModelSource !== 'custom') {
        throw new TypeError('queueReorder: reviewModelSource must be "session" or "custom"')
      }
      if (Object.hasOwn(value, 'reviewProvider') && (typeof value.reviewProvider !== 'string' || value.reviewProvider.length > 200)) {
        throw new TypeError('queueReorder: reviewProvider must be a string of at most 200 characters')
      }
      if (Object.hasOwn(value, 'reviewModel') && (typeof value.reviewModel !== 'string' || value.reviewModel.length > 200)) {
        throw new TypeError('queueReorder: reviewModel must be a string of at most 200 characters')
      }
      return {
        ...(Object.hasOwn(value, 'autoAllowReadOnly') ? { autoAllowReadOnly: value.autoAllowReadOnly } : {}),
        ...(Object.hasOwn(value, 'reviewMode') ? { reviewMode: value.reviewMode } : {}),
        ...(Object.hasOwn(value, 'reviewModelSource') ? { reviewModelSource: value.reviewModelSource } : {}),
        ...(Object.hasOwn(value, 'reviewProvider') ? { reviewProvider: value.reviewProvider } : {}),
        ...(Object.hasOwn(value, 'reviewModel') ? { reviewModel: value.reviewModel } : {}),
      }
    },
  }
}

const approvalReviewSettingsRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#ApprovalReviewSettingsRequest',
  description: 'Approval-review settings: the one-shot read-only listing switch, the analysis mode (model or rules), and the selected model source/provider/model.',
  create: createApprovalReviewSettingsRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      autoAllowReadOnly: { type: 'boolean' },
      reviewMode: { type: 'string', enum: ['model', 'rules'] },
      reviewModelSource: { type: 'string', enum: ['session', 'custom'] },
      reviewProvider: { type: 'string', maxLength: 200 },
      reviewModel: { type: 'string', maxLength: 200 },
    },
    minProperties: 1,
    additionalProperties: false,
  },
})

export const APPROVAL_REVIEW_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getApprovalReviewSettings`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getApprovalReviewSettings',
  description: 'Read the effective approval-review setting, including conservative fallback for a malformed settings file.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: macroResultCodec('ApprovalReviewSettings'),
})

export const APPROVAL_REVIEW_SET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/setApprovalReviewSettings`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'setApprovalReviewSettings',
  description: 'Persist whether read-only plugin-manager listings are automatically granted once without showing an approval card.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Approval-review switch to persist.',
    wire: 'request',
    source: 'json',
    codec: approvalReviewSettingsRequestCodec,
    strictCodec: approvalReviewSettingsRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: macroResultCodec('ApprovalReviewSettings'),
})

export function createQueueSubmitSettingsRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: queue submit settings request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'enabled') throw new TypeError(`queueReorder: unexpected queue submit settings field "${key}"`)
      }
      if (typeof value.enabled !== 'boolean') {
        throw new TypeError('queueReorder: enabled must be a boolean')
      }
      return { enabled: value.enabled }
    },
  }
}

const queueSubmitSettingsRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#QueueSubmitSettingsRequest',
  description: 'Whether two consecutive Enter presses in an empty composer submit the first queued message.',
  create: createQueueSubmitSettingsRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: { enabled: { type: 'boolean' } },
    required: ['enabled'],
    additionalProperties: false,
  },
})

export const QUEUE_SUBMIT_SETTINGS_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getQueueSubmitSettings`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getQueueSubmitSettings',
  description: 'Read whether double-Enter queue-head submission is enabled, defaulting to on when no setting was saved.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: macroResultCodec('QueueSubmitSettings'),
})

export const QUEUE_SUBMIT_SETTINGS_SET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/setQueueSubmitSettings`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'setQueueSubmitSettings',
  description: 'Persist whether two consecutive Enter presses in an empty composer submit the first queued message.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Double-Enter queue-head submission switch to persist.',
    wire: 'request',
    source: 'json',
    codec: queueSubmitSettingsRequestCodec,
    strictCodec: queueSubmitSettingsRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: macroResultCodec('QueueSubmitSettings'),
})

const remoteDeploymentResultCodec = macroResultCodec('RemoteDeployment')

const remoteDeploymentConfigRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteDeploymentConfigRequest',
  description: 'Server domain, port, SSH login/key and optional DSH URL for the MMDB Remote deployment.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})

export const REMOTE_DEPLOYMENT_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getRemoteDeployment`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getRemoteDeployment',
  description: 'Read the saved MMDB Remote server settings and the latest deployment status (including its QR SVG and APK URL).',
  invocation: { kind: 'direct' },
  parameters: [],
  result: remoteDeploymentResultCodec,
})

export const REMOTE_DEPLOYMENT_SAVE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/setRemoteDeploymentConfig`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'setRemoteDeploymentConfig',
  description: 'Persist the MMDB Remote server information entered in the DSH 增强 settings panel.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Server domain, port, SSH account/key and optional DSH URL.',
    wire: 'request',
    source: 'json',
    codec: remoteDeploymentConfigRequestCodec,
    strictCodec: remoteDeploymentConfigRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: remoteDeploymentResultCodec,
})

export const REMOTE_DEPLOYMENT_START_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/deployRemoteDeployment`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'deployRemoteDeployment',
  description: 'One-click deploy or update: build the APK with the server URL baked in, upload the download site over SSH, and start its systemd user service.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: remoteDeploymentResultCodec,
})

const remoteCenterResultCodec = macroResultCodec('RemoteCenter')
const remoteCenterHostsResultCodec = macroResultCodec('RemoteCenterHosts')
const remoteCenterConfigRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteCenterConfigRequest',
  description: 'MMDB Remote center URL, shared code and this host name.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})
const remoteCenterSessionsRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteCenterSessionsRequest',
  description: 'Connected remote host whose sessions should be listed.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})
const remoteCenterHistoryRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteCenterHistoryRequest',
  description: 'Remote host, session and paging cursor whose transcript should be read.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})
const remoteCenterPromptRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteCenterPromptRequest',
  description: 'Remote host, session and text for one prompt sent through the MMDB Remote center.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})
const remoteCenterCancelRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#RemoteCenterCancelRequest',
  description: 'Remote host and session whose active turn should be cancelled.',
  create: () => ({ parse: value => value }),
  jsonSchema: { type: 'object' },
})

export const REMOTE_CENTER_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getRemoteCenter`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getRemoteCenter',
  description: 'Read this DSH host MMDB Remote center configuration, host id and connection status.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: remoteCenterResultCodec,
})

export const REMOTE_CENTER_SAVE_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/setRemoteCenterConfig`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'setRemoteCenterConfig',
  description: 'Persist the MMDB Remote center URL, shared code and host name, then join that center.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Center URL, shared code and host name.',
    wire: 'request',
    source: 'json',
    codec: remoteCenterConfigRequestCodec,
    strictCodec: remoteCenterConfigRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: remoteCenterResultCodec,
})

export const REMOTE_CENTER_HOSTS_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getRemoteCenterHosts`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getRemoteCenterHosts',
  description: 'List all DSH hosts registered at the MMDB Remote center with their online state.',
  invocation: { kind: 'direct' },
  parameters: [],
  result: remoteCenterHostsResultCodec,
})

export const REMOTE_CENTER_SESSIONS_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/remoteCenterListSessions`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'remoteCenterListSessions',
  description: 'Ask one connected DSH host for its session list through the MMDB Remote center.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Remote host whose sessions should be listed.',
    wire: 'request',
    source: 'json',
    codec: remoteCenterSessionsRequestCodec,
    strictCodec: remoteCenterSessionsRequestCodec,
  }],
  result: remoteCenterResultCodec,
})

export const REMOTE_CENTER_HISTORY_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/remoteCenterReadSession`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'remoteCenterReadSession',
  description: 'Read a read-only transcript page from one session on a connected DSH host through the MMDB Remote center.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Remote host, session, optional beforeSeq and maxMessages.',
    wire: 'request',
    source: 'json',
    codec: remoteCenterHistoryRequestCodec,
    strictCodec: remoteCenterHistoryRequestCodec,
  }],
  result: remoteCenterResultCodec,
})

export const REMOTE_CENTER_PROMPT_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/remoteCenterSendPrompt`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'remoteCenterSendPrompt',
  description: 'Send a prompt into one session of another DSH host through the MMDB Remote center.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Remote host, session and prompt text.',
    wire: 'request',
    source: 'json',
    codec: remoteCenterPromptRequestCodec,
    strictCodec: remoteCenterPromptRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: remoteCenterResultCodec,
})

export const REMOTE_CENTER_CANCEL_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/remoteCenterCancelSession`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'remoteCenterCancelSession',
  description: 'Cancel the active turn of one session on another DSH host through the MMDB Remote center.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Remote host and session to cancel.',
    wire: 'request',
    source: 'json',
    codec: remoteCenterCancelRequestCodec,
    strictCodec: remoteCenterCancelRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: remoteCenterResultCodec,
})

export function createApprovalAnalysisRequestSchema() {
  return {
    parse(value) {
      if (!isRecord(value)) throw new TypeError('queueReorder: approval analysis request must be an object')
      for (const key of Object.keys(value)) {
        if (key !== 'sessionId' && key !== 'callId') throw new TypeError(`queueReorder: unexpected approval analysis request field "${key}"`)
      }
      if (typeof value.sessionId !== 'string' || value.sessionId.length === 0) {
        throw new TypeError('queueReorder: approval analysis sessionId must be a non-empty string')
      }
      if (typeof value.callId !== 'string' || value.callId.length === 0) {
        throw new TypeError('queueReorder: approval analysis callId must be a non-empty string')
      }
      return { sessionId: value.sessionId, callId: value.callId }
    },
  }
}

const approvalAnalysisRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#ApprovalAnalysisRequest',
  description: 'Session and tool-call identity whose command/script explanation is requested.',
  create: createApprovalAnalysisRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      sessionId: { type: 'string', minLength: 1 },
      callId: { type: 'string', minLength: 1 },
    },
    required: ['sessionId', 'callId'],
    additionalProperties: false,
  },
})

export const APPROVAL_ANALYSIS_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getApprovalAnalysis`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getApprovalAnalysis',
  description: 'Read the cached model explanation (actual script/command behavior, evidence lines, severity) for one pending approval call.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Session and call identity.',
    wire: 'request',
    source: 'json',
    codec: approvalAnalysisRequestCodec,
    strictCodec: approvalAnalysisRequestCodec,
  }],
  result: macroResultCodec('ApprovalAnalysis'),
})

const workspaceModelGetRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#WorkspaceModelGetRequest',
  description: 'Identity of the workspace whose default model and model catalog are requested.',
  create: createWorkspaceModelGetRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: { workspaceId: { type: 'string', minLength: 1 } },
    required: ['workspaceId'],
    additionalProperties: false,
  },
})

const workspaceModelSetRequestCodec = Object.freeze({
  mode: 'strict',
  typeSymbol: 'dsh-queue-reorder#WorkspaceModelSetRequest',
  description: 'Workspace identity and its default model selection, or null to follow the DSH global default.',
  create: createWorkspaceModelSetRequestSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      workspaceId: { type: 'string', minLength: 1 },
      selection: {
        oneOf: [
          { type: 'null' },
          {
            type: 'object',
            properties: {
              provider: { type: 'string', minLength: 1 },
              model: { type: 'string', minLength: 1 },
              reasoningEffort: { type: 'string', minLength: 1 },
            },
            required: ['provider', 'model'],
            additionalProperties: false,
          },
        ],
      },
    },
    required: ['workspaceId', 'selection'],
    additionalProperties: false,
  },
})

export const WORKSPACE_MODEL_GET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/getWorkspaceDefaultModel`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'getWorkspaceDefaultModel',
  description: 'Read one workspace\'s default model selection and the currently available model catalog.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Workspace identity whose default model and catalog are requested.',
    wire: 'request',
    source: 'json',
    codec: workspaceModelGetRequestCodec,
    strictCodec: workspaceModelGetRequestCodec,
  }],
  result: macroResultCodec('WorkspaceModelState'),
})

export const WORKSPACE_MODEL_SET_DESCRIPTOR = Object.freeze({
  id: `${QUEUE_REORDER_PACKAGE}#queueReorder/setWorkspaceDefaultModel`,
  service: QUEUE_REORDER_SERVICE,
  namespace: QUEUE_REORDER_SERVICE,
  method: 'setWorkspaceDefaultModel',
  description: 'Persist a workspace\'s default model selection, or clear it to follow the DSH global default.',
  invocation: { kind: 'direct' },
  parameters: [{
    name: 'request',
    description: 'Workspace identity and its model selection, or null to follow the DSH global default.',
    wire: 'request',
    source: 'json',
    codec: workspaceModelSetRequestCodec,
    strictCodec: workspaceModelSetRequestCodec,
  }],
  cancellation: { parameter: 'signal' },
  result: macroResultCodec('WorkspaceModelState'),
})

export const TYPERT = {
  package: QUEUE_REORDER_PACKAGE,
  face: 'host',
  schemas: [],
  get invocations() {
    return [
      QUEUE_REORDER_DESCRIPTOR,
      QUEUE_EDIT_DESCRIPTOR,
      MACRO_LIST_DESCRIPTOR,
      MACRO_SAVE_DESCRIPTOR,
      MACRO_DELETE_DESCRIPTOR,
      SEARCH_IN_SESSION_DESCRIPTOR,
      SEARCH_SESSIONS_DESCRIPTOR,
      QUEUE_STEER_DESCRIPTOR,
      WORKSPACE_MODEL_GET_DESCRIPTOR,
      WORKSPACE_MODEL_SET_DESCRIPTOR,
      QUEUE_SUBMIT_FIRST_DESCRIPTOR,
      APPROVAL_REVIEW_GET_DESCRIPTOR,
      APPROVAL_REVIEW_SET_DESCRIPTOR,
      QUEUE_READ_FILE_ATTACHMENT_DESCRIPTOR,
      APPROVAL_ANALYSIS_GET_DESCRIPTOR,
      QUEUE_SUBMIT_SETTINGS_GET_DESCRIPTOR,
      QUEUE_SUBMIT_SETTINGS_SET_DESCRIPTOR,
      QUEUE_DELETE_MESSAGE_DESCRIPTOR,
      REMOTE_DEPLOYMENT_GET_DESCRIPTOR,
      REMOTE_DEPLOYMENT_SAVE_DESCRIPTOR,
      REMOTE_DEPLOYMENT_START_DESCRIPTOR,
      REMOTE_CENTER_GET_DESCRIPTOR,
      REMOTE_CENTER_SAVE_DESCRIPTOR,
      REMOTE_CENTER_HOSTS_DESCRIPTOR,
      REMOTE_CENTER_SESSIONS_DESCRIPTOR,
      REMOTE_CENTER_HISTORY_DESCRIPTOR,
      REMOTE_CENTER_PROMPT_DESCRIPTOR,
      REMOTE_CENTER_CANCEL_DESCRIPTOR,
      QUEUE_RESEND_MESSAGE_DESCRIPTOR,
    ]  },
  model: { services: [], events: [], objects: [] },
}
