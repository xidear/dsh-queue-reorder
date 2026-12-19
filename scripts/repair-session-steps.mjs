import fs from 'node:fs'
import path from 'node:path'
import { constants, zstdCompressSync, zstdDecompressSync } from 'node:zlib'

const sessionsRoot = process.argv[2]
const backupsRoot = process.argv[3]
const apply = process.argv.includes('--apply')

function findLogs(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...findLogs(full))
    else if (entry.name === 'session.v4.jsonl.zstd') files.push(full)
  }
  return files
}

function scanFrames(buffer) {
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

function unwrap(entry) { return entry.event ?? entry }

function findMismatch(entries) {
  let openTurn = null
  let expectedStep = null
  for (let index = 0; index < entries.length; index += 1) {
    const event = unwrap(entries[index])
    if (event.type === 'turn/start') { openTurn = event.data?.turn; expectedStep = 1 }
    if (event.type === 'step/start' && (event.data?.turn !== openTurn || event.data?.step !== expectedStep)) {
      return { index, turn: openTurn, expectedStep, actualStep: event.data?.step }
    }
    if (event.type === 'step/start') expectedStep += 1
    if (event.type === 'turn/end') { openTurn = null; expectedStep = null }
  }
  return null
}

let repaired = 0
for (const file of findLogs(sessionsRoot)) {
  const original = fs.readFileSync(file)
  const entries = []
  for (const frame of scanFrames(original)) {
    const decoded = zstdDecompressSync(original.subarray(frame.start, frame.end)).toString('utf8')
    for (const line of decoded.split(/\r?\n/)) if (line.trim() !== '') entries.push(JSON.parse(line))
  }
  let mismatch = findMismatch(entries)
  if (mismatch === null) continue
  console.log(`FOUND ${file}`)
  let rounds = 0
  while (mismatch !== null) {
    rounds += 1
    if (rounds > 20) throw new Error(`too many repair rounds: ${file}`)
    const delta = mismatch.expectedStep - mismatch.actualStep
    if (!Number.isSafeInteger(delta) || delta <= 0) throw new Error(`unexpected step delta: ${JSON.stringify(mismatch)}`)
    for (let index = mismatch.index; index < entries.length; index += 1) {
      const event = unwrap(entries[index])
      if (index > mismatch.index && event.type === 'turn/end' && event.data?.turn === mismatch.turn) break
      if (event.data?.turn === mismatch.turn && Number.isSafeInteger(event.data?.step)) event.data.step += delta
      if (event.type === 'turn/end' && event.data?.turn === mismatch.turn) break
    }
    console.log(`  round=${rounds} turn=${mismatch.turn} old=${mismatch.actualStep} expected=${mismatch.expectedStep} delta=${delta} seq=${unwrap(entries[mismatch.index]).seq}`)
    mismatch = findMismatch(entries)
  }
  if (findMismatch(entries) !== null) throw new Error(`repair incomplete: ${file}`)
  repaired += 1
  if (!apply) continue
  const backupDir = path.join(backupsRoot, path.basename(path.dirname(file)))
  fs.mkdirSync(backupDir, { recursive: true })
  const backup = path.join(backupDir, 'session.v4.jsonl.zstd')
  if (!fs.existsSync(backup)) fs.copyFileSync(file, backup)
  const text = `${entries.map(entry => JSON.stringify(entry)).join('\n')}\n`
  const compressed = zstdCompressSync(Buffer.from(text, 'utf8'), { params: { [constants.ZSTD_c_checksumFlag]: 1 } })
  const temporary = `${file}.repair.tmp`
  fs.writeFileSync(temporary, compressed)
  fs.renameSync(temporary, file)
  const check = []
  const verified = fs.readFileSync(file)
  for (const frame of scanFrames(verified)) {
    const decoded = zstdDecompressSync(verified.subarray(frame.start, frame.end)).toString('utf8')
    for (const line of decoded.split(/\r?\n/)) if (line.trim() !== '') check.push(JSON.parse(line))
  }
  if (check.length !== entries.length || findMismatch(check) !== null) throw new Error(`verification failed: ${file}`)
  console.log(`  wrote ${file} backup=${backup}`)
}
console.log(`REPAIRED=${repaired} APPLY=${apply}`)
