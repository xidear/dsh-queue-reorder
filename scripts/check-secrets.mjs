#!/usr/bin/env node
// Scan tracked files (or just the staged set) for secrets before they reach a remote.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const staged = process.argv.includes('--staged')
const MAX_BUFFER = 64 * 1024 * 1024
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const RULES = [
  ['MMDB center code', /mmdb-[A-Za-z0-9_-]{20,}/g],
  ['legacy MMDB center code', /mmdb-remote-\d{4}/g],
  ['private key block', /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['OpenAI-style key', /\bsk-[A-Za-z0-9_-]{20,}\b/g],
  ['credential in URL', /https?:\/\/[^\s/:@]+:[^\s/@]+@/g],
]
const GENERIC = /(?:\b(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*["']([^"'\n]{8,})["']|(?:密码|口令)\s*[:=：]\s*[`"']?([^\s`"',，。]{8,}))/gi
const PLACEHOLDER = /(?:example|placeholder|change[-_ ]?me|dummy|sample|your[-_ ]?|test|^x+$|^\*+$|^<.+>$)/i

function git(args) {
  return execFileSync('git', ['-C', repoRoot, ...args], { encoding: 'utf8', maxBuffer: MAX_BUFFER })
}

function filesToScan() {
  if (!staged) return git(['ls-files', '-z']).split('\0').filter(Boolean)
  return git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']).split('\0').filter(Boolean)
}

function contentOf(file) {
  try {
    if (staged) return execFileSync('git', ['-C', repoRoot, 'show', `:${file}`], { maxBuffer: MAX_BUFFER })
    return readFileSync(path.join(repoRoot, file))
  } catch {
    return null
  }
}

function lineOf(text, index) {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

function scanText(label, text, hits) {
  for (const [name, re] of RULES) {
    re.lastIndex = 0
    let match
    while ((match = re.exec(text)) !== null) {
      hits.push(`${label}:${lineOf(text, match.index)} [${name}] ${match[0].slice(0, 100)}`)
      if (match[0].length === 0) re.lastIndex++
    }
  }
  GENERIC.lastIndex = 0
  let gm
  while ((gm = GENERIC.exec(text)) !== null) {
    const value = gm[1] ?? gm[2] ?? ''
    if (value.length >= 8 && !PLACEHOLDER.test(value)) {
      hits.push(`${label}:${lineOf(text, gm.index)} [literal credential] ${gm[0].replace(/\s+/g, ' ').slice(0, 120)}`)
    }
    if (gm[0].length === 0) GENERIC.lastIndex++
  }
}

const files = filesToScan()
const hits = []
for (const file of files) {
  const buf = contentOf(file)
  if (buf === null || buf.includes(0)) continue
  scanText(file, buf.toString('utf8'), hits)
}
if (!staged) {
  try { scanText('<HEAD commit message>', git(['log', '-1', '--pretty=%B']), hits) } catch { /* no commits yet */ }
}

const unique = [...new Set(hits)]
if (unique.length > 0) {
  console.error(`Secret scan FAILED: ${unique.length} suspicious value(s). Remove or rotate them before pushing.`)
  for (const hit of unique) console.error('  ' + hit)
  process.exit(1)
}
console.log(`Secret scan passed (${files.length} ${staged ? 'staged' : 'tracked'} files${staged ? '' : ' + HEAD message'}).`)
