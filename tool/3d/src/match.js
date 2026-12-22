import * as THREE from 'three';
import {Player,LOOKS} from './player.js'; import {buildArena} from './arena2.js'; import {Ball,lob,BR,G} from './ball.js'; import {Golge} from './kit.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), cl=(v,a,b)=>Math.max(a,Math.min(b,v)), R=Math.random, HX=12.425, D2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const TEAMS=[{ad:'POTADA',c1:'#0f938a',trim:'#ffffff',shoe:'#ff7a2f',pat:1},{ad:'KARTAL',c1:'#f0560f',trim:'#1b2333',shoe:'#1b2333',pat:3}];
const ROLE=[{n:'OG',h:.9,w:.97,sp:6.1,th:.46,df:.5},{n:'SG',h:.94,w:.98,sp:5.8,th:.48,df:.5},{n:'KF',h:.98,w:1,sp:5.5,th:.42,df:.55},{n:'UF',h:1.02,w:1.03,sp:5.2,th:.36,df:.6},{n:'P',h:1.06,w:1.07,sp:4.9,th:.28,df:.7}];
const NUM=[[7,11,23,34,55],[3,10,21,32,45]], LK=[[0,3,2,4,5],[1,6,7,5,3]];
// hücum yerleri: potadan uzaklık (hücum yönüne göre) ve yan
const SPOT=[[8.4,.2],[5.6,-5.6],[4.6,5.9],[1.9,-6.7],[2.6,3.0]], SPOT2=[[8,-2.6],[6.4,4.9],[1.6,6.6],[4.8,-3.2],[1.7,-2.4]];
export class Match{
  constructor(renderer,io){ this.io=io; this.scene=new THREE.Scene(); this.arena=buildArena(this.scene); this.cam=new THREE.PerspectiveCamera(28.5,2,.3,400); this.cx=0;this.cz=0;this.zoom=0;
    this.hoops=[{x:-HX,y:3.05,z:0,dir:-1,swish:()=>this.arena.hoops[0].net.swish()},{x:HX,y:3.05,z:0,dir:1,swish:()=>this.arena.hoops[1].net.swish()}];
    this.ball=new Ball(this.hoops,null,io.sfx); this.scene.add(this.ball.m); this.P=[];
    for(let t=0;t<2;t++) for(let i=0;i<5;i++){ const r=ROLE[i],T=TEAMS[t],m=new Player({...LOOKS[LK[t][i]],c1:T.c1,trim:T.trim,shoe:T.shoe,pat:T.pat,num:NUM[t][i],team:T.ad,h:r.h,w:r.w,lo:1,hafif:1}); this.scene.add(m.group);
      this.P.push({m,t,i,r,x:0,z:0,vx:0,vz:0,yaw:0,y:0,vy:0,air:false,tx:0,tz:0,think:R(),cut:0,busy:0,steal:0,stun:0,p:m.group.position,spot:i}); }
    const ring=(c,o)=>{ const g=new THREE.Mesh(new THREE.RingGeometry(.46,.58,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false})); g.rotation.x=-Math.PI/2; g.position.y=.012; g.renderOrder=2; this.scene.add(g); return g; };
    this.golge=new Golge(24); this.scene.add(this.golge.m); this.ball.m.castShadow=false; this.ring=ring('#ffe14a',.95); this.pring=ring('#38f0ff',1); { const g=new THREE.Shape(); g.moveTo(-.3,.3); g.lineTo(.3,.3); g.lineTo(0,-.12); const k=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true,toneMapped:false}), a=new THREE.Mesh(new THREE.ShapeGeometry(g),k('#0b2a3a')), b=new THREE.Mesh(a.geometry,k('#38f0ff')); a.scale.setScalar(1.35); a.position.y=-.03; a.renderOrder=8; b.renderOrder=9; this.ok=new THREE.Group(); this.ok.add(a,b); this.scene.add(this.ok); }
    this.reset(); }
  hafif(){}
  reset(){ this.score=[0,0]; this.per=1; this.clock=60; this.shot=24; this.over=false; this.streak=0; this.pos=R()<.5?0:1; this.start(0,true); this.sb(); }
  dirOf(t){ return t===0?1:-1; } hoopOf(t){ return this.hoops[t===0?1:0]; }
  start(t,tip){ this.pend=null;this.sh=null;this.shootT=null;this.pass=null; this.pos=t; this.shot=24; this.own=null; this.live=true; this.ball.on=false; this.wait=0; const d=this.dirOf(t); for(const q of this.P){ q.busy=0;q.air=false;q.y=0;q.stun=0;q.cel=q.sad=0;q.fly=null;q.jd=q.jumpAt=null;q.m.open=0;q.m.mood=.35; q.m.act=null; if(tip){ const s=q.t===t?1:-1; q.x=-d*s*[2.2,3,3,5,6][q.i]*(q.t===t?1:1); q.z=[0,-4,4,-2.4,2.4][q.i]; q.vx=q.vz=0; q.yaw=Math.PI/2*d*s; } }
    this.give(this.P[t*5]); if(tip) this.user=this.P[0]; }
  give(q){ this.dead=0; this.own=q; this.ball.on=false; this.pass=null; this.shooter=null; q.m.dr=1; q.m.drp=.0; q.think=.5+R()*.6; q.hold=0; if(q.t!==this.pos){ this.pos=q.t; this.shot=24; } else if(this.shot<14&&this.reb) this.shot=14; this.reb=false; if(q.t===0){ this.user=q; } else if(this.user.t===0&&this.last!==q) this.pickUser(); this.last=q; }
  pickUser(){ const b=this.ball.p; let best=null,bd=1e9; for(const q of this.P) if(q.t===0){ const d=D2(q,b); if(d<bd){bd=d;best=q;} } this.user=best; }
  open(q){ let d=9; for(const e of this.P) if(e.t!==q.t) d=Math.min(d,D2(q,e)); return d; }
  ekranda(o){ const v=this.pv||(this.pv=V(0,0,0)); v.set(o.x,1.1,o.z).project(this.cam); return v.z<1&&Math.abs(v.x)<.97&&Math.abs(v.y)<.97; }
  // araya giren var mı? (0: yol boş)
  yol(q,to){ const dx=to.x-q.x,dz=to.z-q.z,l2=dx*dx+dz*dz||1; let k=0; for(const e of this.P) if(e.t!==q.t){ const u=cl(((e.x-q.x)*dx+(e.z-q.z)*dz)/l2,0,1); if(u>.1&&u<.88&&Math.hypot(q.x+dx*u-e.x,q.z+dz*u-e.z)<.85) k=Math.max(k,u<.25?.6:1); } return k; }
  // ---- eylemler ----
  // pas verilecek arkadaş: yön (ix,iz) verilirse o yöndeki, verilmezse en boştaki. secim: elle seçiliyor
  pasHedef(q,ix,iz,secim){ let best=null,bs=-1e9; const h=this.hoopOf(q.t); for(const o of this.P) if(o.t===q.t&&o!==q){ const dx=o.x-q.x,dz=o.z-q.z,l=Math.hypot(dx,dz); if(l<1.2&&!secim||l>18) continue; let s=Math.min(this.open(o),3.5)*.7-D2(o,h)*.12-l*.06; if(ix||iz) s+=(dx*ix+dz*iz)/l*(secim?16:7); if(q.t===0){ if(o===this.hedef) s+=.9; if(!secim&&!this.ekranda(o)) s-=3; }
      for(const e of this.P) if(e.t!==q.t){ const u=cl(((e.x-q.x)*dx+(e.z-q.z)*dz)/(l*l),0,1); if(u>.12&&u<.9&&Math.hypot(q.x+dx*u-e.x,q.z+dz*u-e.z)<.7) s-=secim?.4:2.2; } if(s>bs){bs=s;best=o;} }
    return best; }
  doPass(q,ix,iz,to){ if(q!==this.own||q.busy>0||q.air) return; const best=to&&to!==q&&to.t===q.t?to:this.pasHedef(q,ix,iz); if(!best) return; q.busy=.42; q.m.dr=0; q.m.play('pas'); q.face=Math.atan2(best.x-q.x,best.z-q.z); this.pend={t:.13,q,to:best,k:'pas'}; }
  doShot(q,qual){ if(q!==this.own||q.busy>0||q.air) return; const h=this.hoopOf(q.t), d=D2(q,h), side=(h.x-q.x)*h.dir; q.face=Math.atan2(h.x-q.x,h.z-q.z); q.m.dr=0;
    const op=this.open(q);
    if(d<3.3&&side>-.3){ const dunk=(q.r.h>.95||R()<.3)&&(d<2.9)&&op>.55&&Math.abs(q.z)<2.6; q.busy=1.1; q.m.play(dunk?'smac':'turnike'); q.fly={t:0,T:.44,x0:q.x,z0:q.z,dunk,qual:cl(.62+(op-.6)*.35+qual*.1,.3,.95)}; const a=Math.atan2(q.z-h.z,q.x-h.x), rr=dunk?.5:.85; q.fly.x1=h.x+Math.cos(a)*rr; q.fly.z1=h.z+Math.sin(a)*rr+(dunk?.14*(q.t?-1:1):0); if((q.fly.x1-h.x)*h.dir>.1) q.fly.x1=h.x+h.dir*.1; q.fly.y1=dunk?3.84-2.22*q.m.scale-.42:.62; this.shootT=q; this.defJump(q,.18); return; }
    q.busy=1.05; q.m.play('sut'); const three=this.is3(q); const base=q.t===0?1:.0; let pr;
    if(q.t===0){ pr=qual>.99?.93:qual>.6?.62:qual>.25?.3:.07; pr-=Math.max(0,d-7.4)*.09; pr*=cl(.5+(op-.5)*.42,.45,1); }
    else pr=(three?q.r.th:.56)*cl(.55+(op-.6)*.35,.5,1.08); this.pend={t:.5,q,k:'sut',pr,d}; q.jumpAt=.25; this.shootT=q; this.defJump(q,.36); }
  is3(q){ const h=this.hoopOf(q.t); return Math.hypot(q.x-h.x,q.z)>6.75||Math.abs(q.z)>6.6; }
  defJump(q,dl){ for(const e of this.P) if(e.t!==q.t&&e!==(this.user.t===0&&e.t===0?this.user:null)&&D2(e,q)<1.9&&R()<e.r.df) e.jd=dl*(.7+R()*.6); }
  jump(e,vy=3.3){ if(e.air||e.busy>0) return; e.air=true; e.vy=vy; e.m.play('blok'); e.blk=.5; e.busy=.55; }
  doSteal(e){ if(e.busy>0||e.air) return; e.busy=.4; e.reach=.25; const o=this.own; if(!o||o.t===e.t||o.busy>0) return; const d=D2(e,o); if(d<1.45){ const f=R(); if(f<(e===this.user?.34:.12)){ this.io.say('TOP ÇALMA!'); this.io.sun(e.t===0?'calma':'rcalma',2); this.io.sfx('yakala',.8); this.io.sfx(e.t===0?'cheer':'kacti',.4); o.stun=.5; this.give(e); } else o.think=Math.min(o.think,.1); } }
  release(){ const b=this.ball,o=this.pend,q=o.q; q.m.ball(b.p); b.on=true; b.scored=null; b.touch=0; b.rim=0; b.kc=0; this.own=null; if(o.k!=='pas') this.io.sfx('throw',.55);
    if(o.k==='pas'){ const to=o.to,l=D2(q,to),kap=this.yol(q,to),lob_=kap>0&&l>3; let T=l/(lob_?9.4:14.5)+(lob_?.22:.06); const kx=cl(to.vx*T*.75,-2,2),kz=cl(to.vz*T*.75,-2,2), tx=cl(to.x+kx,-13.8,13.8),tz=cl(to.z+kz,-7.1,7.1),ty=lob_?1.75:1.3; // yol kapalıysa savunmanın üstünden aşırtma pas
      b.v.set((tx-b.p.x)/T,(ty-b.p.y)/T+.5*G*T,(tz-b.p.z)/T); this.pass={to,t:0,T,from:q,tx,tz,lob:lob_}; for(const e of this.P) e.tried=0; to.m.look=b.p; if(q.t===0) this.user=to; this.io.sfx('pas',.6); }
    else { const h=this.hoopOf(q.t),in_=R()<o.pr; const a=R()*6.28, e=in_?R()*.05:.2+R()*.17, tg=V(h.x+Math.cos(a)*e-(in_?h.dir*.02:0),3.05,Math.sin(a)*e); lob(b.p,tg,Math.max(4.1,3.35+o.d*.24),b.v); this.sh={q,pts:o.pts||(this.is3(q)?3:2),blk:0}; this.shooter=q; if(q.t===0) this.watch=1; } }
  scoreIt(t,pts,q,dunk){ this.score[t]+=pts; this.live=false; this.wait=2.1; this.next=1-t; this.io.sfx('swish',.8); this.arena.cheer(1); setTimeout(()=>{ if(t===0){ this.io.sfx('seri'+Math.min(5,Math.max(1,this.streak)+(dunk||pts===3?1:0)),.95); } else this.io.sfx('kacti',.5); },110); if(t===0){ this.streak++; } else this.streak=0;
    const n=this.streak; this.io.sun(t?(pts===3?'ruc':'rbasket'):dunk?'smac':n>=5?'seri5':n===4?'seri4':n===3?'seri3':pts===3?'uc':'basket',t?1:2,.35); this.io.say(dunk?'SMAÇ!':n>=5?'EFSANE!':n===4?'HARİKA!':n===3?'GÜZEL!':pts===3?'ÜÇLÜK!':'BASKET!',t===0?'+'+pts:TEAMS[1].ad+' +'+pts,t); q.m.open=1; q.m.mood=1; for(const o of this.P){ if(o.t===t&&(o===q||R()<.5)) o.cel=1.7; else if(o.t!==t){ o.m.mood=-.7; o.sad=R()<.5?1.4:0; } } this.sb(); this.shootT=null; this.sh=null; }
  sb(){ const c=Math.max(0,Math.ceil(this.clock)), s=Math.floor(c/60)+':'+String(c%60).padStart(2,'0'), k=[...this.score,s,this.per,Math.ceil(this.shot)].join(); if(k===this.sk) return; this.sk=k; this.arena.setScore(this.score[0],this.score[1],s,this.per>4?'UZATMA':this.per,Math.ceil(this.shot)); this.io.hud(this.score,s,this.per,Math.ceil(this.shot)); }
  // ayak sesi ve tribün temposu
  sesler(dt){ this.az=Math.max(0,(this.az||0)-dt); const pl=this.live&&!this.over; for(const q of this.P){ const v=Math.hypot(q.vx,q.vz), uz=Math.max(0,1-Math.abs(q.x-this.cx)/11)*(q===this.own||q===this.user?1:.5); if(q.air||q.fly){ q.hv=1; continue; } if(q.hv){ q.hv=0; if(uz>.1) this.io.sfx('ayak',.4*uz); }
      q.yl=(q.yl||0)+v*dt; if(q.yl>1.25){ q.yl=0; if(v>2.2&&uz>.25&&this.az<=0){ this.az=.11; this.io.sfx('ayak',(q===this.user||q===this.own?.24:.13)*uz); } }
}
    if(pl){ this.tz=(this.tz==null?9:this.tz)-dt; if(this.tz<=0){ this.tz=17+R()*14; this.io.sfx('tempo',.42); } } }
  // ---- kare ----
  update(dt,inp){ const b=this.ball,P=this.P;
    if(!this.over){ if(this.live&&!this.over){ this.clock-=dt; if(this.clock<=10&&this.clock+dt>10&&this.per>=4) this.io.sun('son10',3); if(!b.on||this.pass) this.shot-=dt; if(this.shot<=0&&this.own){ this.io.say('HÜCUM SÜRESİ',''); this.io.sun('sure',2); this.io.sfx('buzzer',.3); this.wait=1; this.live=false; this.next=1-this.pos; this.own.m.dr=0; }
        if(this.clock<=0&&(this.clock<-4||!(b.on&&!this.pass)&&!(this.shootT))){ this.clock=0; this.io.sfx('buzzer',.35); if(this.per>=4&&this.score[0]!==this.score[1]){ this.end(); } else { this.per++; this.clock=this.per>4?40:60; this.io.say(this.per>4?'UZATMA':this.per+'. ÇEYREK'); this.io.sun(this.per>4?'uzatma':'c'+this.per,3); this.start(this.per%2?0:1,true); setTimeout(()=>this.io.sfx('duduk',.4),900); } } }
      else if(!this.live){ this.wait-=dt; if(this.wait<=0){ const t=this.next,g=P[t*5],d=this.dirOf(t); for(const o of P){o.cel=0;o.sad=0;o.m.open=0;o.m.mood=.35;} this.live=true; this.shot=24; this.pos=t; b.scored=null; g.x=-d*13.2; g.z=1.6; g.vx=g.vz=0; g.busy=0; g.air=false; g.y=0; this.give(g); if(t===1) this.pickUser(); this.shootT=null; } } }
    if(this.pend){ this.pend.t-=dt; if(this.pend.t<=0){ if(this.own===this.pend.q||this.pend.force) this.release(); this.pend=null; } }
    // kullanıcı
    const u=this.user, atk=this.own&&this.own.t===0, play=!this.over&&this.live; 
    if(play&&!this.demo){ if(inp.pass){ if(this.own===u) this.doPass(u,inp.x,inp.y,inp.to||this.hedef); else if(!atk) this.pickNext(); } if(inp.shoot!=null&&this.own===u) this.doShot(u,inp.shoot); if(inp.steal&&!atk) this.doSteal(u); if(inp.block&&!atk) this.jump(u); }
    { const v=play&&this.own===u&&u.t===0&&!u.fly&&!(this.pend&&this.pend.q===u); this.hz=(this.hz||0)-dt; if(!v) this.hedef=null; else if(inp.sx||inp.sy) this.hedef=this.pasHedef(u,inp.sx,inp.sy,true); else if(!this.hedef||this.hz<=0){ this.hz=.15; this.hedef=this.pasHedef(u,inp.x,inp.y); } }
    for(const q of P){ q.think-=dt; q.busy=Math.max(0,q.busy-dt); q.stun=Math.max(0,q.stun-dt); q.cel=Math.max(0,(q.cel||0)-dt); q.sad=Math.max(0,(q.sad||0)-dt); if(q.jd!=null){ q.jd-=dt; if(q.jd<=0){ q.jd=null; this.jump(q); } }
      let wx=0,wz=0,sp=q.r.sp; if(q===u&&play&&!this.demo&&!(b.on&&this.pass&&this.pass.to===q)){ wx=inp.x;wz=inp.y; } else if(play) { this.ai(q,dt); const dx=q.tx-q.x,dz=q.tz-q.z,l=Math.hypot(dx,dz),k=Math.min(1,l/.9)*(q.urg||.85); if(l>.12){wx=dx/l*k;wz=dz/l*k;} }
      if(q.busy>0&&!q.air||q.stun>0||q.cel>0||q.sad>0||q.fly){ wx=wz=0; } if(this.own===q) sp*=.9; const acc=q.air?0:1-Math.exp(-dt*7.5); q.vx+=(wx*sp-q.vx)*acc; q.vz+=(wz*sp-q.vz)*acc; q.x+=q.vx*dt;q.z+=q.vz*dt;
      if(q.jumpAt!=null){ q.jumpAt-=dt; if(q.jumpAt<=0){ q.jumpAt=null; q.air=true; q.vy=3.0; } }
      if(q.fly){ const f=q.fly; f.t+=dt; const w=cl((f.t-.12)/f.T,0,1), s=w*w*(3-2*w); q.x=f.x0+(f.x1-f.x0)*s; q.z=f.z0+(f.z1-f.z0)*s; q.y=f.y1*Math.sin(Math.min(1,w)*Math.PI/2); if(w>=1&&!f.done){ f.done=true; const h=this.hoopOf(q.t); if(this.own===q){ b.on=true; b.scored=null; b.touch=0; this.own=null; this.shooter=q; this.sh={q,pts:2,blk:0,dunk:f.dunk}; const ok=R()<f.qual; if(f.dunk&&ok){ b.p.set(h.x,3.24,0); b.v.set(0,-4.5,0); this.io.sfx('smac',.95); this.shake=.25; } else { q.m.ball(b.p); lob(b.p,V(h.x+(ok?0:-h.dir*.24),3.05,ok?0:(R()-.5)*.4),3.62,b.v); } } }
        if(f.t>.12+f.T+(f.dunk?.24:.02)){ q.fly=null; q.air=true; q.vy=0; q.vx=q.vz=0; } }
      else if(q.air){ q.vy-=G*dt; q.y+=q.vy*dt; if(q.y<=0){ q.y=0; q.air=false; q.vy=0; } }
      q.x=cl(q.x,-14.2,14.2); q.z=cl(q.z,-7.3,7.3); if(q.blk>0) q.blk-=dt; }
    for(let i=0;i<10;i++) for(let j=i+1;j<10;j++){ const a=P[i],c=P[j]; let dx=c.x-a.x,dz=c.z-a.z,l=Math.hypot(dx,dz); if(l<.78&&l>.001&&!a.fly&&!c.fly){ const k=(.78-l)*.5/l; a.x-=dx*k;a.z-=dz*k;c.x+=dx*k;c.z+=dz*k; } }
    // top
    if(b.on){ if(this.pass){ const ps=this.pass; ps.t+=dt; b.step(dt); for(const e of P) if(e.t!==ps.from.t&&!e.tried&&ps.t>.08&&Math.hypot(e.x-b.p.x,e.z-b.p.z)<.62&&b.p.y<2.3){ e.tried=1; if(R()<(e===u?.55:ps.lob?.06:.16)){ this.io.say('PAS ARASI!'); this.io.sun(e.t===0?'calma':'rcalma',2); this.give(e); break; } }
        if(this.pass&&(ps.t>ps.T*.75&&Math.hypot(ps.to.x-b.p.x,ps.to.z-b.p.z)<.75||ps.t>ps.T+.35)){ if(D2(ps.to,b.p)<1.7){ this.io.sfx('yakala',.6); this.give(ps.to); } else this.pass=null; } if(!this.pass) for(const e of P) e.tried=0; }
      else { b.step(dt); this.dead=(this.dead||0)+dt; if(this.live&&(b.v.lengthSq()<.05&&b.p.y>1||this.dead>6)){ if(b.p.y>1&&this.dead<6){ b.v.set((b.p.x>0?-1:1)*1.4,1.2,(R()-.5)*2); } else { this.dead=0; let c=null,cd=1e9; for(const e of P){const d=D2(e,b.p); if(d<cd){cd=d;c=e;}} this.sh=null;this.shootT=null; this.give(c); return; } }
        if(this.sh){ for(const e of P) if(this.sh&&e.t!==this.sh.q.t&&e.blk>0&&b.v.y>0&&!this.sh.dunk){ const reach=e.y+2.32*e.m.scale; if(Math.hypot(e.x-b.p.x,e.z-b.p.z)<.62&&b.p.y<reach&&b.p.y>1.6){ b.v.set((e.x-this.sh.q.x)*3+R()-.5,1.5,(R()-.5)*5); this.io.say('BLOK!'); if(e.t===0) this.io.sun('blok',2); this.io.sfx('board',.7); this.sh=null; this.shootT=null; this.arena.cheer(.6); } }
          if(b.scored&&this.sh) this.scoreIt(this.sh.q.t,this.sh.pts,this.sh.q,this.sh.dunk); }
        if(this.live&&!b.scored&&(b.touch>0||b.rim||!this.sh)&&(b.p.y<3||b.v.y<0)){ let got=null,gd=1; for(const e of P){ if(e.busy>.15||e.fly) continue; const d=Math.hypot(e.x-b.p.x,e.z-b.p.z); if(d<.85&&b.p.y>2.2&&b.p.y<3.0&&b.v.y<0&&!e.air&&R()<.12) { e.air=true;e.vy=2.6;e.m.play('blok'); } if(d<.72&&b.p.y<e.y+2.2*e.m.scale&&d<gd){gd=d;got=e;} } if(got){ this.reb=this.sh!=null; this.shootT=null; this.sh=null; got.m.act=null; this.give(got); } }
        if(this.live&&this.sh&&b.rim&&!b.kc&&b.v.y<0&&b.p.y<2.7){ b.kc=1; this.io.sfx('kacti',.28); this.io.sun('kacan',0,.3); } if(this.live&&this.sh&&b.touch>2) this.sh=null;
        if(this.live&&(Math.abs(b.p.x)>15.5||Math.abs(b.p.z)>8.8)){ this.live=false; this.wait=.7; this.next=1-(this.last?this.last.t:0); this.io.say('TOP DIŞARIDA'); this.io.sun('dis',1); this.io.sfx('duduk',.3); this.sh=null; this.shootT=null; } } }
    if(this.own&&this.own.busy<=0&&!this.own.fly&&this.shootT===this.own) this.shootT=null;
    for(const q of P){ const m=q.m; // yön
      let f=q.yaw; const sp=Math.hypot(q.vx,q.vz), h=this.hoopOf(q.t); const defend=this.pos!==q.t&&this.live, tb=Math.atan2(b.p.x-q.x,b.p.z-q.z);
      if(q.fly||q.busy>0&&q.face!=null&&q===((this.pend&&this.pend.q)||this.shootT||q)&&!q.blk) f=q.face; else if(defend&&this.own&&D2(q,this.own)<4.5) f=Math.atan2(this.own.x-q.x,this.own.z-q.z); else if(sp>1.1) f=Math.atan2(q.vx,q.vz); else f=q===this.own?Math.atan2(h.x-q.x,h.z-q.z):tb; if(q.busy<=0&&!q.fly) q.face=null;
      let da=((f-q.yaw+Math.PI*3)%(Math.PI*2))-Math.PI; q.yaw+=da*(1-Math.exp(-dt*(q.fly?16:9))); m.group.position.set(q.x,q.y,q.z); m.group.rotation.y=q.yaw;
      m.stance=this.pass&&this.pass.to===q?'tut':q.cel>0?'sevin':q.sad>0?'uzul':this.own===q?'hazir':defend&&this.own&&D2(q,this.own)<3.2?'savun':this.live?'hazir':'dur'; m.look=q===this.own?null:b.p; m.dr=this.own===q&&!m.act&&q.busy<=0?1:0; const c=Math.cos(q.yaw),s=Math.sin(q.yaw); m.update(dt,(q.air||q.fly)?0:q.vx*c-q.vz*s,(q.air||q.fly)?0:q.vx*s+q.vz*c); }
    if(this.own&&!b.on){ const y=b.p.y; this.own.m.ball(b.p); if(this.own.m.dr&&this.bv<0&&b.p.y>y&&y<.3) this.io.sfx('bounce',.3); this.bv=b.p.y-y; b.m.rotation.x+=dt*4; }
    this.ring.visible=!this.demo&&!this.over; this.ring.position.set(u.x,.014,u.z); { const h=this.hedef&&!this.demo?this.hedef:this.pass&&this.pass.from.t===0?this.pass.to:null; this.pring.visible=this.ok.visible=!!h; if(h){ this.pring.position.set(h.x,.015,h.z); this.pring.scale.setScalar(1+.08*Math.sin((this.T||0)*9)); this.ok.position.set(h.x,2.62*h.m.scale+h.y+.07*Math.sin((this.T||0)*7),h.z); this.ok.quaternion.copy(this.cam.quaternion); } this.io.hedef(h?NUM[0][h.i]:''); }
    this.io.mode(this.own?this.own.t===0?'atk':'def':b.on&&this.pass&&this.pass.from.t===0?'atk':'def'); this.sesler(dt); this.arena.update(dt,this.T=(this.T||0)+dt); this.sb(); { const G_=this.golge; G_.start(); for(const q of this.P){ const k=1/(1+q.y*.9); G_.add(q.x+.12,q.z-.22,.95*k,1.25*k,-.35); G_.add(q.x,q.z,.62*k,.5*k); } const h=b.p.y; G_.add(14.6,0,3.2,1.9); G_.add(-14.6,0,3.2,1.9); if(h<9){ const k=.34+h*.05; G_.add(b.p.x+h*.12,b.p.z-h*.2,k,k); } G_.end(); } this.camera(dt); }
  pickNext(){ const L=this.P.filter(q=>q.t===0&&q!==this.user).sort((a,c)=>D2(a,this.ball.p)-D2(c,this.ball.p)); this.user=L[0]; }
  ai(q,dt){ const b=this.ball,h=this.hoopOf(q.t),d=this.dirOf(q.t); q.urg=.85;
    if(b.on&&this.pass){ if(this.pass.to===q){ q.tx=this.pass.tx;q.tz=this.pass.tz;q.urg=1; return; } }
    else if(b.on&&this.live){ // ribaund
      const ld=this.P.filter(o=>o.t===q.t).sort((a,c)=>D2(a,b.p)-D2(c,b.p)).indexOf(q); const H=this.sh?this.hoopOf(this.sh.q.t):null; if(ld<2||!H){ const T=H&&!b.rim&&!b.touch?null:Math.max(0,(b.v.y+Math.sqrt(Math.max(0,b.v.y*b.v.y+2*G*Math.max(0,b.p.y-1))))/G); if(T==null){ q.tx=H.x-H.dir*(1.2+q.i*.25); q.tz=(q.i%2?-1:1)*(.7+q.i*.2); } else { q.tx=b.p.x+b.v.x*T*.9; q.tz=b.p.z+b.v.z*T*.9; } q.urg=1; return; } }
    if(this.pos===q.t){ // hücum
      if(this.own===q){ const dist=D2(q,h),op=this.open(q); q.hold+=dt; if(q.busy>0) return; if(q.think<=0){ q.think=.25+R()*.35; const inH=(h.x-q.x)*d<10; if(inH){ const three=this.is3(q); if(dist<3.1&&op>.45||(dist<6.4&&op>1.15&&R()<.5)||(three&&dist<8&&op>1.3&&R()<q.r.th*1.2)||(this.shot<5&&dist<8.5)||this.shot<1.5){ this.doShot(q,.7); return; } if(q.hold>.9&&!q.drv&&R()<.42||q.drv&&op<.85&&dist>3.4&&R()<.35){ this.doPass(q,0,0); return; } if(R()<.68){ q.drv=1; q.tx=h.x-d*1.7; q.tz=(R()-.5)*3; } else { q.drv=0; q.tx=h.x-d*(6+R()*3); q.tz=q.z+(R()-.5)*5; } } else q.drv=0; }
        if((h.x-q.x)*d>10&&!q.drv){ q.tx=h.x-d*8; q.tz=q.z*.6; } if(q.drv){ q.urg=1.08; // savunmacıyı dolan
          for(const e of this.P) if(e.t!==q.t&&D2(e,q)<1.3&&(e.x-q.x)*d>0){ q.tz=q.z+(q.z>e.z?1.5:-1.5); } } }
      else { if(q.think<=0){ q.think=2+R()*2.6; q.cut=R()<.28?1.3:0; q.alt=R()<.5; } q.cut=Math.max(0,q.cut-dt); const S=(q.alt?SPOT2:SPOT)[q.i]; q.tx=h.x-d*(q.cut>0?1.5:S[0]); q.tz=q.cut>0?-Math.sign(S[1])*1.2:S[1]*(q.t?-1:1); if(this.own&&Math.hypot(q.tx-this.own.x,q.tz-this.own.z)<2.4) q.tz=q.tz>0?q.tz-4:q.tz+4; q.urg=q.cut>0||Math.abs(q.tx-q.x)>6?1:.7; } }
    else { // savunma: adam adama
      const H=this.hoopOf(1-q.t), base=(1-q.t)*5; let man=this.P[base+q.i]; const c=this.own; if(this.user===q&&!this.demo) return; 
      // kullanıcının bıraktığı adamı en yakın kapatır
      const on=man===c, dx=H.x-man.x,dz=H.z-man.z,l=Math.hypot(dx,dz)||1, gap=on?(l>8.5?1.9:1.02):Math.min(2.6,.9+l*.16); q.tx=man.x+dx/l*gap+man.vx*.15; q.tz=man.z+dz/l*gap+man.vz*.15; if(!on&&c&&c.drv&&D2(c,H)<4.5&&q.i>=3){ q.tx=(c.x+H.x)/2;q.tz=(c.z+H.z)/2; } q.urg=on?.9:.86; if(on&&q.think<=0){ q.think=.8+R(); if(D2(q,c)<1.3&&R()<.3) this.doSteal(q); } } }
  end(){ this.over=true; this.live=false; const w=this.score[0]>this.score[1]?0:1; this.io.sun(w?'kaybet':'kazan',4,1.1); for(const q of this.P){ if(q.t===w){q.cel=99;q.m.open=1;q.m.mood=1;} else {q.sad=99;q.m.mood=-.8;} q.vx=q.vz=0; } this.arena.cheer(1); setTimeout(()=>this.io.sfx(w===0?'galip':'maglup',.6),700); this.io.sfx('cheer',.6); this.io.end(w===0,this.score); }
  camera(dt){ const b=this.ball.p,k=1-Math.exp(-dt*2.6); const d=this.dirOf(this.pos), tx=cl(b.x*.86+d*1.6,-8.9,8.9), nz=Math.max(0,Math.abs(b.x)-6)/6; this.cx+=(tx-this.cx)*k; this.cz+=((b.z>0?Math.min(b.z,7)*.62:Math.max(b.z,-6)*.3)-this.cz)*k; this.zoom+=(cl(nz,0,1)-this.zoom)*k*.6; this.shake=Math.max(0,(this.shake||0)-dt); const s=this.shake*.35; const c=this.cam;
    c.position.set(this.cx*.93+(R()-.5)*s,5.9-this.zoom*.9+(R()-.5)*s,16.6-this.zoom*1.9+this.cz); c.lookAt(this.cx,1.05+this.zoom*.35,this.cz-.4); }
  menuCam(t){ const c=this.cam; const a=Math.sin(t*.12)*.35; c.position.set(Math.sin(a)*11,2.5,Math.cos(a)*11); c.lookAt(0,1.6,0); }
}
