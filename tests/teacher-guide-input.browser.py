"""Chromium rehearsal of the actual teacher page with controlled lesson replies."""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

FIXTURE = """<script>
  window.SCRIPT_REGISTRY = {a: {name:'课程甲'}, b: {name:'课程乙'}};
  window.TTIdentity = {setRole() {}};
  window.requests = [];
  document.getElementById('guideForm').addEventListener('submit', event => event.preventDefault());
  window.TTAI = {generateLessonPlan: input => new Promise((ok, fail) => {
    requests.push({input, resolve: title => ok({title, mode:'rule'}), reject: () => fail(new Error('旧请求出错'))});
  })};
</script>"""
CASES = ('normal','corrupt','denied','invalid-choice','stale-result','stale-error','changed-after-success')


def run(page, name):
    script = page.locator('#scriptId')
    button = page.locator('#generateButton')
    duration = page.locator('#duration')
    result = page.locator('#result')
    title = page.locator('#resultTitle')
    resolve = lambda i, name: page.evaluate('([i,title]) => requests[i].resolve(title)', [i, name])
    saved = lambda: page.evaluate("JSON.parse(localStorage.getItem('tt_last_lesson_plan'))")
    button.click()
    assert page.evaluate('requests.length') == 1
    assert page.evaluate('requests[0].input.duration') == 40

    if name in ('normal', 'corrupt', 'denied', 'invalid-choice'):
        resolve(0, '课程甲导学卡')
        assert title.text_content() == '课程甲导学卡'
        assert page.locator('#playLink').get_attribute('href') == 'ai-mvp.html?play=a'
        assert button.is_enabled()
        if name != 'denied':
            assert saved()['input']['scriptId'] == 'a'
            assert saved()['input']['duration'] == 40
        else:
            assert page.locator('#formStatus').text_content() == ''
    elif name == 'stale-result':
        script.select_option('b')
        resolve(0, '旧卡不应显示')
        assert 'visible' not in result.get_attribute('class').split()
        assert saved() is None and button.is_enabled()
        button.click()
        assert page.evaluate('requests[1].input.scriptId') == 'b'
        resolve(1, '课程乙导学卡')
        assert saved()['input']['scriptId'] == 'b'
        assert page.locator('#playLink').get_attribute('href') == 'ai-mvp.html?play=b'
    elif name == 'stale-error':
        duration.select_option('20')
        assert button.is_enabled()
        button.click()
        page.evaluate('requests[0].reject()')
        assert button.is_disabled() and page.locator('#formStatus').text_content() == ''
        resolve(1, '20 分钟导学卡')
        assert saved()['input']['duration'] == 20
    else:
        resolve(0, '旧参数导学卡')
        page.locator('#teachingFocus').fill('新的教学重点')
        assert 'visible' not in result.get_attribute('class').split()
        assert saved()['input']['teachingFocus'] == ''


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('html', type=Path)
    cli.add_argument('--chromium', required=True)
    args = cli.parse_args()
    html = re.sub(r'<script\b[^>]*\bsrc=[^>]*>\s*</script>', '', args.html.read_text(encoding='utf-8'))
    pos = html.rindex('<script>')
    html = html[:pos] + FIXTURE + html[pos:]
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, args=['--no-sandbox'])
        for width in (390,1280):
            for name in CASES:
                ctx = browser.new_context(viewport={'width':width,'height':900})
                page = ctx.new_page()
                if name == 'corrupt':
                    page.add_init_script("localStorage.setItem('tt_teacher_preferences','{invalid');")
                if name == 'invalid-choice':
                    page.add_init_script("localStorage.setItem('tt_teacher_preferences', JSON.stringify({duration:99, usageMode:'missing'}));")
                if name == 'denied':
                    page.add_init_script("Storage.prototype.getItem = Storage.prototype.setItem = () => {throw new DOMException('storage disabled','SecurityError')};")
                page.route('**/*',lambda r:r.fulfill(status=200,content_type='text/html; charset=utf-8',body=html)
                           if r.request.url == 'http://127.0.0.1:8123/teacher-guide.html' else r.abort())
                page.goto('http://127.0.0.1:8123/teacher-guide.html',wait_until='domcontentloaded')
                try:
                    run(page,name)
                    print('PASS',width,name)
                except AssertionError:
                    failed += 1
                    print('FAIL',width,name)
                finally:
                    ctx.close()
        browser.close()
    raise SystemExit(bool(failed))


if __name__ == '__main__':
    main()
