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
if (!url) throw new Error('usage: node scripts/verify-scope-ui.mjs <url>')

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
})
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
const page = await context.newPage()
const consoleErrors = []
page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message}`))

const evidence = { url: url.replace(/token=[^&]+/u, 'token=***'), scopes: [], searches: [], consoleErrors }

function dialog() {
  return page.locator('[role="dialog"]')
}

async function readState() {
  return await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]')
    if (dlg === null) return null
    const buttons = [...dlg.querySelectorAll('.dsh-queue-reorder-searchScopes button')]
    const input = dlg.querySelector('.dsh-queue-reorder-searchInput')
    const paragraphs = [...dlg.querySelectorAll('.dsh-queue-reorder-searchHint, .dsh-queue-reorder-searchEmpty, .dsh-queue-reorder-searchError')]
    return {
      scopes: buttons.map(button => ({
        label: button.textContent,
        pressed: button.getAttribute('aria-pressed'),
        disabled: button.disabled,
      })),
      placeholder: input === null ? null : input.getAttribute('placeholder'),
      hints: paragraphs.map(element => element.textContent),
      results: [...dlg.querySelectorAll('.dsh-queue-reorder-searchResult')].map(element => ({
        title: element.querySelector('.dsh-queue-reorder-searchResultTitle')?.textContent ?? null,
        snippet: element.querySelector('.dsh-queue-reorder-searchResultSnippet')?.textContent ?? null,
        meta: element.querySelector('.dsh-queue-reorder-searchResultMeta')?.textContent ?? null,
      })),
    }
  })
}

async function waitSettled() {
  await page.waitForFunction(() => {
    const dlg = document.querySelector('[role="dialog"]')
    if (dlg === null) return false
    const loading = [...dlg.querySelectorAll('p')].some(paragraph => paragraph.textContent.trim() === '搜索中…')
    if (loading) return false
    return dlg.querySelector('.dsh-queue-reorder-searchResults, .dsh-queue-reorder-searchError, .dsh-queue-reorder-searchEmpty') !== null
  }, null, { timeout: 60000 })
}

async function search(scopeLabel, query, name) {
  await dialog().getByRole('button', { name: scopeLabel, exact: true }).click()
  const input = page.locator('.dsh-queue-reorder-searchInput')
  await input.fill(query)
  await page.waitForTimeout(450)
  await waitSettled()
  await page.waitForTimeout(150)
  const state = await readState()
  evidence.searches.push({ name, query, scope: scopeLabel, state })
  await page.screenshot({ path: path.join(outDir, `${name}.png`) })
  console.log(`SEARCH ${name} scope=${scopeLabel} query=${query} results=${state.results.length}`)
  for (const row of state.results.slice(0, 8)) console.log(`  - ${row.title} | ${row.meta} | ${(row.snippet ?? '').slice(0, 80)}`)
  console.log(`  placeholder=${state.placeholder}`)
  console.log(`  hints=${JSON.stringify(state.hints.slice(0, 3))}`)
  return state
}

try {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '搜索会话内容', exact: true }).waitFor({ timeout: 30000 })
  console.log(`TITLE ${await page.title()}`)
  await page.getByRole('button', { name: '搜索会话内容', exact: true }).click()
  await dialog().waitFor({ timeout: 10000 })
  const initial = await readState()
  evidence.initial = initial
  console.log(`SCOPES ${JSON.stringify(initial.scopes)}`)
  console.log(`INITIAL placeholder=${initial.placeholder}`)

  const project = await search('当前项目', '兼容性', 'scope-project-compatibility')
  const all = await search('全部会话', '兼容性', 'scope-all-compatibility')
  const projectTitles = [...new Set(project.results.map(row => row.title))]
  const allTitles = [...new Set(all.results.map(row => row.title))]
  evidence.comparison = {
    projectTitles,
    allTitles,
    projectStayedInProject: project.results.length > 0 && !projectTitles.includes('Fork 并修复 open code review 兼容性'),
    allIncludedOtherProject: allTitles.includes('Fork 并修复 open code review 兼容性'),
  }
  console.log(`COMPARISON ${JSON.stringify(evidence.comparison)}`)

  const local = await search('当前项目', '蓝鲸', 'scope-project-local-hit')
  evidence.localHit = { resultCount: local.results.length, firstTitle: local.results[0]?.title ?? null }
  if (local.results.length > 0) {
    await page.locator('.dsh-queue-reorder-searchResult').first().click()
    await page.waitForFunction(() => document.querySelector('[role="dialog"]') === null, null, { timeout: 10000 })
    const highlighted = await page.waitForFunction(
      () => document.querySelectorAll('[data-queue-reorder-search-highlight]').length > 0,
      null,
      { timeout: 5000 },
    ).then(() => true, () => false)
    evidence.localHit.jumpedToHighlight = highlighted
    console.log(`LOCAL_HIT clicked dialogClosed=true highlight=${highlighted}`)
    await page.waitForTimeout(700)
    await page.screenshot({ path: path.join(outDir, 'scope-project-local-hit-after-click.png') })
  }

  evidence.consoleErrors = consoleErrors
  console.log(`CONSOLE_ERRORS ${JSON.stringify(consoleErrors)}`)
} finally {
  fs.writeFileSync(path.join(outDir, 'ui-verification.json'), JSON.stringify(evidence, null, 2), 'utf8')
  await browser.close()
}
