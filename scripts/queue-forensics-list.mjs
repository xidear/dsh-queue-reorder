import fs from 'node:fs'
import path from 'node:path'

const scope = 'C:/Users/admin/AppData/Local/Programs/DeepSeek Harness/resources/app.asar/dsh/node_modules/@deepseek-ai'
const pattern = process.env.QF_PATTERN ? new RegExp(process.env.QF_PATTERN, 'i') : null
const packages = (process.env.QF_PACKAGES ?? 'dsh-client-ui-conversation,dsh-api-session-controller,dsh-agent-loop').split(',')
const explicit = process.env.QF_PATH
const maxFiles = Number(process.env.QF_MAX ?? 1000)
let count = 0

if (process.env.QF_TOP) {
  for (const entry of fs.readdirSync(explicit, { withFileTypes: true })) console.log(`${entry.isDirectory() ? 'DIR' : 'FILE'}\t${entry.name}`)
  process.exit()
}

function walk(dir, root) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (count >= maxFiles) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'lib') {
        walk(full, root)
      } else {
        walk(full, root)
      }
      continue
    }
    const relative = path.relative(root, full).replaceAll('\\', '/')
    if (pattern && !pattern.test(relative)) continue
    console.log(`${fs.statSync(full).size}\t${relative}`)
    count += 1
  }
}
if (explicit) walk(explicit, explicit)
else for (const pkg of packages) {
  walk(path.join(scope, pkg), path.join(scope, pkg))
}
console.log(`FILES=${count}`)
