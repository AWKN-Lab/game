"""Exercise the real review page with synthetic course data and controllable replies."""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

FIXTURE = """<script>
  window.SCRIPT_REGISTRY = {a: {}, b: {}};
  window.TTIdentity = {setRole() {}};
  window.TTLearning = {
    getAvailableScripts: () => [{id:'a', name:'课程甲', hasData:true}, {id:'b', name:'课程乙'}],
    getContext: (id) => ({scriptId:id, quizTotal:0, completed:false})
  };
  window.requests = [];
  window.TTAI = {generateLearningReview: (payload) => new Promise((ok, fail) => {
    requests.push({payload,
      resolve: (title) => ok({title, mode:'rule', whyWrong:''}),
      reject: () => fail(new Error('旧请求错误'))});
  })};
</script>"""

def run(page, case):
    sel = page.locator('#scriptId')
    start = page.locator('#generateButton')
    title = page.locator('#resultTitle')
    status = page.locator('#status')
    result = page.locator('#result')
    reqs = lambda: page.evaluate('requests.map(r => r.payload.scriptId)')
    saved = lambda: page.evaluate("JSON.parse(localStorage.getItem('tt_last_learning_review'))")
    complete = lambda i, t: page.evaluate("([i,t])=>requests[i].resolve(t)", [i, t])
    start.click()
    assert reqs() == ['a']
    if case == 'normal':
        complete(0, '课程甲复盘')
        assert title.text_content() == '课程甲复盘' and saved()['scriptId'] == 'a'
        assert page.locator('#replayLink').get_attribute('href') == 'ai-mvp.html?play=a'
    elif case == 'switch-clears':
        complete(0, '课程甲复盘')
        sel.select_option('b')
        assert 'visible' not in result.get_attribute('class').split()
        assert page.locator('#emptyState').get_attribute('hidden') is None
        assert saved()['scriptId'] == 'a'
    elif case == 'late-success':
        sel.select_option('b')
        complete(0, '课程甲复盘')
        assert 'visible' not in result.get_attribute('class').split()
        assert saved() is None
    elif case == 'late-error':
        sel.select_option('b')
        assert start.is_enabled()
        start.click()
        assert reqs() == ['a','b']
        page.evaluate("requests[0].reject()")
        assert start.is_disabled() and status.text_content() == ''
        complete(1, '课程乙复盘')
        assert title.text_content() == '课程乙复盘' and saved()['scriptId'] == 'b'
    elif case == 'return-to-same-course':
        sel.select_option('b')
        sel.select_option('a')
        assert start.is_enabled()
        start.click()
        assert reqs() == ['a','a']
        complete(1, '课程甲新复盘')
        complete(0, '课程甲旧复盘')
        assert title.text_content() == '课程甲新复盘'
        assert saved()['result']['title'] == '课程甲新复盘'

def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('html', type=Path)
    cli.add_argument('--chromium', required=True)
    cli.add_argument('--width', required=True, type=int)
    args = cli.parse_args()
    html = re.sub(r'<script\b[^>]*\bsrc=[^>]*>\s*</script>', '', args.html.read_text(encoding='utf-8'))
    pos = html.rindex('<script>')
    html = html[:pos] + FIXTURE + html[pos:]
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, args=['--no-sandbox'])
        for case in ['normal', 'switch-clears', 'late-success', 'late-error', 'return-to-same-course']:
            context = browser.new_context(viewport={'width':args.width,'height':900})
            page = context.new_page()
            page.route('**/*', lambda route: route.fulfill(status=200, content_type='text/html', body=html)
                       if route.request.url == 'http://127.0.0.1:8123/learning-review.html' else route.abort())
            page.goto('http://127.0.0.1:8123/learning-review.html', wait_until='domcontentloaded')
            try:
                run(page, case)
                print('PASS', args.width, case)
            except AssertionError:
                failed += 1
                print('FAIL', args.width, case)
            finally:
                context.close()
        browser.close()
    raise SystemExit(bool(failed))

if __name__ == '__main__':
    main()
