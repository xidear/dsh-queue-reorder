import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifacts = path.join(root, 'artifacts')
const outDir = path.join(root, '.test-approval')
fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(outDir, { recursive: true })
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2]
const targetArg = process.argv[3] ?? 'status'
const target = targetArg === 'on' ? true : targetArg === 'off' ? false : null
if (!url) throw new Error('usage: node scripts/verify-approval-settings.mjs <url> [status|on|off]')

const file = path.join(root, '.testhome-approval', '.dsh', 'better-tools', 'approval-review.json')
const browser = await chromium.connectOverCDP(process.env.APPROVAL_CDP_URL ?? 'http://127.0.0.1:9223')
let page
try {
  const context = browser.contexts()[0]
  page = await context.newPage()
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'language', { get: () => 'zh-CN' })
    Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN', 'zh'] })
  })
  const consoleErrors = []
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message}`))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const cont = page.getByRole('button', { name: '继续', exact: true })
  if (await cont.count()) { await cont.first().click(); await page.waitForTimeout(300) }
  await page.getByRole('button', { name: '账号菜单', exact: true }).first().click()
  await page.getByRole('menuitem', { name: '设置', exact: true }).first().click()
  const title = page.getByText('只读插件列表自动放行', { exact: true }).first()
  await title.waitFor({ timeout: 15000 })
  const sw = page.getByRole('switch', { name: '自动放行只读插件列表', exact: true })
  await sw.waitFor({ timeout: 10000 })
  const initial = await sw.isChecked()
  if (target !== null && initial !== target) {
    await sw.click()
    await page.waitForFunction(expected => {
      const input = document.querySelector('input[role="switch"][aria-label="自动放行只读插件列表"]')
      return input !== null && input.checked === expected && input.disabled === false
    }, target, { timeout: 10000 })
    await page.waitForTimeout(600)
  }
  const after = await sw.isChecked()
  let fileContent = null
  try { fileContent = fs.readFileSync(file, 'utf8') } catch {}
  const evidence = {
    target: targetArg,
    initial,
    after,
    fileContent,
    hints: await page.locator('.dsh-queue-reorder-defaultPermissionHint').allInnerTexts(),
    statusText: await page.locator('.dsh-queue-reorder-approvalSettingState').allInnerTexts(),
    consoleErrors,
  }
  await page.screenshot({ path: path.join(artifacts, 'approval-review-settings.png') })
  console.log(JSON.stringify(evidence, null, 2))
  if (target !== null && after !== target) process.exitCode = 1
} catch (error) {
  if (page) {
    try {
      await page.screenshot({ path: path.join(outDir, 'settings-failure.png') })
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).slice(0, 3000))
    } catch {}
  }
  console.error(error)
  process.exitCode = 1
} finally {
  if (page) await page.close().catch(() => {})
  process.exit(process.exitCode ?? 0)
}
