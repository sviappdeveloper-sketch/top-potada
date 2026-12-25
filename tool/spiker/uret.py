import json, time, os, torch, torchaudio as ta
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
# Spiker sesi üretimi: python uret.py <wav_klasoru>. Chatterbox çok dilli (MIT); tını referansı Piper tr_TR fettah (CC0).
import sys
B=os.path.dirname(os.path.abspath(__file__)); REF=B+'/fettah_ref.wav'; W=sys.argv[1] if len(sys.argv)>1 else '/tmp/spiker-wav'
S=json.load(open(B+'/satirlar.json')); os.makedirs(W,exist_ok=True)
m=ChatterboxMultilingualTTS.from_pretrained(device='cpu'); n=0
for k,L in S.items():
    for j,t in enumerate(L):
        out=f'{W}/{k}{j}.wav'
        if os.path.exists(out): n+=1; continue
        torch.manual_seed(11+n); t0=time.time()
        w=m.generate(t, language_id='en', audio_prompt_path=REF, exaggeration=2.0, cfg_weight=0.2, temperature=0.9)
        ta.save(out, w, m.sr); n+=1
        print(n, k, j, round(time.time()-t0,1), 's', flush=True)
print('BITTI', flush=True)
