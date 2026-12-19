import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { zstdDecompressSync } from 'node:zlib'

export function readSessionFrames(file) {
  const buffer = fs.readFileSync(file)
  const events = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    if (buffer.readUInt32LE(offset) !== 0xFD2FB528) throw new Error(`bad magic at ${offset}`)
    offset += 4
    const descriptor = buffer.readUInt8(offset)
    offset += 1
    const fcsFlag = descriptor >>> 6
    const single = (descriptor & 0x20) !== 0
    const hasChecksum = (descriptor & 0x04) !== 0
    const dictFlag = descriptor & 0x03
    const dictBytes = dictFlag === 3 ? 4 : dictFlag
    const fcsBytes = fcsFlag === 0 ? (single ? 1 : 0) : 1 << fcsFlag
    offset += (single ? 0 : 1) + dictBytes + fcsBytes
    for (;;) {
      const header = buffer.readUIntLE(offset, 3)
      offset += 3
      const last = (header & 1) !== 0
      const type = (header >>> 1) & 3
      const size = header >>> 3
      offset += type === 1 ? 1 : size
      if (last) break
    }
    if (hasChecksum) offset += 4
    const decoded = zstdDecompressSync(buffer.subarray(start, offset)).toString('utf8')
    for (const line of decoded.split(/\r?\n/)) {
      if (line.trim() !== '') events.push(JSON.parse(line))
    }
  }
  return events
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] !== undefined) {
  const root = process.argv[2]
  for (const project of fs.readdirSync(root)) {
    const projectDir = path.join(root, project)
    if (!fs.statSync(projectDir).isDirectory()) continue
    console.log(`PROJECT ${project}`)
    for (const session of fs.readdirSync(projectDir)) {
      const file = path.join(projectDir, session, 'session.v4.jsonl.zstd')
      if (!fs.existsSync(file)) continue
      const entries = readSessionFrames(file)
      let cwd = ''
      let title = ''
      let firstUser = ''
      let assistantChars = 0
      const kinds = new Map()
      for (const entry of entries) {
        if (entry.type === 'session') cwd = entry.cwd ?? ''
        const event = entry.event ?? entry
        if (event.type !== undefined) kinds.set(event.type, (kinds.get(event.type) ?? 0) + 1)
        if (typeof event.type === 'string' && event.type.includes('title')) title = JSON.stringify(event.data ?? '').slice(0, 120)
        const data = event.data ?? {}
        const text = typeof data.text === 'string' ? data.text : (Array.isArray(data.content) ? data.content.map(block => block.text ?? '').join('') : '')
        if (!firstUser && text.trim() !== '' && event.type !== 'session' && !event.type.includes('system')) firstUser = `${event.type}:${text.replace(/\s+/gu, ' ').slice(0, 100)}`
        if (event.type === 'assistant/message') assistantChars += JSON.stringify(data).length
      }
      console.log(`  ${session} cwd=${cwd} title=${title} assistantChars=${assistantChars}`)
      console.log(`    first=${firstUser}`)
      console.log(`    kinds=${JSON.stringify([...kinds.entries()])}`)
    }
  }
}
