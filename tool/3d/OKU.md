# 3D görüntü kaynakları
`public/grafik3d.js` buradan derlenir (elle düzenleme):

    cd tool/3d && npm install && npx esbuild src/oyun3d.js --bundle --minify --charset=utf8 --outfile=../../public/grafik3d.js

- `src/oyun3d.js`: asıl oyunun 3D çizicisi (fizik ve kurallar `public/index.html` içinde kalır). `src/takim.js` + `src/match.js`: 5'e 5 takım maçı.
- Manzaralar telefonda hesaplanmaz; hazır resimdir: `public/saha/NNN.webp` (level), `yok.webp` (varsayılan), `salon-*.webp` (takım maçı). Görünen alan ölçüleri `hazir/saha.json`.
- Resimleri yeniden üretmek: `src/uret3d.js` (`doga.js`, `kent.js`, `sehir.js` burada kullanılır) derlenip `uret.py`, salon için `src/uret_salon.js` + `uret_salon.py`. Bir levelin saha/pota yeri değişirse o levelin resmi yeniden üretilmeli.
- Oyuncu modelleri: `python3 bake/bake.py` (yakın) ve `LOD=.22 python3 bake/bake.py` (oyun içi).
- Sesler: `python3 ses_mac.py` → `public/sesler.js` (kayıtlar `kayit/` ve `../sesler_kayit/`).

## Kulüp ve takım maçı
`public/kulup.js` elle yazılır (derlenmez). Maç motoru `src/match.js`, maç ekranı ve kumanda `src/takim.js`; ikisi `grafik3d.js` içine derlenir.
