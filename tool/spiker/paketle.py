#!/usr/bin/env python3
"""Spiker wav'larını (uret.py çıktısı) kırpar, hafif salon yankısı verir, mp3 yapar ve public/sunucu.js'e yazar.
Kullanım: python3 paketle.py <wav_klasoru>. Ses: Chatterbox çok dilli (Resemble AI, MIT), İngilizce, Piper fettah (CC0) tınısı."""
import sys, os, json, base64, subprocess, numpy as np
B=os.path.dirname(os.path.abspath(__file__)); W=sys.argv[1]; SR=44100
def oku(f):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ar',str(SR),'-ac','1','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
def salon(x):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/np.sqrt(1+(140/np.maximum(f,1))**4)*(1+.2*np.exp(-((f-3000)/1500)**2)); x=np.fft.irfft(X,len(x))
    e=np.sqrt(np.convolve(x**2,np.ones(2205)/2205,'same'))+.02; x=x/e**.35; x=np.tanh(x/np.abs(x).max()*1.5)
    r=np.random.default_rng(3); t=np.arange(int(.8*SR))/SR; ir=r.standard_normal(len(t))*np.exp(-t/.14); q=np.fft.rfftfreq(len(ir),1/SR); ir=np.fft.irfft(np.fft.rfft(ir)/np.sqrt(1+(q/3200)**2),len(ir)); ir/=np.sqrt((ir**2).sum())
    n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); k=int(.03*SR); o=np.zeros(len(x)+int(.3*SR)); o[:len(x)]=x; o[k:]+=w[:len(o)-k]*.1
    m=int(.15*SR); o[-m:]*=np.linspace(1,0,m); return o/np.abs(o).max()*.92
S=json.load(open(B+'/satirlar.json')); out={}
for k,L in S.items():
    for j,_ in enumerate(L):
        f=f'{W}/{k}{j}.wav'
        if not os.path.exists(f): print('yok', f); continue
        x=oku(f); n=int(.02*SR); en=np.sqrt(np.convolve(x**2,np.ones(n)/n,'same')); s=np.where(en>.04*en.max())[0]
        y=x[max(0,s[0]-600):s[-1]+2200].copy(); y[:200]*=np.linspace(0,1,200); y[-600:]*=np.linspace(1,0,600)
        mp=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k','-f','mp3','-'],input=(salon(y)*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout
        out.setdefault(k,[]).append(base64.b64encode(mp).decode())
        if len(sys.argv)>2: os.makedirs(sys.argv[2],exist_ok=True); open(f'{sys.argv[2]}/{k}{j}.mp3','wb').write(mp)
p=B+'/../../public/sunucu.js'
open(p,'w').write('// tool/spiker/paketle.py ile üretildi (Chatterbox, Resemble AI, MIT). Elle düzenleme.\nwindow.TP_SUNUCU = '+json.dumps(out)+';\n')
print(sum(map(len,out.values())),'cümle',os.path.getsize(p)//1024,'KB')
