import http.server,socketserver,threading,functools
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def ac(pw,w=1000,h=462,root=__import__('os').path.join(__import__('os').path.dirname(__file__),'../../public')):
    srv=socketserver.ThreadingTCPServer(('127.0.0.1',0),functools.partial(Q,directory=root)); srv.daemon_threads=True; threading.Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':w,'height':h})
    g.on('pageerror',lambda e:print('ERR',e,(e.stack or '')[:400])); g.on('console',lambda m:print('LOG',m.text[:300]) if m.type=='error' and 'ERR_' not in m.text and 'Failed to load' not in m.text else None)
    # kareleri biz ilerletelim
    g.add_init_script("window.__q=[];window.__raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>{__q.push(f);return 1};window.__now=1000;const _pn=performance.now.bind(performance);performance.now=()=>window.__sim?window.__now:_pn();window.__kare=(n,ms,ciz)=>{for(let i=0;i<n;i++){window.__now+=ms;const q=__q;__q=[];const d=window.TP3D&&TP3D.__draw;for(const f of q)f(window.__now);}}")
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html?test=1'); g.wait_for_timeout(800); g.evaluate("window.__sim=true"); g.evaluate("__kare(3,16)")
    if g.evaluate("!document.getElementById('ovSplash').classList.contains('hidden')"): g.click('#ovSplash',force=True); g.wait_for_timeout(900); g.evaluate("__kare(2,16)")
    return b,g
EV="([c,a])=>window.__tpEval(c,a)"
