// Oyuncu: tek parça iskeletli model + kemik hedefleriyle (IK) canlı hareket
import DATA from './charData.js'; import LO from './charLo.js';
import * as THREE from 'three';
const dec=(s,T)=>{ const b=atob(s),u=new Uint8Array(b.length); for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i); return new T(u.buffer); };
const CACHE={};
function geom(names,lo){
  const key=(lo?'lo ':'')+names.join('+'); if(CACHE[key]) return CACHE[key];
  const L=names.map(n=>(lo?LO:DATA)[n]); let nv=0,ni=0; const D=L.map(d=>({p:dec(d.p,Int16Array),nr:dec(d.nr,Int8Array),i:dec(d.i,Uint16Array),pt:dec(d.pt,Uint8Array),ax:dec(d.ax,Int8Array),si:dec(d.si,Uint8Array),sw:dec(d.sw,Uint8Array),n:d.n}));
  for(const d of D){nv+=d.n;ni+=d.i.length;}
  const ao=new Uint8Array(nv),p=new Float32Array(nv*3),nr=new Int8Array(nv*3),ix=new Uint16Array(ni),pa=new Float32Array(nv*2),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4); let o=0,q=0;
  L.forEach((d,i)=>D[i].ao=dec(d.ao,Uint8Array)); for(const d of D){ ao.set(d.ao,o); for(let k=0;k<d.n*3;k++){p[o*3+k]=d.p[k]/12000;nr[o*3+k]=d.nr[k];} for(let k=0;k<d.n;k++){pa[(o+k)*2]=d.pt[k];pa[(o+k)*2+1]=d.ax[k]/1000;} si.set(d.si,o*4);sw.set(d.sw,o*4); for(let k=0;k<d.i.length;k++)ix[q+k]=d.i[k]+o; o+=d.n;q+=d.i.length; }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3)); g.setAttribute('normal',new THREE.BufferAttribute(nr,3,true)); g.setAttribute('ao',new THREE.BufferAttribute(ao,1,true)); g.setAttribute('pa',new THREE.BufferAttribute(pa,2));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true)); g.setIndex(new THREE.BufferAttribute(ix,1));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),2); return CACHE[key]=g;
}
function numTex(num,name){
  const c=document.createElement('canvas'); c.width=512;c.height=256; const g=c.getContext('2d'); g.fillStyle='#000';g.fillRect(0,0,512,256); g.fillStyle='#fff';g.textAlign='center';
  const f=(s,w)=>`${w||900} ${s}px "Arial Black","Roboto","Noto Sans",system-ui,sans-serif`;
  g.font=f(40); g.save(); g.translate(128,62); g.scale(Math.min(1,205/g.measureText(name).width),1); g.fillText(name,0,0); g.restore();
  g.font=f(150); g.fillText(num,128,198); g.font=f(205); g.save(); g.translate(384,206); g.scale(num.length>1?.92:1,1); g.fillText(num,0,0); g.restore();
  const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t;
}
const C=h=>new THREE.Color(h);
function material(o){
  const m=o.hafif?new THREE.MeshLambertMaterial():new THREE.MeshStandardMaterial({roughness:.62,metalness:0});
  const pal=Array.from({length:16},()=>C('#888')); pal[0]=C(o.skin);pal[1]=C(o.c1);pal[2]=C(o.c2||o.c1);pal[3]=C(o.trim);pal[4]=C(o.shoe);pal[5]=C('#f6f4ee');pal[6]=C('#f4f4f2');pal[7]=C(o.hairC);pal[8]=C('#f7f5f0');pal[9]=C(o.eye||'#5b3418');pal[11]=C('#5a1518');pal[14]=C(o.trim);
  const U={uC:{value:pal},uNum:{value:numTex(String(o.num),o.team||'')},uPat:{value:o.pat||0},uHi:{value:.28},uMet:{value:o.robot?1:0},uOp:{value:0}}; m.userData.U=U;
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U);
    s.vertexShader='attribute vec2 pa; attribute float ao; varying float vAo; flat varying int vPt; varying float vAx; varying vec3 vR,vRN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPt=int(pa.x+.5); vAx=pa.y; vR=position; vR.y=vR.y<.2?vR.y:vR.y<1.06?.2+(vR.y-.2)*.88372:vR.y-.1; vAo=ao; vRN=normal;');
    s.fragmentShader='uniform vec3 uC[16]; uniform sampler2D uNum; uniform float uPat,uHi,uOp,uMet; flat varying int vPt; varying float vAx,vAo; varying vec3 vR,vRN; float gRough; float gSkin; vec3 gGlow;\nfloat bl(vec3 c,float r){vec3 q=vec3(abs(vR.x),vR.yz)-c;return exp(-dot(q,q)/(r*r));}\nfloat st(float d){float w=fwidth(d)*.75+1e-5;return smoothstep(-w,w,d);}\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
      vec3 b=uC[vPt]; gRough=.62; gSkin=0.; gGlow=vec3(0.); float ax=abs(vR.x);
      if(vPt==0){ gSkin=1.; gRough=.5; float lum=dot(b,vec3(.3,.6,.1));
        float w=bl(vec3(.088,1.722,.12),.034)*.55+bl(vec3(0.,1.737,.19),.026)*.5+bl(vec3(.17,1.77,-.01),.045)*.45+bl(vec3(.104,.525,.07),.05)*.3;
        b=mix(b,b*vec3(1.18,.68,.62)+vec3(.02,0.,0.),clamp(w,0.,.8)*(1.-uMet)); gSkin=1.-uMet; if(uMet>.5) gRough=.28;
        float lp=max(1.-st(abs(vR.y-1.6845-ax*ax*4.)-.0075),1.-st(abs(vR.y-1.6615-ax*ax*9.)-.0095))*step(.1,vR.z)*(1.-smoothstep(.030,.042,ax)); b=mix(b,b*vec3(1.02,.62,.6),lp*.6); gRough=mix(gRough,.32,lp);
        b*=mix(1.,.9,smoothstep(1.62,1.56,vR.y)*step(1.4,vR.y)); }
      else if(vPt==1){ float tr=1.-st(vAx-.017); float side=st(abs(vR.z)*-1.+.045-(1.4-vR.y)*.02)*step(.09,ax); vec3 t=uC[3];
        if(uPat>.5&&uPat<1.5) b=mix(b,t,side*step(vR.y,1.37)); if(uPat>1.5&&uPat<2.5) b=mix(b,b*.72,step(.5,fract(vR.x*22.))*.55); if(uPat>2.5&&uPat<3.5) b=mix(b,t,1.-st(abs(vR.y-1.02-vR.x*.55)-.03)); if(uPat>3.5&&uPat<4.5) b=mix(b,t,step(.62,fract(vR.y*11.5))); if(uPat>4.5) b=mix(b,t,st(vR.y-1.33));
        b=mix(b,t,tr); vec2 uv=vRN.z>0.?vec2((vR.x+.135)/.27*.5,(vR.y-1.085)/.29):vec2(.5+(.135-vR.x)/.27*.5,(vR.y-1.085)/.31);
        if(abs(vRN.z)>.22&&uv.y>0.&&uv.y<1.&&ax<.133) b=mix(b,t,texture2D(uNum,uv).r); b*=.96+.04*sin(vR.x*900.)*sin(vR.y*900.); gRough=.7; }
      else if(vPt==2){ float tr=1.-st(vAx-.018); float side=st(.04-abs(vR.z+.004))*step(.13,ax)*step(abs(uPat-2.),1.6)*step(.5,uPat); b=mix(b,uC[3],max(tr,side*.999)); gRough=.66; b*=mix(.82,1.,smoothstep(.0,.06,ax)); }
      else if(vPt==4){ float so=1.-st(vR.y-.03); float x=ax-.106; float sw=(1.-st(abs(vR.y-.075+(vR.z-.03)*.35)-.011))*step(-.05,vR.z)*step(vR.z,.1)*step(.02,abs(x));
        float la=step(abs(x),.028)*step(.05,vR.z)*step(vR.z,.13)*step(.08,vR.y)*step(.5,fract((vR.z-.036)/.024)); float top=st(vR.y-.182);
        b=mix(b,uC[3],max(sw,top)); b=mix(b,vec3(.92),la); b=mix(b,uC[5],so); b=mix(b,uC[3],(1.-st(abs(vR.y-.026)-.004))); gRough=.42; }
      else if(vPt==6){ b=mix(b,uC[1],(1.-st(abs(vR.y-.236)-.008))); gRough=.8; }
      else if(vPt==7){ gRough=.55; b*=.88+.12*sin((vR.x+vR.z*.7)*230.+sin(vR.y*40.)*1.2); }
      else if(vPt==8){ vec2 q=vec2(ax-.0605,vR.y-1.79); float r=length(q); vec2 qs=vec2(vR.x-sign(vR.x)*.0605,q.y);
        vec3 ir=uC[9]*(1.+2.6*smoothstep(.007,.019,r)*step(q.y,.004)+.5); b=mix(ir,b,st(r-.0205)); b=mix(uC[9]*.25,b,st(abs(r-.0202)-.0016)); b=mix(vec3(.012),b,st(r-.0105)); 
        b*=mix(.62,1.,smoothstep(.034,.006,q.y)); float h=1.-st(length(qs-vec2(.0072,.0085))-.0052); h+=.5*(1.-st(length(qs+vec2(.007,.0085))-.0026)); gGlow=vec3(h*.95); if(vR.z<.11) b=uC[0]; gRough=.16; }
      else if(vPt==11){ float v=vAx*10.; b=mix(vec3(.93,.92,.88),b,st(v-.34)); b=mix(b,vec3(.72,.2,.2),st(v-.62+vR.x*vR.x*160.)); b=mix(uC[0]*vec3(.42,.2,.18),b,smoothstep(.06,.3,uOp)); gRough=.35; }
      else if(vPt==14){ gRough=.9; b*=.93+.07*sin(vR.y*1400.); }
      b*=mix(mix(vec3(.74,.70,.72),vec3(.82,.64,.58),gSkin),vec3(1.),vAo); diffuseColor.rgb=b;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
    .replace('#include <opaque_fragment>',`float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*(gSkin*vec3(.10,.035,.02)+fr*mix(vec3(.30),vec3(.75,.42,.3),gSkin)); outgoingLight+=gGlow+uHi*fr*vec3(1.,.95,.9);
      #include <opaque_fragment>`); };
  m.customProgramCacheKey=()=>o.hafif?'oyuncu3h':'oyuncu3'; return m;
}
// ---- iskelet ----
const V=(x,y,z)=>new THREE.Vector3(x,y,z), BN=DATA.bones, BI={}; BN.forEach((b,i)=>BI[b[0]]=i); const RP=BN.map(b=>V(...b[2]));
const S2=Math.SQRT1_2, restArm=s=>({d:V(s*S2,-S2,0),p:V(0,0,-1),pn:V(-s*S2,-S2,0)});
const L1=RP[BI.uaL].distanceTo(RP[BI.faL]),L2=RP[BI.faL].distanceTo(RP[BI.haL]),K1=RP[BI.thL].distanceTo(RP[BI.shL]),K2=RP[BI.shL].distanceTo(RP[BI.ftL]);
const mA=new THREE.Matrix4(),x_=V(),y_=V(),z_=V();
function basis(d,p,q){ x_.copy(d).normalize(); y_.copy(p).addScaledVector(x_,-p.dot(x_)); if(y_.lengthSq()<1e-6) y_.set(.01,.3,1).addScaledVector(x_,-y_.dot(x_)); y_.normalize(); z_.crossVectors(x_,y_); mA.makeBasis(x_,y_,z_); return q.setFromRotationMatrix(mA); }
const Q=()=>new THREE.Quaternion(), inv=q=>q.clone().invert();
const RA={},RL={}; for(const s of [1,-1]){ const a=restArm(s),k=s>0?'L':'R'; RA[k]={pole:inv(basis(a.d,a.p,Q())),palm:inv(basis(a.d,a.pn,Q()))};
  RL[k]={t:inv(basis(RP[BI['sh'+k]].clone().sub(RP[BI['th'+k]]),V(0,0,1),Q())),s:inv(basis(RP[BI['ft'+k]].clone().sub(RP[BI['sh'+k]]),V(0,0,1),Q()))}; }
