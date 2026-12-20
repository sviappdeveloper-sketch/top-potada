#!/usr/bin/env python3
"""Top Potada oyun seslerini üretir (fiziksel modelleme, telif yok).
Çıktı: public/sesler.js  (window.TP_SES = { ad: 'data:audio/mpeg;base64,...' })
Kullanım: python3 tool/ses_uret.py   (numpy + ffmpeg gerekir)
"""
import numpy as np, subprocess, base64, os, tempfile, json

SR = 32000
rng = np.random.default_rng(7)
t_ = lambda d: np.arange(int(SR*d))/SR

def env(d, a, dec, shape=1.0):
    t=t_(d); e=np.minimum(1, t/max(a,1e-4)) * np.exp(-np.maximum(0,t-a)/dec); return e**shape
def noise(d): return rng.standard_normal(int(SR*d))
def onepole_lp(x, fc):
    a=np.exp(-2*np.pi*fc/SR); y=np.empty_like(x); s=0.0
    for i,v in enumerate(x): s=(1-a)*v+a*s; y[i]=s
    return y
def bandpass(x, f, q):
    # biquad bandpass (RBJ), sabit frekans
    w=2*np.pi*f/SR; al=np.sin(w)/(2*q); b0,b1,b2=al,0,-al; a0,a1,a2=1+al,-2*np.cos(w),1-al
    b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0; y=np.zeros_like(x); x1=x2=y1=y2=0.0
    for i,v in enumerate(x):
        o=b0*v+b1*x1+b2*x2-a1*y1-a2*y2; x2,x1=x1,v; y2,y1=y1,o; y[i]=o
    return y
def sweep_bp(x, f0, f1, q):
    # süpüren bant geçiren (state-variable filter)
    n=len(x); f=np.geomspace(f0,f1,n); y=np.zeros(n); lp=bp=0.0
    for i in range(n):
        F=2*np.sin(np.pi*f[i]/SR); hp=x[i]-lp-bp/q; bp+=F*hp; lp+=F*bp; y[i]=bp
    return y
def room(x, dur=.35, mix=.18, damp=3000):
    # kısa salon yankısı: üstel sönen gürültü ile konvolüsyon
    ir=noise(dur)*np.exp(-t_(dur)/(dur/5)); ir=onepole_lp(ir, damp); ir/=np.abs(ir).sum()/4
    wet=np.convolve(x, ir)[:len(x)+int(SR*dur)]
    out=np.zeros(len(wet)); out[:len(x)]+=x; return out+mix*wet
def modal(freqs, decs, amps, d):
    t=t_(d); return sum(a*np.sin(2*np.pi*f*t+rng.random()*6)*np.exp(-t/dc) for f,dc,a in zip(freqs,decs,amps))
def norm(x, peak=.9):
    x=x-np.mean(x); m=np.abs(x).max(); return x*(peak/m) if m>0 else x
def fade(x, ms=8):
    n=int(SR*ms/1000); x=x.copy(); x[-n:]*=np.linspace(1,0,n); return x

S={}
# top yerde sekiyor: sert parke vuruşu + topun içindeki hava rezonansı
d=.42; t=t_(d)
thump=np.sin(2*np.pi*(150*t - 30*(1-np.exp(-t/.03))*.03*SR/SR*0) )*np.exp(-t/.045)
thump=np.sin(2*np.pi*np.cumsum(np.interp(t,[0,.05,.2],[175,105,90]))/SR)*np.exp(-t/.05)
cav=modal([480,610,1250],[.03,.025,.012],[.35,.22,.12],d)
click=onepole_lp(noise(d),3500)*np.exp(-t/.004)*.9
S['bounce']=norm(room(fade(thump+cav+click),.4,.25,2500))

# çember: çelik halka, uyumsuz kısmi titreşimler + vuruş
d=1.1; t=t_(d)
ring=modal([612,1347,2193,3138,4120,5200],[.55,.32,.2,.13,.08,.05],[1,.7,.5,.32,.2,.12],d)
hit=bandpass(noise(d),2600,1.2)*np.exp(-t/.006)*3
S['clang']=norm(room(fade(ring*.6+hit),.5,.2,5000),.8)

# panya: pleksiglas tok vuruş + çerçeve titreşimi
d=.5; t=t_(d)
body=modal([118,236,395,690],[.09,.06,.04,.02],[1,.6,.35,.2],d)
rattle=bandpass(noise(d),900,2)*np.exp(-t/.05)*(1+.6*np.sin(2*np.pi*38*t))*.5
knock=onepole_lp(noise(d),1800)*np.exp(-t/.006)*1.4
S['board']=norm(room(fade(body+rattle+knock),.4,.25,2500))

# file: topun ağdan geçişi, "fışş" + ip sürtünmesi
d=.55; t=t_(d)
e=np.minimum(1,t/.03)*np.exp(-np.maximum(0,t-.05)/.12)
sw=sweep_bp(noise(d),6500,2200,1.4)*e
sw2=bandpass(noise(d),4200,3)*e*(1+.5*np.sin(2*np.pi*27*t))*.6
snap=bandpass(noise(d),1500,2)*np.exp(-t/.02)*.6
S['swish']=norm(room(fade(sw+sw2+snap),.3,.15,6000),.75)

