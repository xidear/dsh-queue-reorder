import fs from 'node:fs'
import zlib from 'node:zlib'

const file = process.argv[2]
const buffer = fs.readFileSync(file)
const magic = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const starts = []
let index = buffer.indexOf(magic)
while (index !== -1) {
  starts.push(index)
  index = buffer.indexOf(magic, index + 4)
}
starts.push(buffer.length)
const parts = []
for (let i = 0; i < starts.length - 1; i += 1) {
  const frame = buffer.subarray(starts[i], starts[i + 1])
  try {
    parts.push(zlib.zstdDecompressSync(frame))
  } catch (error) {
    console.error(`frame ${i} at ${starts[i]} failed: ${String(error)}`)
  }
}
const text = Buffer.concat(parts).toString('utf8')
const lines = text.split('\n').filter(Boolean)
console.error(`decoded ${lines.length} lines, ${text.length} chars, ${starts.length - 1} frames`)
process.stdout.write(text)
