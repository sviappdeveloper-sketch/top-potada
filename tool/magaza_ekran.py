#!/usr/bin/env python3
"""Mağaza görselleri için ham ekran görüntüleri (yatay, 2:1, 2200x1100).
Yalnız görüntü alır; hiçbir yere bir şey göndermez. Çıktı: $MAGAZA_DIR."""
import os, sys, time, functools, threading, http.server, socketserver
from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
CIK = os.environ.get('MAGAZA_DIR', '/tmp/magaza')
os.makedirs(CIK, exist_ok=True)


def main():
    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Sessiz, directory=KOK))
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/index.html'
    with sync_playwright() as p:
        tar = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        s = tar.new_page(viewport={'width': 1100, 'height': 550}, device_scale_factor=2, has_touch=True)
        foto = lambda ad: (s.screenshot(path=os.path.join(CIK, ad + '.png')), print('foto', ad, flush=True))
        # 1) tek oyuncu: macera haritası, şehir levelleri, lig, oyuncu ayarları, çoklu oyuncu, turnuva
        s.goto(url + '?test=1'); s.wait_for_timeout(1800)
        if s.evaluate("()=>{ const e=document.getElementById('ovSplash'); return !!e && !e.classList.contains('hidden'); }"):
            s.mouse.click(4, 4); s.wait_for_timeout(900)
        ev = lambda kod, a=None: s.evaluate('([c,a])=>window.__tpEval(c,a)', [kod, a])
        gizle = "document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden'));"
        try:
            ev("()=>{ showLevels(); }"); s.wait_for_timeout(1200); foto('t-harita')
        except Exception as e: print('harita', e)
        def level(i, ad, atis=True):
            try:
                ev("i=>{ ECO.lives=Math.max(ECO.lives,5); " + gizle + " startLevel(i); }", i); s.wait_for_timeout(700)
                ev("()=>turnGo()"); s.wait_for_timeout(1500)
                if atis:
                    ev("()=>{ court.launch(250, -880); }"); s.wait_for_timeout(520)
                foto(ad)
            except Exception as e: print(ad, e)
        d = ev("()=>LEVELS.findIndex(l=>(l.defs||[]).length>0 && !l.far)")
        level(d, 't-blok', False)
        for i in [35, 57, 62, 83, 99]:
            level(i, f't-level-{i+1:03d}')
        try:
            ev("()=>{ " + gizle + " clearLevelEnv(); MODE='solo'; game='menu'; newCpuLeague(0,1); }")
            for w in (1, 2):
                ev("w=>{ " + gizle + " ECO.lives=Math.max(ECO.lives,5); CPU.league.week=w; playCpuLeagueWeek(); }", w); s.wait_for_timeout(900)
                ev("()=>{ if(game==='turnwait') turnGo(); }"); s.wait_for_timeout(1400); foto(f't-lig-{w}')
        except Exception as e: print('lig', e)
        try:
            ev("()=>{ " + gizle + " clearLevelEnv(); MODE='solo'; game='menu'; goMenu(); showPlayer(); }"); s.wait_for_timeout(700)
            s.evaluate("()=>{ const c=document.querySelector('#plBody [data-ch=\"afro\"]'); c&&c.click(); }"); s.wait_for_timeout(300); foto('t-oyuncu')
        except Exception as e: print('oyuncu', e)
        for btn, ad in (('mMulti', 't-coklu'), ('mTours', 't-turnuva'), ('mSolo', 't-mod')):
            try:
                ev("()=>{ " + gizle + " clearLevelEnv(); MODE='solo'; game='menu'; goMenu(); }"); s.wait_for_timeout(600)
                s.evaluate("id=>document.getElementById(id).click()", btn); s.wait_for_timeout(1100); foto(ad)
            except Exception as e: print(ad, e)
        # 2) takım maçı
        tik = lambda sec: s.evaluate('q=>{ const e=document.querySelector(q); if(e){ e.click(); return true; } return false; }', sec)
        s.goto(url); s.wait_for_timeout(1500)
        try: foto('acilis')
        except Exception as e: print('acilis', e)
        if s.evaluate("()=>{ const e=document.getElementById('ovSplash'); return !!e && !e.classList.contains('hidden'); }"):
            s.mouse.click(4, 4); s.wait_for_timeout(1200)
        foto('menu')
        print('mMac5', tik('#mMac5')); s.wait_for_timeout(1500)
        foto('kulup')
        for v in ['kadro', 'lig', 'pazar']:
            try:
                print(v, tik(f'[data-v={v}]')); s.wait_for_timeout(1000); foto(v)
                tik('#kuBack'); s.wait_for_timeout(700)
            except Exception as e: print(v, e)
        print('hizli', tik('[data-ku=hizli]'))
        s.wait_for_function('()=>!!window.__mac', timeout=60000)
        s.wait_for_timeout(5000)
        s.evaluate('''()=>{ const m=__mac.match; m.demo=true; window.__ol=[];
          const o=m.io.sun; m.io.sun=(k,a,b)=>{ window.__ol.push(k); o&&o(k,a,b); }; }''')
        bas = time.time(); sayac = {}; son = 0
        while time.time() - bas < 45:
            ol = s.evaluate('()=>{ const a=__ol.slice(); __ol.length=0; const m=__mac.match,b=m.ball; return {ol:a, hava:!!(b&&b.on&&b.y>3.2)}; }')
            ad = None
            for k in ol['ol']:
                if k in ('smac', 'calma', 'blok', 'uc', 'pasarasi', 'basket'):
                    ad = k; break
            if not ad and ol['hava'] and sayac.get('hava', 0) < 14: ad = 'hava'
            if not ad and time.time() - son > 2.5: ad = 'akis'
            if ad and sayac.get(ad, 0) < 14:
                sayac[ad] = sayac.get(ad, 0) + 1
                foto(f'mac-{ad}-{sayac[ad]:02d}'); son = time.time()
            s.wait_for_timeout(120)
        tar.close()
    print('bitti', sayac)


if __name__ == '__main__':
    main()
