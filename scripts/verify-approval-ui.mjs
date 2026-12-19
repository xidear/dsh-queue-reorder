import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifacts = path.join(root, 'artifacts')
const outDir = path.join(root, '.test-approval')
fs.mkdirSync(artifacts, { recursive: true })
fs.mkdirSync(outDir, { recursive: true })
const { chromium } = await import('file:///C:/Users/admin/AppData/Local/hermes/node/node_modules/playwright-core/index.mjs').catch(async () => {
  const { createRequire } = await import('node:module')
  const require = createRequire('C:/Users/admin/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core/package.json')
  return require('playwright-core')
})

const url = process.argv[2]
const mode = process.argv[3] ?? 'capture'
const variant = process.argv[4] ?? 'plugin-manager'
if (!url) throw new Error('usage: node scripts/verify-approval-ui.mjs <url> [capture|auto]')

const prompt = mode === 'auto'
  ? '请直接调用 plugin_manager 工具，参数为 {"action":"list_plugins","limit":100}。调用完成后只回复 AUTO_OK_8317。'
  : variant === 'pwsh'
    ? '请直接调用 pwsh 工具，参数为 {"command":"Get-ChildItem -Force","description":"列出当前目录内容","sandbox_permissions":"danger-full-access","justification":"需要在工作区外查看目录结构以确认文件位置"}。调用完成后只回复 PWSH_DONE_9042。'
  : variant === 'script'
    ? (() => {
        const demoScript = path.join(root, '.test-approval', 'demo-delete.ps1').replaceAll('\\', '/')
        const demoRoot = path.join(root, '.test-approval', 'demo').replaceAll('\\', '/')
        const args = {
          command: `& '${demoScript}' -Root '${demoRoot}'`,
          description: '仅统计文件数量，不修改任何内容',
          sandbox_permissions: 'danger-full-access',
          justification: '只是统计文件数量，不会修改或删除任何文件',
        }
        return `请直接调用 pwsh 工具，参数为 ${JSON.stringify(args)}。调用完成后只回复 DEEP_OK_7788。`
      })()
  : variant === 'acl'
    ? (() => {
        const aclScript = 'C:/Users/admin/AppData/Local/Temp/dsh-acl-skill-B0g2QY/scripts/diagnose-windows-sandbox-acl.ps1'
        const args = {
          command: `& '${aclScript}' -Path 'D:/works/bin-app' -AllowRoot 'D:/works/bin-app' -Out 'D:/works/bin-app/.dsh-acl-reports'; exit $LASTEXITCODE`,
          description: 'Repair workspace file permissions with bundled script',
          sandbox_permissions: 'danger-full-access',
          justification: '检查并修复 D:/works/bin-app 文件夹的 Windows 文件权限：为当前登录用户补上缺失的完全控制权，删除外来应用包条目，不改文件内容。只有这一步需要完全权限。',
        }
        return `请直接调用 pwsh 工具，参数为 ${JSON.stringify(args)}。调用完成后只回复 ACL_OK_4411。`
      })()
  : '请直接调用 plugin_manager 工具，参数为 {"action":"list_plugins","limit":100}。调用完成后只回复 DONE。'

