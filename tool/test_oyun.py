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
        tar = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        s = tar.new_page(viewport={'width': 640, 'height': 300})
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
        dene('Görüntü seçimi yok, tek ayar', s.evaluate("()=>!document.getElementById('mKal') && !(window.TP3D && 'kalite' in TP3D)"))
        s.wait_for_timeout(1500)
        # Macera: dünya haritası, şehir levelleri, zıplayan pota, tek top, lig sahası
        ekran = os.environ.get('EKRAN_DIR')
        if ekran: os.makedirs(ekran, exist_ok=True)
        def ev(kod, a=None):
            return s.evaluate('([c,a])=>window.__tpEval(c,a)', [kod, a])
        def foto(ad):
            if ekran: s.screenshot(path=os.path.join(ekran, ad + '.png'))
        s.goto(f'http://127.0.0.1:{port}/index.html?test=1')
        s.wait_for_timeout(1500)
        if gorunur(s, '#ovSplash'):
            s.click('#ovSplash', force=True)
            s.wait_for_timeout(700)
        try:
            ev("()=>{ showLevels(); }")
            s.wait_for_timeout(900)
            dene('Macera haritası açıldı', s.query_selector('#lvBody .wmap svg') is not None)
            dene('Haritada 20 şehir var', ev("()=>document.querySelectorAll('#lvBody [data-city]').length") >= 20)
            foto('00-harita')
        except Exception as e:
            dene('Macera haritası açıldı', False, str(e)[:160])
        def level_ac(i):
            ev("i=>{ ECO.lives=Math.max(ECO.lives,5); document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); startLevel(i); }", i)
            s.wait_for_timeout(600)
            ev("()=>turnGo()")
            s.wait_for_timeout(1300)
        try:
            for i in [0, 7, 17, 26, 35, 42, 47, 52, 57, 62, 67, 71, 77, 83, 87, 92, 99]:
                level_ac(i)
                foto(f'level-{i+1:03d}')
            dene('Levellerde tema var', ev("()=>!!THEME && !!THEME.city"))
            # zıplayan pota: 3 saniyede yer değiştirir
            j = ev("()=>LEVELS.findIndex(l=>l.jump)")
            level_ac(j)
            x0 = ev("()=>[RIM.x2, HY]")
            s.wait_for_timeout(3600)
            x1 = ev("()=>[RIM.x2, HY]")
            foto('zipla')
            dene('Zıplayan pota yer değiştirdi', x0 != x1, f'{x0} {x1}')
            # tek top: saat kendiliğinden işler, top sayısı 1
            k = ev("()=>LEVELS.findIndex(l=>l.oneBall)")
            level_ac(k)
            t0 = ev("()=>timeLeft")
            s.wait_for_timeout(1500)
            t1 = ev("()=>timeLeft")
            foto('tek-top')
            dene('Tek top levelinde süre işliyor', t1 < t0 - .8, f'{t0} {t1}')
            dene('Tek top levelinde 1 top', ev("()=>SHOTS===1"))
            # tek top: atılan top geri gelir
            ev("()=>{ court.launch(260, -900); }")
            s.wait_for_timeout(5600)
            dene('Tek topta top oyuncuya geri döndü', ev("()=>court.holding || court.rack>0 || ['turn','bend','rise','ready'].includes(court.state)"))
            # çok uzak pota: önce yakın çekim, sonra geniş görüntü; top potaya yetişebilir
            f = ev("()=>LEVELS.findIndex(l=>l.far)")
            ev("i=>{ ECO.lives=Math.max(ECO.lives,5); document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); startLevel(i); }", f)
            s.wait_for_timeout(600)
            ev("()=>turnGo()")
            s.wait_for_timeout(450)
            z0 = ev("()=>CAM.z")
            foto('uzak-1-yakin')
            s.wait_for_timeout(3000)
            z1 = ev("()=>CAM.z")
            foto('uzak-2-genis')
            dene('Uzak potada kamera önce yakın, sonra geniş', z0 > 1.4 and z1 < .9, f'{z0} {z1}')
            dene('Uzak pota sahanın dışında ve ulaşılabilir', ev("""()=>{ const r=releasePoint(), dx=(RIM.x1+RIM.x2)/2-r.x, dy=r.y-RIM.y, v=MAXPULL*POWER*PWR; const need=Math.sqrt(GRAV*dx*dx/(dx-dy)); return POLE.x>W && v>need*1.05; }"""))
            # engebeli zemin (çim/toprak/taşlı)
            e = ev("()=>LEVELS.findIndex(l=>!l.far && (l._th||(l._th=levelTheme(l))).floor.rough)")
            dene('Engebeli zeminli level var', e >= 0)
            if e >= 0:
                level_ac(e)
                foto('zemin-engebeli')
            dene('Zemin çeşitleri: çim, toprak, taşlı', ev("()=>{ const s=new Set(LEVELS.map(l=>(l._th||(l._th=levelTheme(l))).floor.pat)); return s.has('cim')&&s.has('toprak')&&s.has('tasli'); }"))
            # deniz / göl kıyısı: top fazla atılınca suya düşer, su dalgalanır
            su = ev("()=>LEVELS.map((l,i)=>[i,(l._th||(l._th=levelTheme(l))).water]).filter(x=>x[1])")
            dene('Deniz ve göl kıyısı levelleri var', len(su) >= 4 and {'deniz','gol'} <= {x[1] for x in su}, str(su))
            if su:
                level_ac(su[0][0])
                dene('Kıyıda zemin engebeli, su sahada görünür', ev("()=>THEME.floor.rough && SHORE>POLE.x+30 && (SHORE+60)*CAM.z+CAM.tx < W"), str(ev("()=>[SHORE,POLE.x,CAM.z]")))
                ev("()=>{ const b=new Ball(SHORE+30, -120); b.vx=60; b.vy=0; court.balls.push(b); }")
                s.wait_for_timeout(750)
                foto('su-dusus')
                dene('Top suya düştü, su dalgalandı', ev("()=>RIPPLES.length>0 && court.balls.some(b=>b.sink)"))
                s.wait_for_timeout(700)
                foto('su-dalga')
            # saha çeşitliliği: en az 20 farklı saha, az toprak, güneş yalnız bazılarında
            cesit = ev("()=>{ const th=LEVELS.map(l=>levelTheme(l)); const k=new Set(th.map(t=>t.venue+'/'+t.floor.pat+'/'+t.T.skyTop)); return [k.size, th.filter(t=>t.floor.pat==='toprak').length, th.filter(t=>t.sun).length, th.length, new Set(th.map(t=>t.floor.pat)).size]; }")
            dene('En az 20 farklı saha ve arka plan', cesit[0] >= 20, str(cesit))
            dene('Toprak zemin az', cesit[1] <= cesit[3]*0.15, str(cesit))
            dene('Güneş yalnız bazı sahalarda', 0 < cesit[2] < cesit[3]*0.7, str(cesit))
            dene('Zemin çeşidi en az 10', cesit[4] >= 10, str(cesit))
            # bloklayıcılar: ben atarken rakip formalı, alanda serbest dolaşır
            d = ev("()=>LEVELS.findIndex(l=>(l.defs||[]).length>0 && !l.far)")
            if d >= 0:
                level_ac(d)
                dene('Bloklayıcı rakip formalı', ev("()=>court.defs.length>0 && court.defs.every(x=>x.fig.kit && x.fig.kit.c!==myKit().c)"), str(ev("()=>[court.defs.map(x=>x.fig.kit&&x.fig.kit.c), myKit().c]")))
                bx0 = ev("()=>court.defs.map(x=>x.x)")
                s.wait_for_timeout(2500)
                bx1 = ev("()=>court.defs.map(x=>x.x)")
                s.wait_for_timeout(2500)
                bx2 = ev("()=>court.defs.map(x=>x.x)")
                dene('Bloklayıcı pota ile oyuncu arasında dolaşır', any(abs(a-c) > 15 for a, c in zip(bx0, bx2)) and ev("()=>court.defs.every(x=>x.x>PX+40 && x.x<RIM.x1)"), str([bx0, bx1, bx2]))
                if len(bx0) > 1:
                    dd = [[b-a for a, b in zip(bx0, bx1)], [c-b for b, c in zip(bx1, bx2)]]
                    dene('Bloklayıcılar birbirinden bağımsız hareket eder', any(abs(x[0]-x[1]) > 8 for x in dd), str(dd))
                ev("()=>{ const d=court.defs[0]; d.wait=-1; d.jt=-1; d.seen={}; const b=new Ball(PX+20, -150); b.sid=99001; b.vx=380; b.vy=-420; court.balls.push(b); }")
                zip_ = False
                for _ in range(16):
                    s.wait_for_timeout(100)
                    if ev("()=>court.defs.some(d=>d.jt>=0 || d.wait>=0)"):
                        zip_ = True; break
                dene('Bloklayıcı atılan topa zıplar', zip_)
                foto('bloklayici')
            # oyuncu ayarları: karakter ve forma
            ev("()=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); clearLevelEnv(); MODE='solo'; game='menu'; goMenu(); showPlayer(); }")
            s.wait_for_timeout(500)
            s.click('#plBody [data-ch="afro"]')
            s.click('#plC1 button[data-c="#e03131"]')
            s.click('#plBody [data-p="cizgili"]')
            s.fill('#plNum', '23')
            s.wait_for_timeout(300)
            foto('oyuncu-ayarlari')
            dene('Oyuncu ayarlarında karakter ve forma kaydedildi', ev("()=>myChar().id==='afro' && myKit().c==='#e03131' && myKit().p==='cizgili' && myKit().n==='23'"))
            level_ac(1)
            dene('Seçilen karakter ve forma oyunda', ev("()=>court.fig.look && court.fig.look.hair==='afro' && court.fig.kit && court.fig.kit.c==='#e03131'"))
            foto('oyunda-forma')
            # lig maçı: her rakipte başka saha
            ev("()=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); clearLevelEnv(); MODE='solo'; game='menu'; newCpuLeague(0,1); }")
            dene('Lig 10 takım', ev("()=>CPU.league.teams.length===10 && CPU.league.sched.length===9"))
            dene('Rakip adları erkek', ev("()=>!CPU_NAMES.some(n=>['Selin','Ece','Zeynep','Elif','Deniz','Ayşe'].includes(n)) && !CHARS.some(c=>['kuyruk','topuz','uzun'].includes(c.hair))"))
            temalar = set()
            for w in range(3):
                ev("w=>{ document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); ECO.lives=Math.max(ECO.lives,5); CPU.league.week=w; playCpuLeagueWeek(); }", w)
                s.wait_for_timeout(700)
                temalar.add(ev("()=>THEME ? THEME.city.id+'/'+THEME.venue : ''"))
                ev("()=>{ if(game==='turnwait') turnGo(); }")
                s.wait_for_timeout(900)
                foto(f'lig-{w+1}')
            dene('Lig maçlarında saha değişiyor', len([t for t in temalar if t]) >= 2, str(temalar))
            # can: şampiyonluk canı 10'u geçer, reklam/dolum geçmez
            r = ev("()=>{ ECO.lives=10; addLives(2); const a=ECO.lives; addLives(2,true); const b=ECO.lives; ECO.lives=10; return [a,b]; }")
            dene('Can 10 da durur, şampiyonluk canı eklenir', r == [10, 12], str(r))
        except Exception as e:
            dene('Macera/lig testleri', False, str(e)[:200])
        # Yatay menüler: hiçbir ekran aşağı yukarı taşmaz, geri düğmesi görünür
        try:
            s.goto(f'http://127.0.0.1:{port}/index.html?test=1')
            s.wait_for_timeout(1500)
            if gorunur(s, '#ovSplash'):
                s.click('#ovSplash', force=True)
                s.wait_for_timeout(700)
            tasan = []
            for ad, js in [('menu', 'goMenu()'), ('solo', 'showSolo()'), ('multi', 'showMulti()'), ('turnuva', 'showTours()'), ('lig', 'showLeague()'), ('puan', 'showStand()'),
                           ('istatistik', 'showStats()'), ('kurallar', "document.getElementById('mRules').click()"), ('takimlar', 'showTeams()'), ('oyuncu', 'showPlayer()'),
                           ('hesap', 'showAccount()'), ('kulup', 'kulup().ac()'), ('kadro', "(kulup().ac(), kulup().sayfa('kadro'))"), ('transfer', "(kulup().ac(), kulup().sayfa('pazar'))"), ('takim ligi', "(kulup().ac(), kulup().sayfa('lig'))"), ('karsilikli', "(kulup().ac(), kulup().sayfa('kars'))"), ('rakip', 'showCpuHub()'), ('macera', 'showLevels()'), ('kurulum', "showOnly('ovStart')"), ('oda', "showOnly('ovLobby')"), ('can', '(goMenu(), showLives())')]:
                s.evaluate('c=>window.__tpEval(c)', '()=>{ closeLives(); goMenu(); ' + js + '; }')
                s.wait_for_timeout(350)
                k = s.evaluate('''()=>{ const o=[...document.querySelectorAll('.ov:not(.hidden)')].sort((a,b)=>(+getComputedStyle(b).zIndex||0)-(+getComputedStyle(a).zIndex||0))[0], c=o.querySelector('.card'), r=c.getBoundingClientRect();
                  return o.scrollHeight>o.clientHeight+1 || r.top<0 || r.bottom>innerHeight+1 || c.scrollHeight>c.clientHeight+18; }''')
                if k:
                    tasan.append(ad)
            dene('Yatayda hiçbir menü dikey taşmıyor', not tasan, ', '.join(tasan))
            s.evaluate('c=>window.__tpEval(c)', "()=>{ closeLives(); goMenu(); document.getElementById('mRules').click(); }")
            s.wait_for_timeout(300)
            s.click('#yp button:last-child')
            s.wait_for_timeout(200)
            dene('Kurallar yana sayfa çevriliyor', s.inner_text('#yp span').startswith('2 /') and s.evaluate("()=>document.querySelector('#ovRules .card').scrollLeft>200"))
            s.click('#rulesBack')
            s.wait_for_timeout(400)
            dene('Geri düğmesi menüye döner', gorunur(s, '#ovMenu'))
        except Exception as e:
            dene('Yatay menü testleri', False, str(e)[:200])
        # Takım maçı (5'e 5): açılır, ŞUT düğmesi basınca atış çıkarır, kapanınca menüye döner
        try:
            s.goto(f'http://127.0.0.1:{port}/index.html')
            s.wait_for_timeout(1500)
            if gorunur(s, '#ovSplash'):
                s.click('#ovSplash', force=True)
                s.wait_for_timeout(700)
            dene('3D görüntü açık', s.evaluate('()=>!!(window.TP3D && TP3D.on)'))
            s.evaluate('()=>{ window.__elle=true; }')
            s.click('#mMac5', timeout=5000)
            s.wait_for_timeout(300)
            dene('Takım maçı ekranı açıldı', gorunur(s, '#ovKulup'))
            # kadro: güçlendirme antrenman puanı harcar, yer değiştirme kaydedilir
            s.click('[data-v=kadro]')
            k0 = s.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('kulup'))))")
            s.click('[data-ku=art][data-v=sut]')
            s.click('[data-ku=deg]')
            s.click('.ku-k[data-v="5"]')
            k1 = s.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('kulup'))))")
            dene('Oyuncu güçlendirme', k1['ap'] < k0['ap'] and k1['oy'][5]['sut'] > k0['oy'][0]['sut'])
            dene('İlk 5 değiştirme', k1['oy'][0]['id'] == k0['oy'][5]['id'] and k1['oy'][5]['id'] == k0['oy'][0]['id'])
            s.click('#kuBack')
            s.click('[data-ku=hizli]')
            s.wait_for_function('()=>!!window.__mac', timeout=30000)
            s.evaluate('()=>{ const m=__mac.match; m.start(0,true); const q=m.P[0]; m.give(q); q.x=6; q.z=1; q.busy=0; m.P.forEach(e=>{ if(e!==q){ e.x=-10; e.z=e.i-3; } }); __mac.step(.016); }')
            if os.environ.get('EKRAN_DIR'):
                s.screenshot(path=os.path.join(os.environ['EKRAN_DIR'], 'takim-maci.png'))
            r = s.locator('#k1').bounding_box()
            s.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
            s.mouse.down()
            s.evaluate('()=>{ for(let i=0;i<4;i++) __mac.step(.016); }')
            s.mouse.up()
            dene('ŞUT düğmesi atış çıkarır', s.evaluate('()=>{ for(let i=0;i<45;i++){ __mac.step(.016); if(__mac.match.ball.on) return true; } return false; }'))
            # pas: dokunulan takım arkadaşına gider
            s.evaluate('()=>{ const m=__mac.match; m.start(0,true); const Q=[[3,0],[6,-4],[6,4.5],[9,-6],[9.5,3]]; m.P.forEach(q=>{ q.x=Q[q.i][0]+(q.t?1.8:0); q.z=Q[q.i][1]*(q.t?.7:1); q.vx=q.vz=q.busy=0; }); m.cx=5; m.give(m.P[0]); for(let i=0;i<12;i++) __mac.step(.016); }')
            x, y = s.evaluate('()=>{ const m=__mac.match, q=m.P[1], v=m.cam.position.clone().set(q.x,1.2,q.z).project(m.cam); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; }')
            s.mouse.click(x, y)
            s.evaluate('()=>__mac.step(.016)')
            dene('Pas dokunulan arkadaşa gider', s.evaluate('()=>!!(__mac.match.pend && __mac.match.pend.to===__mac.match.P[1])'))
            # maç içinde oyuncu değiştirme
            d = s.evaluate('''()=>{ const M=__mac, m=M.match; M.kadroAc(); const e=m.T[0].oy[6].ad; m.pend=null; m.give(m.P[0]); M.sh.querySelectorAll('#ks button')[3].click(); M.sh.querySelectorAll('#ky button')[1].click(); M.sh.getElementById('kx').click(); M.step(.016); return [e, m.P[3].o.ad]; }''')
            dene('Maçta oyuncu değişiyor', d[0] == d[1], str(d))
            # titreşim durdurma menüsünden kapanır
            s.evaluate('()=>__mac.geri()')
            s.click('#pt')
            dene('Titreşim kapanıyor', s.inner_text('#pt') == 'Titreşim kapalı')
            s.click('#pt')
            if s.evaluate('()=>!!window.TP_SUNUCU'):
                s.click('#psu')
                dene('Spiker kapanıyor', s.inner_text('#psu') == 'Spiker kapalı')
                s.click('#psu')
                dene('Spiker konuşuyor', s.evaluate("()=>{ const L=Object.keys(TP_SUNUCU); return ['basket','uc','smac','calma','blok','bitis','dolgu'].every(k=>L.includes(k)&&TP_SUNUCU[k].length>=5) && !!__mac.match.io.sun; }"))
                dene('Spiker kayıtları yükleniyor', s.evaluate("async()=>{ const y=window.TP_SUNUCU_YOL||'spiker/'; const f=[TP_SUNUCU.basket[0], TP_SUNUCU['t.KARTAL.sayi'][0], TP_SUNUCU.dolgu[TP_SUNUCU.dolgu.length-1]]; const r=await Promise.all(f.map(x=>fetch(y+x).then(q=>q.ok&&q.headers.get('content-length')!=='0'))); return r.every(Boolean) && TP_SUNUCU.dolgu.length>=60 && Object.keys(TP_SUNUCU).filter(k=>k.startsWith('t.')).length>=90; }"))
            else:
                dene('Spiker düğmesi gizli (ses yok)', s.evaluate("()=>__mac.sh.getElementById('psu').hidden"))
            s.click('#pd')
            dene('Takım arkadaşları yarı güçte', s.evaluate('()=>{ const m=__mac.match; return m.kg(m.P[2])===.5 && m.sev>=0 && m.sev<=3 && m.kg(m.P[7])===[.85,1,1.1,1.2][m.sev]; }'))
            # top çalma: kullanıcı biraz uzaktan basınca oyuncusu topa atılır
            dene('Top çalmada atılma', s.evaluate('''()=>{ const m=__mac.match; m.start(1,true); const o=m.P[5]; m.give(o); o.x=0; o.z=0; o.busy=0; const u=m.P[0]; m.U[0]=u; u.x=-2.6; u.z=0; u.busy=0; u.dash=0; m.doSteal(u); const x0=u.x; for(let i=0;i<12;i++) __mac.step(.016); return u.x>x0+.6; }'''))
            s.evaluate('()=>__mac.cik()')
            s.wait_for_timeout(500)
            dene('Takım maçından geri dönüldü', gorunur(s, '#ovKulup'))
            # aynı telefonda iki kişi
            s.click('[data-v=kars]')
            s.click('[data-ku=ayni]')
            s.wait_for_function('()=>!!window.__mac', timeout=30000)
            dene('Aynı telefonda iki kumanda', s.evaluate('()=>__mac.K.length===2 && __mac.match.ins[0] && __mac.match.ins[1]'))
            s.evaluate('()=>__mac.cik()')
            s.wait_for_timeout(300)
            # takım ligi: bütün sezon (maçlar kısaltılarak), puan durumu ve yeni sezon
            s.click('#kuBack')
            s.click('[data-v=lig]')
            s.click('[data-ku=ligbas]')
            for h in range(9):
                s.click('[data-ku=ligmac]')
                s.wait_for_function('()=>!!window.__mac', timeout=30000)
                s.evaluate('()=>{ const m=__mac.match; m.score=[20,8]; m.end(); __mac.cik(); }')
                s.wait_for_timeout(120)
            s.wait_for_timeout(600)
            L = s.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('kulup')))).lig")
            dene('Takım ligi sezonu bitiyor', L['h'] == 9 and L['bitti'] == 1 and all(len(w) == 5 for w in L['r']))
            s.click('[data-ku=ligbas]')
            dene('Şampiyon üst lige çıkıyor', s.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('kulup')))).lig.kd") == 1)
            # transfer: 45 + şampiyonluk BP'siyle en ucuz oyuncu alınır
            s.click('#kuBack')
            s.click('[data-v=pazar]')
            if s.locator('[data-ku=al]:not([disabled])').count():
                s.click('[data-ku=al]:not([disabled])')
                s.click('[data-ku=al]:not([disabled]) >> text=Emin misin?')
                dene('Transferle oyuncu geldi', s.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('kulup')))).oy.length") == 10)
            s.click('#kuBack')
            s.click('#kuBack')
            s.wait_for_timeout(300)
            dene('Kulüpten ana menüye dönüldü', gorunur(s, '#ovMenu'))
        except Exception as e:
            dene('Takım maçı', False, str(e)[:200])
        tar.close()
    srv.shutdown()
    dene('Sayfada JavaScript hatası yok', not hatalar, ' | '.join(hatalar[:5]))
    gecen = sum(1 for _, k in sonuc if k)
    print(f'\n{gecen}/{len(sonuc)} test geçti.')
    sys.exit(0 if gecen == len(sonuc) else 1)


if __name__ == '__main__':
    main()
