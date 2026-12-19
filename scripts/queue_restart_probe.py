import json
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]
mode = sys.argv[2]

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector('[contenteditable="true"]', timeout=30000)
    page.wait_for_timeout(1200)

    def state():
        return page.evaluate("""() => {
          const dock = document.querySelector('[data-queue-reorder-dock]')
          return {
            title: document.title,
            sid: document.querySelector('[data-conversation-session]')?.getAttribute('data-conversation-session') ?? null,
            stop: !!document.querySelector('[aria-label="停止生成"]'),
            send: !!document.querySelector('[aria-label="发送消息"]'),
            dock: dock?.innerText ?? null,
            rows: [...document.querySelectorAll('[data-queue-row]')].map(r => r.querySelector('.dsh-queue-reorder-preview')?.textContent ?? ''),
            tail: document.body.innerText.slice(-700)
          }
        }""")

    def send(text, wait=700):
        box = page.locator('[contenteditable="true"]').last
        box.click()
        box.fill(text)
        page.keyboard.press('Enter')
        page.wait_for_timeout(wait)

    if mode == 'setup':
        page.get_by_role('button', name='新建会话').first.click()
        page.wait_for_timeout(600)
        send('请调用 PowerShell 工具运行 Start-Sleep -Seconds 120，然后只回复：休眠完成。', 900)
        send('重启持久性测试甲：请记住白桦。', 400)
        send('重启持久性测试乙：请记住银杏。', 500)
        header = page.locator('.dsh-queue-reorder-header')
        if header.count() and header.first.get_attribute('aria-expanded') == 'false':
            header.first.click()
            page.wait_for_timeout(300)
        result = state()
        page.screenshot(path='D:/works/make-my-dsh-better/artifacts/queue-before-restart.png')
        print(json.dumps(result, ensure_ascii=False))
    elif mode == 'inspect':
        header = page.locator('.dsh-queue-reorder-header')
        if header.count() and header.first.get_attribute('aria-expanded') == 'false':
            header.first.click()
            page.wait_for_timeout(300)
        result = state()
        page.screenshot(path='D:/works/make-my-dsh-better/artifacts/queue-after-restart.png')
        print(json.dumps(result, ensure_ascii=False))
    elif mode == 'inspect-select':
        title = sys.argv[3]
        item = page.locator('[role="treeitem"]').filter(has_text=title).first
        if item.count():
            item.click()
            page.wait_for_timeout(800)
        header = page.locator('.dsh-queue-reorder-header')
        if header.count() and header.first.get_attribute('aria-expanded') == 'false':
            header.first.click()
            page.wait_for_timeout(300)
        print(json.dumps(state(), ensure_ascii=False))
    elif mode == 'resume':
        title = sys.argv[3]
        item = page.locator('[role="treeitem"]').filter(has_text=title).first
        if item.count():
            item.click()
            page.wait_for_timeout(700)
        send('继续', 500)
        for _ in range(90):
            page.wait_for_timeout(1000)
            current = state()
            if len(current['rows']) == 0:
                print(json.dumps(current, ensure_ascii=False))
                break
        else:
            print(json.dumps(state(), ensure_ascii=False))
    else:
        print(json.dumps(state(), ensure_ascii=False))
    browser.close()
