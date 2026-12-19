import zlib from 'node:zlib'
import fs from 'node:fs'
console.log('zstd', typeof zlib.zstdDecompressSync, process.versions.node)
const file = process.argv[2] ?? 'C:/Users/admin/.dsh/sessions/--D-works-make-my-dsh-better--/327b9333-ffa2-4fec-970e-fb0076705c59/session.v4.jsonl.zstd'
const buf = fs.readFileSync(file)
console.log('size', buf.length, 'magic', buf.subarray(0, 4).toString('hex'))
if (typeof zlib.zstdDecompressSync !== 'function') process.exit(2)
const out = zlib.zstdDecompressSync(buf).toString('utf8')
const lines = out.split('\n').filter(Boolean)
console.log('lines', lines.length, 'bytes', out.length)
console.log('first', lines[0]?.slice(0, 300))
console.log('last', lines.at(-1)?.slice(0, 300))
