import json, subprocess, time, sys
from playwright.sync_api import sync_playwright
tag = sys.argv[1] if len(sys.argv) > 1 else 'a'
srv=subprocess.Popen(['python3','-m','http.server','8378','--directory','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
errs=[]; res={}
def run(pg, js): return json.loads(pg.evaluate('JSON.stringify('+js+')'))
clip={'x':0,'y':0,'width':960,'height':1080}
try:
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--ignore-gpu-blocklist'])
        pg=b.new_page(viewport={'width':1920,'height':1080})
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:400])); pg.on('console',lambda m: m.type=='error' and errs.append('console '+m.text[:300]))
        pg.goto('http://127.0.0.1:8378/index.html'); pg.wait_for_function('window.__game && window.__game.G.mode==="title"',timeout=120000)
        pg.evaluate('__game.manual(true)'); pg.evaluate('__game.start({controls:"mouse",bot:"easy",drug:"off"})')
        pg.mouse.move(480,300)
        run(pg,'__game.sim(2.9,"none")'); pg.screenshot(path=f'shots/{tag}_m0_count.png', clip=clip)
        run(pg,'__game.sim(0.25,"none")'); pg.screenshot(path=f'shots/{tag}_m1_go.png', clip=clip)
        res['blocked_0.15s']=run(pg,'__game.blocked()')
        run(pg,'__game.sim(1.0,"none")'); pg.screenshot(path=f'shots/{tag}_m2_start.png', clip=clip)
        res['blocked_1.15s']=run(pg,'__game.blocked()')
        order=run(pg,'__game.G.order'); res['order']=order
        res['rects']={k:[round(v) for v in run(pg,f'__game.rect("{k}")').values()] for k in ['slide','barrel','spring','mag','round']}
        # hover: pointer on each part centre, and 20 px outside each edge, must pick that part
        hov={}
        for k in ['slide','barrel','spring','mag','round']:
            r=run(pg,f'__game.rect("{k}")'); cx=(r['x0']+r['x1'])/2; cy=(r['y0']+r['y1'])/2; got=[]
            for (x,y) in [(cx,cy),(cx,r['y0']-20),(cx,r['y1']+20)]:
                pg.mouse.move(x,y); run(pg,'__game.sim(0.02,"none",0.2,false)'); got.append(run(pg,'__game.hover()'))
            hov[k]=got
        res['hover_centre_above_below']=hov
        # click through the build with real mouse events, each click 18 px below the part outline;
        # on the 1st and 3rd part the next part is clicked early, while the last one is still seating
        log=[]; worst={}; i=0
        while i<12:
            st=run(pg,'__game.state()')
            if st['a']['phase']!='build': break
            step=order[st['a']['si']]; part='slide' if step=='rack' else step
            if step=='rack': run(pg,'__game.sim(0.6,"none",0.2,false)')
            r=run(pg,f'__game.rect("{part}")'); x=(r['x0']+r['x1'])/2; y=r['y1']+18
            pg.mouse.move(x,y); run(pg,'__game.sim(0.02,"none",0.2,false)')
            if i==0: pg.screenshot(path=f'shots/{tag}_m3_hover.png', clip=clip)
            pg.mouse.down(); pg.mouse.up()
            run(pg,'__game.sim(0.12,"none")')
            if i==0: pg.screenshot(path=f'shots/{tag}_m4_seating.png', clip=clip)
            early=None
            if i in (0,2) and st['a']['si']+1<len(order) and order[st['a']['si']+1]!='rack':
                nxt=order[st['a']['si']+1]; r2=run(pg,f'__game.rect("{nxt}")'); pg.mouse.move((r2['x0']+r2['x1'])/2,(r2['y0']+r2['y1'])/2); pg.mouse.down(); pg.mouse.up(); early=[nxt,'busy' if run(pg,'__game.A.busy()') else 'idle']
            run(pg,'__game.sim(0.9,"none",0.2,false)')
            s2=run(pg,'__game.state()'); log.append([step,'early:'+str(early),'si',s2['a']['si'],s2['a']['phase'],'wrong',s2['a']['wrong']])
            if s2['a']['phase']=='build':
                bl=run(pg,'__game.blocked()')
                for k,v in bl.items(): worst[k]=max(worst.get(k,0),v)
            if i==1: pg.evaluate('__game.render()'); pg.screenshot(path=f'shots/{tag}_m5_mid.png', clip=clip)
            i+=1
        res['clicks']=log; res['blocked_worst_between_clicks']=worst
        s=run(pg,'__game.until("aimA","none",0.2)'); res['afterBuild']=s['a']
        h=run(pg,'__game.screen("head")'); sw=run(pg,'__game.G.sway'); pg.mouse.move(h['x']-sw['x'],h['y']-sw['y']); pg.mouse.down(); pg.mouse.up()
        s=run(pg,'__game.sim(2.6,"none",0.2,false)'); res['end']=[s['mode'],s['winner'],s['a']['wrong']]
        b.close()
finally:
    srv.terminate()
json.dump(res,open(f'shots/{tag}_mouse.json','w'),indent=1)
print(json.dumps(res,indent=1))
print('\n'.join(errs[:10]) or 'no page errors')