// ---- duruş vektörü ----
// kalça: hx hy hz eğim yatma dönüş | gövde: eğim dönüş yatma | baş: eğim dönüş | sonra eller (12'şer), ayaklar (5'er), parmak 2
const N=11+24+10+2, LH=11,RH=23,LF=35,RF=40,CU=45;
const M=a=>[-a[0],a[1],a[2]];
function P(o){ const v=new Float32Array(N); v.set(o.hip||[0,0,0,0,0,0],0); v.set(o.sp||[0,0,0],6); v.set(o.hd||[0,0],9);
  const h=(a,i)=>{ v.set(a.p,i);v.set(a.e,i+3);v.set(a.f,i+6);v.set(a.n,i+9); }, mir=a=>({p:M(a.p),e:M(a.e),f:M(a.f),n:M(a.n)});
  h(o.L||mir(o.R),LH); h(o.R||mir(o.L),RH); v.set(o.lf||[.115,0,.02,0,.16],LF); v.set(o.rf||[-.115,0,-.02,0,-.16],RF); v.set(o.cu||[.35,.35],CU); return v; }
const H=(p,e,f,n)=>({p,e,f,n});
const POSE={
  dur:P({hip:[0,-.015,0,.02,0,0],L:H([.30,.93,.07],[.5,.1,-1],[.05,-1,.2],[-1,-.1,.1])}),
  hazir:P({hip:[0,-.17,-.05,.30,0,0],sp:[.12,0,0],hd:[-.34,0],L:H([.34,1.12,.33],[.8,-.6,-.6],[.1,.2,1],[-.7,.2,.5]),lf:[.21,0,.04,0,.3],rf:[-.21,0,-.04,0,-.3]}),
  savun:P({hip:[0,-.24,-.06,.34,0,0],sp:[.06,0,0],hd:[-.36,0],L:H([.62,1.22,.26],[.2,-1,-.5],[.55,.6,.4],[-.1,-.2,1]),lf:[.33,0,.05,0,.42],rf:[-.33,0,-.05,0,-.42]}),
  tut:P({hip:[0,-.15,-.03,.22,0,0],sp:[.06,0,0],hd:[-.24,0],L:H([.145,1.17,.31],[.9,-.5,-.4],[-.15,.35,1],[-1,0,0]),lf:[.2,0,.08,0,.2],rf:[-.18,0,-.08,0,-.25],cu:[.25,.25]}),
  topla:P({hip:[0,-.27,-.04,.26,0,0],sp:[.08,0,0],hd:[-.42,0],L:H([.145,1.12,.32],[.9,-.5,-.4],[-.15,.35,1],[-1,0,0]),lf:[.15,0,-.03,0,.08],rf:[-.13,0,.09,0,-.05],cu:[.25,.25]}),
  sut1:P({hip:[0,-.06,0,.0,0,.12],sp:[-.02,.05,0],hd:[-.28,-.05],L:H([.05,1.80,.27],[.8,-.5,.3],[-.1,1,.1],[-1,0,.0]),R:H([-.155,1.77,.15],[-.25,-1,.55],[0,.72,-.45],[.05,.62,.8]),lf:[.13,-.02,-.05,.35,.08],rf:[-.12,-.02,.04,.35,-.05],cu:[.2,.12]}),
  sut2:P({hip:[0,.0,.02,-.03,0,.16],sp:[-.02,.08,0],hd:[-.3,-.05],L:H([.13,1.80,.28],[.8,-.6,.3],[.1,1,.25],[-1,-.1,.2]),R:H([-.16,2.0,.2],[-.2,-1,.3],[0,.12,1],[0,-1,.1]),lf:[.13,-.05,-.12,.75,.08],rf:[-.12,-.05,-.03,.75,-.05],cu:[.25,.3]}),
  pas1:P({hip:[0,-.17,-.05,.18,0,0],sp:[.05,0,0],hd:[-.2,0],L:H([.145,1.30,.21],[1,-.5,-.4],[-.1,.45,1],[-1,0,.2]),lf:[.15,0,.2,0,.1],rf:[-.16,0,-.14,0,-.3],cu:[.2,.2]}),
  pas2:P({hip:[0,-.12,.10,.34,0,0],sp:[.1,0,0],hd:[-.3,0],L:H([.15,1.38,.56],[1,-.2,0],[.35,-.05,1],[.1,-1,.25]),lf:[.15,0,.26,0,.1],rf:[-.16,0,-.18,.4,-.3],cu:[.05,.05]}),
  blok:P({hip:[0,.02,0,-.02,0,0],sp:[-.06,0,0],hd:[-.42,0],L:H([.24,1.93,.17],[.6,0,.3],[.1,1,.15],[0,-.1,1]),lf:[.12,-.05,-.1,.8,.05],rf:[-.12,-.04,.0,.8,-.05],cu:[-.05,-.05]}),
  smac:P({hip:[0,.05,0,.05,.05,.35],sp:[-.12,.25,0],hd:[-.35,-.2],L:H([.45,1.45,.2],[.6,-.6,-.4],[.3,.2,1],[-.4,-.8,0]),R:H([-.2,1.99,.12],[-.8,0,-.2],[0,.6,.8],[0,-.75,.6]),lf:[.12,.28,.2,.5,.05],rf:[-.12,.02,-.25,.9,-.05],cu:[.2,.5]}),
  turnike:P({hip:[0,.05,0,-.02,0,.2],sp:[-.08,.12,0],hd:[-.4,0],L:H([.34,1.42,.3],[.6,-.7,-.3],[0,.4,1],[-.7,-.4,.2]),R:H([-.17,1.95,.24],[-.5,-.8,.2],[0,.8,.4],[.1,.55,-.8]),lf:[.12,-.05,-.18,.9,.05],rf:[-.12,.34,.22,.3,-.05],cu:[.2,.1]}),
  sevin:P({hip:[0,-.02,0,-.06,0,0],sp:[-.1,0,0],hd:[-.2,0],L:H([.36,1.86,.1],[1,.0,-.2],[.1,1,.05],[-.5,0,.9]),lf:[.17,0,.02,0,.2],rf:[-.17,0,0,0,-.2],cu:[1.5,1.5]}),
  egil:P({hip:[0,-.30,-.12,.95,0,0],sp:[.28,0,0],hd:[-.5,0],L:H([.14,.98,.40],[.9,-.2,-.5],[-.1,-.7,.7],[-1,0,0]),lf:[.15,0,.1,0,.1],rf:[-.15,0,-.12,0,-.1],cu:[.25,.25]}),
  otur:P({hip:[0,-.86,-.12,-.05,0,0],sp:[.35,0,0],hd:[.45,0],L:H([.13,1.18,.42],[1,-.4,-.3],[-.9,.0,.35],[0,-.6,-.6]),lf:[.13,0,.46,-.15,.12],rf:[-.13,0,.42,-.15,-.12],cu:[.5,.5]}),
  dusun:P({hip:[0,-.03,0,.06,0,.12],sp:[.08,0,0],hd:[.12,.15],L:H([-.02,1.22,.22],[.9,-.7,-.2],[-.9,.15,.1],[0,.3,-1]),R:H([-.09,1.52,.24],[-.5,-1,-.1],[.25,.8,-.3],[.2,.3,-.9]),cu:[.6,.9]}),
  kapa:P({hip:[0,-.13,-.02,.06,0,0],sp:[-.02,0,0],hd:[-.3,0],L:H([.27,1.80,.13],[.9,-.1,.2],[.12,1,.12],[0,-.1,1]),lf:[.21,0,.06,0,.25],rf:[-.21,0,-.06,0,-.25],cu:[-.05,-.05]}),
  uzul:P({hip:[0,-.06,0,.18,0,0],sp:[.2,0,0],hd:[.38,0],L:H([.24,1.03,.06],[1,.1,-.6],[-.7,-.5,.35],[-.4,-.6,-.6]),cu:[.4,.4]}),
};
const lerpP=(o,a,b,t)=>{ for(let i=0;i<N;i++)o[i]=a[i]+(b[i]-a[i])*t; return o; }, sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// zaman çizgileri: [süre, poz]
const ACT={ adim:[[0,'sut1'],[.12,'sut2'],[.6,'sut2'],[.9,'dur']], sut:[[0,'tut'],[.16,'topla'],[.40,'sut1'],[.56,'sut2'],[.95,'sut2'],[1.2,'dur']], pas:[[0,'tut'],[.12,'pas1'],[.24,'pas2'],[.42,'pas2'],[.6,'hazir']],
  blok:[[0,'hazir'],[.1,'topla'],[.26,'blok'],[.62,'blok'],[.85,'hazir']], smac:[[0,'topla'],[.22,'smac'],[.62,'smac'],[.95,'hazir']], turnike:[[0,'topla'],[.22,'turnike'],[.6,'turnike'],[.9,'hazir']] };
