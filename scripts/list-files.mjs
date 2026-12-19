import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2] ?? '.')
const pattern = process.argv[3] ? new RegExp(process.argv[3], 'i') : null
const maxFiles = Number(process.argv[4] ?? 400)
let count = 0

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (count >= maxFiles) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full)
      continue
    }
    const relative = path.relative(root, full).replaceAll('\\', '/')
    if (pattern && !pattern.test(relative)) continue
    const stat = fs.statSync(full)
    console.log(`${stat.size}\t${relative}`)
    count += 1
  }
}

walk(root)
if (count >= maxFiles) console.log(`TRUNCATED at ${maxFiles}`)
