import fs from 'node:fs'
import path from 'node:path'

const scope = 'C:/Users/admin/AppData/Local/Programs/DeepSeek Harness/resources/app.asar/dsh/node_modules/@deepseek-ai'
const packages = (process.env.QF_PACKAGES ?? 'dsh-client-ui-conversation,dsh-api-session-controller,dsh-agent-loop').split(',')
const terms = (process.env.QF_TERMS ?? 'updateQueue').split('|').filter(Boolean)
const include = new RegExp(process.env.QF_INCLUDE ?? '\\.(ts|tsx)$')
const exclude = process.env.QF_EXCLUDE ? new RegExp(process.env.QF_EXCLUDE, 'i') : null
const maxMatches = Number(process.env.QF_MAX ?? 120)
const context = Number(process.env.QF_CONTEXT ?? 0)
let matches = 0

function walk(dir, root) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (matches >= maxMatches) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue
      walk(full, root)
      continue
    }
    const relative = path.relative(root, full).replaceAll('\\', '/')
    if (!include.test(relative)) continue
    if (exclude && exclude.test(relative)) continue
    const text = fs.readFileSync(full, 'utf8')
    const lines = text.split(/\r?\n/)
    for (let index = 0; index < lines.length && matches < maxMatches; index += 1) {
      const line = lines[index]
      if (!terms.some(term => line.includes(term))) continue
      console.log(`\n${relative}:${index + 1}: ${line.trim().slice(0, 400)}`)
      for (let offset = 1; offset <= context; offset += 1) {
        if (index + offset < lines.length) console.log(`  +${offset}: ${lines[index + offset].trim().slice(0, 400)}`)
      }
      matches += 1
    }
  }
}
const explicit = process.env.QF_PATH
if (explicit) walk(explicit, explicit)
else for (const pkg of packages) walk(path.join(scope, pkg), path.join(scope, pkg))
console.log(`\nMATCHES=${matches}${matches >= maxMatches ? ' TRUNCATED' : ''}`)