# seyirci: "oooh-yeah" + alkış (kısa)
d=1.9; t=t_(d); crowd=np.zeros(len(t))
for k in range(46):
    f0=rng.uniform(140,330); vow=rng.choice([[700,1150],[600,1000],[350,2000],[500,900]])
    st=rng.uniform(0,.12); a=np.clip((t-st)/.18,0,1)*np.exp(-np.maximum(0,t-st-.45)/rng.uniform(.35,.7))
    ph=2*np.pi*np.cumsum(f0*(1+.06*np.sin(2*np.pi*rng.uniform(3,6)*t)+.12*np.clip(t-st,0,.4)))/SR
    src=np.sign(np.sin(ph))*.3+noise(d)*.25
    voice=bandpass(src,vow[0],4)+bandpass(src,vow[1],6)*.6
    crowd+=voice*a*rng.uniform(.5,1)
cl=np.zeros(len(t))
for k in range(260):
    p=int(rng.uniform(.08,1.5)*SR); n=int(.012*SR)
    if p+n<len(t): cl[p:p+n]+=rng.uniform(.3,1)*noise(.012)*np.exp(-np.arange(n)/(SR*.0025))
cl=bandpass(cl,2300,.9)*np.clip(1.6-t,0,1)
S['cheer']=norm(room(fade(norm(crowd)*.8+norm(cl)*.5,60),.6,.35,4000),.7)

# atış: elden çıkan top, hava sesi
d=.3; t=t_(d)
S['throw']=norm(fade(sweep_bp(noise(d),500,1800,1.2)*np.sin(np.pi*np.clip(t/.28,0,1))**2),.5)

# süre sayacı: salon saati "tık"
d=.09; t=t_(d)
S['tick']=norm(fade(modal([1900,3300],[.012,.008],[1,.5],d)+bandpass(noise(d),4000,2)*np.exp(-t/.003)),.6)

# salon sireni (süre bitti): iki tonlu korna, hafif bozulma
d=1.05; t=t_(d)
hz=[233,294,349]; s=sum(np.sign(np.sin(2*np.pi*f*t*(1+.002*np.sin(2*np.pi*5*t))))*.5+np.sin(2*np.pi*f*t)*.5 for f in hz)
s=np.tanh(1.6*s)*np.minimum(1,t/.02)*np.clip((d-t)/.08,0,1)
S['buzzer']=norm(room(onepole_lp(s,3800),.5,.3,3500),.75)

# sıra değişimi: yumuşak marimba "ding-dong"
d=.5; t=t_(d)
def mar(f,st):
    tt=np.clip(t-st,0,None); return (np.sin(2*np.pi*f*tt)+.25*np.sin(2*np.pi*4*f*tt))*np.exp(-tt/.12)*(t>=st)
S['turn']=norm(fade(mar(784,0)+mar(1047,.09)),.5)

# pota zıpladı: yay "boing"
d=.42; t=t_(d)
f=320+260*(1-np.exp(-t/.06))+40*np.sin(2*np.pi*14*t)*np.exp(-t/.15)
S['hop']=norm(fade(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.12)+.3*np.sin(4*np.pi*np.cumsum(f)/SR)*np.exp(-t/.08)),.55)

# suya düşen top: "plop" (hava kabarcığı rezonansı) + sıçrayan damlalar
d=.75; t=t_(d)
plop=np.sin(2*np.pi*np.cumsum(np.interp(t,[0,.04,.18],[420,760,980]))/SR)*np.exp(-t/.06)
spl=bandpass(noise(d),1800,.8)*np.minimum(1,t/.005)*np.exp(-t/.09)*1.2
drops=np.zeros(len(t))
for k in range(14):
    st=rng.uniform(.06,.5); f0=rng.uniform(900,2200); tt=np.clip(t-st,0,None)
    drops+=np.sin(2*np.pi*np.cumsum(f0*(1+2.5*np.clip(tt,0,.03)))/SR)*np.exp(-tt/.018)*(t>=st)*rng.uniform(.15,.4)
S['splash']=norm(room(fade(plop*.9+spl+drops),.4,.2,4500),.7)

out={}
tmp=tempfile.mkdtemp()
for k,x in S.items():
    w=os.path.join(tmp,k+'.raw'); m=os.path.join(tmp,k+'.mp3')
    (np.clip(x,-1,1)*32767).astype('<i2').tofile(w)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i',w,'-c:a','libmp3lame','-b:a','64k','-ar','32000',m],check=True)
    out[k]='data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()
# 20 Aralık: tool/sesler_kayit/ içindeki kayıtlar (ElevenLabs, doğal tribün/file/top/çember) sentezin yerine geçer.
kayit=os.path.join(os.path.dirname(os.path.abspath(__file__)),'sesler_kayit')
for fn in sorted(os.listdir(kayit)) if os.path.isdir(kayit) else []:
    if fn.endswith('.mp3'):
        out[fn[:-4]]='data:audio/mpeg;base64,'+base64.b64encode(open(os.path.join(kayit,fn),'rb').read()).decode()
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(root,'public','sesler.js'),'w') as f:
    f.write('// tool/ses_uret.py ile üretildi (sentez + tool/sesler_kayit kayıtları). Elle düzenleme.\nwindow.TP_SES = '+json.dumps(out)+';\n')
print({k:len(v)//1000 for k,v in out.items()}, 'KB')
