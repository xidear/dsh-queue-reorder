import fs from 'node:fs'
import path from 'node:path'

const archive = process.argv[2]
const term = process.argv[3]
const outputDir = process.argv[4]
const handle = fs.openSync(archive, 'r')
const sizeBytes = Buffer.alloc(16)
fs.readSync(handle, sizeBytes, 0, 16, 0)
const headerSize = sizeBytes.readUInt32LE(4)
const jsonSize = sizeBytes.readUInt32LE(12)
const headerBytes = Buffer.alloc(jsonSize)
fs.readSync(handle, headerBytes, 0, jsonSize, 16)
const header = JSON.parse(headerBytes.toString('utf8'))
const dataStart = 8 + headerSize
let count = 0

function walk(node, current) {
  const name = current === '' ? '' : `${current}/`
  for (const [key, value] of Object.entries(node.files ?? {})) {
    const next = name + key
    if (value.files !== undefined) {
      if (value.unpacked !== true) walk(value, next)
      continue
    }
    if (!next.startsWith(term) || value.unpacked === true || value.link !== undefined) continue
    const target = path.join(outputDir, next)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    const bytes = Buffer.alloc(value.size)
    fs.readSync(handle, bytes, 0, value.size, dataStart + Number(value.offset))
    fs.writeFileSync(target, bytes)
    console.log(next)
    count += 1
  }
}

walk(header, '')
fs.closeSync(handle)
console.log(`extracted ${count} files`)
