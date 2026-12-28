#!/usr/bin/env python3
"""ElevenLabs (ücretli Creator hesabı, 28 Ara 2026) parti kayıtlarını cümlelere böler -> public/sunucu.js.
Ses: "Nathaniel - Live Football Commentator" (9rR45HW0vcBmpCbkc4m9), model eleven_v4.
Kullanım: python3 eleven_kes.py KAYIT_KLASORU [--satir eleven_satirlar_en.json]   (klasörde p0.mp3..p6.mp3, partiler eleven_satirlar.json sırasıyla; PARTI aşağıda)
Her parti cümleleri [long pause] ile ayrılmış tek kayıttır; en uzun N-1 sessizlikten kesilir. --ham KLASOR ile tek tek mp3 yazar."""
import sys,os,json,base64,subprocess,numpy as np
B=os.path.dirname(os.path.abspath(__file__)); SR=44100
PARTI=[['bas','basket','uc'],['smac','seri','kritik'],['calma','pasarasi','sek','blok'],['kacan','sure','dis'],['c2','c3','c4'],['uzatma','son10','bitis'],['dolgu']]
def salon(x):  # hafif salon yankısı ve yükseltilmiş, sıkıştırılmış ses (22 Ara sunucu.py ile aynı)
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/np.sqrt(1+(150/np.maximum(f,1))**4)*(1+.25*np.exp(-((f-3000)/1500)**2)); x=np.fft.irfft(X,len(x)); e=np.sqrt(np.convolve(x**2,np.ones(2205)/2205,'same'))+.02; x=x/e**.45; x=np.tanh(x/np.abs(x).max()*1.7)
    r=np.random.default_rng(3); t=np.arange(int(.9*SR))/SR; ir=r.standard_normal(len(t))*np.exp(-t/.16); q=np.fft.rfftfreq(len(ir),1/SR); ir=np.fft.irfft(np.fft.rfft(ir)/np.sqrt(1+(q/3200)**2),len(ir)); ir/=np.sqrt((ir**2).sum())
    n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); o=np.zeros(n); k=int(.035*SR); o[:len(x)]=x; o[k:]+=w[:-k]*.13; m=int(.35*SR); o=o[:len(x)+m]; o[-(m//2):]*=np.linspace(1,0,m//2); return o/np.abs(o).max()*.92
def oku(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ar',str(SR),'-ac','1','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
def bol(x,N):
    n=int(.02*SR); en=np.sqrt(np.convolve(x**2,np.ones(n)/n,'same')); ses=en>.02*en.max()
    # sessiz aralıklar
    G=[]; i=0; L=len(x)
    while i<L:
        if not ses[i]:
            j=i
            while j<L and not ses[j]: j+=1
            if i>0 and j<L: G.append((j-i,i,j))
            i=j
        else: i+=1
    G=sorted(sorted(G,reverse=True)[:N-1],key=lambda g:g[1])
    if len(G)!=N-1: raise SystemExit(f'{N} cümle beklendi, {len(G)+1} parça bulundu')
    yer=[0]+[(a+b)//2 for _,a,b in G]+[L]; out=[]
    for a,b in zip(yer,yer[1:]):
        y=x[a:b]; e=en[a:b]; s=np.where(e>.045*e.max())[0]; y=y[max(0,s[0]-900):s[-1]+2600].copy(); y[:200]*=np.linspace(0,1,200); y[-900:]*=np.linspace(1,0,900); out.append(y)
    return out
if __name__=='__main__':
    K=sys.argv[1]; ham=sys.argv[sys.argv.index('--ham')+1] if '--ham' in sys.argv else None
    J=json.load(open(sys.argv[sys.argv.index('--satir')+1] if '--satir' in sys.argv else B+'/eleven_satirlar.json')); out={}; liste=[]
    for pi,grup in enumerate(PARTI):
        satir=[(k,s) for k in grup for s in J[k]]
        parca=bol(oku(f'{K}/p{pi}.mp3'),len(satir))
        Y=J.get('_yama',{})
        for i,((k,s),y) in enumerate(zip(satir,parca)):
            j=sum(1 for kk,_ in satir[:i] if kk==k); yk=Y.get(k,{}).get(str(j))
            if yk:  # parti kaydında anlaşılmayan cümle tek başına yeniden üretildi
                s=yk['metin']; y=oku(f"{K}/{yk['dosya']}"); n=int(.02*SR); e=np.sqrt(np.convolve(y**2,np.ones(n)/n,'same')); t=np.where(e>.045*e.max())[0]; y=y[max(0,t[0]-900):t[-1]+2600].copy(); y[:200]*=np.linspace(0,1,200); y[-900:]*=np.linspace(1,0,900)
            m=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k','-f','mp3','-'],input=(salon(y)*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout
            L_=out.setdefault(k,[])
            if ham: os.makedirs(ham,exist_ok=True); open(f'{ham}/{k}{len(L_)}.mp3','wb').write(m); liste.append((f'{k}{len(L_)}',s,round(len(y)/SR,2)))
            L_.append(base64.b64encode(m).decode())
    if ham: json.dump(liste,open(f'{ham}/liste.json','w'),ensure_ascii=False,indent=0)
    p=B+'/../../public/sunucu.js'; open(p,'w').write('// tool/spiker/eleven_kes.py ile üretildi (ElevenLabs Creator, eleven_v4, Türkçe, 28 Ara 2026). Elle düzenleme.\nwindow.TP_SUNUCU = '+json.dumps(out)+';\n'); print(sum(map(len,out.values())),'cümle',os.path.getsize(p)//1024,'KB')
