from oy import *
import base64,json,sys
with sync_playwright() as pw:
    b,g=ac(pw,1440,650,'/tmp/uret'); S={}
    J="""i=>{ if(i<0){ clearLevelEnv(); setTheme(null); SKY={...SKY_DEF}; } else { ECO.lives=5; document.querySelectorAll('.ov').forEach(o=>o.classList.add('hidden')); startLevel(i); camSkip&&camSkip(); }
      const f=i>=0&&CAM.on?camFit():{z:1,tx:0,ty:0}; TP3D.resize(1440,650,1);
      TP3D.draw({ yalnizBg:1, camFin:f, court, theme:i<0?null:THEME, RIM, BOARD, POLE, PX, RACK, HS, POSES, SHORE, RIPPLES:[], CAM:f, scale:1, offX:377, offY:650-82-GROUND, GROUND, WIND:0, dual:dualOn(), mir:false, level:null, night:i>=0&&!!curLevel.night, paused:false, pull:0, gold:false });
      const L=i<0?{}:LEVELS[i]; return [...__resim, !!(L.far||THEME&&THEME.water||L.night||L.dual||CAM.on), i<0?'day':THEME.time]; }"""
    for i in ([-1]+list(range(100))):
        r=g.evaluate(EV,[J,i]); d=base64.b64decode(r[0].split(',')[1]); n='yok' if i<0 else f'{i+1:03d}'; open(f'hazir/saha/{n}.webp','wb').write(d); S[n]=[[round(x,3) for x in r[1]],0 if r[3] else 1,r[4]]
    json.dump(S,open('hazir/saha.json','w')); b.close(); print(len(S),sum(1 for k in S if S[k][1]),{json.dumps(v[0]) for v in S.values() if v[1]})
