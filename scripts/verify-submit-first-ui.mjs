import { createRequire } from 'node:module'
import { writeFile } from 'node:fs/promises'
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const browser = await chromium.connectOverCDP('http://127.0.0.1:9223')
const context = browser.contexts()[0]
const page = context.pages().find(p => p.url().startsWith('http://127.0.0.1:60361')) ?? await context.newPage()
await page.setViewportSize({ width: 1280, height: 800 })
const consoleErrors = []
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', e => consoleErrors.push(`pageerror: ${e.message}`))
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(2500)
const composer = page.locator('[data-composer-input]')
const evidence = { url: url.replace(/token=[^&]+/, 'token=***'), steps: [], consoleErrors }

function step(name, detail = {}) {
  const item = { name, at: new Date().toISOString(), ...detail }
  evidence.steps.push(item)
  console.log(JSON.stringify(item))
}

async function waitIdle(timeout = 60000) {
  await page.waitForFunction(() => !document.querySelector('button[aria-label="停止生成"]'), null, { timeout })
}

async function newSession() {
  await page.getByRole('button', { name: '新建会话', exact: true }).first().click()
  await page.waitForTimeout(900)
  await page.waitForFunction(() => {
    const input = document.querySelector('[data-composer-input]')
    return input !== null && input.getAttribute('contenteditable') === 'true' && input.getAttribute('data-phase') === 'plain'
  }, null, { timeout: 10000 })
  await composer.click()
}

async function send(text) {
  await composer.click()
  await page.keyboard.insertText(text)
  await page.waitForFunction(expected => document.querySelector('[data-composer-input]')?.textContent?.includes(expected), text, { timeout: 5000 })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-composer-input]')?.textContent?.trim() === '', null, { timeout: 10000 })
  await page.waitForTimeout(180)
}

async function openQueue(count) {
  await page.waitForFunction(expected => {
    const header = document.querySelector('.dsh-queue-reorder-header')
    return document.querySelectorAll('[data-queue-row]').length === expected
      || (header !== null && header.textContent.includes(`${expected} 条排队消息`) && header.getAttribute('aria-expanded') === 'false')
  }, count, { timeout: 10000 })
  const header = page.locator('.dsh-queue-reorder-header')
  if (await header.count() > 0 && await header.getAttribute('aria-expanded') === 'false') {
    await header.click()
  }
  await page.waitForFunction(expected => document.querySelectorAll('[data-queue-row]').length === expected, count, { timeout: 5000 })
}

async function queueRows() {
  return await page.locator('[data-queue-row]').allInnerTexts()
}

async function doubleEnter() {
  await composer.click()
  await page.waitForTimeout(120)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(90)
  await page.keyboard.press('Enter')
}

try {
  if (await page.getByRole('button', { name: '继续', exact: true }).isVisible().catch(() => false)) {
    await page.getByRole('button', { name: '继续', exact: true }).click()
  }
  await waitIdle(60000)

  // Scenario 1: running turn, queue has two items; double Enter submits only the head.
  await newSession()
  await send('请调用 PowerShell 工具运行 Start-Sleep -Seconds 20，然后只回复：RUN_SLEEP_DONE。')
  await page.waitForSelector('button[aria-label="停止生成"]', { timeout: 15000, state: 'visible' })
  await send('RUN_HEAD_A：请只回复 RUN_HEAD_A_OK。')
  await send('RUN_TAIL_B：请只回复 RUN_TAIL_B_OK。')
  await openQueue(2)
  const runningBefore = await queueRows()
  const hint = await page.locator('.dsh-queue-reorder-hint').innerText()
  step('running.queue.before', { rows: runningBefore, hint })
  if (!runningBefore[0].includes('RUN_HEAD_A') || !runningBefore[1].includes('RUN_TAIL_B')) throw new Error('queue order mismatch before running submit')
  await doubleEnter()
  await page.waitForFunction(() => document.querySelectorAll('[data-queue-row]').length === 1, null, { timeout: 10000 })
  const runningAfter = await queueRows()
  step('running.queue.after', { rows: runningAfter })
  if (!runningAfter[0].includes('RUN_TAIL_B')) throw new Error('running submit did not leave only the tail item queued')
  await page.screenshot({ path: 'artifacts/submit-first-running.png' })
  await page.waitForFunction(() => document.body.innerText.split('RUN_HEAD_A_OK').length - 1 >= 2, null, { timeout: 60000 })
  step('running.head.replied')
  await page.waitForFunction(() => document.body.innerText.split('RUN_TAIL_B_OK').length - 1 >= 2, null, { timeout: 60000 })
  step('running.tail.replied')
  await waitIdle()

  // Scenario 2: stopped turn leaves two queued items while idle; double Enter starts the head only.
  await newSession()
  await send('请调用 PowerShell 工具运行 Start-Sleep -Seconds 25，然后只回复：IDLE_SLEEP_DONE。')
  await page.waitForSelector('button[aria-label="停止生成"]', { timeout: 15000, state: 'visible' })
  await send('IDLE_HEAD_C：请只回复 IDLE_HEAD_C_OK。')
  await send('IDLE_TAIL_D：请只回复 IDLE_TAIL_D_OK。')
  await openQueue(2)
  const idleBefore = await queueRows()
  step('idle.queue.before', { rows: idleBefore })
  if (!idleBefore[0].includes('IDLE_HEAD_C') || !idleBefore[1].includes('IDLE_TAIL_D')) throw new Error('queue order mismatch before idle submit')
  await page.locator('button[aria-label="停止生成"]').click()
  await page.waitForFunction(() => !document.querySelector('button[aria-label="停止生成"]')
    && !document.querySelector('[data-composer-input]')?.getAttribute('aria-label')?.includes('Cmd/Ctrl+Enter'), null, { timeout: 20000 })
  await page.waitForTimeout(400)
  await openQueue(2)
  const idleAfterStop = await queueRows()
  step('idle.queue.afterStop', { rows: idleAfterStop })
  if (!idleAfterStop[0].includes('IDLE_HEAD_C') || !idleAfterStop[1].includes('IDLE_TAIL_D')) throw new Error('queue was not preserved after Stop')
  await doubleEnter()
  await page.waitForFunction(() => document.querySelectorAll('[data-queue-row]').length === 1, null, { timeout: 10000 })
  const idleAfter = await queueRows()
  step('idle.queue.after', { rows: idleAfter })
  if (!idleAfter[0].includes('IDLE_TAIL_D')) throw new Error('idle submit did not leave only the tail item queued')
  await page.screenshot({ path: 'artifacts/submit-first-idle.png' })
  await page.waitForFunction(() => document.body.innerText.split('IDLE_HEAD_C_OK').length - 1 >= 2, null, { timeout: 60000 })
  step('idle.head.replied')
  await page.waitForFunction(() => document.body.innerText.split('IDLE_TAIL_D_OK').length - 1 >= 2, null, { timeout: 60000 })
  step('idle.tail.replied')
  await waitIdle()
  step('done', { consoleErrors })
} catch (error) {
  step('failed', { message: String(error), body: (await page.locator('body').innerText().catch(() => '')).slice(0, 3500), composer: await composer.evaluate(el => ({ text: el.textContent, aria: el.getAttribute('aria-label'), phase: el.getAttribute('data-phase') })).catch(() => null) })
  await page.screenshot({ path: 'artifacts/submit-first-failed.png' }).catch(() => {})
  evidence.failed = true
} finally {
  await writeFile('artifacts/submit-first-ui.json', JSON.stringify(evidence, null, 2))
  if (evidence.failed) process.exitCode = 1
  process.exit(evidence.failed ? 1 : 0)
}
