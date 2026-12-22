#!/usr/bin/env python3
"""Gerçek kayıtlardan maç sesleri. Girdi: tool/sesler_kayit/ (ElevenLabs) + tool/3d/kayit/ (CC0). Çıktı: public/sesler.js
Diğer küçük sesler (dokun, tick, turn, hop, splash) var olan sesler.js'ten korunur."""
import numpy as np, subprocess, base64, json, os, sys
SR=44100; rg=np.random.default_rng(11); B=os.path.dirname(os.path.abspath(__file__)); K=B+'/kayit/'; E=B+'/../sesler_kayit/'; PUB=B+'/../../public/sesler.js'
def oku(p,ch=1):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ar',str(SR),'-ac',str(ch),'-'],capture_output=True,check=True).stdout,'<f4').astype(float); return x if ch==1 else x.reshape(-1,ch)
T=lambda d:np.arange(int(SR*d))/SR
def filt(x,lo=0,hi=0,n=2):
    X=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(len(x),1/SR); g=np.ones(len(f))
    if lo: g*=1/np.sqrt(1+(lo/np.maximum(f,1))**(2*n))
    if hi: g*=1/np.sqrt(1+(f/hi)**(2*n))
    return np.fft.irfft(X*(g[:,None] if x.ndim>1 else g),len(x),axis=0)
def hiz(x,r): n=int(len(x)/r); return np.interp(np.arange(n)*r,np.arange(len(x)),x)
def kat(a,b):  # hızlı konvolüsyon
    n=len(a)+len(b)-1; m=1<<int(np.ceil(np.log2(n))); return np.fft.irfft(np.fft.rfft(a,m)*np.fft.rfft(b,m),m)[:n]
def ir(d,damp=3200,pre=.012,s=1):
    r=np.random.default_rng(s); t=T(d); x=filt(r.standard_normal(len(t)),180,damp,1)*np.exp(-t/(d/6)); x=np.r_[np.zeros(int(SR*pre)),x]; return x/np.sqrt((x**2).sum())
def salon(x,d=1.3,mix=.22,damp=3200,s=1): w=kat(x,ir(d,damp,s=s)); o=np.zeros(len(w)); o[:len(x)]=x; return o+w*mix
def at(L,y,t,g=1): i=int(t*SR); n=min(len(y),len(L)-i); L[i:i+n]+=y[:n]*g if n>0 else 0
def bit(x,tepe=.85,son=.05): x=x-x.mean(); n=int(SR*son); x=x.copy(); x[-n:]*=np.linspace(1,0,n)**2; m=int(SR*.001); x[:m]*=np.linspace(0,1,m); return x*tepe/np.abs(x).max()
def kes(x,esik=.02): # baştaki ve sondaki sessizliği at
    m=np.abs(x)>esik*np.abs(x).max(); i=np.where(m)[0]; return x[max(0,i[0]-60):i[-1]+400]
O={}
# ---- seyirci: gerçek tezahürat kaydından yüzlerce kısa parça üst üste
ch=kes(oku(E+'cheer.mp3')); ch=ch[int(.10*SR):int(1.0*SR)]; env=np.sqrt(np.convolve(ch**2,np.ones(2205)/2205,'same'))+.02; ch=ch/env*.2
def kalabalik(d,zarf,yog=34,r0=.8,r1=1.18,g0=.28,g1=.55):
    L=np.zeros(int(SR*(d+.6)))
    for _ in range(int(yog*d)):
        l=rg.uniform(g0,g1); r=rg.uniform(r0,r1); n=int(l*r*SR)+2; i=rg.integers(0,len(ch)-n); y=hiz(ch[i:i+n],r); y*=np.hanning(len(y)); at(L,y,rg.uniform(0,d),rg.uniform(.5,1))
    L=L[:int(SR*d)]; return L*zarf(T(d))
al=[kes(oku(K+f)) for f in ('alkis1.wav','alkis2.wav')]
def alkis(d,kisi,zarf,tempo=None):
    L=np.zeros(int(SR*(d+.5)))
    for _ in range(kisi):
        c=hiz(al[rg.integers(len(al))],rg.uniform(.78,1.3))[:int(.09*SR)]; c=c*np.exp(-T(len(c)/SR)[:len(c)]/.018); c=filt(c,350,rg.uniform(2500,6500),1); g=rg.uniform(.15,1)**1.6
        if tempo: 
            j=rg.normal(0,.016)
            for t in tempo: at(L,c,max(0,t+.05+j+rg.normal(0,.012)),g)
        else:
            t=rg.uniform(0,.35); p=rg.uniform(.17,.27)
            while t<d: at(L,c,t,g); t+=p*rg.uniform(.92,1.08)
    L=L[:int(SR*d)]; return L*zarf(T(d))
