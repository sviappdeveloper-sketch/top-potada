#!/usr/bin/env python3
"""Spiker v3 (1.2.9, 28 Ara 2026): ElevenLabs Creator, "Nathaniel - Live Football Commentator" (9rR45HW0vcBmpCbkc4m9), eleven_v4, Türkçe.
117 eski cümle (eleven_satirlar.json, ESKI klasörü p0..p6) + eleven_v3_plan.json partileri (YENI klasörü p0..p16) -> public/spiker/*.mp3 ve public/sunucu.js.
sunucu.js biçimi: window.TP_SUNUCU = {anahtar: [dosya adları]}; oyun dosyaları spiker/ klasöründen gerektikçe yükler.
Takım anahtarları: t.<AD>.<olay>, AD Türkçe harfler ASCII'ye çevrilmiş büyük harf (index.html adNo ile aynı).
Yama: plan dosyasındaki "_yama": {"parti.sıra": {"metin":..., "dosya":...}} anlaşılmayan cümlenin tek başına yeniden üretilmiş kaydı.
Kullanım: python3 eleven_v3.py ESKI_KLASOR YENI_KLASOR"""
import sys,os,json,subprocess,numpy as np
B=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,B); import eleven_kes as E
SR=E.SR
def ascii_ad(a): return ''.join({'Ş':'S','İ':'I','Ğ':'G','Ü':'U','Ö':'O','Ç':'C'}.get(c,c) for c in a)
def anahtar(k):
    if k.startswith('t.'): _,a,o=k.split('.'); return f't.{ascii_ad(a)}.{o}'
    return k
def hoparlor(x):
    """Salon hoparlörü tınısı, az yankı: 250 Hz altı ve 5.5 kHz üstü kısılır, hafif sıkıştırma, kısa ve zayıf yankı (wet .06)."""
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR)
    X*=1/np.sqrt(1+(250/np.maximum(f,1))**4)/np.sqrt(1+(f/5500)**6)*(1+.3*np.exp(-((f-2200)/1200)**2)); x=np.fft.irfft(X,len(x))
    e=np.sqrt(np.convolve(x**2,np.ones(2205)/2205,'same'))+.02; x=x/e**.35; x=np.tanh(x/np.abs(x).max()*1.5)
    r=np.random.default_rng(3); t=np.arange(int(.5*SR))/SR; ir=r.standard_normal(len(t))*np.exp(-t/.09); q=np.fft.rfftfreq(len(ir),1/SR); ir=np.fft.irfft(np.fft.rfft(ir)/np.sqrt(1+(q/2800)**2),len(ir)); ir/=np.sqrt((ir**2).sum())
    n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); o=np.zeros(n); k=int(.025*SR); o[:len(x)]=x; o[k:]+=w[:-k]*.06; m=int(.2*SR); o=o[:len(x)+m]; o[-(m//2):]*=np.linspace(1,0,m//2); return o/np.abs(o).max()*.9
def kirp(y):
    n=int(.02*SR); e=np.sqrt(np.convolve(y**2,np.ones(n)/n,'same')); t=np.where(e>.045*e.max())[0]; y=y[max(0,t[0]-900):t[-1]+2600].copy(); y[:200]*=np.linspace(0,1,200); y[-900:]*=np.linspace(1,0,900); return y
def mp3(y): return subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-ac','1','-ar','32000','-c:a','libmp3lame','-b:a','48k','-f','mp3','-'],input=(hoparlor(y)*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout
if __name__=='__main__':
    ESKI,YENI=sys.argv[1:3]; D=B+'/../../public/spiker'; os.makedirs(D,exist_ok=True)
    for f in os.listdir(D): os.remove(os.path.join(D,f))
    out={}; liste=[]
    def ekle(k,s,y):
        k=anahtar(k); L=out.setdefault(k,[]); ad=f"{k.replace('.','_')}_{len(L)}.mp3"; open(f'{D}/{ad}','wb').write(mp3(y)); L.append(ad); liste.append((ad,s))
    J=json.load(open(B+'/eleven_satirlar.json')); Y=J.get('_yama',{})
    for pi,grup in enumerate(E.PARTI):
        satir=[(k,s) for k in grup for s in J[k]]
        for i,((k,s),y) in enumerate(zip(satir,E.bol(E.oku(f'{ESKI}/p{pi}.mp3'),len(satir)))):
            j=sum(1 for kk,_ in satir[:i] if kk==k); yk=Y.get(k,{}).get(str(j))
            if yk: s=yk['metin']; y=kirp(E.oku(f"{ESKI}/{yk['dosya']}"))
            ekle(k,s,y)
    P=json.load(open(B+'/eleven_v3_plan.json')); Y=P.get('_yama',{})
    for pi,satir in enumerate(P['partiler']):
        for i,((k,s),y) in enumerate(zip(satir,E.bol(E.oku(f'{YENI}/p{pi}.mp3'),len(satir)))):
            yk=Y.get(f'{pi}.{i}')
            if yk: s=yk['metin']; y=kirp(E.oku(f"{YENI}/{yk['dosya']}"))
            ekle(k,s,y)
    json.dump(liste,open(B+'/spiker_liste.json','w'),ensure_ascii=False,indent=0)
    p=B+'/../../public/sunucu.js'; open(p,'w').write('// tool/spiker/eleven_v3.py ile üretildi (ElevenLabs Creator, eleven_v4, Türkçe, 28 Ara 2026). Elle düzenleme.\nwindow.TP_SUNUCU_YOL = "spiker/";\nwindow.TP_SUNUCU = '+json.dumps(out,ensure_ascii=False)+';\n')
    t=sum(os.path.getsize(f'{D}/{f}') for f in os.listdir(D)); print(len(liste),'cümle',len(out),'anahtar',t//1024,'KB')
