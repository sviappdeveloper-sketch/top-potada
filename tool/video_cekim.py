#!/usr/bin/env python3
"""Tanıtım videosu için oyun görüntüsü çeker (Playwright, Chromium). Mağazaya bir şey göndermez.
Her sahne ayrı bir .webm olarak CIKTI klasörüne yazılır."""
import http.server, os, socketserver, threading, functools, json
from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
CIKTI = os.environ.get('CIKTI', '/tmp/cekim')
os.makedirs(CIKTI, exist_ok=True)
VW, VH, DPR = 412, 892, 2.625

YARDIMCI = r"""()=>{
 window.__atis = function(o){ o=o||{}; const p=court; if(!p.canShoot()) return 'olmaz';
   const r=releasePoint(), tx=(RIM.x1+RIM.x2)/2 + (o.ek||0), ty=RIM.y - 2;
   let th=(o.aci||56)*Math.PI/180, dx=tx-r.x, h=r.y-ty, v2=GRAV*dx*dx/(2*Math.cos(th)**2*(dx*Math.tan(th)-h));
   let vx=Math.sqrt(v2)*Math.cos(th), vy=-Math.sqrt(v2)*Math.sin(th);
   const k=POWER*PWR; let ax=vx/k, ay=vy/k; const len=Math.hypot(ax,ay);
   if(len>MAXPULL){ return 'cokuzak '+len; }
   const sx=PX+30, sy=GROUND-120; p.aim={sx, sy, x:sx, y:sy}; p.fig.go('set',.25); p.idle=0;
   const T=o.ms||520, t0=performance.now();
   const id=setInterval(()=>{ const f=Math.min(1,(performance.now()-t0)/T), e=1-(1-f)*(1-f);
     if(p.aim){ p.aim.x=sx-ax*e; p.aim.y=sy-ay*e; }
     if(f>=1){ clearInterval(id); setTimeout(()=>{ const vv=aimVelocity(p.aim); p.aim=null; if(!vv||!p.canShoot()){ p.fig.go('hold',.2); return; }
       p.pending=vv; p.fig.go('release',.09); p.state='releasing'; p.timer=0; }, o.bekle||160); } }, 16);
   return 'tamam'; };
 return 1; }"""