const e_=new THREE.Euler(),t1=V(),t2=V(),t3=V(),t4=V(),dir=V(),pole=V(),q1=Q(),q2=Q(),q3=Q(),qi=Q(),AX=V(1,0,0),AZ=V(0,0,1);
export const LOOKS=[
  {skin:'#c98a5b',hair:'quiff',hairC:'#2a1a12',eye:'#5b3418'},{skin:'#7a4a2c',hair:'dread',hairC:'#17100d',eye:'#3a2010',band:1},{skin:'#f0bf98',hair:'kisa',hairC:'#a5622c',eye:'#2f6d8c',beard:1},
  {skin:'#8d5834',hair:'afro',hairC:'#1b120e',eye:'#40240f'},{skin:'#e2a878',hair:'kisa',hairC:'#3b2418',eye:'#4a6b2f',beard:1,band:1},{skin:'#5a3520',hairC:'#120c0a',eye:'#2f1a0c',beard:1},{skin:'#efc6a0',hair:'quiff',hairC:'#d8a243',eye:'#3f7fb0'},{skin:'#b87748',hair:'quiff',hairC:'#2b1a12',eye:'#57351a',band:1,beard:1}];
// 0-7 hazır tipler; sonrası onların karışımı (ten, göz birinden; saç, sakal ötekinden)
export const bak=n=>{ n=Math.max(0,(n|0)%56); if(n<8) return LOOKS[n]; const a=LOOKS[n%8],b=LOOKS[(n%8+(n>>3))%8],d=/^#[789]/.test(a.skin)||/^#5/.test(a.skin); return {skin:a.skin,eye:a.eye,hair:b.hair,hairC:d?a.hairC:b.hairC,...(n&1?{beard:b.beard||(n>>4)%2}:{}),...(n%3===0?{band:1}:{})}; };
export class Player{
  constructor(o){ this.o=o; const names=['body']; if(o.hair) names.push('h_'+o.hair); if(o.beard) names.push('x_sakal'); if(o.band) names.push('x_bant'); names.push('x_bilek');
    this.group=new THREE.Group(); this.mat=material(o); this.mesh=new THREE.SkinnedMesh(geom(names,o.lo),this.mat); this.mesh.castShadow=!!o.cast; this.mesh.receiveShadow=false; this.mesh.frustumCulled=false;
    this.b=BN.map((b,i)=>{ const k=new THREE.Bone(); k.position.copy(RP[i]); if(b[1]>=0) k.position.sub(RP[b[1]]); return k; }); BN.forEach((b,i)=>{ if(b[1]>=0) this.b[b[1]].add(this.b[i]); });
    this.b[5].scale.setScalar(1.1); this.mesh.add(this.b[0]); this.group.add(this.mesh); this.b[5].scale.setScalar(1); this.b[0].updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.b),new THREE.Matrix4());
    this.b[5].scale.setScalar(1.02); for(const k of ['eyL','eyR','lidL','lidR']) this.b[BI[k]].scale.setScalar(1.04); this.scale=o.h||1; const w=o.w||1; this.group.scale.set(this.scale*w,this.scale,this.scale*w);
    this.wq=BN.map(()=>Q()); this.wp=RP.map(p=>p.clone()); this.cur=POSE.dur.slice(); this.tg=new Float32Array(N); this.tmp=new Float32Array(N); this.ph=Math.random(); this.t=Math.random()*9; this.blink=1+Math.random()*3; this.act=null; this.at=0;
    this.mvx=0;this.mvz=0; this.stance='dur'; this.mood=.35; this.moodC=.35; this.open=0; this.openC=0; this.dr=0; this.drp=0; this.look=null; this.lyaw=0;this.lpit=0; this.rate=14; this.y=0; this.vis=0; this.hairV=0; this.py=0;
  }
  play(n){ this.act=n; this.at=0; }
  // vx,vz: oyuncunun baktığı yöne göre hız (m/s)
  update(dt,vx=0,vz=0){
    this.t+=dt; const k=1-Math.exp(-dt*9); this.mvx+=(vx-this.mvx)*k; this.mvz+=(vz-this.mvz)*k; const sp=Math.hypot(this.mvx,this.mvz), g=this.tg;
    const mv=sm(sp/1.1), run=sm((sp-1.6)/3.4), str=.6+run*1.2; this.ph=(this.ph+dt*Math.max(sp,.01)/(str*2*(this.scale)))%1;
    let rate=this.rate;
    g.set(POSE[this.stance]); if(this.stance==='dur'||this.stance==='hazir'){ const b=Math.sin(this.t*1.7); g[1]+=b*.006; g[6]+=b*.015; g[LH+1]+=b*.008; g[RH+1]+=b*.008; g[5]+=Math.sin(this.t*.5)*.05; g[0]+=Math.sin(this.t*.6)*.015; }
    if(this.stance==='sevin'){ const b=Math.abs(Math.sin(this.t*7)); g[LH+1]+=b*.12; g[RH+1]+=b*.12; g[1]-=(1-b)*.09; }
    if(mv>.01){ const nx=this.mvx/Math.max(sp,.01),nz=this.mvz/Math.max(sp,.01),A=str*.5, wide=this.stance==='savun'||this.stance==='kapa'?.17:.085, duty=.62-.26*run;
      for(const s of [0,1]){ const p=(this.ph+s*.5)%1, i=s?RF:LF, sg=s?-1:1; let u,y=0,pt=0;
        if(p<duty){ u=1-2*p/duty; pt=p<duty*.25?-.3*(1-p/(duty*.25)):sm((p/duty-.55)/.45)*.75; y=pt>0?pt*.075:0; }
        else { const q=(p-duty)/(1-duty); u=-Math.cos(q*Math.PI); y=Math.sin(Math.PI*Math.pow(q,.75))*(.09+.34*run)+(1-q)*.06; pt=(1-q)*(.75+.65*run)-q*.3; }
        const off=-.1*run; g[i]=g[i]*(1-mv)+mv*(sg*wide+nx*A*u); g[i+1]=mv*y; g[i+2]=g[i+2]*(1-mv)+mv*(nz*(A*u+off)); g[i+3]=mv*pt*Math.max(.2,nz); g[i+4]*=1-mv*.8; }
      const c=Math.sin(this.ph*2*Math.PI), c2=Math.cos(this.ph*4*Math.PI);
      if(this.stance!=='savun'){ g[1]+=mv*(-.045-.05*run+c2*(.018+.03*run)); g[3]+=mv*(.05+.2*run)*nz; g[4]+=mv*(-nx*.12); g[9]-=mv*.16*run; g[5]+=mv*c*.16*nz; g[7]-=mv*c*(.2+.22*run)*nz;
        if(this.stance!=='tut'&&this.stance!=='kapa'){ const a=mv*(.35+.65*run), sw=(i,sg,c)=>{ const up=(c+1)/2; const T=[sg*(.27-.09*up),1.02+.05*run+.3*up*run+.04*up,-.16+.5*up], E=[sg*.45,-.25,-1], F=[-sg*.1,-.7+1.35*up*run+.1,.75], Nn=[-sg,0,0]; for(let k=0;k<3;k++){ g[i+k]+=(T[k]-g[i+k])*a; g[i+3+k]+=(E[k]-g[i+3+k])*a; g[i+6+k]+=(F[k]-g[i+6+k])*a; g[i+9+k]+=(Nn[k]-g[i+9+k])*a; } };
          sw(LH,1,-c); if(!this.dr) sw(RH,-1,c); g[CU]+=(1-g[CU])*a*.8; if(!this.dr) g[CU+1]+=(1-g[CU+1])*a*.8; } rate=26; }
      else { g[1]+=c2*.02; rate=22; } }
    if(this.dr){ // top sürme: el topun üstünde
      this.drp=(this.drp+dt*(1.65+run*.55))%1; const h=this.dribH(); const up=Math.max(h,.68); if(mv<.5){ g[1]-=.1*(1-mv); g[3]+=.12*(1-mv); g[9]-=.1; g[LF]=g[LF]*mv+.2*(1-mv); g[LF+2]+=.14*(1-mv); g[RF]=g[RF]*mv-.19*(1-mv);
        const a=1-mv,T=[.40,1.13,.26]; for(let k=0;k<3;k++) g[LH+k]+=(T[k]-g[LH+k])*a; }
      g[RH]=-.33;g[RH+1]=up+.19-this.cur[1]*.6;g[RH+2]=.26+.1*run; g[RH+3]=-.7;g[RH+4]=.1;g[RH+5]=-1; g[RH+6]=.05;g[RH+7]=-.25-.4*(1-(up-.62)/.35);g[RH+8]=1; g[RH+9]=.05;g[RH+10]=-1;g[RH+11]=-.2; g[CU+1]=.25; }
    if(this.act){ this.at+=dt; const A=ACT[this.act]; let i=0; while(i<A.length-1&&this.at>=A[i+1][0]) i++; if(i>=A.length-1){ this.act=null; } else { const u=sm((this.at-A[i][0])/(A[i+1][0]-A[i][0])); lerpP(this.tmp,POSE[A[i][1]],POSE[A[i+1][1]],u);
        const w=i===A.length-2?1-u:Math.min(1,this.at/.09); for(let k=0;k<N;k++) g[k]+=(this.tmp[k]-g[k])*w; rate=34; } }
    const kr=1-Math.exp(-dt*rate); for(let i=0;i<N;i++) this.cur[i]+=(g[i]-this.cur[i])*kr;
    if(this.dr) this.cur[RH+1]+=(g[RH+1]-this.cur[RH+1])*.75;
    // yüz
    this.blink-=dt; if(this.blink<-.14) this.blink=1.4+Math.random()*3.2; this.moodC+=(this.mood-this.moodC)*k; this.openC+=(this.open-this.openC)*(1-Math.exp(-dt*12)); this.mat.userData.U.uOp.value=this.openC; this.solve(dt);
  }
  dribH(){ const p=this.drp, top=1.04-.16*sm(Math.hypot(this.mvx,this.mvz)/5); return p<.5? .12+(top-.12)*(1-Math.pow(p/.5,1.7)) : .12+(top-.12)*(1-Math.pow(1-(p-.5)/.5,1.9)); }
  set(i,q){ this.wq[i].copy(q); const pr=BN[i][1]; this.b[i].quaternion.copy(qi.copy(this.wq[pr]).invert().multiply(q)); }
  pos(i,out){ const pr=BN[i][1]; return out.copy(this.b[i].position).applyQuaternion(this.wq[pr]).add(this.wp[pr]); }
  solve(dt){ const c=this.cur,b=this.b,wq=this.wq,wp=this.wp;
    b[1].position.set(c[0],1.1+c[1],c[2]); wp[1].copy(b[1].position); this.set(1,q1.setFromEuler(e_.set(c[3],c[5],c[4],'YXZ')));
    q2.setFromEuler(e_.set(c[6]*.5,c[7]*.5,c[8]*.5,'YXZ')); this.pos(2,wp[2]); this.set(2,q3.copy(wq[1]).multiply(q2)); this.pos(3,wp[3]); this.set(3,q3.copy(wq[2]).multiply(q2));
    // baş: bakış hedefi
    let ly=0,lp=0; if(this.look){ t1.copy(this.look); this.group.worldToLocal(t1); t1.y-=1.85+c[1]; const d=Math.hypot(t1.x,t1.z); ly=Math.max(-1.1,Math.min(1.1,Math.atan2(t1.x,t1.z))); if(t1.z<-.5&&Math.abs(t1.x)<2) ly*=.5; lp=Math.max(-.6,Math.min(.5,-Math.atan2(t1.y,d))); }
    const kl=1-Math.exp(-dt*8); this.lyaw+=(ly-this.lyaw)*kl; this.lpit+=(lp-this.lpit)*kl; const hw=this.look?1:0;
    this.pos(4,wp[4]); const hy=this.lyaw*.8+c[10], hp=hw?this.lpit*.8+.04:c[9]+c[3]+c[6]; q3.setFromEuler(e_.set(hp+ (this.stance==='uzul'?.4:0),hy,0,'YXZ')); q2.copy(wq[3]).slerp(q3,.5); this.set(4,q2.clone()); this.pos(5,wp[5]); this.set(5,q3);
    for(const s of [1,-1]){ const k=s>0?'L':'R',o=s>0?LH:RH,iu=BI['ua'+k],jf=BI['fa'+k],ih=BI['ha'+k]; const S=this.pos(iu,wp[iu]);
      t1.set(c[o]*1.0,c[o+1]-1.28,c[o+2]).applyQuaternion(wq[3]).add(wp[3]); if(this.dr&&s<0&&!this.act) t1.set(c[o],c[o+1],c[o+2]);
      pole.set(c[o+3],c[o+4],c[o+5]).applyQuaternion(wq[3]);
      this.ik(S,t1,pole,L1,L2,t2,t3); // t2 dirsek, t3 bilek
      dir.copy(t2).sub(S); q1.copy(basis(dir,pole,q1)).multiply(RA[k].pole); this.set(iu,q1); this.pos(jf,wp[jf]);
      const fd=t4.set(c[o+6],c[o+7],c[o+8]).applyQuaternion(wq[3]).clone().normalize(), pn=new THREE.Vector3(c[o+9],c[o+10],c[o+11]).applyQuaternion(wq[3]); dir.copy(t3).sub(t2);
      q1.copy(basis(dir,pole,q1)).multiply(RA[k].pole); q2.copy(basis(dir,pn,q2)).multiply(RA[k].palm); q1.slerp(q2,.55); this.set(jf,q1); this.pos(ih,wp[ih]);
      q1.copy(basis(fd,pn,q1)).multiply(RA[k].palm); this.set(ih,q1); this['h'+k]=wp[ih];
      const a=c[s>0?CU:CU+1]; b[BI['fg'+k]].quaternion.setFromAxisAngle(AZ,-s*a);
      const th=BI['th'+k],sh=BI['sh'+k],ft=BI['ft'+k],f=s>0?LF:RF; const Hh=this.pos(th,wp[th]); const pt=c[f+3]; t1.set(c[f],c[f+1]+.1+Math.max(0,Math.sin(pt))*.1,c[f+2]-.012-(1-Math.cos(pt))*.08*Math.sign(pt)); if(t1.y<.1) t1.y=c[f+1]<0?.1+c[f+1]:.1;
      pole.set(Math.sin(c[f+4])*.8+s*.05,0.02,1).applyQuaternion(q2.setFromEuler(e_.set(0,c[5]*.5,0)));
      this.ik(Hh,t1,pole,K1,K2,t2,t3); dir.copy(t2).sub(Hh); q1.copy(basis(dir,pole,q1)).multiply(RL[k].t); this.set(th,q1); this.pos(sh,wp[sh]); dir.copy(t3).sub(t2); q1.copy(basis(dir,pole,q1)).multiply(RL[k].s); this.set(sh,q1); this.pos(ft,wp[ft]);
      q1.setFromEuler(e_.set(pt,c[f+4]+c[5]*.4,0,'YXZ')); this.set(ft,q1); }
    // yüz kemikleri
    const bl=this.blink<0?1:0, m=this.moodC; const lid=bl?1.45:-.12+Math.max(0,-m)*.4-(this.openC*.12); b[BI.lidL].quaternion.setFromAxisAngle(AX,lid-.02); b[BI.lidR].quaternion.setFromAxisAngle(AX,lid-.02);
    b[BI.mouth].scale.set(.8+.3*Math.max(0,m),.13+.95*this.openC,1); b[BI.mouth].position.y=RP[BI.mouth].y-RP[5].y+.006*(1-this.openC);
    for(const s of [1,-1]){ const r=b[BI['br'+(s>0?'L':'R')]]; r.position.y=RP[BI.brL].y-RP[5].y+m*.006+this.openC*.008; r.quaternion.setFromAxisAngle(AZ,s*(m<0?-m*.45:-.04)*(this.stance==='uzul'?-1:1)); }
    const vy=(this.group.position.y-this.py)/Math.max(dt,.001); this.py=this.group.position.y; this.hairV+=((vy*.09-c[3]*.6+Math.sin(this.ph*4*Math.PI)*.12*Math.min(1,Math.hypot(this.mvx,this.mvz)))-this.hairV)*kl; b[BI.hair].quaternion.setFromAxisAngle(AX,Math.max(-.7,Math.min(.7,this.hairV)));
  }
  ik(a,t,p,l1,l2,mid,end){ dir.copy(t).sub(a); let d=dir.length(); const mx=(l1+l2)*.995; if(d>mx) d=mx; if(d<.12) d=.12; dir.normalize(); const ca=(l1*l1+d*d-l2*l2)/(2*l1*d), sa=Math.sqrt(Math.max(0,1-ca*ca)); y_.copy(p).addScaledVector(dir,-p.dot(dir)).normalize(); mid.copy(a).addScaledVector(dir,l1*ca).addScaledVector(y_,l1*sa); end.copy(a).addScaledVector(dir,d); }
  // topun el üstündeki yeri (dünya)
  ball(out){ this.group.updateMatrixWorld(); if(this.dr&&!this.act){ out.set(-.33,0,.40+.12*sm(Math.hypot(this.mvx,this.mvz)/5)); this.group.localToWorld(out); out.y=this.group.position.y+this.dribH()*1.0; return out; }
    const i=BI.haR; t1.set(-S2,-S2,0).multiplyScalar(.085); t1.x+=S2*.135; t1.y-=S2*.135; return this.group.localToWorld(out.copy(t1).applyQuaternion(this.wq[i]).add(this.wp[i])); }
  dispose(){ this.mat.userData.U.uNum.value.dispose(); this.mat.dispose(); }
}
export {POSE};
