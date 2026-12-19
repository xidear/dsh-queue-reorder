import fs from 'node:fs'

const archive = process.argv[2]
const mode = process.argv[3]
const term = process.argv[4] ?? ''
const number = Number(process.argv[5] ?? 60)
const textTerm = process.argv[6] ?? ''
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
  if (count >= number) return
  const name = current === '' ? '' : `${current}/`
  for (const [key, value] of Object.entries(node.files ?? {})) {
    if (count >= number) return
    const next = name + key
    if (value.files !== undefined) {
      if (value.unpacked !== true) walk(value, next)
      continue
    }
    if (!next.includes(term) || value.unpacked === true || value.link !== undefined) continue
    if (mode === 'list') {
      console.log(`${next}\t${value.size ?? 0}`)
      count += 1
      continue
    }
    if (mode === 'grep') {
      if (!/\.(mjs|cjs|js|ts|tsx|md|json|yml|yaml)$/.test(next) || value.size > number * 1024) continue
      const bytes = Buffer.alloc(value.size)
      fs.readSync(handle, bytes, 0, value.size, dataStart + Number(value.offset))
      const lines = bytes.toString('utf8').split(/\r?\n/)
      for (let index = 0; index < lines.length; index += 1) {
        if (!lines[index].includes(textTerm)) continue
        console.log(`${next}:${index + 1}: ${lines[index].trim().slice(0, 260)}`)
        count += 1
        if (count >= number) break
      }
    }
  }
}

walk(header, '')
fs.closeSync(handle)
