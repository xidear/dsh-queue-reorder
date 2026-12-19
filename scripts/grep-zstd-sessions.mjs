import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const root = process.argv[2]
const term = process.argv[3]
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const file = path.join(root, entry.name, 'session.v4.jsonl.zstd')
  if (!fs.existsSync(file)) continue
  let text
  try {
    text = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8')
  } catch (error) {
    console.log(entry.name, 'ERROR', String(error))
    continue
  }
  const lines = text.split('\n')
  let count = 0
  let first = ''
  for (const line of lines) {
    if (!line.includes(term)) continue
    count += 1
    if (first === '') first = line.slice(0, 500)
  }
  if (count > 0) {
    console.log(`${entry.name} count=${count}`)
    console.log(`  first: ${first}`)
  }
}
