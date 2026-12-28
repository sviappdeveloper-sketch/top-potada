import * as THREE from 'three';
import {Player,bak} from './player.js'; import {buildArena} from './arena2.js'; import {Ball,lob,BR,G} from './ball.js'; import {Golge} from './kit.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), cl=(v,a,b)=>Math.max(a,Math.min(b,v)), R=Math.random, HX=12.425, D2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const TEAMS=[{ad:'POTADA',c1:'#0f938a',trim:'#ffffff',shoe:'#ff7a2f',pat:1},{ad:'KARTAL',c1:'#f0560f',trim:'#1b2333',shoe:'#1b2333',pat:3}];
const ROLE=[{n:'OG',h:.9,w:.97,sp:6.1,th:.46,df:.5},{n:'SG',h:.94,w:.98,sp:5.8,th:.48,df:.5},{n:'KF',h:.98,w:1,sp:5.5,th:.42,df:.55},{n:'UF',h:1.02,w:1.03,sp:5.2,th:.36,df:.6},{n:'P',h:1.06,w:1.07,sp:4.9,th:.28,df:.7}];
const NUM=[[7,11,23,34,55,8,14,20,41],[3,10,21,32,45,5,12,24,50]], LK=[[0,3,2,4,5,9,14,19,23],[1,6,7,5,3,12,17,22,30]];
const varsay=t=>NUM[t].map((no,i)=>({ad:'',no,poz:i<5?i:[0,1,3,4][i-5],lk:LK[t][i],sut:60,hiz:60,sav:60,guc:60,en:100}));
// oyuncunun özellikleri (sut, hiz, sav, guc: 35-99, 60 = ortalama) sahadaki yerine göre oyuna çevrilir
export function rol(o,i){ const B=ROLE[o.poz]||ROLE[i],S=ROLE[i],dis=B===S?0:-5,g=k=>(o[k]||60)-60+dis; return {n:S.n,h:B.h,w:B.w,sp:S.sp*(1+g('hiz')*.005),th:cl((S.th+B.th)/2+g('sut')*.004,.1,.74),df:cl(S.df+g('sav')*.007,.2,.95),sm:1+g('sut')*.008,cal:Math.max(.4,1+g('sav')*.016),zip:1+g('guc')*.004,gc:g('guc')}; }
// bilgisayarın yönettiği oyuncunun gücü: insanın takım arkadaşı yarı güçte (ARK), rakip bilgisayar tam güçte
export const ARK=.5;
const yor=q=>.8+.2*Math.min(1,(q.o.en==null?100:q.o.en)/65), ACT=['pas','sut','smac','turnike','blok'], DUR=['dur','hazir','savun','tut','sevin','uzul'];
// hücum yerleri: potadan uzaklık (hücum yönüne göre) ve yan
const SPOT=[[8.4,.2],[5.6,-5.6],[4.6,5.9],[1.9,-6.7],[2.6,3.0]], SPOT2=[[8,-2.6],[6.4,4.9],[1.6,6.6],[4.8,-3.2],[1.7,-2.4]];
export class Match{
  constructor(renderer,io,T){ this.io=io; this.ben=0; this.ins=[true,false]; this.U=[]; this.hd=[null,null]; this.tk=[]; this.scene=new THREE.Scene(); this.arena=buildArena(this.scene); this.cam=new THREE.PerspectiveCamera(28.5,2,.3,400); this.cx=0;this.cz=0;this.zoom=0;
    this.hoops=[{x:-HX,y:3.05,z:0,dir:-1,swish:()=>this.arena.hoops[0].net.swish()},{x:HX,y:3.05,z:0,dir:1,swish:()=>this.arena.hoops[1].net.swish()}];
    this.ball=new Ball(this.hoops,null,io.sfx); this.scene.add(this.ball.m); this.P=[];
    this.kur(T);
    const ring=(c,o)=>{ const g=new THREE.Mesh(new THREE.RingGeometry(.46,.58,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false})); g.rotation.x=-Math.PI/2; g.position.y=.012; g.renderOrder=2; this.scene.add(g); return g; };
    this.golge=new Golge(24); this.scene.add(this.golge.m); this.ball.m.castShadow=false; this.rg=[ring('#ffe14a',.95),ring('#ff7ad9',.95)]; this.prg=[ring('#38f0ff',1),ring('#ffb0ea',1)]; { const g=new THREE.Shape(); g.moveTo(-.3,.3); g.lineTo(.3,.3); g.lineTo(0,-.12); const k=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true,toneMapped:false}), a=new THREE.Mesh(new THREE.ShapeGeometry(g),k('#0b2a3a')), b=new THREE.Mesh(a.geometry,k('#38f0ff')); a.scale.setScalar(1.35); a.position.y=-.03; a.renderOrder=8; b.renderOrder=9; this.ok=new THREE.Group(); this.ok.add(a,b); this.scene.add(this.ok); }
    this.reset(); }
  // takımlar: {ad,c1,trim,shoe,pat,oy:[ilk 5, sonra yedekler]}
  kur(T){ this.T=(T||TEAMS).map((x,t)=>({...x,oy:(x.oy||varsay(t)).map(o=>({...o,en:o.en==null?100:o.en}))})); for(const q of this.P){ this.scene.remove(q.m.group); q.m.dispose(); } this.P=[]; this.tk=[]; this.own=this.last=null;
    for(let t=0;t<2;t++) for(let i=0;i<5;i++){ const q={t,i,x:0,z:0,vx:0,vz:0,yaw:0,y:0,vy:0,air:false,tx:0,tz:0,think:R(),cut:0,busy:0,steal:0,stun:0,ac:0,ai:0,spot:i}; this.P.push(q); this.giy(q,this.T[t].oy[i]); } this.U=[this.P[0],this.P[5]]; }
  giy(q,o){ const T=this.T[q.t],e=q.m; q.o=o; q.r=rol(o,q.i); const m=q.m=new Player({...bak(o.lk),c1:T.c1,trim:T.trim,shoe:T.shoe,pat:T.pat,num:o.no,team:T.ad,h:q.r.h,w:q.r.w,lo:1,hafif:1}); if(e){ m.stance=e.stance; m.mood=e.mood; m.group.position.copy(e.group.position); m.group.rotation.y=q.yaw; this.scene.remove(e.group); e.dispose(); } const pl=m.play; m.play=n=>{ q.ac++; q.ai=ACT.indexOf(n); pl.call(m,n); }; this.scene.add(m.group); q.p=m.group.position; }
  // oyuncu değiştirme: sahadaki i, yedekteki j. Oyuncu topla meşgulse boşta kalınca değişir
  takas(t,i,j){ const o=this.T[t].oy; if(!(i>=0&&i<5&&j>=5&&j<o.length)) return false; this.tk=this.tk.filter(k=>k[0]!==t||k[1]!==i&&k[2]!==j); this.tk.push([t,i,j]); return true; }
  takasYap(t,i,j){ const o=this.T[t].oy,q=this.P[t*5+i]; [o[i],o[j]]=[o[j],o[i]]; this.giy(q,o[i]); this.io.degisti&&this.io.degisti(t,i,j); }
  sun(k,o,g,ad,yedek){ this.sunT=0; this.io.sun&&this.io.sun(k,o,g,ad,yedek); }
  yorum(t,pts){ // skora göre spiker yorumu (sayıdan sonra sıraya girer), bazen takım adıyla
    const d=this.score[t]-this.score[1-t], dp=d-pts, ad=this.T[t].ad, mx=this.mx||(this.mx=[0,0]); mx[1-t]=Math.max(mx[1-t],d); let y=null;
    if(d===0) y='esit'; else if(dp<0&&d>0) y='onde'; else if(d>=10&&dp<10) y='fark'; else if(mx[t]>=8&&d>=-2) y='geridonus';
    if(y==='geridonus'||(y&&mx[t]>=8&&d>=-2)) mx[t]=0;
    const T_={esit:'t:esit',onde:'t:one',fark:'t:fark'};
    if(y) this.sun(T_[y]&&R()<.5?T_[y]:y,1,.2,ad,y); else if(R()<.25) this.sun('t:sayi',1,.2,ad,null); }
  bosta(q){ return q!==this.own&&!(this.pend&&(this.pend.q===q||this.pend.to===q))&&!(this.pass&&this.pass.to===q)&&this.shootT!==q&&!q.fly&&!q.air; }
  yorgunluk(dt){ for(const q of this.P) q.o.en=Math.max(0,q.o.en-Math.hypot(q.vx,q.vz)/6*dt*(.98-q.r.gc*.007)); for(const T of this.T) for(let j=5;j<T.oy.length;j++) T.oy[j].en=Math.min(100,T.oy[j].en+dt*.85); }
  // bilgisayar çeyrek aralarında yorulanı dinlendirir
  dinlendir(t){ const o=this.T[t].oy; for(let i=0;i<5;i++) if(o[i].en<58){ let b=-1,bs=-1e9; for(let j=5;j<o.length;j++) if(o[j].en>75&&!this.tk.some(k=>k[0]===t&&k[2]===j)){ const s=o[j].sut+o[j].hiz+o[j].sav+o[j].guc-Math.abs(o[j].poz-i)*25; if(s>bs){bs=s;b=j;} } if(b>=0) this.takas(t,i,b); } }
  // sev: rakip bilgisayarın kademesi (0 Bronz, 1 Gümüş, 2 Altın, 3 Elmas)
  kg(q){ if(this.demo) return 1; return this.ins[q.t]?ARK:this.ins[1-q.t]?[.85,1,1.1,1.2][this.sev|0]:1; }
  cpu(t){ return !this.ins[t]&&!this.demo; }
  get user(){ return this.U[this.ben]; } get hedef(){ return this.hd[this.ben]; } isU(q){ return this.ins[q.t]&&!this.demo&&this.U[q.t]===q; }
  hafif(){}
  reset(){ this.mx=[0,0]; this.score=[0,0]; this.per=1; this.clock=60; this.shot=24; this.over=false; this.seri=[0,0]; this.tk=[]; for(const T of this.T) for(const o of T.oy) o.en=100; this.sk=''; this.pos=R()<.5?0:1; this.start(0,true); this.sb(); }
  dirOf(t){ return t===0?1:-1; } hoopOf(t){ return this.hoops[t===0?1:0]; }
  start(t,tip){ this.pend=null;this.sh=null;this.shootT=null;this.pass=null; this.pos=t; this.shot=24; this.own=null; this.live=true; this.ball.on=false; this.wait=0; const d=this.dirOf(t); for(const q of this.P){ q.busy=0;q.air=false;q.y=0;q.stun=0;q.cel=q.sad=0;q.fly=null;q.jd=q.jumpAt=null;q.m.open=0;q.m.mood=.35; q.m.act=null; if(tip){ const s=q.t===t?1:-1; q.x=-d*s*[2.2,3,3,5,6][q.i]*(q.t===t?1:1); q.z=[0,-4,4,-2.4,2.4][q.i]; q.vx=q.vz=0; q.yaw=Math.PI/2*d*s; } }
    this.give(this.P[t*5]); if(tip) this.U=[this.P[0],this.P[5]]; }
  give(q){ this.dead=0; this.own=q; for(const e of this.P){ e.lunge=0; e.dash=0; e.pk=null; e.perde=0; } this.ball.on=false; this.pass=null; this.shooter=null; q.m.dr=1; q.m.drp=.0; q.think=.5+R()*.6; q.hold=0; if(q.t!==this.pos){ this.pos=q.t; this.shot=24; this.gecis={t:q.t,T:3}; } else if(this.shot<14&&this.reb) this.shot=14; this.reb=false; for(let t=0;t<2;t++) if(this.ins[t]){ if(q.t===t) this.U[t]=q; else if(this.last!==q) this.pickUser(t); } this.last=q; }
  pickUser(t){ const b=this.ball.p; let best=null,bd=1e9; for(const q of this.P) if(q.t===t){ const d=D2(q,b); if(d<bd){bd=d;best=q;} } this.U[t]=best; }
  open(q){ let d=9; for(const e of this.P) if(e.t!==q.t) d=Math.min(d,D2(q,e)); return d; }
  ekranda(o){ const v=this.pv||(this.pv=V(0,0,0)); v.set(o.x,1.1,o.z).project(this.cam); return v.z<1&&Math.abs(v.x)<.97&&Math.abs(v.y)<.97; }
  // araya giren var mı? (0: yol boş)
  yol(q,to){ const dx=to.x-q.x,dz=to.z-q.z,l2=dx*dx+dz*dz||1; let k=0; for(const e of this.P) if(e.t!==q.t){ const u=cl(((e.x-q.x)*dx+(e.z-q.z)*dz)/l2,0,1); if(u>.1&&u<.88&&Math.hypot(q.x+dx*u-e.x,q.z+dz*u-e.z)<.85) k=Math.max(k,u<.25?.6:1); } return k; }
  // ---- eylemler ----
  // pas verilecek arkadaş: yön (ix,iz) verilirse o yöndeki, verilmezse en boştaki. secim: elle seçiliyor
  pasHedef(q,ix,iz,secim){ let best=null,bs=-1e9; const h=this.hoopOf(q.t); for(const o of this.P) if(o.t===q.t&&o!==q){ const dx=o.x-q.x,dz=o.z-q.z,l=Math.hypot(dx,dz); if(l<1.2&&!secim||l>18) continue; let s=Math.min(this.open(o),3.5)*.7-D2(o,h)*.12-l*.06; if(ix||iz) s+=(dx*ix+dz*iz)/l*(secim?16:7); if(this.ins[q.t]){ if(o===this.hd[q.t]) s+=.9; if(!secim&&!this.ekranda(o)) s-=3; }
      for(const e of this.P) if(e.t!==q.t){ const u=cl(((e.x-q.x)*dx+(e.z-q.z)*dz)/(l*l),0,1); if(u>.12&&u<.9&&Math.hypot(q.x+dx*u-e.x,q.z+dz*u-e.z)<.7) s-=secim?.4:2.2; } if(s>bs){bs=s;best=o;} }
    return best; }
  doPass(q,ix,iz,to){ if(q!==this.own||q.busy>0||q.air) return; const best=to&&to!==q&&to.t===q.t?to:this.pasHedef(q,ix,iz); if(!best) return; q.busy=.42; q.m.dr=0; q.m.play('pas'); q.face=Math.atan2(best.x-q.x,best.z-q.z); this.pend={t:.13,q,to:best,k:'pas'}; }
  doShot(q,qual){ if(q!==this.own||q.busy>0||q.air) return; const h=this.hoopOf(q.t), d=D2(q,h), side=(h.x-q.x)*h.dir; q.face=Math.atan2(h.x-q.x,h.z-q.z); q.m.dr=0;
    const op=this.open(q);
    if(d<3.3&&side>-.3){ const dunk=(q.r.h>.95||R()<.3+q.r.gc*.01)&&(d<2.9)&&op>.55&&Math.abs(q.z)<2.6; q.busy=1.1; q.m.play(dunk?'smac':'turnike'); q.fly={t:0,T:.44,x0:q.x,z0:q.z,dunk,qual:cl((.62+(op-.6)*.35+qual*.1)*(1+(q.r.sm-1)*.6)*yor(q),.25,.96)}; const a=Math.atan2(q.z-h.z,q.x-h.x), rr=dunk?.5:.85; q.fly.x1=h.x+Math.cos(a)*rr; q.fly.z1=h.z+Math.sin(a)*rr+(dunk?.14*(q.t?-1:1):0); if((q.fly.x1-h.x)*h.dir>.1) q.fly.x1=h.x+h.dir*.1; q.fly.y1=dunk?3.84-2.22*q.m.scale-.42:.62; this.shootT=q; this.defJump(q,.18); return; }
    q.busy=1.05; q.m.play('sut'); const three=this.is3(q); let pr;
    if(this.ins[q.t]){ pr=qual>.99?.93:qual>.6?.62:qual>.25?.3:.07; pr-=Math.max(0,d-7.4)*.09; pr*=cl(.5+(op-.5)*.42,.45,1); }
    else pr=(three?q.r.th:.56)*cl(.55+(op-.6)*.35,.5,1.08); pr=cl(pr*(this.ins[q.t]||!three?q.r.sm:1)*yor(q),.03,.96); this.pend={t:.5,q,k:'sut',pr,d}; q.jumpAt=.25; this.shootT=q; this.defJump(q,.36); }
  is3(q){ const h=this.hoopOf(q.t); return Math.hypot(q.x-h.x,q.z)>6.75||Math.abs(q.z)>6.6; }
  defJump(q,dl){ for(const e of this.P) if(e.t!==q.t&&!this.isU(e)&&D2(e,q)<2.1&&R()<e.r.df*(.6+.4*this.kg(e))+.12*this.kg(e)) e.jd=dl*(.5+R()*.45); }
  jump(e,vy=3.3){ if(e.air||e.busy>0) return; e.air=true; e.vy=vy*e.r.zip; e.m.play('blok'); e.blk=.5; e.busy=.55; }
  // top çalma: kullanıcı biraz uzaktan basarsa oyuncusu topa doğru atılır. Çalamazsa top bazen elden seker (boşta top)
  doSteal(e){ if(e.busy>0||e.air||e.dash>0) return; const o=this.own; if(!o||o.t===e.t) return; const u=this.isU(e),d=D2(e,o);
    if(u&&d>=1.9&&d<3.4){ e.dash=.26; e.dashTo=o; e.busy=.2; return; } e.busy=u?.28:.4; e.reach=.25; if(o.busy>0) return; if(d<(u?1.95:1.5)) this.calDene(e,o); }
  calDene(e,o){ const u=this.isU(e),k=this.kg(e),f=R(),kor=this.cpu(o.t)?[.9,.8,.72,.65][this.sev|0]:1,p=(u?.3:.09)*e.r.cal*kor; if(f<p){ this.io.say('TOP ÇALMA!'); this.sun('calma',2,.15); this.io.sfx('yakala',.8); this.benSes(e.t,'cheer','kacti',.4); o.stun=.5; this.give(e); this.io.olay&&this.io.olay('calma',e.t); }
    else if(f<p+(u?.08:.05)*kor) this.sek(e,o); else o.think=Math.min(o.think,.1); }
  sek(e,o){ const b=this.ball; o.m.ball(b.p); b.on=true; b.scored=null; b.touch=1; b.rim=0; b.kc=0; this.own=null; this.sh=null; this.shootT=null; this.pend=null; this.dead=0; o.stun=.35; o.m.dr=0; const a=Math.atan2(o.z-e.z,o.x-e.x)+(R()-.5)*1.8; b.v.set(Math.cos(a)*2.4,1.3,Math.sin(a)*2.4); this.io.say('TOP SEKTİ!'); this.sun('sek',1,.2); this.io.sfx('bounce',.5); this.io.olay&&this.io.olay('sek',e.t); }
  release(){ const b=this.ball,o=this.pend,q=o.q; q.m.ball(b.p); b.on=true; b.scored=null; b.touch=0; b.rim=0; b.kc=0; this.own=null; if(o.k!=='pas') this.io.sfx('throw',.55);
    if(o.k==='pas'){ const to=o.to,l=D2(q,to),kap=this.yol(q,to),lob_=kap>0&&l>3; let T=l/(lob_?9.4:14.5)+(lob_?.22:.06); const kx=cl(to.vx*T*.75,-2,2),kz=cl(to.vz*T*.75,-2,2), tx=cl(to.x+kx,-13.8,13.8),tz=cl(to.z+kz,-7.1,7.1),ty=lob_?1.75:1.3; // yol kapalıysa savunmanın üstünden aşırtma pas
      b.v.set((tx-b.p.x)/T,(ty-b.p.y)/T+.5*G*T,(tz-b.p.z)/T); this.pass={to,t:0,T,from:q,tx,tz,lob:lob_}; for(const e of this.P) e.tried=0; to.m.look=b.p; if(this.ins[q.t]) this.U[q.t]=to; this.io.sfx('pas',.6); }
    else { const h=this.hoopOf(q.t),in_=R()<o.pr; const a=R()*6.28, e=in_?R()*.05:.2+R()*.17, tg=V(h.x+Math.cos(a)*e-(in_?h.dir*.02:0),3.05,Math.sin(a)*e); lob(b.p,tg,Math.max(4.1,3.35+o.d*.24),b.v); this.sh={q,pts:o.pts||(this.is3(q)?3:2),blk:0}; this.shooter=q; } }
  scoreIt(t,pts,q,dunk){ this.score[t]+=pts; this.live=false; this.wait=2.1; this.next=1-t; this.io.sfx('swish',.8); this.arena.cheer(1); this.seri[t]++; this.seri[1-t]=0; const n=this.ins[t]?this.seri[t]:0; this.sayiSes(t,Math.max(1,n)+(dunk||pts===3?1:0)); this.io.sayi&&this.io.sayi(t,Math.max(1,n)+(dunk||pts===3?1:0));
    { const sr=this.seri[t]; this.sun(dunk?'smac':sr>=3?'seri':pts===3?'uc':this.clock<=10&&this.per>=4&&Math.abs(this.score[0]-this.score[1])<=3?'kritik':'basket',dunk||sr>=3||pts===3?2:1,.35); this.yorum(t,pts); }
    this.io.say(dunk?'SMAÇ!':n>=5?'EFSANE!':n===4?'HARİKA!':n===3?'GÜZEL!':pts===3?'ÜÇLÜK!':'BASKET!',(t===0&&!this.ins[1]?'':this.T[t].ad+' ')+'+'+pts,t); q.m.open=1; q.m.mood=1; for(const o of this.P){ if(o.t===t&&(o===q||R()<.5)) o.cel=1.7; else if(o.t!==t){ o.m.mood=-.7; o.sad=R()<.5?1.4:0; } } this.sb(); this.shootT=null; this.sh=null; }
  sb(){ const c=Math.max(0,Math.ceil(this.clock)), s=Math.floor(c/60)+':'+String(c%60).padStart(2,'0'), k=[...this.score,s,this.per,Math.ceil(this.shot)].join(); if(k===this.sk) return; this.sk=k; this.arena.setScore(this.score[0],this.score[1],s,this.per>4?'UZATMA':this.per,Math.ceil(this.shot)); this.io.hud(this.score,s,this.per,Math.ceil(this.shot)); }
  benSes(t,iyi,kotu,v){ this.io.sfx(this.cift||t===this.ben?iyi:kotu,v); }
  sayiSes(t,n){ setTimeout(()=>{ if(this.cift||t===this.ben) this.io.sfx('seri'+Math.min(5,n),.95); else this.io.sfx('kacti',.5); },110); }
  // ayak sesi ve tribün temposu
  sesler(dt){ this.az=Math.max(0,(this.az||0)-dt); const pl=this.live&&!this.over; for(const q of this.P){ const v=Math.hypot(q.vx,q.vz), uz=Math.max(0,1-Math.abs(q.x-this.cx)/11)*(q===this.own||this.isU(q)?1:.5); if(q.air||q.fly){ q.hv=1; continue; } if(q.hv){ q.hv=0; if(uz>.1) this.io.sfx('ayak',.4*uz); }
      q.yl=(q.yl||0)+v*dt; if(q.yl>1.25){ q.yl=0; if(v>2.2&&uz>.25&&this.az<=0){ this.az=.11; this.io.sfx('ayak',(this.isU(q)||q===this.own?.24:.13)*uz); } }
}
    if(pl){ this.tz=(this.tz==null?9:this.tz)-dt; if(this.tz<=0){ this.tz=17+R()*14; this.io.sfx('tempo',.42); } } }
  // ---- kare ----
  update(dt,inp){ const b=this.ball,P=this.P,I=Array.isArray(inp)?inp:[inp,null]; if(!this.over){ this.yorgunluk(dt); if(this.tk.length) this.tk=this.tk.filter(k=>{ if(!this.bosta(P[k[0]*5+k[1]])) return true; this.takasYap(...k); return false; }); }
    if(!this.over){ if(this.live&&!this.over){ this.sunT=(this.sunT||0)+dt; if(this.sunT>1.6){ const r_=R(), fk=Math.abs(this.score[0]-this.score[1]); if(this.own&&r_<.2) this.sun('t:hucum',0,0,this.T[this.own.t].ad,'dolgu'); else if(this.per>=3&&fk<=4&&r_<.38) this.sun('yakin',0); else this.sun('dolgu',0); } this.clock-=dt; if(this.clock<=10&&this.clock+dt>10&&this.per>=4) this.sun('son10',3); if(!b.on||this.pass) this.shot-=dt; if(this.shot<=0&&this.own){ this.io.say('HÜCUM SÜRESİ',''); this.sun('sure',2); this.io.sfx('buzzer',.3); this.wait=1; this.live=false; this.next=1-this.pos; this.own.m.dr=0; }
        if(this.clock<=0&&(this.clock<-4||!(b.on&&!this.pass)&&!(this.shootT))){ this.clock=0; this.io.sfx('buzzer',.35); if(this.per>=4&&this.score[0]!==this.score[1]){ this.end(); } else { this.per++; this.clock=this.per>4?40:60; this.io.say(this.per>4?'UZATMA':this.per+'. ÇEYREK'); this.sun(this.per>4?'uzatma':'c'+this.per,3,1); for(let t=0;t<2;t++) if(!this.ins[t]) this.dinlendir(t); this.start(this.per%2?0:1,true); this.io.ceyrek&&this.io.ceyrek(this.per); setTimeout(()=>this.io.sfx('duduk',.4),900); } } }
      else if(!this.live){ this.wait-=dt; if(this.wait<=0){ const t=this.next,g=P[t*5],d=this.dirOf(t); for(const o of P){o.cel=0;o.sad=0;o.m.open=0;o.m.mood=.35;} this.live=true; this.shot=24; this.pos=t; b.scored=null; g.x=-d*13.2; g.z=1.6; g.vx=g.vz=0; g.busy=0; g.air=false; g.y=0; this.give(g); this.gecis=null; for(let k=0;k<2;k++) if(k!==t&&this.ins[k]) this.pickUser(k); this.shootT=null; } } }
    if(this.gecis){ this.gecis.T-=dt; if(this.gecis.T<=0||this.sh) this.gecis=null; } this.perdeCd=Math.max(0,(this.perdeCd||0)-dt);
    if(this.pend){ this.pend.t-=dt; if(this.pend.t<=0){ if(this.own===this.pend.q||this.pend.force) this.release(); this.pend=null; } }
    // kullanıcı
    const play=!this.over&&this.live;
    for(let t=0;t<2;t++){ if(!this.ins[t]) continue; const u=this.U[t],n=I[t],atk=this.own&&this.own.t===t; if(!u||!n) continue;
      if(play&&!this.demo){ if(n.pass){ if(this.own===u) this.doPass(u,n.x,n.y,n.to||this.hd[t]); else if(!atk) this.pickNext(t); } if(n.shoot!=null&&this.own===u) this.doShot(u,n.shoot); if(n.steal&&!atk) this.doSteal(u); if(n.block&&!atk) this.jump(u); }
      const v=play&&this.own===u&&!u.fly&&!(this.pend&&this.pend.q===u); u.hz=(u.hz||0)-dt; if(!v) this.hd[t]=null; else if(n.sx||n.sy) this.hd[t]=this.pasHedef(u,n.sx,n.sy,true); else if(!this.hd[t]||u.hz<=0){ u.hz=.15; this.hd[t]=this.pasHedef(u,n.x,n.y); } }
    for(const q of P){ q.think-=dt; q.busy=Math.max(0,q.busy-dt); q.stun=Math.max(0,q.stun-dt); q.cel=Math.max(0,(q.cel||0)-dt); q.sad=Math.max(0,(q.sad||0)-dt); if(q.jd!=null){ q.jd-=dt; if(q.jd<=0){ q.jd=null; this.jump(q); } }
      let wx=0,wz=0,sp=q.r.sp*yor(q); const U_=this.isU(q); if(U_&&I[q.t]&&play&&!(b.on&&this.pass&&this.pass.to===q)){ wx=I[q.t].x;wz=I[q.t].y; } else if(play) { this.ai(q,dt); const ks=1-Math.exp(-dt*12); if(q.stx==null||Math.hypot(q.tx-q.stx,q.tz-q.stz)>6){ q.stx=q.tx; q.stz=q.tz; } q.stx+=(q.tx-q.stx)*ks; q.stz+=(q.tz-q.stz)*ks; const dx=q.stx-q.x,dz=q.stz-q.z,l=Math.hypot(dx,dz),k=Math.min(1,Math.max(0,l-.12)/.6)*(q.urg||.85); if(l>.2){wx=dx/l*k;wz=dz/l*k;} }
      if(q.dash>0){ q.dash-=dt; const o=q.dashTo; if(!play||!o||this.own!==o){ q.dash=0; } else { const dx=o.x-q.x,dz=o.z-q.z,l=Math.hypot(dx,dz)||1; wx=dx/l*1.55; wz=dz/l*1.55; if(l<1.5||q.dash<=0){ q.dash=0; q.busy=Math.max(q.busy,.24); if(o.busy<=0&&l<2.1) this.calDene(q,o); } } }
      else if(q.busy>0&&!q.air||q.stun>0||q.cel>0||q.sad>0||q.fly){ wx=wz=0; } if(this.own===q) sp*=.9; if(!q.air){ const ax=wx*sp-q.vx,az=wz*sp-q.vz,dl=Math.hypot(ax,az); if(dl>1e-4){ const A=(q.dash>0?75:U_?34:22+6*Math.min(1.2,this.kg(q)))*((q.vx*ax+q.vz*az)<0?1.5:1)*dt, f_=Math.min(1,A/dl); q.vx+=ax*f_; q.vz+=az*f_; } } q.x+=q.vx*dt;q.z+=q.vz*dt;
      if(q.jumpAt!=null){ q.jumpAt-=dt; if(q.jumpAt<=0){ q.jumpAt=null; q.air=true; q.vy=3.0; } }
      if(q.fly){ const f=q.fly; f.t+=dt; const w=cl((f.t-.12)/f.T,0,1), s=w*w*(3-2*w); q.x=f.x0+(f.x1-f.x0)*s; q.z=f.z0+(f.z1-f.z0)*s; q.y=f.y1*Math.sin(Math.min(1,w)*Math.PI/2); if(w>=1&&!f.done){ f.done=true; const h=this.hoopOf(q.t); if(this.own===q){ b.on=true; b.scored=null; b.touch=0; this.own=null; this.shooter=q; this.sh={q,pts:2,blk:0,dunk:f.dunk}; const ok=R()<f.qual; if(f.dunk&&ok){ b.p.set(h.x,3.24,0); b.v.set(0,-4.5,0); this.io.sfx('smac',.95); this.shake=.25; } else { q.m.ball(b.p); lob(b.p,V(h.x+(ok?0:-h.dir*.24),3.05,ok?0:(R()-.5)*.4),3.62,b.v); } } }
        if(f.t>.12+f.T+(f.dunk?.24:.02)){ q.fly=null; q.air=true; q.vy=0; q.vx=q.vz=0; } }
      else if(q.air){ q.vy-=G*dt; q.y+=q.vy*dt; if(q.y<=0){ q.y=0; q.air=false; q.vy=0; } }
      q.x=cl(q.x,-14.2,14.2); q.z=cl(q.z,-7.3,7.3); if(q.blk>0) q.blk-=dt; }
    for(let i=0;i<10;i++) for(let j=i+1;j<10;j++){ const a=P[i],c=P[j]; let dx=c.x-a.x,dz=c.z-a.z,l=Math.hypot(dx,dz); if(l<.78&&l>.001&&!a.fly&&!c.fly){ const k=(.78-l)*.5/l; a.x-=dx*k;a.z-=dz*k;c.x+=dx*k;c.z+=dz*k; } }
    // top
    if(b.on){ if(this.pass){ const ps=this.pass; ps.t+=dt; b.step(dt); for(const e of P) if(e.t!==ps.from.t&&!e.tried&&ps.t>.08&&Math.hypot(e.x-b.p.x,e.z-b.p.z)<(this.isU(e)?.82:.7)&&b.p.y<2.3){ e.tried=1; const k=this.kg(e); if(R()<(this.isU(e)?.62:(ps.lob?.08:.2)*k)*e.r.cal){ this.io.say('PAS ARASI!'); this.sun('pasarasi',2,.15); this.give(e); this.io.olay&&this.io.olay('calma',e.t); break; } }
        if(this.pass&&(ps.t>ps.T*.75&&Math.hypot(ps.to.x-b.p.x,ps.to.z-b.p.z)<.75||ps.t>ps.T+.35)){ if(D2(ps.to,b.p)<1.7){ this.io.sfx('yakala',.6); this.give(ps.to); } else this.pass=null; } if(!this.pass) for(const e of P) e.tried=0; }
      else { b.step(dt); this.dead=(this.dead||0)+dt; if(this.live&&(b.v.lengthSq()<.05&&b.p.y>1||this.dead>6)){ if(b.p.y>1&&this.dead<6){ b.v.set((b.p.x>0?-1:1)*1.4,1.2,(R()-.5)*2); } else { this.dead=0; let c=null,cd=1e9; for(const e of P){const d=D2(e,b.p); if(d<cd){cd=d;c=e;}} this.sh=null;this.shootT=null; this.give(c); return; } }
        if(this.sh){ for(const e of P) if(this.sh&&e.t!==this.sh.q.t&&e.blk>0&&b.v.y>0&&!this.sh.dunk){ const reach=e.y+2.32*e.m.scale; if(Math.hypot(e.x-b.p.x,e.z-b.p.z)<.62&&b.p.y<reach&&b.p.y>1.6){ b.v.set((e.x-this.sh.q.x)*3+R()-.5,1.5,(R()-.5)*5); this.io.say('BLOK!'); this.sun('blok',2,.15); this.io.sfx('board',.7); this.sh=null; this.shootT=null; this.arena.cheer(.6); } }
          if(b.scored&&this.sh) this.scoreIt(this.sh.q.t,this.sh.pts,this.sh.q,this.sh.dunk); }
        if(this.live&&!b.scored&&(b.touch>0||b.rim||!this.sh)&&(b.p.y<3||b.v.y<0)){ let got=null,gd=1; for(const e of P){ if(e.busy>.15||e.fly) continue; const d=Math.hypot(e.x-b.p.x,e.z-b.p.z); if(d<.85&&b.p.y>2.2&&b.p.y<3.0&&b.v.y<0&&!e.air&&R()<.12) { e.air=true;e.vy=2.6;e.m.play('blok'); } if(d<.82&&b.p.y<e.y+2.2*e.m.scale&&d<gd){gd=d;got=e;} } if(got){ this.reb=this.sh!=null; this.shootT=null; this.sh=null; got.m.act=null; this.give(got); } }
        if(this.live&&this.sh&&b.rim&&!b.kc&&b.v.y<0&&b.p.y<2.7){ b.kc=1; this.io.sfx('kacti',.28); this.sun('kacan',0,.3); } if(this.live&&this.sh&&b.touch>2) this.sh=null;
        if(this.live&&(Math.abs(b.p.x)>15.5||Math.abs(b.p.z)>8.8)){ this.live=false; this.wait=.7; this.next=1-(this.last?this.last.t:0); this.io.say('TOP DIŞARIDA'); this.sun('dis',1); this.io.sfx('duduk',.3); this.sh=null; this.shootT=null; } } }
    if(this.own&&this.own.busy<=0&&!this.own.fly&&this.shootT===this.own) this.shootT=null;
    for(const q of P){ const m=q.m; // yön
      let f=q.yaw; const sp=Math.hypot(q.vx,q.vz), h=this.hoopOf(q.t); const defend=this.pos!==q.t&&this.live, tb=Math.atan2(b.p.x-q.x,b.p.z-q.z);
      if(q.fly||q.busy>0&&q.face!=null&&q===((this.pend&&this.pend.q)||this.shootT||q)&&!q.blk) f=q.face; else if(defend&&this.own&&D2(q,this.own)<4.5) f=Math.atan2(this.own.x-q.x,this.own.z-q.z); else if(sp>(q.fv?.8:1.5)){ q.fv=1; f=Math.atan2(q.vx,q.vz); } else { q.fv=0; f=q===this.own?Math.atan2(h.x-q.x,h.z-q.z):tb; } if(q.busy<=0&&!q.fly) q.face=null;
      let da=((f-q.yaw+Math.PI*3)%(Math.PI*2))-Math.PI; q.yaw+=da*(1-Math.exp(-dt*(q.fly?18:sp>4?11:17))); m.group.position.set(q.x,q.y,q.z); m.group.rotation.y=q.yaw;
      m.stance=this.pass&&this.pass.to===q?'tut':q.cel>0?'sevin':q.sad>0?'uzul':this.own===q?'hazir':defend&&this.own&&D2(q,this.own)<3.2?'savun':this.live?'hazir':'dur'; m.look=q===this.own?null:b.p; m.dr=this.own===q&&!m.act&&q.busy<=0?1:0; const c=Math.cos(q.yaw),s=Math.sin(q.yaw); m.update(dt,(q.air||q.fly)?0:q.vx*c-q.vz*s,(q.air||q.fly)?0:q.vx*s+q.vz*c); }
    if(this.own&&!b.on){ const y=b.p.y; this.own.m.ball(b.p); if(this.own.m.dr&&this.bv<0&&b.p.y>y&&y<.3) this.io.sfx('bounce',.3); this.bv=b.p.y-y; b.m.rotation.x+=dt*4; }
    this.son(dt); }
  // işaretler, gösterge, ses, kamera (online misafirde de çalışır)
  son(dt){ const b=this.ball; this.T_=(this.T_||0)+dt; this.ok.visible=false;
    for(let t=0;t<2;t++){ const u=this.U[t],g=this.ins[t]&&!this.demo&&(this.cift||t===this.ben), R1=this.rg[t],R2=this.prg[t]; R1.visible=g&&!this.over; R2.visible=false; if(!g||!u) continue; R1.position.set(u.x,.014,u.z);
      const h=this.hd[t]||(this.pass&&this.pass.from&&this.pass.from.t===t?this.pass.to:null); if(h){ R2.visible=true; R2.position.set(h.x,.015,h.z); R2.scale.setScalar(1+.08*Math.sin(this.T_*9)); if(!this.cift){ this.ok.visible=true; this.ok.position.set(h.x,2.62*h.m.scale+h.y+.07*Math.sin(this.T_*7),h.z); this.ok.quaternion.copy(this.cam.quaternion); } }
      this.io.hedef(h?h.o.no:'',t); this.io.mode(this.kip(t),t); }
    this.sesler(dt); this.arena.update(dt,this.T_); this.sb(); { const G_=this.golge; G_.start(); G_.add(14.6,0,3.2,1.9); G_.add(-14.6,0,3.2,1.9); G_.end(); } this.camera(dt); }
  kip(t){ return this.kipU?this.kipU[t]:this.own?this.own.t===t?'atk':'def':this.ball.on&&this.pass&&this.pass.from.t===t?'atk':'def'; }
  // ---- online: kurucu özet yollar, misafir izler ----
  ozet(){ const b=this.ball,f=v=>Math.round(v*100),ix=q=>q?this.P.indexOf(q):-1; return [f(b.p.x),f(b.p.y),f(b.p.z),f(b.v.x),f(b.v.y),f(b.v.z),b.on?1:0,ix(this.own),this.score[0],this.score[1],Math.max(0,Math.ceil(this.clock)),this.per,Math.max(0,Math.ceil(this.shot)),ix(this.U[0]),ix(this.U[1]),ix(this.hd[1]||(this.pass&&this.pass.from.t===1?this.pass.to:null)),this.pos,(this.live?1:0)|(this.over?2:0)|(this.kip(0)==='atk'?4:0)|(this.kip(1)==='atk'?8:0),
    this.P.map(q=>[f(q.x),f(q.z),f(q.y),f(q.yaw),f(q.vx),f(q.vz),Math.max(0,DUR.indexOf(q.m.stance)),q.ac*8+q.ai,(q.m.dr?1:0)|(q.m.open?2:0)|(q.m.mood>.5?4:q.m.mood<0?8:0)|(q.fly||q.air?16:0),Math.round(q.o.en)])]; }
  al(s){ this.sn=s; this.sa=0; }
  uzak(dt){ const s=this.sn,b=this.ball,P=this.P; if(!s) return; this.sa=Math.min(.3,this.sa+dt); const a=this.sa,k=1-Math.exp(-dt*15),g=i=>s[i]/100;
    this.score=[s[8],s[9]]; this.clock=s[10]; this.per=s[11]; this.shot=s[12]; this.pos=s[16]; this.live=!!(s[17]&1); this.over=!!(s[17]&2); this.kipU=[s[17]&4?'atk':'def',s[17]&8?'atk':'def']; this.own=s[7]>=0?P[s[7]]:null; this.U=[P[s[13]]||P[0],P[s[14]]||P[5]]; this.hd=[null,P[s[15]]||null]; this.pass=null;
    P.forEach((q,n)=>{ const e=s[18][n],m=q.m,X=e[0]/100+e[4]/100*a,Z=e[1]/100+e[5]/100*a,far=Math.hypot(X-q.x,Z-q.z)>2.5; q.x+=(X-q.x)*(far?1:k); q.z+=(Z-q.z)*(far?1:k); q.y+=(e[2]/100-q.y)*Math.min(1,k*1.6); q.vx=e[4]/100; q.vz=e[5]/100; q.air=!!(e[8]&16); q.fly=null; q.o.en=e[9]; let da=((e[3]/100-q.yaw+Math.PI*5)%(Math.PI*2))-Math.PI; q.yaw+=da*k;
      m.stance=DUR[e[6]]||'dur'; if(q.gac!==e[7]){ if(q.gac!=null&&ACT[e[7]%8]) m.play(ACT[e[7]%8]); q.gac=e[7]; } m.open=e[8]&2?1:0; m.mood=e[8]&4?1:e[8]&8?-.7:.35; m.look=q===this.own?null:b.p; m.dr=e[8]&1&&!m.act?1:0; m.group.position.set(q.x,q.y,q.z); m.group.rotation.y=q.yaw; const c=Math.cos(q.yaw),z=Math.sin(q.yaw); m.update(dt,q.air?0:q.vx*c-q.vz*z,q.air?0:q.vx*z+q.vz*c); });
    b.on=!!s[6]; if(this.own&&!b.on) this.own.m.ball(b.p); else { const X=g(0)+g(3)*a,Y=Math.max(BR,g(1)+g(4)*a-.5*G*a*a),Z=g(2)+g(5)*a,K=Math.hypot(X-b.p.x,Z-b.p.z)>3?1:1-Math.exp(-dt*26); b.p.x+=(X-b.p.x)*K; b.p.y+=(Y-b.p.y)*K; b.p.z+=(Z-b.p.z)*K; } b.m.rotation.x+=dt*4; this.son(dt); }
  pickNext(t){ const L=this.P.filter(q=>q.t===t&&q!==this.U[t]).sort((a,c)=>D2(a,this.ball.p)-D2(c,this.ball.p)); this.U[t]=L[0]; }
  ai(q,dt){ const b=this.ball,h=this.hoopOf(q.t),d=this.dirOf(q.t),k=this.kg(q); q.urg=.85;
    if(b.on&&this.pass){ const ps=this.pass; if(ps.to===q){ q.tx=ps.tx;q.tz=ps.tz;q.urg=1; return; }
      // pası alacak oyuncuyu tutan savunmacı topun gideceği yere atılır
      if(ps.from.t!==q.t&&this.P[(1-q.t)*5+q.i]===ps.to&&ps.t<ps.T*.8&&D2(q,{x:ps.tx,z:ps.tz})<1.6+.8*k){ q.tx=(ps.tx+ps.from.x*.25)/1.25; q.tz=(ps.tz+ps.from.z*.25)/1.25; q.urg=.9+.1*k; return; } }
    else if(b.on&&this.live){ // ribaund
      const ld=this.P.filter(o=>o.t===q.t).sort((a,c)=>D2(a,b.p)-D2(c,b.p)).indexOf(q); const H=this.sh?this.hoopOf(this.sh.q.t):null; if(ld<(k>=1?3:2)||!H){ const T=H&&!b.rim&&!b.touch?null:Math.max(0,(b.v.y+Math.sqrt(Math.max(0,b.v.y*b.v.y+2*G*Math.max(0,b.p.y-1))))/G); if(T==null){ q.tx=H.x-H.dir*(1.2+q.i*.25); q.tz=(q.i%2?-1:1)*(.7+q.i*.2); } else { q.tx=b.p.x+b.v.x*T*.9; q.tz=b.p.z+b.v.z*T*.9; } q.urg=.95+.12*k; return; } }
    if(this.pos===q.t){ // hücum
      if(this.own===q){ const dist=D2(q,h),op=this.open(q); q.hold+=dt; if(q.busy>0) return; if(q.think<=0){ q.think=.1+R()*.2; const inH=(h.x-q.x)*d<10; if(inH){ const three=this.is3(q); if(dist<3.1&&op>.45||(dist<6.4&&op>1.15&&R()<.5)||(three&&dist<8&&op>1.3&&R()<q.r.th*1.2)||(this.shot<5&&dist<8.5)||this.shot<1.5){ this.doShot(q,.7); return; } const cp=this.cpu(q.t),sv=this.sev|0; if(cp&&sv>=1&&op<1.1&&dist>2.8&&R()<.22+.1*sv){ this.doPass(q,0,0); return; }
          if(q.hold>(cp&&sv>=3?.5:.9)&&!q.drv&&R()<(cp?[.3,.42,.48,.58][sv]:.42)||q.drv&&op<.85&&dist>3.4&&R()<.35){ this.doPass(q,0,0); return; } if(R()<.68){ q.drv=1; q.tx=h.x-d*1.7; q.tz=(R()-.5)*3; } else { q.drv=0; q.tx=h.x-d*(6+R()*3); q.tz=q.z+(R()-.5)*5; } } else q.drv=0; }
        if(q.pk&&q.pk.T>0){ q.pk.T-=dt; q.drv=1; q.tx=h.x-d*2.2; q.tz=q.pk.tz; q.urg=1.12; return; }
        if(this.gecis&&this.gecis.t===q.t&&this.cpu(q.t)&&(this.sev|0)>=2&&(h.x-q.x)*d>7){ q.tx=h.x-d*4; q.tz=q.z*.5; q.urg=1.12; if(R()<dt*2.5){ const o=this.pasHedef(q,d,0); if(o&&(o.x-q.x)*d>2.5&&this.open(o)>1.4){ this.doPass(q,0,0,o); return; } } return; }
        if((h.x-q.x)*d>10&&!q.drv){ q.tx=h.x-d*8; q.tz=q.z*.6; } if(q.drv){ q.urg=1.08; // savunmacıyı dolan
          for(const e of this.P) if(e.t!==q.t&&D2(e,q)<1.3&&(e.x-q.x)*d>0){ q.tz=q.z+(q.z>e.z?1.5:-1.5); } } }
      else { const cp=this.cpu(q.t),sv=this.sev|0,o=this.own;
        if(cp&&sv>=2&&this.gecis&&this.gecis.t===q.t&&o&&o!==q){ const L=[[5,0],[2.2,-5],[2.2,5],[4.5,-2.2],[3.4,2.2]][q.i]; q.tx=h.x-d*L[0]; q.tz=L[1]; q.urg=1.12; return; }
        if(cp&&sv>=1&&o&&o!==q&&q.i===(o.i===4?3:4)&&(h.x-o.x)*d<9&&this.perdeCd<=0){ const df=this.P[(1-q.t)*5+o.i]; if(D2(df,o)<2.6){ const nx=o.x-df.x,nz=o.z-df.z,l=Math.hypot(nx,nz)||1, sd=((q.x-df.x)*-nz+(q.z-df.z)*nx)>0?1:-1, px=df.x-nz/l*.72*sd, pz=df.z+nx/l*.72*sd; q.tx=px; q.tz=pz; q.urg=1.05;
            if(Math.hypot(q.x-px,q.z-pz)<.5){ q.perde=(q.perde||0)+dt; q.urg=0; if(q.perde>.3&&!o.pk) o.pk={T:1.1,tz:Math.max(-6,Math.min(6,o.z+(o.z>=q.z?1:-1)*2.4))}; if(q.perde>1.4){ q.perde=0; this.perdeCd=4.5; q.cut=1.4; q.think=1.6; } } else q.perde=0; return; } }
        q.perde=0;
        if(q.think<=0){ q.think=(.8+R()*1.2)/(.6+.4*k); q.cut=R()<.2+.15*k?1.3:0; q.alt=R()<.5; } q.cut=Math.max(0,q.cut-dt); const S=(q.alt?SPOT2:SPOT)[q.i]; q.tx=h.x-d*(q.cut>0?1.5:S[0]); q.tz=q.cut>0?-Math.sign(S[1])*1.2:S[1]*(q.t?-1:1); if(this.own&&Math.hypot(q.tx-this.own.x,q.tz-this.own.z)<2.4) q.tz=q.tz>0?q.tz-4:q.tz+4; q.urg=q.cut>0||Math.abs(q.tx-q.x)>6?1:.7; } }
    else { // savunma: adam adama
      const H=this.hoopOf(1-q.t), base=(1-q.t)*5; let man=this.P[base+q.i]; const c=this.own; if(this.isU(q)) return; 
      // topu sürenin adamı kullanıcıysa ve uzaktaysa en yakın takım arkadaşı topa çıkar
      if(c&&man!==c){ const g=this.P[q.t*5+c.i]; if(this.isU(g)&&D2(g,c)>2.4){ let y=null,yd=1e9; for(const e of this.P) if(e.t===q.t&&!this.isU(e)){ const dd=D2(e,c); if(dd<yd){yd=dd;y=e;} } if(y===q) man=c; } }

      // kullanıcının bıraktığı adamı en yakın kapatır
      const cp=this.cpu(q.t),sv=this.sev|0;
      if(cp&&sv>=3&&c&&man!==c&&(D2(c,H)>13||Math.abs(c.z)>5.2)){ let y=null,yd=1e9; for(const e of this.P) if(e.t===q.t&&e!==this.P[q.t*5+c.i]){ const dd=D2(e,c); if(dd<yd){yd=dd;y=e;} } if(y===q&&yd<6) man=c; }
      for(const e of this.P) if(e.t!==q.t&&e.perde>.2&&D2(e,q)<.85&&!(q.takT>0)){ q.stun=Math.max(q.stun,.32); q.takT=1.5; } q.takT=Math.max(0,(q.takT||0)-dt);
      const on=man===c, dx=H.x-man.x,dz=H.z-man.z,l=Math.hypot(dx,dz)||1, ger=cp?[.45,0,0,-.15][sv]:0, gap=on?(l>8.5&&!(cp&&sv>=3)?1.7:.95+ger*.6):Math.min(2.4,.85+l*.15)+ger, on_=.15+.2*k; q.tx=man.x+dx/l*gap+man.vx*on_; q.tz=man.z+dz/l*gap+man.vz*on_; if(!on&&c&&c.drv&&D2(c,H)<4.5&&q.i>=3){ q.tx=(c.x+H.x)/2;q.tz=(c.z+H.z)/2; } q.urg=on?.97+.08*k:.9+.06*k;
      if(!c||q.busy>0) return; const dc=D2(q,c);
      // topa atılma: topu süren yakındaysa kısa bir an doğrudan ona koşar
      if(q.lunge>0){ q.lunge-=dt; q.tx=c.x; q.tz=c.z; q.urg=1.1; if(dc<1.25){ q.lunge=0; this.doSteal(q); } return; }
      if(q.think<=0){ if(on){ q.think=(.5+R()*.7)/k; if(dc<1.5&&R()<.45) this.doSteal(q); else if(dc<2.6&&R()<.2) q.lunge=.35; }
        else { q.think=(.7+R()*.8)/k; if(dc<1.45&&R()<.3) this.doSteal(q); } } } }
  end(){ this.over=true; this.live=false; const w=this.score[0]>this.score[1]?0:1; this.kazanan=w; this.sun('bitis',4,.9); this.sun('t:kazan',1,.2,this.T[w].ad,null); for(const q of this.P){ if(q.t===w){q.cel=99;q.m.open=1;q.m.mood=1;} else {q.sad=99;q.m.mood=-.8;} q.vx=q.vz=0; } this.arena.cheer(1); this.bitSes(w); this.io.end(w,this.score); }
  bitSes(w){ setTimeout(()=>this.io.sfx(this.cift||w===this.ben?'galip':'maglup',.6),700); this.io.sfx('cheer',.6); }
  camera(dt){ const b=this.ball.p,k=1-Math.exp(-dt*2.6); const d=this.dirOf(this.pos), tx=cl(b.x*.86+d*1.6,-8.9,8.9), nz=Math.max(0,Math.abs(b.x)-6)/6; this.cx+=(tx-this.cx)*k; this.cz+=((b.z>0?Math.min(b.z,7)*.62:Math.max(b.z,-6)*.3)-this.cz)*k; this.zoom+=(cl(nz,0,1)-this.zoom)*k*.6; this.shake=Math.max(0,(this.shake||0)-dt); const s=this.shake*.35; const c=this.cam;
    c.position.set(this.cx*.93+(R()-.5)*s,5.9-this.zoom*.9+(R()-.5)*s,16.6-this.zoom*1.9+this.cz); c.lookAt(this.cx,1.05+this.zoom*.35,this.cz-.4); }
  menuCam(t){ const c=this.cam; const a=Math.sin(t*.12)*.35; c.position.set(Math.sin(a)*11,2.5,Math.cos(a)*11); c.lookAt(0,1.6,0); }
}
