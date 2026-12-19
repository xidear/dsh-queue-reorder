import fs from 'node:fs'
import { zstdDecompressSync } from 'node:zlib'

const file = process.argv[2]
const buffer = fs.readFileSync(file)
const frames = []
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
  frames.push({ start, end: offset })
}
const events = []
for (const frame of frames) {
  const decoded = zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')
  for (const line of decoded.split(/\r?\n/)) {
    if (line.trim() !== '') events.push(JSON.parse(line))
  }
}
console.log(`frames=${frames.length} records=${events.length} first=${JSON.stringify(events[0]).slice(0,200)}`)
const kind = event => event.type
let openTurn = null
let expectedStep = null
for (let index = 0; index < events.length; index += 1) {
  const entry = events[index]
  const event = entry.event ?? entry
  if (entry.type === 'event' || entry.seq !== undefined || entry.event !== undefined) {
    if (event.type === 'turn/start') { openTurn = event.data?.turn; expectedStep = 1 }
    if (['turn/start','turn/end','step/start','step/end'].includes(event.type)) {
      if (event.type === 'step/start' && (event.data?.turn !== openTurn || event.data?.step !== expectedStep)) {
        console.log(`MISMATCH idx=${index} seq=${event.seq} openTurn=${openTurn} expectedStep=${expectedStep} actual=${JSON.stringify(event.data)}`)
        for (let back = Math.max(0, index - 8); back <= Math.min(events.length - 1, index + 4); back += 1) {
          const e = events[back].event ?? events[back]
          console.log(`  ${back} seq=${e.seq} ${e.type} ${JSON.stringify(e.data).slice(0,220)}`)
        }
      }
      if (event.type === 'step/start' && event.data?.turn === openTurn && event.data?.step === expectedStep) expectedStep += 1
    }
    if (event.type === 'turn/end') { openTurn = null; expectedStep = null }
  }
}
const lastEvent = events.at(-1)
console.log(`tail=${JSON.stringify(lastEvent).slice(0,1000)}`)
const fromSeq = process.argv[3] === undefined ? undefined : Number(process.argv[3])
if (fromSeq !== undefined) {
  for (const entry of events) {
    const event = entry.event ?? entry
    if (event.seq !== undefined && event.seq >= fromSeq) {
      console.log(`EVENT seq=${event.seq} time=${event.time === undefined ? '' : new Date(event.time).toISOString()} ${event.type} ${JSON.stringify(event.data).slice(0, 500)}`)
    }
  }
}
