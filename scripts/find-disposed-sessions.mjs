import fs from 'node:fs'
import path from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const root = process.argv[2]
const sinceMs = Number(process.argv[3] ?? 0)

function framesOf(buffer) {
  const frames = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    offset += 4
    const descriptor = buffer.readUInt8(offset)
    offset += 1
    const fcsFlag = descriptor >>> 6
    const single = (descriptor & 0x20) !== 0
    const hasChecksum = (descriptor & 0x04) !== 0
    const dictFlag = descriptor & 0x03
    const fcsBytes = fcsFlag === 0 ? (single ? 1 : 0) : 1 << fcsFlag
    offset += (single ? 0 : 1) + (dictFlag === 3 ? 4 : dictFlag) + fcsBytes
    for (;;) {
      const header = buffer.readUIntLE(offset, 3)
      offset += 3
      const last = (header & 1) !== 0
      const type = (header >>> 1) & 3
      offset += type === 1 ? 1 : header >>> 3
      if (last) break
    }
    if (hasChecksum) offset += 4
    frames.push({ start, end: offset })
  }
  return frames
}
function findLogs(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...findLogs(full))
    else if (entry.name === 'session.v4.jsonl.zstd') files.push(full)
  }
  return files
}
const summarize = event => {
  const data = event.data ?? {}
  const content = data.content ?? data.inserted?.[0]?.content ?? data.message?.content
  let text = ''
  if (Array.isArray(content)) {
    if (typeof content[0] === 'string') text = content.join(' ')
    else text = content.filter(b => b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('').slice(0, 70).replace(/\n/g, ' ')
  }
  return `${event.type} ${JSON.stringify({ turn: data.turn, step: data.step, target: data.target, start: data.start, removed: data.removedCount, reason: data.reason?.kind ?? data.reason?.reason?.kind })} ${text}`.slice(0, 180)
}
for (const file of findLogs(root)) {
  const stat = fs.statSync(file)
  if (stat.mtimeMs < sinceMs) continue
  const buffer = fs.readFileSync(file)
  const events = []
  try {
    for (const frame of framesOf(buffer)) {
      const decoded = zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')
      for (const line of decoded.split(/\r?\n/)) if (line.trim() !== '') events.push(JSON.parse(line).event ?? JSON.parse(line))
    }
  } catch { continue }
  const queues = { 'next-turn': [], 'next-step': [] }
  let lastDisposed = -1
  for (let i = 0; i < events.length; i += 1) {
    const event = events[i]
    if (event.type === 'agent/inbox/spliced') {
      const { target, start, removedCount = 0, inserted } = event.data
      const next = queues[target].slice()
      next.splice(start, removedCount, ...inserted)
      queues[target] = next
    }
    if (event.type === 'turn/end' && event.data?.reason?.kind === 'aborted' && event.data?.reason?.reason?.kind === 'disposed') lastDisposed = i
  }
  if (lastDisposed < 0) continue
  console.log(`FILE ${file} mtime=${new Date(stat.mtimeMs).toISOString()} disposedAtSeq=${events[lastDisposed].seq}`)
  for (let i = Math.max(0, lastDisposed - 5); i < events.length; i += 1) {
    const e = events[i]
    if (i > lastDisposed + 20 && e.type !== 'agent/inbox/spliced') continue
    console.log(`  ${i === lastDisposed ? '>>' : '  '} seq=${e.seq} ${summarize(e)}`)
  }
}
