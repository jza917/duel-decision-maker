import json, subprocess, time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8377','--directory','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
errs=[]; R={}
def run(pg, js): return json.loads(pg.evaluate('JSON.stringify('+js+')'))
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--ignore-gpu-blocklist'])
        pg=b.new_page(viewport={'width':1920,'height':1080})
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:400])); pg.on('console',lambda m: m.type=='error' and errs.append('console '+m.text[:300]))
        pg.goto('http://127.0.0.1:8377/index.html'); pg.wait_for_function('window.__game && window.__game.G.mode==="title"',timeout=120000)
        pg.evaluate('__game.manual(true)'); run(pg,'__game.sim(0.3,"none")'); pg.screenshot(path='shots/f_title.png')
        # 1. start from the real button, false start with a real key, then real keys for step one
        pg.click('#go'); run(pg,'__game.sim(1.0,"none",0.2,false)'); pg.keyboard.press('ArrowUp'); s=run(pg,'__game.sim(2.2,"none",0.2,false)'); R['falseStart']=s['falseStart']; R['modeAfterCount']=s['mode']
        s=run(pg,'__game.sim(1.0,"none",0.2,false)'); R['lockedDuringPenalty']=s['a']['si']==0 and s['a']['k']==0
        run(pg,'__game.sim(0.7,"none",0.2,false)')
        seq=run(pg,'__game.seqA()'); KEY={'U':'w','D':'s','L':'a','R':'d'}; ARW={'U':'ArrowUp','D':'ArrowDown','L':'ArrowLeft','R':'ArrowRight'}
        for i,d in enumerate(seq): pg.keyboard.press(KEY[d] if i%2 else ARW[d]); run(pg,'__game.sim(0.05,"none",0.2,false)')
        s=run(pg,'__game.state()'); R['realKeysStep']=s['a']['si']
        seq=run(pg,'__game.seqA()'); wrong='U' if seq[0]!='U' else 'D'; pg.keyboard.press(ARW[wrong]); s=run(pg,'__game.sim(0.05,"none",0.2,false)'); R['wrongCounted']=s['a']['wrong']
        # 2. keyboard win with real aim click
        pg.evaluate('__game.start({controls:"keys",bot:"easy",drug:"off"})'); run(pg,'__game.until("aimA","win",0.2)'); pg.screenshot(path='shots/f_aim.png')
        pg.mouse.move(40,40); pg.mouse.down(); pg.mouse.up(); s=run(pg,'__game.sim(0.2,"none",0.2,false)'); R['missShots']=s['a']['shots']; R['missPhase']=s['a']['phase']
        s=run(pg,'__game.until("aimA","win",0.2)'); h=run(pg,'__game.screen("head")'); sw=run(pg,'__game.G.sway'); pg.mouse.move(h['x']-sw['x'],h['y']-sw['y']); pg.mouse.down(); pg.mouse.up()
        s=run(pg,'__game.sim(2.6,"none",0.2,false)'); R['keysWin']=[s['mode'],s['winner'],s['a']['shots']]
        pg.click('#again'); s=run(pg,'__game.sim(0.2,"none",0.2,false)'); R['rematchClean']=[s['mode'],s['a']['phase'],s['a']['si'],s['winner']]
        # 3. mouse-only win
        pg.evaluate('__game.start({controls:"mouse",bot:"easy",drug:"off"})'); run(pg,'__game.sim(3.3,"none",0.2,false)')
        c=run(pg,'__game.screen(__game.A.cur.part)'); pg.mouse.move(c['x'],c['y']); run(pg,'__game.sim(0.05,"none")'); pg.screenshot(path='shots/f_mouse.png')
        s=run(pg,'__game.until("result","win",0.2)'); R['mouseWin']=[s['mode'],s['winner'],s['time'],s['a']['wrong']]
        # 4. drugged run completes, hard bot beats an idle player
        pg.evaluate('__game.start({controls:"keys",bot:"normal",drug:"on"})'); s=run(pg,'__game.until("result","win",0.25)'); R['drugged']=[s['mode'],s['winner'],s['time']]
        pg.evaluate('__game.start({controls:"keys",bot:"hard",drug:"off"})'); s=run(pg,'__game.until("result","none",0.2)'); R['idleLoses']=[s['mode'],s['winner'],s['time']]
        pg.screenshot(path='shots/f_lose.png'); pg.click('#newd'); s=run(pg,'__game.state()'); R['backToTitle']=s['mode']
        b.close()
finally:
    srv.terminate()
open('shots/final.json','w').write(json.dumps(R)); print(json.dumps(R)); print('\n'.join(errs[:20]) or 'no page errors')
