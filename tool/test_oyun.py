#!/usr/bin/env python3
"""Top Potada otomatik testleri (Playwright, Chromium).

Oyunu public/ klasöründen yerel sunucuyla açar; açılış ekranını, ana menüyü,
menüdeki her bölümün açılıp kapanmasını ve tek oyunculu maçın başlamasını dener.
Sayfada JavaScript hatası olursa test kalır. Elle: python3 tool/test_oyun.py
"""
import http.server, os, socketserver, sys, threading, functools
from playwright.sync_api import sync_playwright

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
# Dış kaynak (Firebase CDN, reklam) erişilemeyen ortamlarda gelen ağ hataları oyun hatası sayılmaz.
YOK_SAY = ('Failed to fetch', 'NetworkError', 'gstatic', 'firebase', 'ERR_', 'Load failed', 'googleapis')

sonuc = []


def dene(ad, kosul, ek=''):
    sonuc.append((ad, bool(kosul)))
    print(('✓ ' if kosul else '✗ ') + ad + (('  ' + ek) if ek and not kosul else ''))


def gorunur(sayfa, sec):
    return sayfa.evaluate("""s=>{const e=document.querySelector(s); if(!e) return false;
      const c=getComputedStyle(e); return !e.classList.contains('hidden') && c.display!='none' && c.visibility!='hidden' && e.offsetParent!==null || (c.position=='fixed' && c.display!='none' && c.visibility!='hidden' && !e.classList.contains('hidden'));}""", sec)


def main():
    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Sessiz, directory=KOK)
    srv = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    hatalar = []
    with sync_playwright() as p:
        tar = p.chromium.launch()
        s = tar.new_page(viewport={'width': 390, 'height': 844})
        s.on('pageerror', lambda e: None if any(k in str(e) for k in YOK_SAY) else hatalar.append(str(e)))
        s.goto(f'http://127.0.0.1:{port}/index.html')
        s.wait_for_timeout(2500)
        dene('Açılış ekranı ya da menü görünüyor', gorunur(s, '#ovSplash') or gorunur(s, '#ovMenu'))
        if gorunur(s, '#ovSplash'):
            s.click('#ovSplash', force=True)
            s.wait_for_timeout(900)
        dene('Ana menü açıldı', gorunur(s, '#ovMenu'))
        for b in ['mSolo', 'mMulti', 'mTours', 'mLeague', 'mStand', 'mStats', 'mRules']:
            dene(f'Menü düğmesi var: {b}', s.query_selector('#' + b) is not None)
        bolumler = [('mRules', '#ovRules'), ('mMulti', '#ovMulti'), ('mTours', '#ovTours'),
                    ('mLeague', '#ovLeague'), ('mStand', '#ovStand'), ('mStats', '#ovStats')]
        for btn, ov in bolumler:
            s.goto(f'http://127.0.0.1:{port}/index.html')
            s.wait_for_timeout(1500)
            if gorunur(s, '#ovSplash'):
                s.click('#ovSplash', force=True)
                s.wait_for_timeout(700)
            try:
                s.click('#' + btn, timeout=3000)
                s.wait_for_timeout(700)
                dene(f'{btn} → {ov} açıldı', gorunur(s, ov))
            except Exception as e:
                dene(f'{btn} → {ov} açıldı', False, str(e)[:120])
        # Tek oyuncu: menü açılır, ilk seçenekle maç başlar, oyun alanı çizilir
        s.goto(f'http://127.0.0.1:{port}/index.html')
        s.wait_for_timeout(1500)
        if gorunur(s, '#ovSplash'):
            s.click('#ovSplash', force=True)
            s.wait_for_timeout(700)
        try:
            s.click('#mSolo', timeout=3000)
            s.wait_for_timeout(1200)
            dene('Tek oyuncu açıldı', not gorunur(s, '#ovMenu'))
        except Exception as e:
            dene('Tek oyuncu açıldı', False, str(e)[:120])
        dene('Oyun tuvali var', s.query_selector('canvas#c') is not None)
        s.wait_for_timeout(1500)
        tar.close()
    srv.shutdown()
    dene('Sayfada JavaScript hatası yok', not hatalar, ' | '.join(hatalar[:5]))
    gecen = sum(1 for _, k in sonuc if k)
    print(f'\n{gecen}/{len(sonuc)} test geçti.')
    sys.exit(0 if gecen == len(sonuc) else 1)


if __name__ == '__main__':
    main()
