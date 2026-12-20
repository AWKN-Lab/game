"""Real Chromium Service Worker test. Only local static fixture servers are used."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
import re
import socket
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

    def do_GET(self):
        if self.server.disconnected:
            self.close_connection=True
            try: self.connection.shutdown(socket.SHUT_RDWR)
            except OSError: pass
            return
        if self.server.fail_pack and self.path == "/data/rule_templates.json":
            return self.send_error(503)
        if self.path == "/api/fixture":
            self.send_response(200)
            self.end_headers()
            return self.wfile.write(b"network only")
        return super().do_GET()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("root",type=Path)
    parser.add_argument("--chromium",required=True)
    args=parser.parse_args()
    root=args.root.resolve()
    failures=0
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=args.chromium,args=["--no-sandbox"])
        for width in (390,1280):
            for scenario in ("complete", "install-failed", "missing-data"):
                broken = scenario != "complete"
                with ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(root))) as srv:
                    srv.fail_pack=(scenario == "install-failed")
                    srv.disconnected=False
                    worker=threading.Thread(target=srv.serve_forever,daemon=True)
                    worker.start()
                    url=f"http://127.0.0.1:{srv.server_port}"
                    ctx=browser.new_context(viewport={"width":width,"height":900})
                    ctx.route(re.compile(r"^https://"),lambda route: route.abort())
                    page=ctx.new_page()
                    page.set_default_timeout(3500)
                    page.add_init_script("caches.open('unrelated-cache')")
                    page.goto(url+"/",wait_until="domcontentloaded")
                    page.evaluate("""async () => {
                      await fetch('/api/fixture');
                      await navigator.serviceWorker.ready;
                      if(!navigator.serviceWorker.controller)
                        await new Promise(ok=>navigator.serviceWorker.addEventListener('controllerchange',ok,{once:true}));
                    }""")
                    try:
                        # Verify external service/API data is not included and this scope does not erase another app's cache.
                        assert page.evaluate("caches.match('/api/fixture').then(result=>!result)")
                        if scenario == "missing-data":
                            assert page.evaluate("""async () => {
                              const c=await caches.open('tt-sw-v2-teacher');
                              return !!(await c.match('/teacher-guide.html')) &&
                                await c.delete('/data/rule_templates.json');
                            }""")
                        srv.disconnected=True
                        res=page.goto(url+"/teacher-guide.html?classroom=1",wait_until="domcontentloaded",timeout=8000)
                        if broken:
                            assert res.status==503
                            assert "尚未准备好" in page.locator("body").inner_text()
                            srv.disconnected=False
                            srv.fail_pack=False
                            page.goto(url+"/teacher-guide.html",wait_until="domcontentloaded",timeout=8000)
                            page.wait_for_function("caches.open('tt-sw-v2-teacher').then(c=>c.match('/data/rule_templates.json')).then(Boolean)")
                            srv.disconnected=True
                            res=page.goto(url+"/teacher-guide.html?classroom=2",wait_until="domcontentloaded",timeout=8000)
                        assert res.status==200
                        page.locator("#scriptId").select_option("american_revolution")
                        page.locator("#duration").select_option("20")
                        page.locator("#studentLevel").select_option("weak")
                        page.locator("#generateButton").click()
                        page.get_by_text("本地规则版",exact=True).wait_for(timeout=5000)
                        assert page.locator("#acts article").count()==2
                        assert page.locator("#objectives li").count()==2
                        assert page.locator("#questions li").count()==3
                        assert page.locator("#board > div").count()==5
                        assert page.evaluate("caches.has('unrelated-cache')")
                        print("PASS",width,scenario)
                    except Exception as e:
                        failures+=1
                        print("FAIL",width,scenario,(str(e).splitlines() or [type(e).__name__])[0])
                    finally:
                        ctx.close()
                        srv.shutdown()
                        worker.join(timeout=2)
        browser.close()
    raise SystemExit(bool(failures))


if __name__=="__main__":
    main()