def main():
    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Sessiz, directory=KOK))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    rapor = {}
    with sync_playwright() as pw:
        tar = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])

        def sahne(ad, isler):
            import base64, time, subprocess, shutil
            ctx = tar.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR,
                                  is_mobile=True, has_touch=True)
            s = ctx.new_page()
            hatalar = []
            s.on('pageerror', lambda e: hatalar.append(str(e)[:200]))
            def ev(kod, a=None):
                return s.evaluate('([c,a])=>window.__tpEval(c,a)', [kod, a])
            s.goto(f'http://127.0.0.1:{port}/index.html?test=1')
            s.wait_for_timeout(1800)
            try:
                if s.is_visible('#ovSplash'):
                    s.click('#ovSplash', force=True); s.wait_for_timeout(800)
            except Exception: pass
            ev(YARDIMCI)
            kd = os.path.join(CIKTI, 'k_' + ad); os.makedirs(kd, exist_ok=True)
            kareler = []
            cdp = ctx.new_cdp_session(s)
            def kare(p):
                fn = os.path.join(kd, '%06d.jpg' % len(kareler))
                open(fn, 'wb').write(base64.b64decode(p['data']))
                kareler.append((p['metadata']['timestamp'], fn))
                try: cdp.send('Page.screencastFrameAck', {'sessionId': p['sessionId']})
                except Exception: pass
            cdp.on('Page.screencastFrame', kare)
            cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1080, 'maxHeight': 2340, 'everyNthFrame': 1})
            t0 = time.time()
            notlar = []
            isaret = []
            try:
                isler(s, ev, notlar, lambda ad_: isaret.append((ad_, round(time.time() - t0, 2))))
            except Exception as e:
                notlar.append('HATA ' + str(e)[:300])
            s.wait_for_timeout(300)
            try: cdp.send('Page.stopScreencast')
            except Exception: pass
            ctx.close()
            # kareleri zaman damgalarına göre 30 fps videoya çevir
            if kareler:
                bas = kareler[0][0]
                with open(os.path.join(kd, 'liste.txt'), 'w') as f:
                    for i, (ts, fn) in enumerate(kareler):
                        d = (kareler[i + 1][0] - ts) if i + 1 < len(kareler) else 1 / 30
                        f.write(f"file '{fn}'\nduration {max(d, .001):.4f}\n")
                    f.write(f"file '{kareler[-1][1]}'\n")
                hedef = os.path.join(CIKTI, ad + '.mp4')
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(kd, 'liste.txt'),
                                '-vf', 'scale=1080:-2', '-fps_mode', 'cfr', '-r', '30', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium',
                                '-pix_fmt', 'yuv420p', hedef], check=False)
                fark = round(kareler[0][0] - t0, 2)
            else:
                fark = None
            shutil.rmtree(kd, ignore_errors=True)
            rapor[ad] = {'notlar': notlar, 'hatalar': hatalar[:5], 'isaret': isaret, 'kare': len(kareler), 'ilk_kare_fark': fark}
            print(ad, len(kareler), isaret, notlar, hatalar[:3], flush=True)

        def level_ac(s, ev, i, bekle=1300):
            ev("i=>{ ECO.lives=Math.max(ECO.lives,8); document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); startLevel(i); }", i)
            s.wait_for_timeout(700)
            ev("()=>turnGo()")
            s.wait_for_timeout(bekle)

        def at(s, ev, notlar, n=4, ara=2300, **o):
            for _ in range(n):
                for _k in range(30):
                    if ev("()=>court.canShoot()"): break
                    s.wait_for_timeout(100)
                notlar.append(ev("o=>__atis(o)", o))
                s.wait_for_timeout(ara)
            notlar.append('skor ' + str(ev("()=>{ try{ return court.score }catch(e){ return null } }")))

        # 1) ana menü
        def menu(s, ev, n, m):
            s.wait_for_timeout(3500)
        def menu_iki(s, ev, n, m):
            s.wait_for_timeout(2500)
        sahne('01-menu', menu)

        # 2) dünya haritası
        def harita(s, ev, n, m):
            ev("()=>{ showLevels(); }")
            s.wait_for_timeout(4500)
        sahne('02-harita', harita)

        # bilgi: levellerin özellikleri
        def bilgi(s, ev, n, m):
            n.append(json.dumps(ev("""()=>LEVELS.map((l,i)=>{ const t=l._th||(l._th=levelTheme(l)); return [i, t.city&&t.city.id, !!l.far, !!l.jump, !!l.oneBall, !!(l.defs&&l.defs.length), l.wind||0, t.water||'', !!l.walk, !!l.dual]; })""")))
        sahne('00-bilgi', bilgi)
        info = json.loads(rapor['00-bilgi']['notlar'][0])
        temiz = [x[0] for x in info if not (x[2] or x[3] or x[4] or x[5] or x[6] or x[7] or x[8] or x[9])]
        su = [x[0] for x in info if x[7] and not (x[5] or x[6] or x[9])]
        uzak = [x[0] for x in info if x[2] and not (x[5] or x[6] or x[9])]
        zipla = [x[0] for x in info if x[3] and not (x[6] or x[9])]
        print('temiz', temiz[:40], 'su', su, 'uzak', uzak, 'zipla', zipla, flush=True)

        # 3) Paris ve birkaç şehir: üst üste basket (Güzel, Harika, Efsane)
        secim = [i for i in [4, 18, 44, 57] if i in temiz] or temiz[:3]
        for k, i in enumerate(secim[:4]):
            def seri(s, ev, n, m, i=i):
                m('basla'); level_ac(s, ev, i); m('oyun')
                at(s, ev, n, n=5, ara=2100)
            sahne(f'03-seri-{k}-lv{i+1}', seri)

        # 4) su: top suya düşer, sonra basket
        if su:
            def sus(s, ev, n, m):
                m('basla'); level_ac(s, ev, su[0]); m('oyun')
                at(s, ev, n, n=1, ara=3200, ek=230, aci=50)
                at(s, ev, n, n=2, ara=2200)
            sahne(f'04-su-lv{su[0]+1}', sus)

        # 5) çok uzak pota: kamera
        if uzak:
            def uz(s, ev, n, m):
                m('basla'); level_ac(s, ev, uzak[0], bekle=300); m('oyun')
                s.wait_for_timeout(3600)
                at(s, ev, n, n=2, ara=3000, aci=50)
            sahne(f'05-uzak-lv{uzak[0]+1}', uz)

        # 6) zıplayan pota
        if zipla:
            def zp(s, ev, n, m):
                m('basla'); level_ac(s, ev, zipla[0]); m('oyun')
                at(s, ev, n, n=3, ara=2000)
            sahne(f'06-zipla-lv{zipla[0]+1}', zp)

        # 7) lig maçı
        def lig(s, ev, n, m):
            m('basla')
            ev("()=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); clearLevelEnv(); MODE='solo'; game='menu'; newCpuLeague(0,1); }")
            ev("()=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); ECO.lives=Math.max(ECO.lives,5); CPU.league.week=0; playCpuLeagueWeek(); }")
            s.wait_for_timeout(900)
            ev("()=>{ if(game==='turnwait') turnGo(); }")
            s.wait_for_timeout(1200); m('oyun')
            at(s, ev, n, n=4, ara=2100)
        sahne('07-lig', lig)

        # 8) bloklayıcılı level
        bl = [x[0] for x in info if x[5] and not (x[2] or x[6] or x[9] or x[7])]
        if bl:
            def blk(s, ev, n, m):
                m('basla'); level_ac(s, ev, bl[len(bl)//2]); m('oyun')
                at(s, ev, n, n=3, ara=2300, aci=62)
            sahne(f'08-blok-lv{bl[len(bl)//2]+1}', blk)

        tar.close()
    for d in os.listdir(CIKTI):
        if d.startswith('tmp_'):
            import shutil; shutil.rmtree(os.path.join(CIKTI, d), ignore_errors=True)
    json.dump(rapor, open(os.path.join(CIKTI, 'rapor.json'), 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
