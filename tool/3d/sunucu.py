#!/usr/bin/env python3
"""Maç sunucusu -> public/sunucu.js. Bağıran İngilizce spiker: kayit/spiker1-2.mp3 (ElevenLabs eleven_v4, ses "Nathaniel - Live Football Commentator"), kesim yerleri kayit/spiker.json."""
import sys,os,json,base64,subprocess,numpy as np
B=os.path.dirname(os.path.abspath(__file__)); K=B+'/kayit/'; SR=44100
def salon(x):  # hafif salon yankısı ve yükseltilmiş, sıkıştırılmış ses
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/np.sqrt(1+(150/np.maximum(f,1))**4)*(1+.25*np.exp(-((f-3000)/1500)**2)); x=np.fft.irfft(X,len(x)); e=np.sqrt(np.convolve(x**2,np.ones(2205)/2205,'same'))+.02; x=x/e**.45; x=np.tanh(x/np.abs(x).max()*1.7)
    r=np.random.default_rng(3); t=np.arange(int(.9*SR))/SR; ir=r.standard_normal(len(t))*np.exp(-t/.16); q=np.fft.rfftfreq(len(ir),1/SR); ir=np.fft.irfft(np.fft.rfft(ir)/np.sqrt(1+(q/3200)**2),len(ir)); ir/=np.sqrt((ir**2).sum())
    n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); o=np.zeros(n); k=int(.035*SR); o[:len(x)]=x; o[k:]+=w[:-k]*.13; m=int(.35*SR); o=o[:len(x)+m]; o[-m//2:]*=np.linspace(1,0,m//2+m%2)[:m//2] if False else np.linspace(1,0,len(o[-m//2:])); return o/np.abs(o).max()*.92
out={}; ham=sys.argv[1] if len(sys.argv)>1 else None
for dosya,L in json.load(open(K+'spiker.json')).items():
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',K+dosya,'-f','f32le','-ar',str(SR),'-ac','1','-'],capture_output=True,check=True).stdout,'<f4').astype(float); n=int(.02*SR); en=np.sqrt(np.convolve(x**2,np.ones(n)/n,'same'))
    def kes(a,b):  # iki cümle arasındaki en sessiz yer
        i,j=int(max(0,a)*SR),int(min(len(x)/SR,b)*SR); return i+int(np.argmin(en[i:j])) if j>i else i
    yer=[0]+[kes(L[i][3]-.03,L[i+1][2]+.05) for i in range(len(L)-1)]+[len(x)]
    for i,(g,metin,a,b) in enumerate(L):
        y=x[yer[i]:yer[i+1]]; e=en[yer[i]:yer[i+1]]; s=np.where(e>.045*e.max())[0]; y=y[max(0,s[0]-900):s[-1]+2600].copy(); y[:200]*=np.linspace(0,1,200); y[-900:]*=np.linspace(1,0,900)
        m=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k','-f','mp3','-'],input=(salon(y)*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout
        L_=out.setdefault(g,[]); 
        if ham: os.makedirs(ham,exist_ok=True); open(f'{ham}/{g}{len(L_)}.mp3','wb').write(m)
        L_.append(base64.b64encode(m).decode())
p=B+'/../../public/sunucu.js'; open(p,'w').write('// tool/3d/sunucu.py ile üretildi. Elle düzenleme.\nwindow.TP_SUNUCU = '+json.dumps(out)+';\n'); print(sum(map(len,out.values())),'cümle',os.path.getsize(p)//1024,'KB')