nr=lambda x:x/np.sqrt((x**2).mean()+1e-12)
patla=lambda a,h,s:(lambda t:np.minimum(1,(t/a)**1.3)*np.where(t<h,1,np.exp(-np.maximum(0,t-h)/s)))
def tezah(d,a,h,s,al_,kisi): return salon(nr(kalabalik(d,patla(a,h,s)))+al_*nr(alkis(d,kisi,patla(a*2.2,h+.35,s*1.2))),1.5,.35,3600)
for i in range(3): O['cheer'+(str(i) if i else '')]=bit(tezah(2.6,.16,.75,.6,.35,60),.8,.5)
for n in range(1,6): O[f'seri{n}']=bit(tezah(1.5+n*.45,.14,.35+n*.25,.42+n*.09,.25+n*.08,30+n*16),.42+n*.1,.4)
O['galip']=bit(tezah(6.0,.25,3.6,.9,.6,150),.9,1.0)
def ooh(d,s): # kaçan atış: iç çeken, alçalan uğultu
    x=kalabalik(d,patla(.10,.22,s),40,.60,.80,.3,.5); n=len(x); p=np.cumsum(np.interp(np.arange(n)/n,[0,.25,1],[1.06,1.0,.80])); x=np.interp(p,np.arange(n),x,right=0); return salon(filt(x,140,1500,2),1.3,.35,2200)
for i in range(3): O['kacti'+(str(i) if i else '')]=bit(ooh(1.3,.28),.6,.3)
O['maglup']=bit(ooh(2.6,.75),.6,.6)
# tempolu tribün: güm güm şak (gerçek alkış ve ayak vuruşu)
kk=kes(oku(K+'vurus1.ogg')); st=filt(kk,45,240,2)[:int(.3*SR)]
tz=np.zeros(int(SR*5.4)); 
for b in range(5):
    t0=b*1.02
    for t in (0,.255):
        for _ in range(14): at(tz,st,t0+t+.03+abs(rg.normal(0,.014)),rg.uniform(.2,.5))
tz=nr(tz)*.8+nr(alkis(5.4,90,lambda t:1+0*t,[b*1.02+.51 for b in range(5)]))*.8+nr(kalabalik(5.4,lambda t:.6+.4*np.sin(np.pi*np.minimum(1,t/5.4))))*.16
O['tempo']=bit(salon(tz,1.6,.4,2600),.7,.5)
# ---- top, çember, file, panya
bn=kes(oku(E+'bounce.mp3'))[:int(.30*SR)]; bn*=np.interp(T(.30)[:len(bn)],[0,.14,.30],[1,.7,0])
for i,(r,h) in enumerate([(1,.16),(.965,.2),(1.035,.14),(1.0,.26)]): O['bounce'+(str(i) if i else '')]=bit(salon(hiz(bn,r),.7,h,2600,s=i+1),.8,.06)
cl=kes(oku(E+'clang.mp3'))
for i,r in enumerate([1,.95,1.06]): O['clang'+(str(i) if i else '')]=bit(salon(hiz(cl,r),1.0,.2,3800,s=i+1),.7,.1)
sw=kes(oku(E+'swish.mp3'))
for i,r in enumerate([1,.93,1.05]): O['swish'+(str(i) if i else '')]=bit(salon(filt(hiz(sw,r),160),.8,.16,5000,s=i+1),.85,.06)
pl=[kes(oku(K+f'panya{i}.ogg')) for i in (1,2)]
for i in range(2): p=filt(hiz(pl[i],.82),70,3400,1); y=np.zeros(int(.45*SR)); at(y,p,0,1/np.abs(p).max()); at(y,filt(bn,60,1400),.002,.8/np.abs(bn).max()); O['board'+(str(i) if i else '')]=bit(salon(y,.9,.2,2800,s=i+1),.8,.08)
y=np.zeros(int(1.2*SR)); at(y,kk,0,.9/np.abs(kk).max()); at(y,cl,.02,1/np.abs(cl).max()); at(y,sw,.05,.7/np.abs(sw).max()); at(y,hiz(pl[0],.7),.01,.5/np.abs(pl[0]).max()); O['smac']=bit(salon(y,1.2,.28,3200),.9,.2)
# ---- pas, yakalama, atış
wh=[kes(oku(K+f'esinti{i}.ogg')) for i in (1,2)]
for i in range(2): O['pas'+(str(i) if i else '')]=bit(filt(wh[i],150,3800,1),.5,.03); O['throw'+(str(i) if i else '')]=bit(filt(hiz(wh[i],.72),110,2400,1),.4,.04)
el=kes(oku(K+'el.ogg'))
for i,r in enumerate([1,1.12]): a=hiz(al[0],.72*r)[:int(.07*SR)]; y=np.zeros(int(.22*SR)); at(y,filt(a,120,2200,1),0,.6/np.abs(a).max()); at(y,hiz(el,r*1.2),0,1/np.abs(el).max()); O['yakala'+(str(i) if i else '')]=bit(salon(y,.5,.12,2600,s=i+1),.7,.05)
# ---- ayakkabı: parke üstünde adım ve gıcırtı
for i in range(5): O['ayak'+(str(i) if i else '')]=bit(salon(kes(oku(K+f'adim{i+1}.ogg')),.5,.2,2400,s=i+1),.6,.03)
for i in range(6):  # lastik tabanın takılıp kayması
    d=rg.uniform(.07,.15); t=T(d); f0=rg.uniform(1050,1750); f=f0*np.interp(t/d,[0,.2,.7,1],[.86,1.0,1.07,.93])*(1+.012*np.cumsum(rg.standard_normal(len(t)))/np.sqrt(len(t))*3); p=2*np.pi*np.cumsum(f)/SR; x=sum(np.sin(k*p+k)*a for k,a in ((1,1),(2,.62),(3,.5),(4,.22),(5,.14))); x*=1+.35*filt(rg.standard_normal(len(t)),0,160); x=x*np.interp(t/d,[0,.08,.75,1],[0,1,.75,0])+filt(rg.standard_normal(len(t)),1500,6000)*.18*np.exp(-t/.02); O['gicir'+(str(i) if i else '')]=bit(salon(filt(x,700,6500),1.1,.5,4200,s=i+1),.5,.2)
