import fs from 'node:fs'
import path from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const root = process.argv[2]
const files = []
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === 'session.v4.jsonl.zstd') files.push(full)
  }
}
walk(root)
let bad = 0
for (const file of files) {
  try {
    const buffer = fs.readFileSync(file)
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
    const events = []
    for (const frame of frames) {
      const decoded = zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')
      for (const line of decoded.split(/\r?\n/)) if (line.trim() !== '') events.push(JSON.parse(line))
    }
    let openTurn = null
    let expectedStep = null
    let mismatches = 0
    for (const entry of events) {
      const event = entry.event ?? entry
      if (event.type === 'turn/start') { openTurn = event.data?.turn; expectedStep = 1 }
      if (event.type === 'step/start') {
        if (event.data?.turn !== openTurn || event.data?.step !== expectedStep) mismatches += 1
        else expectedStep += 1
      }
      if (event.type === 'turn/end') { openTurn = null; expectedStep = null }
    }
    if (mismatches > 0) { bad += 1; console.log(`${mismatches}\t${file}`) }
  } catch (error) {
    console.log(`ERROR\t${file}\t${String(error)}`)
  }
}
console.log(`SCANNED=${files.length} BAD=${bad}`)
