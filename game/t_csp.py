import json, threading, http.server, functools, time
from playwright.sync_api import sync_playwright
CSP="default-src 'self'; script-src 'self' 'unsafe-eval' 'nonce-abc' blob:; style-src 'self' 'unsafe-inline' blob:; img-src 'self' blob: data:; font-src 'self' data:; connect-src http://127.0.0.1:8391/ https://discord.com data: blob:; media-src 'self' blob: data:; frame-src http://127.0.0.1:8391/; child-src http://127.0.0.1:8391/ blob:; worker-src http://127.0.0.1:8391/ blob:;"
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header('Content-Security-Policy',CSP); super().end_headers()
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8391),functools.partial(H,directory='site')); threading.Thread(target=srv.serve_forever,daemon=True).start()
R={}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--ignore-gpu-blocklist'])
    for name,q in (('plain',''),('discord','?frame_id=test123&instance_id=i1&platform=desktop')):
        errs=[]; pg=b.new_page(viewport={'width':1280,'height':720})
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:200])); pg.on('console',lambda m: m.type=='error' and errs.append('console '+m.text[:200]))
        pg.goto('http://127.0.0.1:8391/index.html'+q); pg.wait_for_function('window.__game && window.__game.G.mode==="title"',timeout=120000)
        pg.evaluate('__game.manual(true)'); pg.evaluate('__game.start({controls:"keys",bot:"easy",drug:"off"})')
        s=json.loads(pg.evaluate('JSON.stringify(__game.until("result","win",0.2))'))
        fonts=pg.evaluate('document.fonts.check("700 20px \\"Barlow Condensed\\"")')
        R[name]={'mode':s['mode'],'winner':s['winner'],'fontLoaded':fonts,'errors':errs[:4]}
        if name=='plain': pg.screenshot(path='shots/csp_result.png')
        pg.close()
    b.close()
srv.shutdown(); print(json.dumps(R))
