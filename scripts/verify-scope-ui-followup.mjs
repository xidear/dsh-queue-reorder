import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, '.test-scope')
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
})
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
const page = await context.newPage()
const failed = []
const consoleErrors = []
page.on('response', response => { if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`) })
page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })

await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.getByRole('button', { name: '搜索会话内容', exact: true }).waitFor({ timeout: 30000 })
console.log(`START title=${await page.title()}`)
await page.getByRole('button', { name: '搜索会话内容', exact: true }).click()
await page.locator('[role="dialog"]').waitFor({ timeout: 10000 })
await page.locator('[role="dialog"]').getByRole('button', { name: '当前项目', exact: true }).click()
await page.locator('.dsh-queue-reorder-searchInput').fill('蓝鲸')
await page.waitForFunction(() => {
  const dlg = document.querySelector('[role="dialog"]')
  if (dlg === null) return false
  const loading = [...dlg.querySelectorAll('p')].some(paragraph => paragraph.textContent.trim() === '搜索中…')
  return !loading && dlg.querySelector('.dsh-queue-reorder-searchResults') !== null
}, null, { timeout: 60000 })
const rows = await page.locator('.dsh-queue-reorder-searchResult').evaluateAll(elements => elements.map(element => ({
  title: element.querySelector('.dsh-queue-reorder-searchResultTitle')?.textContent,
  meta: element.querySelector('.dsh-queue-reorder-searchResultMeta')?.textContent,
  snippet: element.querySelector('.dsh-queue-reorder-searchResultSnippet')?.textContent?.slice(0, 60),
})))
console.log(`ROWS ${JSON.stringify(rows)}`)
const target = page.locator('.dsh-queue-reorder-searchResult').filter({ hasText: '新增会话默认权限控制' }).first()
console.log(`TARGET_COUNT ${await target.count()}`)
await target.click()
await page.waitForFunction(() => document.querySelector('[role="dialog"]') === null, null, { timeout: 10000 })
await page.waitForFunction(() => document.title.includes('新增会话默认权限控制'), null, { timeout: 15000 })
const highlighted = await page.waitForFunction(
  () => document.querySelectorAll('[data-queue-reorder-search-highlight]').length > 0,
  null,
  { timeout: 8000 },
).then(() => true, () => false)
console.log(`SWITCHED title=${await page.title()} highlight=${highlighted}`)
await page.screenshot({ path: path.join(outDir, 'scope-project-jump-other-session.png') })
console.log(`FAILED ${JSON.stringify(failed)}`)
console.log(`CONSOLE_ERRORS ${JSON.stringify(consoleErrors)}`)
fs.writeFileSync(path.join(outDir, 'ui-verification-followup.json'), JSON.stringify({ rows, highlighted, title: await page.title(), failed, consoleErrors }, null, 2), 'utf8')
await browser.close()
