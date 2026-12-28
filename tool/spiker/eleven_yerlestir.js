// ElevenLabs'te 22 Aralık'ta üretilen ateşli İngilizce spiker kayıtlarını (eleven_22ara.js, d846c9a)
// bugünkü maç olaylarına yerleştirip public/sunucu.js'i yazar. Kullanım: node tool/spiker/eleven_yerlestir.js
const fs=require('fs'), p=require('path'); global.window={};
eval(fs.readFileSync(p.join(__dirname,'eleven_22ara.js'),'utf8')); const E=window.TP_SUNUCU;
const out={
  bas:E.bas, basket:E.basket, uc:E.uc, smac:E.smac,
  seri:[...E.seri3,...E.seri4,...E.seri5],
  kritik:[E.basket[1],E.basket[2]],               // "IT'S GOOD! Oh, WHAT A SHOT!", "YES! NOTHING BUT NET!"
  calma:E.calma,
  pasarasi:[E.calma[0],E.rcalma[0]],              // "STOLEN! WHAT A STEAL!", "TURNOVER! They LOST it!"
  blok:E.blok, kacan:E.kacan, sure:E.sure, dis:E.dis,
  c2:E.c2, c3:E.c3, c4:E.c4, uzatma:E.uzatma, son10:E.son10,
  bitis:[E.kazan[1]],                             // "THEY'VE DONE IT! VICTORY!" (kazanan kim olursa olsun uyar)
};
fs.writeFileSync(p.join(__dirname,'../../public/sunucu.js'),'// tool/spiker/eleven_yerlestir.js ile üretildi (ElevenLabs eleven_v4, 22 Ara 2026). Elle düzenleme.\nwindow.TP_SUNUCU = '+JSON.stringify(out)+';\n');
console.log(Object.entries(out).map(([k,v])=>k+':'+v.length).join(' '), Object.values(out).flat().length,'cümle');
