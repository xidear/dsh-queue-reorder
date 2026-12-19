import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
const { chromium } = require('playwright-core')
const url = process.argv[2] ?? fs.readFileSync('.test-perm/host.out.log', 'utf8').match(/dsh web: (http\S+)/)?.[1]
if (!url) throw new Error('no host url')
const browser = await chromium.connectOverCDP('http://127.0.0.1:9224')
const context = browser.contexts()[0]
const page = await context.newPage()
await page.setViewportSize({ width: 1280, height: 900 })
const errors = []
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
const result = { url }
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1800)
  await page.getByRole('button', { name: '账号菜单', exact: true }).first().click()
  await page.getByRole('menuitem', { name: '设置', exact: true }).first().click()
  await page.waitForTimeout(1000)
  result.oldSelectTitleCount = await page.getByText('新会话默认权限', { exact: true }).count()
  result.settingsShowsNativeTitle = await page.getByText('会话默认权限', { exact: true }).count()
  const labels = ['仅可查看', '工作区内修改', '完全权限', '自动审查 (EXP)']
  const settingsDialog = page.locator('[role="dialog"]').first()
  let currentLabel = ''
  for (const label of labels) {
    if (await page.getByRole('button', { name: label, exact: true }).count()) { currentLabel = label; break }
  }
  result.initialDefault = currentLabel
  await page.getByRole('button', { name: currentLabel, exact: true }).first().click()
  await page.waitForTimeout(300)
  result.menuItems = await page.getByRole('menuitem').allInnerTexts()
  result.menuHasAuto = result.menuItems.includes('自动审查 (EXP)')
  await page.getByRole('menuitem', { name: '工作区内修改', exact: true }).first().click()
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent?.trim() === '工作区内修改'), null, { timeout: 10000 })
  await page.waitForTimeout(600)
  result.workspaceRoundTrip = await page.getByRole('button', { name: '工作区内修改', exact: true }).count()
  await page.getByRole('button', { name: '工作区内修改', exact: true }).first().click()
  await page.waitForTimeout(300)
  await page.getByRole('menuitem', { name: '自动审查 (EXP)', exact: true }).first().click()
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent?.trim() === '自动审查 (EXP)'), null, { timeout: 10000 })
  await page.waitForTimeout(800)
  result.afterSelectButton = await page.getByRole('button', { name: '自动审查 (EXP)', exact: true }).count()
  result.oldPluginSelectCount = await page.locator('select[aria-label="新会话默认权限"]').count()
  result.oldTitleAfter = await page.getByText('新会话默认权限', { exact: true }).count()
  await page.screenshot({ path: 'artifacts/native-permission-settings.png' })
  const close = page.getByRole('button', { name: '关闭', exact: true })
  if (await close.count()) await close.last().click()
  await page.waitForTimeout(500)
  const newSession = page.getByRole('button', { name: '新建会话', exact: true })
  result.newSessionButtonCount = await newSession.count()
  if (await newSession.count()) { await newSession.first().click(); await page.waitForTimeout(1000) }
  const permissionChip = page.getByRole('button', { name: /访问模式，当前：自动审查/ })
  result.newSessionAutoChipCount = await permissionChip.count()
  result.permissionChipAria = await permissionChip.first().getAttribute('aria-label').catch(() => null)
  result.composerText = (await page.locator('body').innerText()).slice(0, 600)
  await page.screenshot({ path: 'artifacts/native-permission-new-session.png' })
  result.errors = errors
  console.log(JSON.stringify(result, null, 2))
  if (!result.menuHasAuto || result.afterSelectButton !== 1 || result.oldPluginSelectCount !== 0 || result.oldTitleAfter !== 0 || result.workspaceRoundTrip !== 1 || result.newSessionAutoChipCount < 1 || errors.length) process.exitCode = 1
} catch (e) {
  console.error(e)
  try { console.log('BODY', (await page.locator('body').innerText()).slice(0, 2000)) } catch {}
  await page.screenshot({ path: 'artifacts/native-permission-failure.png' }).catch(() => {})
  process.exitCode = 1
} finally {
  await page.close().catch(() => {})
  process.exit(process.exitCode ?? 0)
}
