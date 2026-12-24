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
        s.goto(url); s.wait_for_timeout(3000)
        try: foto('acilis')
        except Exception as e: print('acilis', e)
        s.click('#ovSplash', force=True); s.wait_for_timeout(1200)
        foto('menu')
        s.click('#mMac5', timeout=8000); s.wait_for_timeout(1200)
        foto('kulup')
        for v in ['kadro', 'lig', 'pazar']:
            try:
                s.click(f'[data-v={v}]', timeout=3000); s.wait_for_timeout(900); foto(v)
                s.click('#kuBack', timeout=3000); s.wait_for_timeout(600)
            except Exception as e: print(v, e)
        s.click('[data-ku=hizli]')
        s.wait_for_function('()=>!!window.__mac', timeout=60000)
        s.wait_for_timeout(5000)
        s.evaluate('''()=>{ const m=__mac.match; m.demo=true; window.__ol=[];
          const o=m.io.sun; m.io.sun=(k,a,b)=>{ window.__ol.push(k); o&&o(k,a,b); }; }''')
        bas = time.time(); sayac = {}; son = 0
        while time.time() - bas < 75:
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
