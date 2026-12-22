import * as THREE from 'three';
export const BR=.12, G=9.8;
export function ballMesh(){
  const m=new THREE.MeshLambertMaterial({color:'#e06a1c',emissive:"#5a2204",emissiveIntensity:.5}); m.onBeforeCompile=s=>{ s.vertexShader='varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvO=normalize(position);');
    s.fragmentShader='varying vec3 vO;\n'+s.fragmentShader.replace('#include <color_fragment>','float w=.026; float d=min(abs(vO.x),abs(vO.y)); d=min(d,abs(length(vec2(abs(vO.x)-1.12,vO.y))-.62)); float aa=max(.012,fwidth(d)); float l=1.-smoothstep(w-aa*.5,w+aa*.8,d); vec3 q=vO*46.; float peb=sin(q.x)*sin(q.y)*sin(q.z); diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.12*peb),vec3(.24,.09,.03),l);'); };
  const b=new THREE.Mesh(new THREE.SphereGeometry(BR,28,20),m); b.castShadow=true; return b; }
// atış hızı: hedefe, istenen tepe yüksekliğiyle
export function lob(s,t,h,out){ h=Math.max(h,Math.max(s.y,t.y)+.15); const vy=Math.sqrt(2*G*(h-s.y)), T=vy/G+Math.sqrt(2*(h-t.y)/G); out.set((t.x-s.x)/T,vy,(t.z-s.z)/T); return T; }
const n=new THREE.Vector3(), ax=new THREE.Vector3(), dq=new THREE.Quaternion();
export class Ball{
  constructor(hoops,ground,sfx){ this.m=ballMesh(); this.p=this.m.position; this.v=new THREE.Vector3(); this.hoops=hoops; this.ground=ground; this.sfx=sfx; this.on=false; this.scored=null; this.touch=0; this.wind=0; }
  step(dt){ const S=Math.max(4,Math.ceil(dt*this.v.length()/.05)),h=dt/S; for(let i=0;i<S;i++) this.sub(h); ax.set(this.v.z,0,-this.v.x); const l=ax.length(); if(l>.01){ dq.setFromAxisAngle(ax.multiplyScalar(1/l),(this.p.y>.3?-2.2:l/BR*.6)*dt*(this.p.y>.3?3:1)); this.m.quaternion.premultiply(dq); } }
  hit(nx,ny,nz,pen,e,fr=.98){ this.p.x+=nx*pen;this.p.y+=ny*pen;this.p.z+=nz*pen; const v=this.v,d=v.x*nx+v.y*ny+v.z*nz; if(d<0){ v.x-=(1+e)*d*nx;v.y-=(1+e)*d*ny;v.z-=(1+e)*d*nz; v.multiplyScalar(fr); } return -d; }
  sub(h){ const p=this.p,v=this.v; const oy=p.y; v.y-=G*h; v.x+=this.wind*h; p.addScaledVector(v,h);
    const g=this.ground?this.ground(p.x,p.z):0; if(p.y<g+BR){ if(this.ground){ const e=.12; n.set(this.ground(p.x-e,p.z)-this.ground(p.x+e,p.z),2*e,this.ground(p.x,p.z-e)-this.ground(p.x,p.z+e)).normalize(); const d=this.hit(n.x,n.y,n.z,(g+BR-p.y)*n.y,.55,.9); if(d>1){this.sfx('bounce',Math.min(.8,d/8));} this.touch++; } else { const d=this.hit(0,1,0,BR-p.y,.72,.985); if(d>.7) this.sfx('bounce',Math.min(.8,d/7)); if(d>.3) this.touch++; } }
    for(const H of this.hoops){ const dx=p.x-H.x,dy=p.y-H.y,dz=p.z-H.z; if(Math.abs(dx)>1||Math.abs(dy)>1.6||Math.abs(dz)>1.4) continue;
      // pano
      const bx=H.x+H.dir*.375, yy=Math.max(H.y-.15,Math.min(H.y+.9,p.y)), zz=Math.max(-.9+H.z,Math.min(.9+H.z,p.z)), xx=Math.max(bx-.02,Math.min(bx+.02,p.x)); let ex=p.x-xx,ey=p.y-yy,ez=p.z-zz,l=Math.hypot(ex,ey,ez); if(l<BR&&l>1e-5){ const d=this.hit(ex/l,ey/l,ez/l,BR-l,.55,.97); if(d>1) this.sfx('board',Math.min(.8,d/7)); }
      // çember
      const r=Math.hypot(dx,dz)||1e-5, cx=H.x+dx/r*.2286, cz=H.z+dz/r*.2286; ex=p.x-cx;ey=p.y-H.y;ez=p.z-cz;l=Math.hypot(ex,ey,ez); if(r>.03&&l<BR+.012&&l>1e-5){ const d=this.hit(ex/l,ey/l,ez/l,BR+.012-l,.45,.96); if(d>.8){ this.sfx('clang',Math.min(.7,d/7)); this.rim=1; } }
      if(oy>=H.y&&p.y<H.y&&r<.2286&&v.y<0&&!this.scored){ this.scored=H; H.swish&&H.swish(); }
      if(p.y<H.y&&p.y>H.y-.42&&r<.24&&this.scored===H){ v.x*=.94;v.z*=.94; if(v.y<-2.6) v.y=-2.6; } } }
}
