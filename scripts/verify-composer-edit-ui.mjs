import { createRequire } from 'node:module'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sampleImage = process.argv[3] ?? path.join(root, 'artifacts', 'queue-reorder.png')
const browser = await chromium.connectOverCDP('http://127.0.0.1:9223')
const context = browser.contexts()[0]
const page = context.pages().find(p => p.url().startsWith('http://127.0.0.1:60361')) ?? await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
await page.setViewportSize({ width: 1280, height: 900 })
const consoleErrors = []
const consoleLogs = []
const network = []
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('console', m => { if (m.type() !== 'error') consoleLogs.push(`${m.type()}: ${m.text().slice(0, 600)}`) })
page.on('pageerror', e => consoleErrors.push(`pageerror: ${e.message}`))
page.on('response', r => { if (r.url().includes('/api/')) network.push({ status: r.status(), url: r.url().replace('http://127.0.0.1:60361', '').slice(0, 160) }) })
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(2500)
if (await page.getByRole('button', { name: '继续', exact: true }).isVisible().catch(() => false)) {
  await page.getByRole('button', { name: '继续', exact: true }).click()
  await page.waitForTimeout(500)
}
const composer = page.locator('[data-composer-input]')
const evidence = { url: url.replace(/token=[^&]+/, 'token=***'), steps: [], consoleErrors }

function step(name, detail = {}) {
  const item = { name, at: new Date().toISOString(), ...detail }
  evidence.steps.push(item)
  console.log(JSON.stringify(item))
}

async function waitIdle(timeout = 90000) {
  await page.waitForFunction(() => !document.querySelector('button[aria-label="停止生成"]'), null, { timeout })
}

async function newSession() {
  await page.getByRole('button', { name: '新建会话', exact: true }).first().click()
  await page.waitForTimeout(900)
  await page.waitForFunction(() => {
    const input = document.querySelector('[data-composer-input]')
    return input !== null && input.getAttribute('contenteditable') === 'true' && input.getAttribute('data-phase') === 'plain'
  }, null, { timeout: 12000 })
  await composer.click()
}

async function selectVisionModel() {
  const modelButton = page.locator('[data-composer-card] button[aria-label^="选择模型"]')
  if ((await modelButton.getAttribute('aria-label'))?.includes('宾纳瑞') === true) return
  await modelButton.click()
  await page.getByRole('menuitem', { name: /^模型/ }).first().click()
  await page.getByRole('menuitemradio', { name: 'DeepSeek V4.1 Flash · 宾纳瑞', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('[data-composer-card] button[aria-label^="选择模型"]')?.getAttribute('aria-label')?.includes('宾纳瑞'), null, { timeout: 10000 })
}

async function sendText(text) {
  await composer.click()
  await page.keyboard.insertText(text)
  await page.waitForFunction(expected => document.querySelector('[data-composer-input]')?.textContent?.includes(expected), text, { timeout: 5000 })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.trim() === '', null, { timeout: 15000 })
  await page.waitForTimeout(250)
}

async function composerState() {
  return await page.evaluate(() => {
    const input = document.querySelector('[data-composer-input]')
    const card = document.querySelector('[data-composer-card]')
    return {
      text: input?.textContent ?? null,
      phase: input?.getAttribute('data-phase') ?? null,
      images: [...(card?.querySelectorAll('img') ?? [])].map(img => ({ src: img.getAttribute('src')?.slice(0, 24), alt: img.getAttribute('alt') })),
      inlineEditors: document.querySelectorAll('.dsh-queue-reorder-editor').length,
    }
  })
}

async function queueState() {
  return await page.evaluate(() => ({
    rows: [...document.querySelectorAll('[data-queue-row]')].map(row => ({
      text: row.innerText.trim(),
      images: row.querySelectorAll('img').length,
      editTitle: row.querySelector('button[aria-label="编辑排队消息"]')?.getAttribute('title') ?? null,
    })),
    header: document.querySelector('.dsh-queue-reorder-header')?.innerText?.trim() ?? null,
    alerts: [...document.querySelectorAll('[role="alert"]')].map(e => e.innerText.trim().slice(0, 300)),
  }))
}

