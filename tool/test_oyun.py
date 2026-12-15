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
        # Macera: dünya haritası, şehir levelleri, zıplayan pota, tek top, lig sahası
        ekran = os.environ.get('EKRAN_DIR')
        if ekran: os.makedirs(ekran, exist_ok=True)
        def foto(ad):
            if ekran: s.screenshot(path=os.path.join(ekran, ad + '.png'))
        s.goto(f'http://127.0.0.1:{port}/index.html')
        s.wait_for_timeout(1500)
        if gorunur(s, '#ovSplash'):
            s.click('#ovSplash', force=True)
            s.wait_for_timeout(700)
        try:
            s.evaluate("()=>{ showLevels(); }")
            s.wait_for_timeout(900)
            dene('Macera haritası açıldı', s.query_selector('#lvBody .wmap svg') is not None)
            dene('Haritada 20 şehir var', s.evaluate("()=>document.querySelectorAll('#lvBody [data-city]').length") >= 20)
            foto('00-harita')
        except Exception as e:
            dene('Macera haritası açıldı', False, str(e)[:160])
        def level_ac(i):
            s.evaluate("i=>{ ECO.lives=Math.max(ECO.lives,5); document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); startLevel(i); }", i)
            s.wait_for_timeout(600)
            s.evaluate("()=>turnGo()")
            s.wait_for_timeout(1300)
        try:
            for i in [0, 7, 17, 26, 35, 42, 47, 52, 57, 62, 67, 71, 77, 83, 87, 92, 99]:
                level_ac(i)
                foto(f'level-{i+1:03d}')
            dene('Levellerde tema var', s.evaluate("()=>!!THEME && !!THEME.city"))
            # zıplayan pota: 3 saniyede yer değiştirir
            j = s.evaluate("()=>LEVELS.findIndex(l=>l.jump)")
            level_ac(j)
            x0 = s.evaluate("()=>[RIM.x2, HY]")
            s.wait_for_timeout(3600)
            x1 = s.evaluate("()=>[RIM.x2, HY]")
            foto('zipla')
            dene('Zıplayan pota yer değiştirdi', x0 != x1, f'{x0} {x1}')
            # tek top: saat kendiliğinden işler, top sayısı 1
            k = s.evaluate("()=>LEVELS.findIndex(l=>l.oneBall)")
            level_ac(k)
            t0 = s.evaluate("()=>timeLeft")
            s.wait_for_timeout(1500)
            t1 = s.evaluate("()=>timeLeft")
            foto('tek-top')
            dene('Tek top levelinde süre işliyor', t1 < t0 - .8, f'{t0} {t1}')
            dene('Tek top levelinde 1 top', s.evaluate("()=>SHOTS===1"))
            # tek top: atılan top geri gelir
            s.evaluate("()=>{ court.launch(260, -900); }")
            s.wait_for_timeout(5600)
            dene('Tek topta top oyuncuya geri döndü', s.evaluate("()=>court.holding || court.rack>0 || ['turn','bend','rise','ready'].includes(court.state)"))
            # lig maçı: her rakipte başka saha
            s.evaluate("()=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); clearLevelEnv(); MODE='solo'; game='menu'; newCpuLeague(0,1); }")
            dene('Lig 10 takım', s.evaluate("()=>CPU.league.teams.length===10 && CPU.league.sched.length===9"))
            temalar = set()
            for w in range(3):
                s.evaluate("w=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); ECO.lives=Math.max(ECO.lives,5); CPU.league.week=w; playCpuLeagueWeek(); }", w)
                s.wait_for_timeout(700)
                temalar.add(s.evaluate("()=>THEME ? THEME.city.id+'/'+THEME.venue : ''"))
                s.evaluate("()=>{ if(game==='turnwait') turnGo(); }")
                s.wait_for_timeout(900)
                foto(f'lig-{w+1}')
            dene('Lig maçlarında saha değişiyor', len([t for t in temalar if t]) >= 2, str(temalar))
            # can: şampiyonluk canı 10'u geçer, reklam/dolum geçmez
            r = s.evaluate("()=>{ ECO.lives=10; addLives(2); const a=ECO.lives; addLives(2,true); const b=ECO.lives; ECO.lives=10; return [a,b]; }")
            dene('Can 10 da durur, şampiyonluk canı eklenir', r == [10, 12], str(r))
        except Exception as e:
            dene('Macera/lig testleri', False, str(e)[:200])
        tar.close()
    srv.shutdown()
    dene('Sayfada JavaScript hatası yok', not hatalar, ' | '.join(hatalar[:5]))
    gecen = sum(1 for _, k in sonuc if k)
    print(f'\n{gecen}/{len(sonuc)} test geçti.')
    sys.exit(0 if gecen == len(sonuc) else 1)


if __name__ == '__main__':
    main()