# ---- düdük (Fox 40 tipi üç sesli hakem düdüğü) ve skorbord kornası
d=.5; t=T(d); vib=1+.004*np.sin(2*np.pi*38*t); x=sum(np.sin(2*np.pi*np.cumsum(f*vib)/SR+i)*a for i,(f,a) in enumerate(((3130,1),(3340,.9),(3730,.75),(6260,.18)))); x=np.tanh(x*.7)+filt(rg.standard_normal(len(t)),2500,7000)*.22; O['duduk']=bit(salon(x*np.minimum(1,t/.012)*np.clip((d-t)/.03,0,1),1.5,.45,6000),.6,.2)
d=1.25; t=T(d); x=sum(np.sign(np.sin(2*np.pi*f*t))*a for f,a in ((220,1),(277.5,.8),(331,.6),(440.8,.35))); x=np.tanh(filt(x,150,2600,1)*.8)*np.minimum(1,t/.015)*np.clip((d-t)/.04,0,1); O['buzzer']=bit(salon(x,1.8,.55,3000),.75,.3)
# ---- ortam (dikişsiz döngü, stereo)
def dongu(x,g=1.0): n=int(SR*g); a=x[:-n].copy(); w=np.linspace(0,1,n)[:,None]; a[:n]=a[:n]*np.sqrt(w)+x[-n:]*np.sqrt(1-w); return a/np.abs(a).max()*.6
def parca(ad,bas,d): x=oku(K+ad,2); return x[int(bas*SR):int((bas+d)*SR)].copy()
d=15; rs=oku(K+'insanlar.ogg',2); L=np.zeros((int(SR*d),2))
for i,(b,r) in enumerate(((0,.93),(9,1.0),(18,1.06),(26,.88),(4,1.12))):
    for c in (0,1): y=hiz(rs[int(b*SR):int((b+d*r+.2)*SR),(c+i)%2],r)[:len(L)]; L[:len(y),c]+=y
L=np.stack([nr(np.clip(nr(filt(L[:,c],170,2300,2)),-3,3)) for c in (0,1)],1); W=np.stack([kat(L[:,c],ir(2.0,2400,s=20+c))[:len(L)] for c in (0,1)],1); L=L*.45+W
u=np.stack([nr(filt(kalabalik(d,lambda t:.5+.5*np.sin(2*np.pi*t/7.5+c)**2,26),180,2600)) for c in (0,1)],1); u=np.stack([kat(u[:,c],ir(2.0,2600,s=30+c))[:len(L)] for c in (0,1)],1); O['ortSalon']=dongu(nr(L)+nr(u)*.55)
dz=parca('dalga.ogg',4,13); O['ortDeniz']=dongu(dz); sh=parca('sehir.ogg',20,14); ks=parca('orman.ogg',10,14); O['ortAcik']=dongu(nr(sh)*.6+nr(ks)*.6); O['ortGece']=dongu(parca('gece.ogg',6,12))
# ---- yaz
eski=json.loads(open(PUB).read().split('window.TP_SES = ',1)[1].rstrip().rstrip(';')); out={k:v for k,v in eski.items() if k in ('dokun','tick','turn','hop','splash')}
for k,x in O.items():
    assert np.isfinite(x).all(),k; amb=k.startswith('ort'); st_=x.ndim>1
    m=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','2' if st_ else '1','-i','-','-c:a','libmp3lame','-b:a','80k' if amb else '72k','-f','mp3','-'],input=(np.clip(x,-1,1)*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout; out[k]='data:audio/mpeg;base64,'+base64.b64encode(m).decode()
if len(sys.argv)>1: # dinleme/inceleme için wav
    import wave; os.makedirs(sys.argv[1],exist_ok=True)
    for k,x in O.items(): w=wave.open(f'{sys.argv[1]}/{k}.wav','wb'); w.setparams((x.shape[1] if x.ndim>1 else 1,2,SR,0,'NONE','')); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
open(PUB,'w').write('// tool/3d/ses_mac.py ile üretildi (gerçek kayıtlardan; kaynaklar tool/3d/kayit/KAYNAK.md). Elle düzenleme.\nwindow.TP_SES = '+json.dumps(out)+';\n')
print(len(out),'ses',os.path.getsize(PUB)//1024,'KB')
