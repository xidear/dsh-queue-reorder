import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const root = process.argv[2] ?? 'C:/Users/admin/.dsh/sessions'
let printed = 0
function analyze(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name.startsWith('session-') || entry.name.length === 36) {
        const file = path.join(full, 'session.v4.jsonl.zstd')
        if (fs.existsSync(file)) analyzeSession(file, entry.name)
        else analyze(full)
      } else analyze(full)
    }
  }
}
function analyzeSession(file, name) {
  let lines
  try {
    const out = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8')
    lines = out.split('\n').filter(Boolean)
  } catch (error) {
    console.log(`ERR ${name}: ${error.message}`)
    return
  }
  let queues = { 'next-turn': [], 'next-step': [] }
  let claim = { pending: [], interrupted: [] }
  let lastTurnEnd
  let lastStart
  let users = new Map()
  for (const line of lines) {
    let row
    try { row = JSON.parse(line) } catch { continue }
    if (row.type === 'session') continue
    const type = row.type ?? row.event?.type
    const ev = row.data ?? row.event?.data ?? row
    if (type === 'agent/inbox/spliced') {
      const { target, start, removedCount = 0, inserted = [], outcome } = ev
      const q = queues[target]
      const removed = q.splice(start, removedCount, ...inserted)
      if (removed.length > 0 && outcome !== 'canceled') claim.pending.push(...removed.map(m => m.id))
      if (removed.length > 0 && outcome === 'canceled') {
        const discarded = new Set(removed.map(m => m.id))
        for (const id of inserted.map(m => m.id)) discarded.delete(id)
        const keep = id => !discarded.has(id)
        claim.pending = claim.pending.filter(keep)
        claim.interrupted = claim.interrupted.filter(keep)
      }
    } else if (type === 'step/start') {
      claim.pending = []
    } else if (type === 'turn/end') {
      const kind = ev.reason?.kind
      lastTurnEnd = kind + (ev.reason?.reason?.kind ? `:${ev.reason.reason.kind}` : '')
      claim = { pending: [], interrupted: kind === 'interrupted' ? claim.pending : [] }
    } else if (type === 'turn/start') {
      lastStart = row.seq ?? row.event?.seq
    } else if (type === 'user/message' && ev.id) {
      users.set(ev.id, true)
    }
  }
  const pending = queues['next-turn'].length + queues['next-step'].length
  if (pending > 0 || claim.pending.length > 0 || claim.interrupted.length > 0) {
    printed += 1
    console.log(JSON.stringify({ name, file: path.basename(path.dirname(file)), nextTurn: queues['next-turn'].length, nextStep: queues['next-step'].length, claimPending: claim.pending.length, claimInterrupted: claim.interrupted.length, lastTurnEnd, nextTurnTexts: queues['next-turn'].map(m => (m.content?.filter(b => b.type === 'text').map(b => b.text).join('') ?? '').slice(0, 50)) }))
  }
}
analyze(root)
console.log('SESSIONS_WITH_LEFTOVER=' + printed)