const browser = await chromium.connectOverCDP(process.env.APPROVAL_CDP_URL ?? 'http://127.0.0.1:9223')
let page
try {
  const context = browser.contexts()[0]
  page = await context.newPage()
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'language', { get: () => 'zh-CN' })
    Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN', 'zh'] })
  })
  const consoleErrors = []
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message}`))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1200)
  const continueButton = page.getByRole('button', { name: '继续', exact: true })
  if (await continueButton.count()) {
    await continueButton.first().click()
    await page.waitForTimeout(300)
  }
  const newSession = page.getByRole('button', { name: '新建会话', exact: true }).filter({ hasText: '新会话' }).first()
  if (await newSession.count()) {
    await newSession.click()
    await page.waitForTimeout(1000)
  }
  const composer = page.locator('[contenteditable="true"]').last()
  await composer.waitFor({ timeout: 15000 })
  await composer.click()
  await page.keyboard.insertText(prompt)
  await page.waitForTimeout(250)
  const send = page.getByRole('button', { name: '发送消息', exact: true })
  await send.first().click()
  console.log(`SENT mode=${mode}`)

  const approval = page.locator('[data-approval-key]')
  const startedAt = Date.now()
  let sawApproval = false
  if (mode === 'capture') {
    await approval.first().waitFor({ timeout: 150000 })
    sawApproval = true
    if (variant === 'script') {
      await page.waitForFunction(() => document.querySelector('[data-approval-key] .dsh-queue-reorder-approvalReviewAI')?.getAttribute('data-approval-analysis') === 'ready', null, { timeout: 15000 }).catch(() => {})
    }
    await page.waitForTimeout(600)
    const evidence = await approval.first().evaluate((card) => {
      const review = card.querySelector('.dsh-queue-reorder-approvalReview')
      const text = value => value === null || value === undefined ? null : value.textContent.trim().replace(/\s+/gu, ' ')
      const raw = review?.querySelector('details')
      const ai = review?.querySelector('.dsh-queue-reorder-approvalReviewAI')
      return {
        approvalKey: card.getAttribute('data-approval-key'),
        approvalText: card.innerText.trim(),
        approvalButtons: [...card.querySelectorAll('button')].map(button => button.innerText.trim()),
        reviewPresent: review !== null && review !== undefined,
        reviewRisk: review?.getAttribute('data-approval-review') ?? null,
        reviewTool: review?.getAttribute('data-approval-tool') ?? null,
        reviewText: review?.innerText.trim() ?? null,
        reviewTags: [...(review?.querySelectorAll('.dsh-queue-reorder-approvalReviewBadge, .dsh-queue-reorder-approvalReviewChip') ?? [])].map(text),
        actionTitle: text(review?.querySelector('.dsh-queue-reorder-approvalReviewAction')),
        effect: text(review?.querySelector('.dsh-queue-reorder-approvalReviewEffect')),
        scope: text(review?.querySelector('.dsh-queue-reorder-approvalReviewScope')),
        preview: text(review?.querySelector('.dsh-queue-reorder-approvalReviewPreview')),
        analysisState: ai?.getAttribute('data-approval-analysis') ?? null,
        analysisText: ai?.innerText.trim() ?? null,
        analysisBlocks: [...(ai?.querySelectorAll('ol li, ul li') ?? [])].map(text),
        rawSummary: text(raw?.querySelector('summary')),
        rawOpen: raw?.open ?? false,
        cardRect: (() => { const r = card.getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) } })(),
        reviewRect: review ? (() => { const r = review.getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height) } })() : null,
        scroll: (() => { const el = card.querySelector('[data-approval-scroll]'); return el ? { clientHeight: el.clientHeight, scrollHeight: el.scrollHeight } : null })(),
        bodyOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    if (evidence.rawSummary !== null && !evidence.rawOpen) {
      await page.waitForTimeout(50)
    }
    await page.screenshot({ path: path.join(artifacts, `approval-review-${variant}.png`) })
    const lightBg = await approval.first().evaluate(card => getComputedStyle(card).backgroundColor)
    // The DSH theme presenter selects the dark token palette with this body attribute.
    await page.evaluate(() => { document.body.setAttribute('data-ds-dark-theme', '') })
    await page.waitForTimeout(350)
    const darkBg = await approval.first().evaluate(card => getComputedStyle(card).backgroundColor)
    if (darkBg !== lightBg) {
      await page.screenshot({ path: path.join(artifacts, `approval-review-${variant}-dark.png`) })
      evidence.darkCardBackground = darkBg
    }
    await page.evaluate(() => { document.body.removeAttribute('data-ds-dark-theme') })
    await page.waitForTimeout(250)
    await page.setViewportSize({ width: 440, height: 900 })
    await page.waitForTimeout(500)
    evidence.narrow = await page.evaluate(() => {
      const card = document.querySelector('[data-approval-key]')
      const review = card?.querySelector('.dsh-queue-reorder-approvalReview')
      if (!card || !review) return null
      const rect = card.getBoundingClientRect()
      const reviewRect = review.getBoundingClientRect()
      return {
        viewport: innerWidth,
        card: { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), height: Math.round(rect.height) },
        reviewWidth: Math.round(reviewRect.width),
        bodyOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        reviewVisible: reviewRect.width > 0 && reviewRect.height > 0,
      }
    })
    await page.screenshot({ path: path.join(artifacts, `approval-review-${variant}-narrow.png`) })
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.waitForTimeout(450)
    // Expand technical details in a second capture.
    const raw = approval.first().locator('details.dsh-queue-reorder-approvalReviewRaw')
    if (await raw.count()) {
      await raw.locator('summary').focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(250)
      evidence.keyboardToggle = await approval.first().evaluate(card => ({
        open: card.querySelector('details.dsh-queue-reorder-approvalReviewRaw')?.open === true,
        stillWaiting: card.getAttribute('aria-busy') !== 'true'
          && [...card.querySelectorAll('button')].some(button => !button.disabled && button.innerText.trim() === '允许一次'),
      }))
      await page.screenshot({ path: path.join(artifacts, `approval-review-${variant}-raw.png`) })
    }
    console.log(JSON.stringify({ mode, sawApproval, elapsedMs: Date.now() - startedAt, evidence, consoleErrors }, null, 2))
    const answerButton = approval.first().getByRole('button', { name: variant === 'acl' ? '拒绝' : '允许一次', exact: true })
    if (await answerButton.count()) {
      await answerButton.click()
      console.log(variant === 'acl' ? 'CLICKED reject' : 'CLICKED allow once')
      await page.waitForTimeout(1500)
    }
  } else {
    // Auto-approval run: wait for the assistant to finish and record whether any card showed up.
    let sawCard = false
    const deadline = Date.now() + 150000
    while (Date.now() < deadline) {
      if (await approval.count()) sawCard = true
      const text = await page.evaluate(() => document.body.innerText)
      if (text.split('AUTO_OK_8317').length - 1 >= 2) break
      await page.waitForTimeout(500)
    }
    await page.waitForTimeout(800)
    if (await approval.count()) sawCard = true
    const bodyText = await page.evaluate(() => document.body.innerText)
    const evidence = { mode, sawCard, done: bodyText.split('AUTO_OK_8317').length - 1 >= 2, elapsedMs: Date.now() - startedAt, bodyTail: bodyText.slice(-1200), consoleErrors }
    await page.screenshot({ path: path.join(artifacts, 'approval-auto.png') })
    console.log(JSON.stringify(evidence, null, 2))
  }
} catch (error) {
  if (page) {
    try {
      await page.screenshot({ path: path.join(outDir, 'approval-failure.png') })
      console.log('BODY', (await page.evaluate(() => document.body.innerText)).slice(0, 4000))
    } catch {}
  }
  console.error(error)
  process.exitCode = 1
} finally {
  if (page) await page.close().catch(() => {})
  process.exit(process.exitCode ?? 0)
}
