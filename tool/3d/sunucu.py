#!/usr/bin/env python3
"""Maç sunucusu (spiker) cümleleri -> public/sunucu.js. Ses: Piper tr_TR (CC0 veri), piper-tts ile.
Kullanım: python3 sunucu.py MODEL_KLASORU  (github.com/k2-fsa/sherpa-onnx tts-models: vits-piper-tr_TR-fahrettin-medium)"""
import sys,os,glob,json,base64,subprocess,numpy as np
C={ 'bas':["Maç başlıyor! Herkese iyi seyirler!","Ve maç başladı! Top oyunda!"],
 'basket':["Basket! Çok güzel sayı!","Ve top içeride! İki sayı!","Attı, ve girdi! Harika!","Güzel atış, sayı geldi!"],
 'uc':["Üçlük! Harika bir atış!","Çok uzaktan attı, ve girdi! Üç sayı!"],
 'smac':["Smaç! Muhteşem bir smaç!","Potayı salladı! Bu nasıl bir smaç!"],
 'seri3':["Güzel! Üst üste üç basket!"],'seri4':["Harika! Dört basket oldu!"],'seri5':["Efsane! Onları kimse durduramıyor!"],
 'rbasket':["Kartal takımı sayıyı buldu.","Bu kez rakip attı.","Kartal da cevap verdi."],
 'ruc':["Kartal takımından üçlük geldi."],
 'kacan':["Olmadı! Çemberden döndü.","Kaçtı! Top girmedi.","Bu sefer olmadı."],
 'calma':["Topu çaldı! Harika savunma!","Topu kaptı! Şimdi hücum zamanı!"],'rcalma':["Top kaybı! Kartal topu kaptı."],
 'blok':["Şutu engelledi! Geçit yok!","Harika savunma! Topa dokundu!"],
 'sure':["Hücum süresi doldu."],'dis':["Top dışarıda."],
 'c2':["İkinci çeyrek başlıyor."],'c3':["Üçüncü çeyrek başlıyor."],'c4':["Son çeyrek başlıyor!"],'uzatma':["Skor eşit! Maç uzatmaya gidiyor!"],
 'son10':["Son on saniye!"],
 'kazan':["Maç bitti! Tebrikler, kazandınız!","Ve maç bitti! Harika bir galibiyet!"],'kaybet':["Maç bitti. Bu kez olmadı."] }
B=os.path.dirname(os.path.abspath(__file__))
PUAN=None   # isteğe bağlı: (mp3, metin) -> 0..1 anlaşılırlık; en iyi deneme seçilir
def yap(d):
    from piper import PiperVoice, SynthesisConfig
    v=PiperVoice.load(glob.glob(d+'/*.onnx')[0]); k=SynthesisConfig(length_scale=.88,noise_scale=.8,noise_w_scale=.9)
    def uret(c): p=[a.audio_float_array for a in v.synthesize(c,k)]; z=np.zeros(int(.09*v.config.sample_rate)); return np.concatenate([y for q in p for y in (q,z)]).astype(float),v.config.sample_rate
    return uret
def salon(x,sr):  # salon hoparlörü: tizi bası kısılmış, hafif sıkıştırılmış, kısa yankılı
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/sr); X*=1/np.sqrt(1+(170/np.maximum(f,1))**4)/np.sqrt(1+(f/6800)**6)*(1+.5*np.exp(-((f-2600)/1300)**2)); x=np.fft.irfft(X,len(x)); x/=np.abs(x).max()
    x=np.tanh(x*2.1); r=np.random.default_rng(3); t=np.arange(int(.75*sr))/sr; ir=r.standard_normal(len(t))*np.exp(-t/.13); I=np.fft.rfft(ir); q=np.fft.rfftfreq(len(ir),1/sr); ir=np.fft.irfft(I/np.sqrt(1+(q/2600)**2),len(ir)); ir/=np.sqrt((ir**2).sum())
    n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); g=np.zeros(n); k=int(.03*sr); g[:len(x)]=x; o=g; o[k:]+=w[:-k]*.16; o[-2000:]*=np.linspace(1,0,2000); return o/np.abs(o).max()*.9
def calis():
    tts=yap(sys.argv[1]); out={}; ham=sys.argv[2] if len(sys.argv)>2 else None
    for g,L in C.items():
        out[g]=[]
        for i,c in enumerate(L):
            en=(-1,None)
            for _ in range(6 if PUAN else 1):
              x,sr=tts(c); i0=np.where(np.abs(x)>.02*np.abs(x).max())[0]; x=x[max(0,i0[0]-200):i0[-1]+600]; y=salon(x,sr); b=(y*32767).astype('<i2').tobytes()
              m=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','48k','-f','mp3','-'],input=b,capture_output=True,check=True).stdout; k=PUAN(m,c) if PUAN else 0
              if k>en[0]: en=(k,m)
              if k>.985: break
            m=en[1]; out[g].append(base64.b64encode(m).decode()); PUAN and print(round(en[0],2),c)
            if ham: os.makedirs(ham,exist_ok=True); open(f'{ham}/{g}{i}.mp3','wb').write(m)
    p=B+'/../../public/sunucu.js'; open(p,'w').write('// tool/3d/sunucu.py ile üretildi. Elle düzenleme.\nwindow.TP_SUNUCU = '+json.dumps(out)+';\n'); print(sum(map(len,out.values())),'cümle',os.path.getsize(p)//1024,'KB')
if __name__=='__main__': calis()
