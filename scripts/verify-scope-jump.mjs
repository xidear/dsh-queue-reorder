import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, '.test-scope')
fs.mkdirSync(outDir, { recursive: true })
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const meta = process.argv[3] ?? '#2850'
const selectTitle = process.argv[4]

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const messages = []
page.on('console', message => messages.push(`${message.type()}: ${message.text()}`.slice(0, 300)))
await page.addInitScript(() => { window.__QUEUE_REORDER_DEBUG__ = true })

try {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '搜索会话内容', exact: true }).waitFor({ timeout: 30000 })
  if (selectTitle !== undefined) {
    await page.locator('[role="treeitem"]').filter({ hasText: selectTitle }).first().click()
    await page.waitForFunction(title => document.title.includes(title), selectTitle, { timeout: 15000 })
    await page.waitForTimeout(400)
  }
  console.log(`BEFORE title=${await page.title()}`)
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
  })))
  console.log(`ROWS ${JSON.stringify(rows)}`)
  const target = page.locator('.dsh-queue-reorder-searchResult').filter({ hasText: meta }).first()
  console.log(`TARGET_COUNT ${await target.count()}`)
  const started = Date.now()
  await target.click()
  await page.waitForFunction(() => document.querySelector('[role="dialog"]') === null, null, { timeout: 10000 })
  let found = false
  let elapsed = 0
  while (Date.now() - started < 25000) {
    found = await page.evaluate(() => document.querySelectorAll('[data-queue-reorder-search-highlight]').length > 0)
    if (found) { elapsed = Date.now() - started; break }
    await page.waitForTimeout(80)
  }
  const info = await page.evaluate(() => {
    const element = document.querySelector('[data-queue-reorder-search-highlight]')
    return {
      title: document.title,
      highlighted: element === null ? null : {
        nodeKey: element.getAttribute('data-chat-node-key'),
        turn: element.closest('[data-chat-turn]')?.getAttribute('data-chat-turn') ?? null,
        text: (element.textContent ?? '').slice(0, 160),
        rect: element === null ? null : (() => { const r = element.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) } })(),
      },
      hiddenLeft: [...document.querySelectorAll('[data-chat-node-key][hidden], [data-chat-node-key] [hidden]')].length,
    }
  })
  console.log(`RESULT found=${found} elapsed=${elapsed}ms ${JSON.stringify(info)}`)
  await page.waitForTimeout(700)
  const later = await page.evaluate(() => {
    const element = document.querySelector('[data-queue-reorder-search-highlight]')
    if (element === null) return { highlighted: null }
    const rect = element.getBoundingClientRect()
    return {
      highlighted: {
        nodeKey: element.getAttribute('data-chat-node-key'),
        rect: { top: Math.round(rect.top), bottom: Math.round(rect.bottom), height: Math.round(rect.height) },
        hiddenAncestor: element.closest('[hidden]') !== null,
      },
    }
  })
  console.log(`LATER ${JSON.stringify(later)}`)
  await page.screenshot({ path: path.join(outDir, `jump-${meta.replace('#', '')}.png`) })
  console.log(`MESSAGES ${JSON.stringify(messages.filter(message => message.includes('[qr-jump]') || message.includes('dsh-queue-reorder')).slice(-60))}`)
} finally {
  await browser.close()
}
