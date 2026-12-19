import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const file = 'D:\\works\\make-my-dsh-better\\.testhome-headsubmit\\.dsh\\better-tools\\queue-submit.json'
if (fs.existsSync(file)) fs.rmSync(file)
const browser = await chromium.connectOverCDP('http://127.0.0.1:9224')
const context = browser.contexts()[0]
const page = await context.newPage()
await page.setViewportSize({ width: 1280, height: 900 })
const consoleErrors = []
page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message}`))
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  const cont = page.getByRole('button', { name: '继续', exact: true })
  if (await cont.count()) { await cont.first().click(); await page.waitForTimeout(300) }
  const hintCount = await page.locator('.dsh-queue-reorder-hint').count()
  const hintTextCount = await page.getByText('空输入框连按两次 Enter，提交队首消息', { exact: true }).count()
  await page.getByRole('button', { name: '账号菜单', exact: true }).first().click()
  await page.getByRole('menuitem', { name: '设置', exact: true }).first().click()
  const sw = page.getByRole('switch', { name: '连按两次 Enter 提交队首', exact: true })
  await sw.waitFor({ timeout: 15000 })
  const title = await page.getByText('连按两次 Enter 提交队首', { exact: true }).first().isVisible()
  const initial = await sw.isChecked()
  await sw.click()
  await page.waitForFunction(() => {
    const input = document.querySelector('input[role="switch"][aria-label="连按两次 Enter 提交队首"]')
    return input !== null && input.checked === false && input.disabled === false
  }, null, { timeout: 10000 })
  await page.waitForTimeout(500)
  const afterOff = await sw.isChecked()
  const fileOff = fs.readFileSync(file, 'utf8')
  await sw.click()
  await page.waitForFunction(() => {
    const input = document.querySelector('input[role="switch"][aria-label="连按两次 Enter 提交队首"]')
    return input !== null && input.checked === true && input.disabled === false
  }, null, { timeout: 10000 })
  await page.waitForTimeout(500)
  const afterOn = await sw.isChecked()
  const fileOn = fs.readFileSync(file, 'utf8')
  await page.screenshot({ path: 'artifacts/queue-submit-setting.png' })
  console.log(JSON.stringify({ title, initial, afterOff, fileOff: JSON.parse(fileOff), afterOn, fileOn: JSON.parse(fileOn), hintCount, hintTextCount, consoleErrors }, null, 2))
  if (!initial || afterOff || !afterOn || hintCount !== 0 || hintTextCount !== 0) process.exitCode = 1
} catch (error) {
  console.error(error)
  try { console.log('BODY', (await page.locator('body').innerText()).slice(0, 3000)) } catch {}
  await page.screenshot({ path: 'artifacts/queue-submit-setting-failure.png' }).catch(() => {})
  process.exitCode = 1
} finally {
  await page.close().catch(() => {})
  process.exit(process.exitCode ?? 0)
}
