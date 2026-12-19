import fs from 'node:fs'
import { createZstdDecompress } from 'node:zlib'

const file = process.argv[2]
const chunks = []
for await (const chunk of fs.createReadStream(file).pipe(createZstdDecompress())) chunks.push(chunk)
const text = Buffer.concat(chunks).toString('utf8')
const lines = text.trim().split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line))
console.log(`lines=${lines.length} firstKeys=${Object.keys(lines[0] ?? {}).join(',')}`)
const interesting = new Set(['turn/start', 'turn/end', 'step/start', 'step/end'])
let turn = null
let nextStep = null
for (const entry of lines) {
  const event = entry.event ?? entry
  if (interesting.has(event.type)) {
    if (event.type === 'turn/start') { turn = event.data?.turn; nextStep = 1 }
    const textData = JSON.stringify(event.data ?? {})
    console.log(`${event.seq}\t${event.time}\t${event.type}\t${textData}`)
    if (event.type === 'turn/end') { turn = null; nextStep = null }
  }
}
console.log(`tail=${JSON.stringify(lines.at(-1)).slice(0,1200)}`)
