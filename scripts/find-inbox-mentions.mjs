import fs from 'node:fs'
import path from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const root = process.argv[2]
const term = process.argv[3]
const sinceMs = Number(process.argv[4] ?? 0)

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

for (const file of findLogs(root)) {
  const stat = fs.statSync(file)
  if (stat.mtimeMs < sinceMs) continue
  const buffer = fs.readFileSync(file)
  const recent = []
  let matched = false
  try {
    for (const frame of framesOf(buffer)) {
      const decoded = zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')
      for (const line of decoded.split(/\r?\n/)) {
        if (line.trim() === '') continue
        const entry = JSON.parse(line)
        const event = entry.event ?? entry
        if (event.seq !== undefined) {
          recent.push(event)
          if (recent.length > 14) recent.shift()
        }
        if (event.type === 'agent/inbox/spliced' && JSON.stringify(event.data?.inserted ?? []).includes(term)) matched = true
      }
    }
  } catch { continue }
  if (!matched) continue
  console.log(`FILE ${file} mtime=${new Date(stat.mtimeMs).toISOString()}`)
  for (const event of recent) {
    const text = JSON.stringify(event.data ?? {}).slice(0, 260)
    console.log(`  seq=${event.seq} time=${new Date(event.time ?? 0).toISOString()} ${event.type} ${text}`)
  }
}
