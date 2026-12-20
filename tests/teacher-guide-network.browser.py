"""Chromium: real teacher page, rule adapter, and teaching JSON; no live model."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

HOST = 'http://127.0.0.1:8123/'
ACTUAL_JS = {'assets/js/teaching-rules.js', 'assets/js/ai-teaching-assistant.js'}
DATA = {'data/teaching_metadata.json', 'data/rule_templates.json'}
CASE = ('available', 'metadata-down', 'templates-down', 'script-incomplete')


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('root', type=Path)
    cli.add_argument('--chromium', required=True)
    args = cli.parse_args()
    assets = {p: (args.root / p).read_text(encoding='utf-8') for p in ACTUAL_JS | DATA | {'teacher-guide.html', 'assets/css/mvp.css'}}
    missing = json.loads(assets['data/teaching_metadata.json'])
    missing['scripts']['american_revolution']['boardOutline'] = []
    failures = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, args=['--no-sandbox'])
        for width in (390, 1280):
            for scenario in CASE:
                ctx = browser.new_context(viewport={'width':width,'height':900})
                page = ctx.new_page()
                counts = {p:0 for p in DATA}
                recovering = False

                def route(request):
                    url = request.request.url
                    if not url.startswith(HOST):
                        return request.abort()
                    key = url[len(HOST):]
                    if key in DATA:
                        counts[key] += 1
                        if not recovering and ((scenario == 'metadata-down' and 'metadata' in key) or
                                               (scenario == 'templates-down' and 'templates' in key)):
                            return request.fulfill(status=503)
                        body = (json.dumps(missing, ensure_ascii=False)
                                if not recovering and scenario == 'script-incomplete' and 'metadata' in key else assets[key])
                        return request.fulfill(status=200, body=body, content_type='application/json; charset=utf-8')
                    if key == 'teacher-guide.html':
                        return request.fulfill(status=200, body=assets[key], content_type='text/html; charset=utf-8')
                    if key == 'assets/css/mvp.css':
                        return request.fulfill(status=200, body=assets[key], content_type='text/css; charset=utf-8')
                    if key in ACTUAL_JS:
                        body = assets[key]
                    elif key == 'script-registry.js':
                        body = "window.SCRIPT_REGISTRY={american_revolution:{name:'美国独立战争'}};"
                    elif key == 'assets/js/api-client.js':
                        body = "window.TTApi={post:async()=>{throw new Error('503 test fixture')}};"
                    elif key == 'assets/js/identity-client.js':
                        body = "window.TTIdentity={setRole(){}};"
                    elif key == 'assets/js/event-client.js':
                        body = "window.receipts=[]; window.TTEvents={track:(key,value)=>receipts.push({key,value})};"
                    else:
                        return request.abort()
                    return request.fulfill(status=200, body=body, content_type='application/javascript; charset=utf-8')

                page.route('**/*', route)
                page.goto(HOST + 'teacher-guide.html', wait_until='domcontentloaded')
                page.locator('#scriptId').select_option('american_revolution')
                page.locator('#duration').select_option('20')
                page.locator('#studentLevel').select_option('weak')
                button = page.locator('#generateButton')
                status = page.locator('#formStatus')
                result = page.locator('#result')
                receipts = lambda: page.evaluate("receipts.filter(x=>x.key==='lesson_plan.generated').map(x=>x.value.success)")
                saved = lambda: page.evaluate("JSON.parse(localStorage.getItem('tt_last_lesson_plan'))")

                def generate():
                    button.click()
                    page.wait_for_function("document.querySelector('#generateButton').disabled === false")

                try:
                    generate()
                    if scenario != 'available':
                        assert '暂不可用' in status.text_content(), status.text_content()
                        assert not result.is_visible() and saved() is None
                        assert receipts() == [False]
                        first = counts.copy()
                        recovering = True
                        generate()
                        assert all(counts[k] > first[k] for k in DATA), counts
                    assert result.is_visible()
                    assert page.locator('#modeBadge').text_content() == '本地规则版'
                    assert len(result.locator('#acts > article').all()) == 2
                    assert len(result.locator('#objectives li').all()) == 2
                    assert len(result.locator('#questions li').all()) == 3
                    assert len(result.locator('#board > div').all()) == 5
                    cache = saved()
                    assert cache['input']['studentLevel'] == 'weak'
                    assert receipts() == ([True] if scenario == 'available' else [False, True])
                    print('PASS',width,scenario)
                except AssertionError as error:
                    failures += 1
                    print('FAIL',width,scenario,error)
                finally:
                    ctx.close()
        browser.close()
    raise SystemExit(bool(failures))


if __name__ == '__main__':
    main()
