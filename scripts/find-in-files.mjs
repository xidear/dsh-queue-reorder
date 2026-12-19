import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2])
const term = process.argv[3]
const maxMatches = Number(process.argv[4] ?? 80)
const maxFileBytes = Number(process.argv[5] ?? 2 * 1024 * 1024)
const exts = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.json', '.md', '.yml', '.yaml', '.css'])
let matches = 0
let scanned = 0

function walk(dir) {
  if (matches >= maxMatches) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (matches >= maxMatches) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      walk(full)
      continue
    }
    if (!exts.has(path.extname(entry.name))) continue
    const stat = fs.statSync(full)
    if (stat.size > maxFileBytes) continue
    const text = fs.readFileSync(full, 'utf8')
    scanned += 1
    const lines = text.split(/\r?\n/)
    for (let index = 0; index < lines.length && matches < maxMatches; index += 1) {
      if (!lines[index].includes(term)) continue
      const relative = path.relative(root, full).replaceAll('\\', '/')
      const snippet = lines[index].trim().slice(0, 260)
      console.log(`${relative}:${index + 1}: ${snippet}`)
      matches += 1
    }
  }
}

walk(root)
console.log(`SCANNED=${scanned} MATCHES=${matches}`)
if (matches >= maxMatches) console.log(`TRUNCATED at ${maxMatches}`)
