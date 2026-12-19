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
if (!url) throw new Error('usage: node scripts/verify-approval-analysis-ui.mjs <url>')
const configFile = path.join(root, '.testhome-approval', '.dsh', 'better-tools', 'approval-review.json')
const scriptPath = path.join(root, 'artifacts', 'gitea-mirror-setup.cjs').replaceAll('\\', '/')

function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile, 'utf8')) } catch { return null }
}
async function waitForConfig(predicate, label, timeout = 10000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const config = readConfig()
    if (predicate(config)) return config
    await new Promise(resolve => setTimeout(resolve, 150))
  }
  throw new Error(`config did not become ${label}: ${JSON.stringify(readConfig())}`)
}
async function waitForFile(predicate, label, timeout = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (predicate()) return true
    await new Promise(resolve => setTimeout(resolve, 150))
  }
  throw new Error(`file did not become ${label}`)
}

const browser = await chromium.connectOverCDP(process.env.APPROVAL_CDP_URL ?? 'http://127.0.0.1:9223')
let page
try {
  const context = browser.contexts()[0]
  page = await context.newPage()
  await page.setViewportSize({ width: 1280, height: 950 })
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

  async function openSettings() {
    await page.getByRole('button', { name: '账号菜单', exact: true }).first().click()
    await page.getByRole('menuitem', { name: '设置', exact: true }).first().click()
    await page.getByText('审批分析方式', { exact: true }).first().waitFor({ timeout: 15000 })
    await page.getByLabel('分析方式', { exact: true }).waitFor({ timeout: 10000 })
  }
  async function closeSettings() {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)
  }
  async function sendMirrorPrompt() {
    const newSession = page.getByRole('button', { name: '新建会话', exact: true }).filter({ hasText: '新会话' }).first()
    if (await newSession.count()) { await newSession.click(); await page.waitForTimeout(900) }
    const composer = page.locator('[contenteditable="true"]').last()
    await composer.waitFor({ timeout: 15000 })
    await composer.click()
    const args = {
      command: `node '${scriptPath}'`,
      description: 'Create Gitea push mirror to GitHub and trigger sync',
      justification: '只读检查 Gitea 推送镜像状态，不会修改任何内容。',
      sandbox_permissions: 'danger-full-access',
    }
    await page.keyboard.insertText(`请直接调用 pwsh 工具，参数为 ${JSON.stringify(args)}。调用完成后只回复 JS_MIRROR_OK。`)
    await page.waitForTimeout(200)
    await page.getByRole('button', { name: '发送消息', exact: true }).first().click()
    const approval = page.locator('[data-approval-key]').first()
    await approval.waitFor({ timeout: 150000 })
    await page.waitForFunction(() => document.querySelector('[data-approval-key] .dsh-queue-reorder-approvalReviewAI')?.getAttribute('data-approval-analysis') === 'ready', null, { timeout: 25000 }).catch(() => {})
    await page.waitForTimeout(500)
    return approval
  }
  async function readApproval(approval) {
    return approval.evaluate((card) => {
      const review = card.querySelector('.dsh-queue-reorder-approvalReview')
      const ai = card.querySelector('.dsh-queue-reorder-approvalReviewAI')
      const text = element => element === null || element === undefined ? '' : element.innerText.trim()
      return {
        approvalKey: card.getAttribute('data-approval-key'),
        cardTitle: (() => { const el = [...card.querySelectorAll('*')].find(node => node.children.length === 0 && /使用.*权限|Auto review|拒绝/.test(node.textContent ?? '') && node !== card); return el?.textContent?.trim() ?? '' })(),
        tags: [...card.querySelectorAll('.dsh-queue-reorder-approvalReviewBadge, .dsh-queue-reorder-approvalReviewChip')].map(text),
        analysisState: ai?.getAttribute('data-approval-analysis') ?? null,
        analysisMode: ai?.getAttribute('data-approval-analysis-mode') ?? null,
        analysisText: text(ai),
        findings: [...(ai?.querySelectorAll('.dsh-queue-reorder-approvalReviewFinding') ?? [])].map(text),
        findingsCount: ai?.querySelector('[data-approval-findings]')?.getAttribute('data-approval-findings') ?? '0',
        reviewText: text(review),
        scroll: (() => { const el = card.querySelector('[data-approval-scroll]'); return el ? { clientHeight: el.clientHeight, scrollHeight: el.scrollHeight } : null })(),
        bodyOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
  }

  const evidence = { consoleErrors, settings: {}, cards: {} }

  // 1. Mechanical-check mode via the real settings UI.
  await openSettings()
  evidence.settings.initial = {
    mode: await page.getByLabel('分析方式', { exact: true }).inputValue(),
    options: await page.getByLabel('分析方式', { exact: true }).locator('option').allInnerTexts(),
  }
  await page.getByLabel('分析方式', { exact: true }).selectOption('rules')
  evidence.settings.afterRules = await waitForConfig(config => config?.reviewMode === 'rules', 'reviewMode=rules')
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(artifacts, 'approval-review-analysis-settings.png') })
  await closeSettings()
  let approval = await sendMirrorPrompt()
  evidence.cards.rules = await readApproval(approval)
  await page.screenshot({ path: path.join(artifacts, 'approval-review-js-rules.png') })
  await approval.getByRole('button', { name: '拒绝', exact: true }).click()
  await page.waitForTimeout(1200)

  // 2. Configured model from the DSH-configured providers, then save it.
  await openSettings()
  await page.getByLabel('分析方式', { exact: true }).selectOption('model')
  await page.getByLabel('模型来源', { exact: true }).selectOption('custom')
  await page.waitForTimeout(500)
  const providerSelect = page.getByLabel('服务商', { exact: true })
  await providerSelect.waitFor({ timeout: 10000 })
  const providerOptions = await providerSelect.locator('option').evaluateAll(options => options.map(option => ({ value: option.value, label: option.textContent })))
  const pickedProvider = providerOptions.find(option => option.value !== '')
  if (!pickedProvider) throw new Error('no DSH-configured provider in the approval analysis settings')
  await providerSelect.selectOption(pickedProvider.value)
  await page.waitForTimeout(500)
  const modelSelect = page.getByLabel('模型', { exact: true })
  const modelOptions = await modelSelect.locator('option').evaluateAll(options => options.map(option => ({ value: option.value, label: option.textContent })))
  const pickedModel = modelOptions.find(option => option.value !== '')
  if (!pickedModel) throw new Error('no model under the selected provider')
  await modelSelect.selectOption(pickedModel.value)
  evidence.settings.afterCustom = await waitForConfig(config => config?.reviewMode === 'model' && config?.reviewModelSource === 'custom' && config?.reviewProvider !== '' && config?.reviewModel !== '', 'custom model selected')
  evidence.settings.providerOptions = providerOptions
  evidence.settings.modelOptions = modelOptions
  await page.screenshot({ path: path.join(artifacts, 'approval-review-analysis-settings-custom.png') })
  await page.getByLabel('模型来源', { exact: true }).selectOption('session')
  evidence.settings.afterSession = await waitForConfig(config => config?.reviewModelSource === 'session', 'modelSource=session')
  await closeSettings()

  // 3. Model analysis using the current session model, on the very same JS script.
  approval = await sendMirrorPrompt()
  await page.waitForFunction(() => document.querySelector('[data-approval-key] .dsh-queue-reorder-approvalReviewAI')?.getAttribute('data-approval-analysis-mode') === 'model', null, { timeout: 20000 }).catch(() => {})
  evidence.cards.model = await readApproval(approval)
  await page.screenshot({ path: path.join(artifacts, 'approval-review-js-model.png') })
  await approval.getByRole('button', { name: '拒绝', exact: true }).click()
  await page.waitForTimeout(1000)

  console.log(JSON.stringify(evidence, null, 2))
} catch (error) {
  if (page) {
    try {
      await page.screenshot({ path: path.join(outDir, 'analysis-ui-failure.png') })
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).slice(-4000))
    } catch {}
  }
  console.error(error)
  process.exitCode = 1
} finally {
  if (page) await page.close().catch(() => {})
  process.exit(process.exitCode ?? 0)
}
