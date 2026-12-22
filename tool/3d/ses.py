"""Top Potada özgün sesleri: katmanlı fiziksel modelleme + özgün ezgiler. Dış kayıt yok."""
import numpy as np, subprocess, base64, json, os
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
SR=44100; rg=np.random.default_rng(23); O={}; W='/tmp/ses1'; os.makedirs(W,exist_ok=True)
T=lambda d:np.arange(int(SR*d))/SR
nz=lambda d:rg.standard_normal(int(SR*d))
def bp(x,a,b,o=2): return sosfilt(butter(o,[a/(SR/2),min(b,SR*.49)/(SR/2)],'band',output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'low',output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
def modal(F,D,A,d):
    t=T(d); return sum(a*np.sin(2*np.pi*f*t+rg.uniform(0,.6))*np.exp(-t/c) for f,c,a in zip(F,D,A))
def pad(x,d): n=int(SR*d); return np.concatenate([x,np.zeros(max(0,n-len(x)))])[:n]
def at(L,x,s,g=1):
    i=int(s*SR); e=min(len(L),i+len(x)); 
    if e>i: L[i:e]+=x[:e-i]*g
def son(x,ms=45): n=min(len(x),int(SR*ms/1000)); x=x.copy(); x[-n:]*=.5+.5*np.cos(np.linspace(0,np.pi,n)); return x
def salon(x,dur=1.1,mix=.22,bright=5200,pre=.012):   # spor salonu: erken yansımalar + yayılan kuyruk
    x=son(x)
    ir=np.zeros(int(SR*dur)); 
    for k in range(9): ir[int((pre+rg.uniform(.002,.07))*SR)]+=rg.choice([-1,1])*rg.uniform(.3,.7)*(1-k*.07)
    tl=nz(dur)*np.exp(-T(dur)/(dur/6.5)); tl[:int(.03*SR)]*=np.linspace(0,1,int(.03*SR)); ir+=lp(tl,bright)*.16; ir=hp(ir,140)
    ir/=np.sqrt((ir**2).sum()); y=np.concatenate([x,np.zeros(len(ir)-1)]); return y+mix*fftconvolve(x,ir)
def bit(x,pk=.9,f=.03,trim=.0012):
    x=x-x.mean(); m=np.abs(x).max(); x=x/m*pk; k=np.where(np.abs(x)>trim*3)[0]; x=x[:k[-1]+1] if len(k) else x; n=min(len(x),int(SR*f)); x=x.copy(); x[-n:]*=np.linspace(1,0,n)**2; return x
sat=lambda x,g:np.tanh(x*g)/np.tanh(g)
# --- top: derili topun gövdesi + iç hava çınlaması + parke
def bounce(k):
    d=.5;t=T(d); f0=rg.uniform(88,102); body=np.sin(2*np.pi*np.cumsum(f0+95*np.exp(-t/.012))/SR)*np.exp(-t/.075)
    ring=modal(np.array([392,668,905,1290])*rg.uniform(.96,1.05),[.085,.05,.035,.02],[.30,.22,.12,.07],d)
    slap=bp(nz(d),900,3800)*np.exp(-t/.0045)*.75; wood=modal([212,331,548],[.05,.035,.022],[.42,.28,.16],d)
    return bit(salon(sat(body*1.15+ring+slap+wood,1.5),.8,.2,3800))
for k in range(4): O[f'bounce{k or ""}']=bounce(k)
# --- çember: boru çelik + titreyen kanca
def clang(k):
    d=1.5;t=T(d); b=rg.uniform(.95,1.06)*395; R=[1,1.007,2.32,2.335,3.85,5.62,7.4]; A=[.8,.7,.75,.5,.42,.22,.12]
    r=modal([b*x for x in R],[.42,.38,.27,.25,.15,.09,.06],A,d); hit=bp(nz(d),1500,7000)*np.exp(-t/.003)*1.6
    rat=np.zeros(len(t)); s=.02; g=.5
    while s<.32: at(rat,bp(nz(.03),2200,6500)*np.exp(-T(.03)/.004),s,g); s+=rg.uniform(.022,.045); g*=.72
    low=modal([96,151],[.09,.06],[.5,.3],d); return bit(salon(sat(r*.8+hit+rat+low,1.2),1.2,.26,6500),.82)
for k in range(3): O[f'clang{k or ""}']=clang(k)
def board(k):
    d=.7;t=T(d); m=modal(np.array([104,187,263,421,640,1130])*rg.uniform(.96,1.05),[.13,.1,.075,.05,.035,.018],[1,.75,.5,.35,.22,.12],d)
    kn=bp(nz(d),500,3200)*np.exp(-t/.005)*1.1; fr=bp(nz(d),700,1900)*np.exp(-t/.07)*(.5+.5*np.sin(2*np.pi*31*t))*.35; return bit(salon(sat(m+kn+fr,1.4),.9,.24,3600),.85)
for k in range(2): O[f'board{k or ""}']=board(k)
# --- file: ip ip açılan ağ, "şşlık" + ağın şaklaması
def swish(k):
    d=.8;t=T(d); L=np.zeros(len(t)); n=90
    for i in range(n):
        s=.015+.26*(i/n)**1.25+rg.uniform(0,.012); q=rg.uniform(.004,.013); fc=6800-4300*(i/n)+rg.uniform(-700,700); g=np.sin(np.pi*min(1,(i+6)/n))**.7*rg.uniform(.5,1)
        at(L,bp(nz(.05),max(600,fc*.7),fc*1.35)*np.exp(-T(.05)/q),s,g)
    air=bp(nz(d),1700,5200)*np.exp(-((t-.13)/.085)**2)*.55; snap=np.zeros(len(t)); at(snap,bp(nz(.08),900,3000)*np.exp(-T(.08)/.009),.285,1.0); at(snap,modal([310,520],[.03,.02],[.5,.3],.12),.285,.7)
    return bit(salon(L*.5+air+snap,.7,.16,7500),.85)
for k in range(3): O[f'swish{k or ""}']=swish(k)
# --- insan sesleri: gırtlak darbesi + ünlü biçimleri
V={'e':[(530,70),(1840,100),(2480,140)],'a':[(740,80),(1180,95),(2600,150)],'o':[(480,65),(850,80),(2500,140)],'u':[(340,55),(760,75),(2300,140)]}
def ses(f,d,v0,v1,br=.12):
    n=int(SR*d); f=np.interp(np.arange(n),np.linspace(0,n,len(f)),f)*(1+.012*np.interp(np.arange(n),np.arange(0,n+900,900),rg.standard_normal(len(np.arange(0,n+900,900))))); ph=np.cumsum(f)/SR+rg.uniform(); g=(ph%1); src=np.where(g<.62,np.sin(np.pi*g/.62)**2,0); src=np.diff(src,prepend=0)*22+rg.standard_normal(n)*br
    y=np.zeros(n); mx=np.linspace(0,1,n)**.8
    for v,w in ((v0,1-mx),(v1,mx)):
        for i,(c,b) in enumerate(V[v]):
            r=np.exp(-np.pi*b*1.6/SR); th=2*np.pi*c*rg.uniform(.94,1.07)/SR; y+=w*lfilter([1-r],[1,-2*r*np.cos(th),r*r],src)*[1,.75,.35][i]
    return y
def tribun(d,n,cek,v,kay,yuk,dus):
    L=np.zeros(int(SR*d))
    for _ in range(n):
        s=abs(rg.normal(0,.11)); l=rg.uniform(.55,1)*(d-.3-s); f0=rg.choice([rg.uniform(125,210),rg.uniform(215,370)]); c=[f0*x for x in cek]; y=ses(c,l,*v[rg.integers(len(v))]); t=T(l)[:len(y)]; e=np.clip(t/yuk,0,1)**1.3*np.exp(-np.maximum(0,t-l*.35)/(l*dus)); y=y/np.sqrt((y**2).mean()+1e-9)*e; at(L,lp(y,rg.uniform(2600,6200),1),s,rg.uniform(.25,1))
    return L/np.sqrt(n)
def alkis(d,rate,env):
    L=np.zeros(int(SR*d))
    for _ in range(int(rate*d)):
        s=rg.uniform(0,d-.05)
        if rg.uniform()>env(s/d): continue
        c=rg.uniform(900,2300); at(L,bp(nz(.03),c*.65,c*1.7,1)*np.exp(-T(.03)/rg.uniform(.002,.006)),s,rg.uniform(.2,1))
    return L
nrm=lambda x:x/np.abs(x).max()
def islik(d=.55):
    t=T(d); f=np.interp(t,[0,.08,.25,d],[1500,2450,2750,1700]); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/d)**.6+bp(nz(d),2000,4000)*.08*np.sin(np.pi*t/d)
def cheer(k,d=2.5,n=70):
    c=tribun(d,n,[.9,1.18,1.25,1.1],[('e','e'),('e','a'),('a','e'),('o','e')],0,.16,.42); a=alkis(d,520,lambda x:min(1,x*5)*(1-x)**.7); L=nrm(c)*.85+nrm(a)*.42; at(L,islik(),rg.uniform(.35,.8),.09); return bit(salon(L,1.4,.4,4800),.85,.25)
for k in range(3): O[f'cheer{k or ""}']=cheer(k)
def off(k): return bit(salon(tribun(1.6,54,[1.12,1.05,.86,.74],[('o','o'),('a','o'),('o','u')],0,.14,.4),1.2,.4,3200),.7,.2)   # kaçan atış: "ooo"
for k in range(2): O[f'kacti{k or ""}']=off(k)
# --- özgün ezgi dili: tahta tuş + boğuk telli bas (Re dorian)
N=lambda m:440*2**((m-69)/12)
def tus(m,d=.7,g=1):
    f=N(m); x=modal([f,f*3.93,f*9.2],[.20,.07,.02],[1,.32,.1],d); return (x+bp(nz(d),1200,5200)*np.exp(-T(d)/.002)*.35)*g*np.clip((d-T(d))/.06,0,1)
def tel(m,d=.6,br=.5):
    f=N(m); p=int(SR/f); b=lp(rg.standard_normal(p),2600+br*4000,1); y=np.zeros(int(SR*d)); y[:p]=b; y=lfilter([1],np.concatenate([[1],np.zeros(p-1),[-.4975,-.4975]]),y); return y/np.abs(y).max()*np.exp(-T(d)/(d*.45))*np.clip((d-T(d))/.06,0,1)
def vur(d=.3): t=T(d); return np.sin(2*np.pi*np.cumsum(52+110*np.exp(-t/.02))/SR)*np.exp(-t/.1)
def sak(d=.18): t=T(d); e=sum(np.where(t>=s,np.exp(-np.maximum(0,t-s)/.008),0) for s in (0,.011,.021))+.4*np.exp(-t/.05); return bp(nz(d),1000,3600)*e*.7
def dizi(d,L,mix=.16,pk=.8):
    x=np.zeros(int(SR*d)); [at(x,y,s,g) for y,s,g in L]; return bit(salon(sat(x*.7,1.1),.9,mix,6500),pk,.12)
O['turn']=dizi(.8,[(tus(74),0,.8),(tus(81),.085,.9),(tel(50,.5),0,.5)],.18,.62)
for i,m in enumerate([(74,77),(77,81),(79,84),(81,86),(86,89)]): O['seri'+str(i+1)]=dizi(.95,[(tus(m[0]),0,.8),(tus(m[1]),.075,1),(tus(m[1]+(12 if i>2 else 7)),.15,.7),(tel(38+i*2 if i<4 else 50,.5),0,.75),(sak(),.15,.25+i*.08)],.2,.75)
br=.115
O['galip']=dizi(2.9,[(tus(m,.9),s*br,.9) for m,s in ((74,0),(77,1),(81,2),(84,4),(81,5),(86,6),(89,8),(86,9),(93,10))]+[(tel(m,.7),s*br,.85) for m,s in ((38,0),(45,2),(43,4),(48,6),(50,8),(50,10))]+[(vur(),s*br,.9) for s in (0,3,4,7,8,10)]+[(sak(),s*br,.6) for s in (2,6,10)],.22,.85)
O['maglup']=dizi(1.9,[(tus(m,.9),s*.17,.8) for m,s in ((77,0),(76,1),(74,2),(69,4))]+[(tel(m,.9,.2),s*.17,.8) for m,s in ((38,0),(36,2),(33,4))],.24,.7)
O['dokun']=bit(tus(86,.12)*.6+bp(nz(.12),900,2600)*np.exp(-T(.12)/.004),.5,.02)
O['tick']=bit(modal([1180,2790,4300],[.02,.012,.006],[1,.6,.3],.12)+bp(nz(.12),2500,8000)*np.exp(-T(.12)/.0015),.7,.02)
# --- düdük, siren, atış, zıplama, su
def duduk(d=.62):
    t=T(d); tr=.5+.5*np.sin(2*np.pi*43*t+1.2*np.sin(2*np.pi*6*t)); e=np.minimum(1,t/.02)*np.clip((d-t)/.06,0,1); f=2260+130*tr; x=np.sin(2*np.pi*np.cumsum(f)/SR)+.55*np.sin(2*np.pi*np.cumsum(f*1.052)/SR)+.18*np.sin(4*np.pi*np.cumsum(f)/SR); return (x*(.35+.65*tr)+bp(nz(d),2000,5200)*.4)*e
O['duduk']=bit(salon(duduk(),1.3,.3,7000),.7,.1)
d=1.15;t=T(d); s=sum(sum(np.sin(2*np.pi*f*k*t*(1+.0015*np.sin(2*np.pi*5.3*t))+k)/k**.8 for k in range(1,13)) for f in (174.6,233.1,277.2)); s=sat(s*.28,2.2)*np.minimum(1,t/.012)*np.clip((d-t)/.05,0,1)
O['buzzer']=bit(salon(lp(s,4200),1.6,.4,3800),.8,.2)
for k in range(2):
    d=.36;t=T(d); w=bp(nz(d),380,1500)*np.exp(-((t-.15)/.06)**2)+bp(nz(d),1500,4200)*np.exp(-((t-.19)/.04)**2)*.45; at(w,bp(nz(.05),500,2200)*np.exp(-T(.05)/.006),.02,.8); O[f'throw{k or ""}']=bit(w,.55)
d=.6;t=T(d); f=165*(1+1.1*(1-np.exp(-t/.07)))*(1+.07*np.sin(2*np.pi*17*t)*np.exp(-t/.17)); p=2*np.pi*np.cumsum(f)/SR; O['hop']=bit(salon((np.sin(p)+.5*np.sin(2.01*p)+.25*np.sin(3.98*p))*np.exp(-t/.16),.5,.12),.6)
d=1.3;t=T(d); L=bp(nz(d),350,2400)*np.minimum(1,t/.008)*np.exp(-t/.13)*1.1+lp(nz(d),260)*np.exp(-t/.09)*2.2
for i in range(46):
    s=.03+rg.exponential(.2); q=T(.09); f0=rg.uniform(500,2600); at(L,np.sin(2*np.pi*np.cumsum(f0*(1+7*q))/SR)*np.exp(-q/rg.uniform(.007,.022)),s,rg.uniform(.08,.4))
O['splash']=bit(salon(L,.6,.14,6000),.8,.1)
# --- mekân uğultuları (dikişsiz döngü)
def dongu(x,x_=1.0): n=int(SR*x_); a=x[:-n].copy(); w=np.linspace(0,1,n); a[:n]=a[:n]*np.sqrt(w)+x[-n:]*np.sqrt(1-w); return a/np.abs(a).max()*.6
def ort_salon(d=7):
    L=np.zeros(int(SR*d))
    for _ in range(170):
        l=rg.uniform(.25,.8); f=rg.uniform(110,280); y=ses([f,f*rg.uniform(.85,1.2),f*.9],l,*rg.choice(list('eaou'),2)); y*=np.hanning(len(y)); at(L,lp(y,1700,1),rg.uniform(0,d-l),rg.uniform(.2,1)/np.sqrt((y**2).mean()+1e-9))
    return dongu(salon(nrm(L)+lp(nz(d),320)*.12,1.6,.8,2000)[:int(SR*d)])
def yavas(d,f,a,b): k=max(4,int(d*f)); return np.interp(T(d),np.linspace(0,d,k),rg.uniform(a,b,k))
def ort_acik(d=9):
    L=bp(nz(d),180,900,1)*yavas(d,.9,.35,1)*.8+bp(nz(d),1800,5200,1)*yavas(d,1.3,.03,.16)
    for _ in range(9):
        s=rg.uniform(.3,d-1.5); b=rg.uniform(2700,4300); g=rg.uniform(.10,.28)
        for i in range(rg.integers(2,6)): q=T(.1); at(L,np.sin(2*np.pi*np.cumsum(b*(1+rg.uniform(-.12,.16)*np.sin(np.pi*q/.1)))/SR)*np.sin(np.pi*q/.1)**2,s+i*.13,g)
    return dongu(L)
def ort_deniz(d=11): 
    t=T(d); w=(.5-.5*np.cos(2*np.pi*t/5.0))**2; return dongu(bp(nz(d),160,1100,1)*(.3+w)+bp(nz(d),1500,6500,1)*np.roll(w,int(.55*SR))**1.4*.42)
def ort_gece(d=8):
    t=T(d); L=bp(nz(d),150,600,1)*yavas(d,.8,.3,.8)*.7
    for f,r in ((3950,2.1),(4420,1.7)): L+=np.sin(2*np.pi*f*t)*np.clip(np.sin(2*np.pi*r*t+f),0,1)**2*(.5+.5*np.sin(2*np.pi*31*t))*.07
    return dongu(L)
O['ortSalon']=ort_salon();O['ortAcik']=ort_acik();O['ortDeniz']=ort_deniz();O['ortGece']=ort_gece()
out={}
for k,x in O.items():
    assert np.isfinite(x).all(),k; w=f'{W}/{k}.raw';m=f'{W}/{k}.mp3'; (np.clip(x,-1,1)*32767).astype('<i2').tofile(w); amb=k.startswith('ort')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i',w,'-c:a','libmp3lame','-b:a','56k' if amb else '80k',m],check=True); os.remove(w); out[k]='data:audio/mpeg;base64,'+base64.b64encode(open(m,'rb').read()).decode()
open('sesler.js','w').write('// ses.py ile üretildi: özgün sentez, dış kayıt yok. Elle düzenleme.\nwindow.TP_SES = '+json.dumps(out)+';\n')
for k,x in O.items(): 
    X=np.abs(np.fft.rfft(x))**2; f=np.fft.rfftfreq(len(x),1/SR); print(f'{k}:{len(x)/SR:.2f}s tepe{np.abs(x).max():.2f} rms{np.sqrt((x**2).mean()):.3f} merkez{(X*f).sum()/X.sum():.0f}Hz',end=' | ')
print('\n',sum(map(len,out.values()))//1024,'KB')
