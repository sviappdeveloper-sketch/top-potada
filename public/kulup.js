// Top Potada — Kulüp: takım maçı kadrosu, güçlendirme, transfer, takım ligi ve karşılıklı maç.
// index.html bağımlılıkları verir: TPKulup({ el, store, bp, harca, kazan, onlineSonuc, canVar, canGit, ligBp, sampiyon, mac, toast, esc, fmt, menu, goster, paylas, sesTik })
window.TPKulup = function (D) {
  'use strict';
  const POZ = ['Oyun kurucu', 'Şutör', 'Kısa forvet', 'Uzun forvet', 'Pivot'], PK = ['OK', 'ŞG', 'KF', 'UF', 'P'];
  const OZ = [['sut', 'Şut'], ['hiz', 'Hız'], ['sav', 'Savunma'], ['guc', 'Güç']];
  const AG = [[.3, .4, .2, .1], [.45, .25, .2, .1], [.3, .25, .25, .2], [.2, .15, .3, .35], [.1, .1, .35, .45]];
  // oyuncular hep erkek: Türk ve yabancı erkek adları (yabancı ad yabancı soyadla gelir)
  const AD = 'Kaan Emir Arda Mert Ege Can Efe Tuna Barış Alp Ozan Koray Selim Yiğit Doruk Kerem Bora Onur Tolga Umut Poyraz Toprak Batu Eren Sarp Kuzey Burak Emre Hakan Murat Serkan Volkan Oğuz Cenk Kemal Mehmet Ahmet Mustafa Yusuf Ömer'.split(' ');
  const SOY = 'Demir Kaya Aslan Yıldız Çelik Şahin Koç Kurt Aydın Özkan Polat Güneş Taş Kılıç Bulut Ateş Toprak Uçar Yaman Tekin Akın Duman Ersoy Soylu Çakır Keskin Tunç'.split(' ');
  const YAD = 'Marcus Jamal Andre Darius Malik Tyrone Kevin Derrick Terrell Jalen Luka Nikola Marko Stefan Goran Dario Mateo Diego Lucas Thiago Pablo Marco Luca Viktor Ivan Dmitri Pierre Hugo Erik Lars'.split(' ');
  const YSOY = 'Johnson Walker Carter Brooks Turner Hayes Bennett Coleman Mitchell Robinson Novak Horvat Petrov Kovac Ilic Silva Santos Moreno Garcia Ferreira Rossi Bianchi Conti Muller Becker Dubois Moreau Larsen Nilsen Volkov'.split(' ');
  const KIZ = new Set('Deniz Rüzgar Çınar Atlas Ada Derin Ela Ece Selin Zeynep Elif Defne İpek Ayşe Melis Irmak Duru Asya Yağmur Ceren Nehir Lara Esra'.split(' '));
  const yeniAd = r => r() < .35 ? YAD[Math.floor(r() * YAD.length)] + ' ' + YSOY[Math.floor(r() * YSOY.length)] : AD[Math.floor(r() * AD.length)] + ' ' + SOY[Math.floor(r() * SOY.length)];
  const RAKIP = [['KARTAL', '#f0560f', '#1b2333'], ['FIRTINA', '#2f5fc4', '#ffffff'], ['ŞİMŞEK', '#f2b705', '#1b2333'], ['VOLKAN', '#c62828', '#ffe14a'], ['POYRAZ', '#5e7fa3', '#ffffff'], ['KASIRGA', '#6a3fb5', '#ffffff'], ['ATMACA', '#8d3b2f', '#f6d9a8'], ['METEOR', '#37474f', '#ff8a3d'], ['PANTER', '#22252b', '#e8c547'], ['KAPLAN', '#e67e22', '#1b1b1b'], ['AKREP', '#b5264f', '#ffffff'], ['YILDIRIM', '#3949ab', '#ffd54a'], ['DALGA', '#1e88c9', '#ffffff'], ['KOMETLER', '#8e24aa', '#ffe082']];
  const LIG = [{ n: 'Bronz', c: '#a86a37', g: [50, 60] }, { n: 'Gümüş', c: '#6f7c89', g: [59, 69] }, { n: 'Altın', c: '#b98a0c', g: [68, 79] }, { n: 'Elmas', c: '#2389b8', g: [78, 92] }];
  const ENCOK = 12, ENAZ = 8, YENILE = 10, ARTI = 3;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => typeof v === 'number' && isFinite(v) ? v : 0, R = Math.random;
  const tohum = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const guc = o => { const w = AG[o.poz] || AG[2]; return Math.round(o.sut * w[0] + o.hiz * w[1] + o.sav * w[2] + o.guc * w[3]); };
  const deger = o => Math.max(20, Math.round(80 * Math.pow(1.0745, guc(o) - 60) / 5) * 5);
  const satis = o => Math.max(5, Math.floor(deger(o) * .4 / 5) * 5);
  const artBp = v => Math.round(8 + Math.max(0, v - 50) * .7), artAp = v => v < 70 ? 1 : v < 85 ? 2 : 3;
  const takimGuc = L => { const a = L.slice(0, 5).map(guc), b = L.slice(5).map(guc).sort((x, y) => y - x).slice(0, 4), o = x => x.reduce((s, v) => s + v, 0) / Math.max(1, x.length); return Math.round(o(a) * .82 + (b.length ? o(b) : 40) * .18); };
  function uret(poz, g, r = R, dolu = []) {
    const w = AG[poz], o = { poz };
    OZ.forEach(([k], i) => { o[k] = cl(Math.round(g + (w[i] - .25) * 34 + (r() - .5) * 12), 35, 99); });
    for (let n = 0; n < 30; n++) { const f = g - guc(o); if (Math.abs(f) < 1) break; const k = OZ[Math.floor(r() * 4)][0]; o[k] = cl(o[k] + Math.sign(f) * 2, 35, 99); }
    do o.no = 1 + Math.floor(r() * 98); while (dolu.some(x => x.no === o.no));
    do o.ad = yeniAd(r); while (dolu.some(x => x.ad.split(' ')[0] === o.ad.split(' ')[0]));
    o.lk = Math.floor(r() * 56); return o;
  }
  const kadroUret = (g, r) => { const L = []; for (const p of [0, 1, 2, 3, 4, 0, 1, 3, 4]) { const o = uret(p, L.length < 5 ? g : g - 5, r, L); o.id = L.length + 1; L.push(o); } return L; };

  // ---------- kayıt ----------
  let S;
  function yukle() {
    try { S = JSON.parse(D.store('kulup') || 'null'); } catch (e) { S = null; }
    // eski kayıtlarda kadın ya da iki cinse de verilen adlar varsa erkek adlarıyla değişir
    if (S && Array.isArray(S.oy)) { let d = 0; for (const o of S.oy) if (o && KIZ.has(String(o.ad || '').split(' ')[0])) { do o.ad = yeniAd(R); while (S.oy.some(x => x !== o && x.ad.split(' ')[0] === o.ad.split(' ')[0])); d = 1; } if (S.pazar && Array.isArray(S.pazar.L)) for (const o of S.pazar.L) if (o && KIZ.has(String(o.ad || '').split(' ')[0])) { o.ad = yeniAd(R); d = 1; } if (d) yaz(); }
    if (!S || !Array.isArray(S.oy) || S.oy.length < 5) { S = { v: 1, ad: 'POTADA', oy: kadroUret(58, R), seq: 20, ap: 4, g: 0, m: 0, pazar: null, lig: null, kupa: 0 }; yaz(); }
  }
  const yaz = () => D.store('kulup', JSON.stringify(S));
  const gun = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
  function pazar(yeni) {
    if (yeni || !S.pazar || S.pazar.gun !== gun()) {
      const g = takimGuc(S.oy), L = [], ps = [0, 1, 2, 3, 4, Math.floor(R() * 5)];
      for (const p of ps) { const o = uret(p, cl(g - 4 + Math.round(R() * 16), 45, 95), R, L.concat(S.oy)); o.id = ++S.seq; L.push(o); }
      S.pazar = { gun: gun(), L }; yaz();
    }
    return S.pazar.L;
  }

  // ---------- lig ----------
  const cember = n => { const a = [...Array(n).keys()], w = []; for (let r = 0; r < n - 1; r++) { const h = []; for (let i = 0; i < n / 2; i++) h.push(r % 2 ? [a[n - 1 - i], a[i]] : [a[i], a[n - 1 - i]]); w.push(h); a.splice(1, 0, a.pop()); } return w; };
  function yeniLig(kd, sz) {
    const L = LIG[kd], ad = RAKIP.slice().sort(() => R() - .5).slice(0, 9);
    S.lig = { kd, sz, h: 0, bitti: 0, t: [{ ben: 1 }].concat(ad.map((x, i) => ({ ad: x[0], c1: x[1], tr: x[2], g: Math.round(L.g[0] + (L.g[1] - L.g[0]) * i / 8), s: Math.floor(R() * 1e9) }))), f: cember(10).sort(() => R() - .5), r: [] }; yaz();
  }
  function tablo() {
    const T = S.lig.t.map((x, i) => ({ i, ben: !!x.ben, ad: x.ben ? S.ad : x.ad, o: 0, g: 0, m: 0, a: 0, y: 0 }));
    for (const w of S.lig.r) for (const [a, b, x, y] of w) { const A = T[a], B = T[b]; A.o++; B.o++; A.a += x; A.y += y; B.a += y; B.y += x; if (x > y) { A.g++; B.m++; } else { B.g++; A.m++; } }
    T.forEach(t => { t.p = t.g * 2 + t.m; }); return T.sort((a, b) => b.p - a.p || (b.a - b.y) - (a.a - a.y) || b.a - a.a || a.i - b.i);
  }
  const sanal = (ga, gb) => { let x = Math.round(14 + (ga - gb) * .2 + (R() - .5) * 11), y = Math.round(14 + (gb - ga) * .2 + (R() - .5) * 11); x = Math.max(4, x); y = Math.max(4, y); if (x === y) R() < .5 ? x += 2 : y += 2; return [x, y]; };
  const buHafta = () => S.lig.f[S.lig.h].find(p => p[0] === 0 || p[1] === 0);
  function haftaYaz(ben, on) {
    const L = S.lig, w = L.f[L.h].map(([a, b]) => a === 0 ? [a, b, ben, on] : b === 0 ? [a, b, on, ben] : [a, b, ...sanal(L.t[a].g, L.t[b].g)]);
    L.r.push(w); L.h++; if (L.h >= L.f.length) sezonBitti(); S.pazar = null; yaz();
  }
  function sezonBitti() {
    const L = S.lig, s = tablo().findIndex(x => x.ben) + 1; L.bitti = s; const od = [40, 60, 80, 100][L.kd];
    if (s === 1) { S.kupa = num(S.kupa) + 1; setTimeout(() => D.sampiyon(od, LIG[L.kd].n + ' takım ligi şampiyonluğu'), 400); }
    else if (s <= 3) setTimeout(() => D.kazan(Math.round(od / 2), 'takım ligi ' + s + '.liği'), 400);
  }
  const sonrakiKd = () => { const L = S.lig; return L.bitti <= 2 ? Math.min(3, L.kd + 1) : L.bitti >= 9 ? Math.max(0, L.kd - 1) : L.kd; };

  // ---------- maçlar ----------
  const BENIM = () => ({ ad: S.ad, c1: '#0f938a', trim: '#ffffff', shoe: '#ff7a2f', pat: 1, oy: S.oy.map(o => ({ ...o, en: 100 })) });
  const rakipT = (x, g, s) => ({ ad: x[0], c1: x[1], trim: x[2], shoe: x[2] === '#ffffff' ? x[1] : x[2], pat: 3, oy: kadroUret(g, tohum(s)) });
  const oynadi = x => { S.m = num(S.m) + 1; if (x === 'w') S.g = num(S.g) + 1; const a = x === 'w' ? 2 : 1; S.ap = num(S.ap) + a; yaz(); return a; };
  function hizli() {
    const B = BENIM(), g = takimGuc(S.oy), x = RAKIP[Math.floor(R() * RAKIP.length)];
    D.mac({ mod: 'tek', takimlar: [B, rakipT(x, cl(g - 3 + Math.round(R() * 6), 45, 95), Math.floor(R() * 1e9))], guc, seviye: g < 59 ? 0 : g < 68 ? 1 : g < 78 ? 2 : 3, tekrarAd: 'Tekrar oyna',
      bitti: s => { const a = oynadi(s); if (s === 'w') D.kazan(D.BP, 'takım maçı galibiyeti'); return (s === 'w' ? `+${D.BP} basketpuan · ` : '') + `+${a} antrenman puanı`; }, kapat: () => ac('ana') });
  }
  function ligMac() {
    if (!D.canVar()) return D.canGit();
    const L = S.lig, p = buHafta(), r = L.t[p[0] === 0 ? p[1] : p[0]]; let bit = false;
    D.mac({ mod: 'tek', takimlar: [BENIM(), rakipT([r.ad, r.c1, r.tr], r.g, r.s)], guc, seviye: L.kd, tekrar: false, cikUyari: 'Çıkarsan hükmen yenilirsin',
      bitti: (s, sk) => { bit = true; const a = oynadi(s), bp = D.ligBp(L.kd); haftaYaz(sk[0], sk[1]); if (s === 'w') D.kazan(bp, 'takım ligi galibiyeti'); else D.canGitti('takım ligi mağlubiyeti'); return (s === 'w' ? `+2 lig puanı · +${bp} basketpuan · ` : '+1 lig puanı · -1 can · ') + `+${a} antrenman puanı`; },
      kapat: (s, oynandi) => { if (!bit && oynandi) { haftaYaz(0, 20); D.canGitti('takım ligi maçını bıraktın'); } ac('lig'); } });
  }
  function ayniTelefon() {
    const g = takimGuc(S.oy), x = RAKIP[Math.floor(R() * 4)];
    D.mac({ mod: 'cift', takimlar: [BENIM(), rakipT(x, g, Math.floor(R() * 1e9))], guc, tekrarAd: 'Rövanş', bitti: () => '', kapat: () => ac('kars') });
  }

  // ---------- online karşılıklı maç: oda koduyla eşleşme, oyun iki telefon arasında doğrudan (WebRTC) ----------
  const HARF = 'ABCDEFGHJKLMNPRSTUVYZ'; let OD = null;
  const temizOy = o => ({ ad: String(o && o.ad || 'Oyuncu').slice(0, 20), no: cl(o.no | 0, 0, 99), poz: cl(o.poz | 0, 0, 4), lk: cl(o.lk | 0, 0, 55), ...Object.fromEntries(OZ.map(([k]) => [k, cl(Math.round(num(o[k])) || 60, 35, 99)])), en: 100 });
  const temizAd = a => String(a || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 10).toLocaleUpperCase('tr') || 'RAKİP';
  function odaKapat() { const o = OD; OD = null; if (!o) return; o.iptal = true; clearInterval(o.z); clearTimeout(o.zs); if (o.rm) Promise.resolve(o.rm.leave()).catch(() => {}); if (o.pc && !o.oyunda) o.pc.close(); }
  const durum = (t, hata) => { if (OD) OD.durum = t; else MSJ = t; if (hata) { odaKapat(); MSJ = t; } if (gor() && SAYFA === 'kars') ciz(); };
  let MSJ = '';
  async function odaya(kod, ev) {
    if (!D.canVar()) return D.canGit();
    odaKapat(); MSJ = ''; const o = OD = { kod, ev, durum: ev ? 'Oda açılıyor' : 'Odaya giriliyor' }; ciz();
    if (!window.RTCPeerConnection) return durum('Bu telefon karşılıklı maçı desteklemiyor.', true);
    let api = null; try { api = window.claude && await window.claude.use('room'); } catch (e) {}
    if (OD !== o) return; if (!api) return durum('İnternet bağlantısı kurulamadı.', true);
    try { o.rm = await api.join('mac5-' + kod); } catch (e) { if (OD === o) durum(e && e.code === 'already_here' ? 'Bu hesap odada zaten açık.' : 'Odaya girilemedi. İnternetini kontrol et.', true); return; }
    if (OD !== o) { o.rm.leave(); return; }
    const t0 = Date.now(); await o.rm.presence({ nm: S.ad, rol: ev ? 'ev' : 'konuk', t0 });
    if (ev) durum('Rakip bekleniyor'); else { durum('Kurucu aranıyor'); o.zs = setTimeout(() => { if (OD === o && !o.pc) durum(o.dolu ? 'Bu odada maç başlamış.' : 'Bu kodla açık oda yok. Kodu kontrol et.', true); }, 12000); }
    const toplandi = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const z = setTimeout(r, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(z); r(); } }); });
    const kur = () => { const pc = o.pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }); clearTimeout(o.zs); o.zs = setTimeout(() => { if (OD === o && !o.acik) durum('İki telefon birbirine bağlanamadı. İkiniz de Wi-Fi ağına geçip yeniden deneyin.', true); }, 25000); return pc; };
    o.rm.onPeers(async () => { if (OD !== o || o.mesgul) return; const P = o.rm.peers().filter(p => !p.isMe && p.presence && p.presence.rol); o.mesgul = true;
      try {
        if (ev) { const k = o.rk ? P.find(p => p.peer === o.rk) : P.filter(p => p.presence.rol === 'konuk').sort((a, b) => num(a.presence.t0) - num(b.presence.t0))[0];
          if (k && !o.pc) { o.rk = k.peer; durum('Rakip geldi, bağlanıyor'); const pc = kur(); hat(o, pc.createDataChannel('g'), pc.createDataChannel('h', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await toplandi(pc); await o.rm.presence({ sdp: pc.localDescription.sdp, kime: k.peer }); }
          else if (k && k.presence.sdp && k.presence.kime && !o.cevap) { o.cevap = true; await o.pc.setRemoteDescription({ type: 'answer', sdp: String(k.presence.sdp) }); }
        } else { const k = P.find(p => p.presence.rol === 'ev'); if (k && k.presence.sdp && !o.pc) { const ben = o.rm.peers().find(p => p.isMe); if (ben && k.presence.kime !== ben.peer) o.dolu = true; else { durum('Bağlanıyor'); const pc = kur(); pc.ondatachannel = e => { const c = e.channel; if (c.label === 'g') o.g = c; else o.h = c; if (o.g && o.h) hat(o, o.g, o.h); }; await pc.setRemoteDescription({ type: 'offer', sdp: String(k.presence.sdp) }); await pc.setLocalDescription(await pc.createAnswer()); await toplandi(pc); await o.rm.presence({ sdp: pc.localDescription.sdp, kime: k.peer }); } } }
      } catch (e) { console.warn('karsilikli', e); if (OD === o) durum('Bağlantı kurulamadı. Yeniden deneyin.', true); }
      o.mesgul = false; });
    // cevap, biz meşgulken gelmiş olabilir
    o.z = setInterval(() => { if (OD === o && ev && o.pc && !o.cevap && !o.mesgul) { const k = o.rm.peers().find(p => p.peer === o.rk); if (k && k.presence && k.presence.sdp && k.presence.kime) { o.cevap = true; o.pc.setRemoteDescription({ type: 'answer', sdp: String(k.presence.sdp) }).catch(() => durum('Bağlantı kurulamadı. Yeniden deneyin.', true)); } } }, 700);
  }
  function hat(o, g, h) {
    const kuy = []; const ag = o.ag = { al: null, hz: false, guvenli: m => { try { if (g.readyState === 'open') g.send(JSON.stringify(m)); } catch (e) {} }, hizli: m => { try { if (h.readyState === 'open' && h.bufferedAmount < 60000) h.send(JSON.stringify(m)); } catch (e) {} }, kapat: () => setTimeout(() => { try { o.pc.close(); } catch (e) {} }, 400) };
    const coz = e => { let m; try { if (typeof e.data !== 'string' || e.data.length > 20000) return; m = JSON.parse(e.data); } catch (x) { return; } if (!Array.isArray(m)) return; if (m[0] === 'kadro') return basla(m[1]); if (ag.al) ag.al(m); else if (kuy.length < 50) kuy.push(m); };
    g.onmessage = coz; h.onmessage = coz; const gitti = () => ag.guvenli(['kadro', { ad: S.ad, oy: S.oy.map(({ ad, no, poz, lk, sut, hiz, sav, guc }) => ({ ad, no, poz, lk, sut, hiz, sav, guc })) }]);
    if (g.readyState === 'open') gitti(); else g.onopen = gitti;
    function basla(k) {
      if (o.acik || OD !== o || !k || !Array.isArray(k.oy) || k.oy.length < 5) return; o.acik = o.oyunda = true; const ev = o.ev, B = BENIM(), A = { ad: temizAd(k.ad), oy: k.oy.slice(0, ENCOK).map(temizOy) }; odaKapat();
      if (A.ad === B.ad) A.ad = (A.ad.slice(0, 8) + ' 2'); const sol = { c1: '#0f938a', trim: '#ffffff', shoe: '#ff7a2f', pat: 1 }, sag = { c1: '#f0560f', trim: '#1b2333', shoe: '#1b2333', pat: 3 };
      D.mac({ mod: ev ? 'ev' : 'konuk', ag, takimlar: ev ? [{ ...B, ...sol }, { ...A, ...sag }] : [{ ...A, ...sol }, { ...B, ...sag }], guc, cikUyari: 'Çıkarsan yenilmiş sayılırsın', kopuk: () => navigator.onLine === false,
        bitti: s => { const a = oynadi(s); D.onlineSonuc(s); return (s === 'w' ? `+${D.BP} basketpuan · ` : '-1 can · ') + `+${a} antrenman puanı`; }, kapat: (s, oynandi) => { if (!s && oynandi) { oynadi('l'); D.onlineSonuc('l'); } ac('kars'); } });
      setTimeout(() => { const b = setInterval(() => { if (ag.al) { clearInterval(b); kuy.splice(0).forEach(m => ag.al(m)); } }, 50); setTimeout(() => clearInterval(b), 20000); }, 0);
    }
  }

  // ---------- ekranlar ----------
  let SAYFA = 'ana', SEC = 0, DEG = -1, SOR = null, sonSor = 0; const E = D.el, esc = D.esc, gor = () => !E.closest('.ov').classList.contains('hidden');
  const btn = (k, v, t, c = '') => `<button class="${c}" data-ku="${k}" data-v="${v}">${t}</button>`;
  const cv = (o, w = 88, h = 88) => `<canvas width="${w}" height="${h}" data-yuz="${esc(JSON.stringify([o.lk, o.no, o.poz]))}"></canvas>`;
  const bas = (t, g) => `<h1>${t}</h1><div class="back" id="kuBack">← ${g || 'Takımım'}</div>`;
  function ana() {
    const L = S.lig, n = L && !L.bitti ? L.h + 1 : 0, s = L ? tablo().findIndex(x => x.ben) + 1 : 0;
    return bas('Takım maçı', 'Ana menü') + `<div class="ku-ana">
      <div class="ku-kim"><b>${esc(S.ad)}</b><span>Güç <b>${takimGuc(S.oy)}</b></span><span>${num(S.m)} maç, ${num(S.g)} galibiyet</span>${S.kupa ? `<span>🏆 ${S.kupa}</span>` : ''}<span><b>${num(S.ap)}</b> antrenman puanı</span>${btn('ad', '', 'Adı değiştir', 'btn-ghost mini')}</div>
      <button class="ku-b b1" data-ku="hizli">Hemen oyna<small>Bilgisayara karşı 5'e 5</small></button>
      <button class="ku-b b2" data-ku="git" data-v="lig">Takım ligi<small>${!L ? '10 takım, 4 kademe' : LIG[L.kd].n + ' · ' + (L.bitti ? 'sezon bitti, ' + s + '. oldun' : n + '. hafta, ' + s + '. sıradasın')}</small></button>
      <button class="ku-b b3" data-ku="git" data-v="kars">Karşılıklı<small>Arkadaşına karşı</small></button>
      <button class="ku-b" data-ku="git" data-v="kadro">Kadro<small>İlk 5'i seç, oyuncunu güçlendir</small></button>
      <button class="ku-b" data-ku="git" data-v="pazar">Transfer<small>Oyuncu al, oyuncu sat</small></button></div>`;
  }
  const kart = (o, i) => `<button class="ku-k${SEC === i ? ' on' : ''}${DEG === i ? ' deg' : ''}" data-ku="sec" data-v="${i}">${cv(o)}<b>${esc(o.ad.split(' ')[0])}</b><small>${i < 5 ? PK[i] + (o.poz !== i ? ' <u>' + PK[o.poz] + '</u>' : '') : PK[o.poz]}</small><i>${guc(o)}</i></button>`;
  function kadro() {
    const L = S.oy; SEC = cl(SEC, 0, L.length - 1); const o = L[SEC], bp = D.bp();
    return bas('Kadro · Güç ' + takimGuc(L)) + `<div class="ku-kad"><div class="ku-sol"><div class="ku-s5">${L.slice(0, 5).map(kart).join('')}</div><div class="ku-et">Yedekler (${L.length - 5}/${ENCOK - 5})</div><div class="ku-s7">${L.slice(5).map((x, i) => kart(x, i + 5)).join('')}</div></div>
      <div class="ku-det"><div class="ku-dt">${cv(o, 110, 110)}<div><b>${esc(o.ad)}</b><span>${o.no} numara · ${POZ[o.poz]}</span>${SEC < 5 && o.poz !== SEC ? `<span class="uy">Kendi yerinde değil, gücü düşer</span>` : `<span>Güç ${guc(o)}</span>`}</div></div>
      ${OZ.map(([k, n]) => { const v = o[k], a = artAp(v), ap = num(S.ap) >= a, m = artBp(v), ok = v < 99 && (ap || bp >= m); return `<div class="ku-oz"><span>${n}</span><div><u style="width:${v}%"></u></div><b>${v}</b><button data-ku="art" data-v="${k}" ${ok ? '' : 'disabled'}>${v >= 99 ? 'En üst' : `+${Math.min(ARTI, 99 - v)} · ${ap ? a + ' AP' : m + ' BP'}`}</button></div>`; }).join('')}
      <div class="ku-al">${DEG >= 0 ? btn('vaz', '', 'Vazgeç', 'btn-ghost') : btn('deg', SEC, 'Yerini değiştir')}${btn('sat', SEC, SOR === 's' + o.id ? 'Emin misin?' : 'Sat · ' + satis(o) + ' BP', 'btn-ghost')}</div>
      <p>${DEG >= 0 ? 'Yer değiştireceği oyuncuya dokun.' : num(S.ap) + ' antrenman puanın (AP) var. Her maç AP kazandırır, biterse BP kullanılır.'}</p></div></div>`;
  }
  function transfer() {
    const P = pazar(), bp = D.bp(), dolu = S.oy.length >= ENCOK;
    return bas('Transfer') + `<div class="ku-paz">${P.map((o, i) => `<div class="ku-t">${cv(o)}<div class="ku-tb"><b>${esc(o.ad)}</b><span>${POZ[o.poz]}</span><span class="oz">${OZ.map(([k, n]) => `${n[0]}<b>${o[k]}</b>`).join(' ')}</span></div><i>${guc(o)}</i><button data-ku="al" data-v="${i}" ${bp >= deger(o) && !dolu ? '' : 'disabled'}>${SOR === 'a' + o.id ? 'Emin misin?' : 'Al · ' + deger(o) + ' BP'}</button></div>`).join('')}</div>
      <div class="ku-alt"><span>${dolu ? 'Kadron dolu (12). Önce Kadro ekranından oyuncu sat.' : 'Ş: şut, H: hız, S: savunma, G: güç. Liste her gün ve her lig haftasında yenilenir.'}</span><button data-ku="yenile" ${bp >= YENILE ? '' : 'disabled'} class="btn-ghost">Listeyi yenile · ${YENILE} BP</button></div>`;
  }
  function lig() {
    const L = S.lig;
    if (!L) return bas('Takım ligi') + `<div class="ku-bos"><p>10 takım, 9 hafta. Galibiyet 2, mağlubiyet 1 puan. İlk 2 takım üst lige çıkar, son 2 takım düşer. Bronz, Gümüş, Altın ve Elmas olmak üzere 4 kademe var.</p><p>Lig maçı can ister: kaybedersen 1 can gider. Şampiyon +2 can ve basketpuan kazanır.</p>${btn('ligbas', '', 'Bronz ligden başla')}</div>`;
    const T = tablo(), K = LIG[L.kd]; let sag;
    if (L.bitti) { const y = sonrakiKd(); sag = `<div class="ku-mac" style="--tc:${K.c}"><small>${K.n} ligi bitti</small><b>${L.bitti}. oldun</b><span>${L.bitti === 1 ? 'Şampiyonsun!' : y > L.kd ? LIG[y].n + ' lige çıktın' : y < L.kd ? LIG[y].n + ' lige düştün' : 'Aynı ligde kaldın'}</span>${btn('ligbas', '', 'Yeni sezona başla')}</div>`; }
    else { const p = buHafta(), r = L.t[p[0] === 0 ? p[1] : p[0]]; sag = `<div class="ku-mac" style="--tc:${K.c}"><small>${L.sz}. sezon · ${L.h + 1}. hafta / 9</small><b><i style="background:${r.c1}"></i>${esc(r.ad)}</b><span>Rakibin gücü ${takimGuc(kadroUret(r.g, tohum(r.s)))}, seninki ${takimGuc(S.oy)}</span>${btn('ligmac', '', 'Maça çık')}<span>Kazanırsan ${D.ligBp(L.kd)} BP, kaybedersen 1 can gider</span></div>`; }
    return bas(K.n + ' takım ligi') + `<div class="ku-lig"><table><tr><th></th><th>Takım</th><th>O</th><th>G</th><th>M</th><th>Av</th><th>P</th></tr>${T.map((t, i) => `<tr class="${t.ben ? 'ben' : ''} ${i < 2 && L.kd < 3 ? 'ust' : i > 7 && L.kd > 0 ? 'alt' : ''}"><td>${i + 1}</td><td>${esc(t.ad)}</td><td>${t.o}</td><td>${t.g}</td><td>${t.m}</td><td>${t.a - t.y > 0 ? '+' : ''}${t.a - t.y}</td><td><b>${t.p}</b></td></tr>`).join('')}</table>${sag}</div>`;
  }
  function kars() {
    if (OD) return bas('Karşılıklı') + `<div class="ku-bos">${OD.ev ? `<p>Arkadaşın <b>Takım maçı → Karşılıklı</b> ekranında bu kodu yazsın:</p><div class="ku-kod">${OD.kod}</div>` : `<div class="ku-kod">${OD.kod}</div>`}<p class="ku-dur">${esc(OD.durum)}</p><div class="ku-al">${OD.ev ? btn('paylas', '', 'Kodu paylaş') : ''}${btn('odacik', '', 'Vazgeç', 'btn-ghost')}</div></div>`;
    return bas('Karşılıklı') + `<div class="ku-krs"><div class="ku-kt"><b>Online</b><p>Herkes kendi telefonundan, kendi kadrosuyla oynar. Kazanan ${D.BP} BP alır, kaybedenin 1 canı gider.</p>${btn('odakur', '', 'Oda kur')}<div class="ku-gir"><input id="kuKod" maxlength="4" placeholder="KOD" autocomplete="off" autocapitalize="characters" aria-label="Oda kodu">${btn('katil', '', 'Katıl', 'btn-ghost')}</div><p class="ku-dur">${esc(MSJ)}</p></div>
      <div class="ku-kt"><b>Aynı telefonda</b><p>Ekranın sol yarısı bir oyuncunun, sağ yarısı diğerinin. Rakibin gücü seninkine yakın olur. Dostluk maçı: BP ve can değişmez.</p>${btn('ayni', '', 'Aynı telefonda oyna')}</div></div>`;
  }
  const EK = { ana, kadro, pazar: transfer, lig, kars };
  function ciz() { const v = E.querySelector('#kuKod'), a = v && document.activeElement === v, t = v && v.value; E.dataset.s = SAYFA; E.innerHTML = (EK[SAYFA] || ana)(); if (t) { const y = E.querySelector('#kuKod'); if (y) { y.value = t; if (a) y.focus(); } }
    E.querySelectorAll('canvas[data-yuz]').forEach(c => { const [lk, no] = JSON.parse(c.dataset.yuz); if (window.TP3D && TP3D.yuz) TP3D.yuz(c, { lk, no, c1: SAYFA === 'pazar' ? '#5d6b7a' : '#0f938a' }); }); }
  function ac(s) { if (!S) yukle(); if (s !== 'kars') odaKapat(); SAYFA = s; DEG = -1; SOR = null; D.goster(); ciz(); }
  const sor = k => { if (SOR === k && Date.now() - sonSor < 5000) { SOR = null; return true; } SOR = k; sonSor = Date.now(); ciz(); return false; };
  const IS = {
    hizli, ligmac: ligMac, ayni: ayniTelefon, git: v => ac(v), vaz() { DEG = -1; ciz(); }, deg(v) { DEG = +v; ciz(); },
    sec(v) { v = +v; SOR = null; if (DEG >= 0 && DEG !== v) { [S.oy[DEG], S.oy[v]] = [S.oy[v], S.oy[DEG]]; yaz(); SEC = v; DEG = -1; } else { SEC = v; DEG = -1; } ciz(); },
    art(k) { const o = S.oy[SEC]; if (!o || !OZ.some(x => x[0] === k) || o[k] >= 99) return; const a = artAp(o[k]), m = artBp(o[k]); if (num(S.ap) >= a) S.ap -= a; else if (!D.harca(m)) return D.toast('Yeterli basketpuanın yok'); o[k] = Math.min(99, o[k] + ARTI); yaz(); ciz(); },
    sat(v) { const o = S.oy[+v]; if (!o) return; if (S.oy.length <= ENAZ) return D.toast(`Kadroda en az ${ENAZ} oyuncu kalmalı`); if (!sor('s' + o.id)) return; const i = S.oy.indexOf(o); if (i < 5) { let b = 5; for (let j = 5; j < S.oy.length; j++) if (guc(S.oy[j]) - (S.oy[j].poz === i ? 0 : 12) > guc(S.oy[b]) - (S.oy[b].poz === i ? 0 : 12)) b = j; S.oy[i] = S.oy[b]; S.oy.splice(b, 1); } else S.oy.splice(i, 1); yaz(); D.iade(satis(o)); D.toast(`${o.ad} satıldı · +${satis(o)} BP`); ciz(); },
    al(v) { const L = pazar(), o = L[+v]; if (!o) return; if (S.oy.length >= ENCOK) return D.toast('Kadron dolu'); if (!sor('a' + o.id)) return; if (!D.harca(deger(o))) return D.toast('Yeterli basketpuanın yok'); while (S.oy.some(x => x.no === o.no)) o.no = 1 + o.no % 98; L.splice(+v, 1); S.oy.push(o); yaz(); SEC = S.oy.length - 1; D.toast(`${o.ad} takımında!`); ac('kadro'); },
    yenile() { if (!sor2()) return; pazar(true); ciz(); },
    ligbas() { const L = S.lig; if (L && !L.bitti) return; yeniLig(L ? sonrakiKd() : 0, L ? L.sz + 1 : 1); S.pazar = null; yaz(); ciz(); },
    odakur() { odaya(Array.from({ length: 4 }, () => HARF[Math.floor(R() * HARF.length)]).join(''), true); }, katil() { const k = (E.querySelector('#kuKod').value || '').toLocaleUpperCase('tr').replace(/İ/g, 'I').trim(); if (!/^[A-Z]{4}$/.test(k)) { MSJ = '4 harfli oda kodunu yaz.'; return ciz(); } odaya(k, false); }, odacik() { odaKapat(); MSJ = ''; ciz(); }, paylas() { if (OD) D.paylas(OD.kod); },
    ad() { const k = E.querySelector('.ku-kim'); k.innerHTML = `<input id="kuAd" maxlength="10" value="${esc(S.ad)}" aria-label="Takım adı" autocomplete="off">${btn('adok', '', 'Kaydet', 'mini')}`; k.querySelector('input').focus(); }, adok() { const a = temizAd(E.querySelector('#kuAd').value); if (a !== 'RAKİP') S.ad = a; yaz(); ciz(); }
  };
  const sor2 = () => D.harca(YENILE) || (D.toast('Yeterli basketpuanın yok'), false);
  E.addEventListener('click', e => { const g = e.target.closest('#kuBack'); if (g) { if (SAYFA === 'ana') { D.menu(); } else ac('ana'); return; } const b = e.target.closest('[data-ku]'); if (b && !b.disabled && IS[b.dataset.ku]) IS[b.dataset.ku](b.dataset.v); });
  // hesap değişince sayfa yeniden açılır; bulut kaydı yüklenince de taze okunur
  return { ac: () => { yukle(); ac('ana'); }, sayfa: ac, get S() { return S; }, guc, takimGuc, deger, get oda() { return OD; }, tablo, yaz, ciz };
};
