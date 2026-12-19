import fs from 'node:fs'
import path from 'node:path'

const installDir = process.env.DSH_INSTALL_DIR
const scopeDir = path.join(installDir, '..')
const names = fs.readdirSync(scopeDir).filter(name => name.startsWith('dsh-') || name.startsWith('@')).sort()
for (const name of names) {
  const target = path.join(scopeDir, name)
  const manifest = path.join(target, 'package.json')
  let version = ''
  let description = ''
  if (fs.existsSync(manifest)) {
    const data = JSON.parse(fs.readFileSync(manifest, 'utf8'))
    version = data.version ?? ''
    description = data.description ?? ''
  }
  console.log(`${name}\t${version}\t${description}`)
}
