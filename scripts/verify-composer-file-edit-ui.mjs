import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sampleFile = path.join(root, 'artifacts', 'queue-edit-sample.txt')
await mkdir(path.dirname(sampleFile), { recursive: true })
await writeFile(sampleFile, 'queue edit file attachment sample\n')
const browser = await chromium.connectOverCDP('http://127.0.0.1:9223')
const context = browser.contexts()[0]
const page = context.pages().find(p => p.url().startsWith('http://127.0.0.1:60361')) ?? await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
await page.setViewportSize({ width: 1280, height: 900 })
const consoleErrors = []
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', e => consoleErrors.push(`pageerror: ${e.message}`))
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(2200)
if (await page.getByRole('button', { name: '继续', exact: true }).isVisible().catch(() => false)) {
  await page.getByRole('button', { name: '继续', exact: true }).click()
  await page.waitForTimeout(400)
}
const composer = page.locator('[data-composer-input]')
const evidence = { url: url.replace(/token=[^&]+/, 'token=***'), steps: [], consoleErrors }
function step(name, detail = {}) {
  const item = { name, at: new Date().toISOString(), ...detail }
  evidence.steps.push(item)
  console.log(JSON.stringify(item))
}
async function composerState() {
  return await page.evaluate(() => {
    const input = document.querySelector('[data-composer-input]')
    const card = document.querySelector('[data-composer-card]')
    return {
      text: input?.textContent ?? null,
      phase: input?.getAttribute('data-phase') ?? null,
      attachmentText: [...(card?.querySelectorAll('button') ?? [])].map(b => b.innerText.trim()).filter(Boolean),
      inlineEditors: document.querySelectorAll('.dsh-queue-reorder-editor').length,
    }
  })
}
async function queueState() {
  return await page.evaluate(() => [...document.querySelectorAll('[data-queue-row]')].map(row => ({ text: row.innerText.trim() })))
}
try {
  await page.getByRole('button', { name: '新建会话', exact: true }).first().click()
  await page.waitForTimeout(900)
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.getAttribute('data-phase') === 'plain', null, { timeout: 12000 })
  await composer.click()
  await page.keyboard.insertText('请调用 PowerShell 工具运行 Start-Sleep -Seconds 20，然后只回复：FILE_BASE_DONE。')
  await page.keyboard.press('Enter')
  await page.waitForSelector('button[aria-label="停止生成"]', { timeout: 15000, state: 'visible' })
  step('base.turn.running')

  await page.locator('[data-composer-card] input[type=file]').setInputFiles(sampleFile)
  await page.waitForFunction(() => document.querySelector('[data-composer-card]')?.innerText.includes('queue-edit-sample.txt'), null, { timeout: 15000 })
  await page.waitForTimeout(1500)
  await composer.click()
  await page.keyboard.insertText('文件原文')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('文件原文'), null, { timeout: 5000 })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.trim() === ''
    && document.querySelectorAll('[data-queue-row]').length === 1, null, { timeout: 15000 })
  step('file.queued', await queueState())

  await composer.click()
  await page.keyboard.insertText('保留文件草稿')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('保留文件草稿'), null, { timeout: 5000 })
  step('draft.before.edit', { composer: await composerState(), queue: await queueState() })
  await page.locator('[data-queue-row] button[aria-label="编辑排队消息"]').first().click()
  await page.waitForFunction(() => {
    const text = document.querySelector('[data-composer-input]')?.textContent ?? ''
    return text.includes('保留文件草稿') && text.includes('文件原文') && document.querySelectorAll('[data-queue-row]').length === 0
  }, null, { timeout: 20000 })
  await page.waitForFunction(() => document.querySelector('[data-composer-card]')?.innerText.includes('queue-edit-sample.txt'), null, { timeout: 15000 })
  await page.waitForTimeout(1500)
  step('draft.after.edit', { composer: await composerState(), queue: await queueState() })
  await page.screenshot({ path: 'artifacts/file-edit-composer-restored.png' })

  await composer.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('（已修改）')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('（已修改）'), null, { timeout: 5000 })
  await page.waitForTimeout(1500)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.trim() === ''
    && document.querySelectorAll('[data-queue-row]').length >= 1, null, { timeout: 15000 })
  step('submitted.queue', await queueState())
  await page.screenshot({ path: 'artifacts/file-edit-after-send.png' })
  const rowText = (await queueState()).map(row => row.text).join('\n')
  if (!rowText.includes('保留文件草稿') || !rowText.includes('文件原文（已修改）') || !rowText.includes('queue-edit-sample.txt')) {
    throw new Error('queued edited message is missing restored text or file')
  }
  evidence.ok = true
} catch (error) {
  step('failed', { message: String(error), composer: await composerState().catch(() => null), queue: await queueState().catch(() => null) })
  await page.screenshot({ path: 'artifacts/file-edit-failed.png' }).catch(() => {})
  evidence.ok = false
} finally {
  await writeFile('artifacts/file-edit-ui.json', JSON.stringify(evidence, null, 2))
  await page.close().catch(() => {})
  await browser.close().catch(() => {})
  process.exit(evidence.ok ? 0 : 1)
}
