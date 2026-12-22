import base64
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.goto('file:///tmp/us/index.html'); o=g.evaluate("__salon()")
    print(o['boy'],o['ns'])
    for k in ['zemin','sol0','sag0','sol1','sag1','sira']: open(f'hazir/saha/salon-{k}.webp','wb').write(base64.b64decode(o[k].split(',')[1]))