try {
  await newSession()
  await selectVisionModel()
  await sendText('请调用 PowerShell 工具运行 Start-Sleep -Seconds 35，然后只回复：EDIT_BASE_DONE。')
  await page.waitForSelector('button[aria-label="停止生成"]', { timeout: 20000, state: 'visible' })
  step('base.turn.running')

  // Queue a message that contains both an image and text.
  await page.locator('[data-composer-card] input[type=file]').setInputFiles(sampleImage)
  await page.waitForFunction(() => document.querySelectorAll('[data-composer-card] img').length >= 1, null, { timeout: 15000 })
  await page.waitForTimeout(1500)
  await composer.click()
  await page.keyboard.insertText('图片原文')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('图片原文'), null, { timeout: 5000 })
  await page.screenshot({ path: 'artifacts/edit-original-image-draft.png' })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => {
    const input = document.querySelector('[data-composer-input]')
    const card = document.querySelector('[data-composer-card]')
    return input?.textContent?.trim() === '' && card?.querySelectorAll('img').length === 0
      && document.querySelectorAll('[data-queue-row]').length === 1
  }, null, { timeout: 15000 })
  step('image.queued', await queueState())

  // Leave an unsent draft in the composer, then edit the queued image message.
  await composer.click()
  await page.keyboard.insertText('保留现有内容')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('保留现有内容'), null, { timeout: 5000 })
  step('draft.before.edit', { composer: await composerState(), queue: await queueState() })
  await page.screenshot({ path: 'artifacts/edit-before-click.png' })
  await page.locator('[data-queue-row] button[aria-label="编辑排队消息"]').first().click()
  await page.waitForTimeout(2000)
  step('right.after.click', { composer: await composerState(), queue: await queueState(), consoleLogs: consoleLogs.slice(-12), network: network.slice(-10) })
  await page.waitForFunction(() => {
    const text = document.querySelector('[data-composer-input]')?.textContent ?? ''
    return text.includes('保留现有内容') && text.includes('图片原文') && document.querySelectorAll('[data-queue-row]').length === 0
  }, null, { timeout: 20000 })
  await page.waitForFunction(() => document.querySelectorAll('[data-composer-card] img').length >= 1, null, { timeout: 10000 })
  await page.waitForTimeout(900)
  step('draft.after.edit', { composer: await composerState(), queue: await queueState() })
  await page.screenshot({ path: 'artifacts/edit-composer-restored.png' })

  // Edit the restored text and send the combined draft (existing content must survive).
  await composer.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('（已修改）')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.includes('（已修改）'), null, { timeout: 5000 })
  step('draft.modified', { composer: await composerState() })
  await page.screenshot({ path: 'artifacts/edit-composer-modified.png' })
  await page.waitForTimeout(1500)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.trim() === ''
    && document.querySelectorAll('[data-queue-row]').length >= 1, null, { timeout: 15000 })
  step('submitted.queue', await queueState())
  await page.screenshot({ path: 'artifacts/edit-after-send.png' })

  await page.waitForFunction(() => {
    const text = document.body.innerText
    return document.querySelectorAll('[data-queue-row]').length === 0
      && text.includes('保留现有内容') && text.includes('图片原文（已修改）')
  }, null, { timeout: 120000 })
  await page.waitForTimeout(1200)
  const bodyText = await page.locator('body').innerText()
  const transcriptState = await page.evaluate(() => {
    const text = document.body.innerText
    return {
      hasExistingText: text.includes('保留现有内容'),
      hasModifiedQueuedText: text.includes('图片原文（已修改）'),
      messageImages: [...document.querySelectorAll('img')]
        .filter(img => img.closest('[data-composer-card]') === null && img.closest('[data-queue-row]') === null)
        .map(img => ({ alt: img.alt, src: img.getAttribute('src')?.slice(0, 24), width: img.naturalWidth, height: img.naturalHeight })),
    }
  })
  step('finished', { transcriptState, bodyTail: bodyText.slice(-1600) })
  await page.screenshot({ path: 'artifacts/edit-composer-finished.png' })
  if (!transcriptState.hasExistingText || !transcriptState.hasModifiedQueuedText) throw new Error('final transcript is missing expected edited content')
  if (transcriptState.messageImages.length < 1) throw new Error('final transcript is missing the restored image')
  evidence.ok = true
} catch (error) {
  step('failed', {
    message: String(error),
    composer: await composerState().catch(() => null),
    queue: await queueState().catch(() => null),
    consoleErrors,
    consoleLogs: consoleLogs.slice(-20),
    network: network.slice(-15),
  })
  await page.screenshot({ path: 'artifacts/edit-composer-failed.png' }).catch(() => {})
  evidence.ok = false
} finally {
  await writeFile('artifacts/edit-composer-ui.json', JSON.stringify(evidence, null, 2))
  await page.close().catch(() => {})
  await browser.close().catch(() => {})
  process.exit(evidence.ok ? 0 : 1)
}
