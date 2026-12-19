import fs from 'node:fs'
import { createZstdDecompress } from 'node:zlib'

const chunks = []
for await (const chunk of fs.createReadStream(process.argv[2]).pipe(createZstdDecompress())) chunks.push(chunk)
const text = Buffer.concat(chunks).toString('utf8')
console.log('length', text.length, 'newlines', (text.match(/\n/g) ?? []).length)
console.log(JSON.stringify(text.slice(0, 600)))
console.log(JSON.stringify(text.slice(-400)))
const lines = text.split(/\r?\n/)
for (const line of lines.slice(0, 3)) {
  try { const obj = JSON.parse(line); console.log(Object.keys(obj), obj.type, obj.seq, obj.kind) } catch (error) { console.log('parse error', String(error), JSON.stringify(line.slice(0,200))) }
}
