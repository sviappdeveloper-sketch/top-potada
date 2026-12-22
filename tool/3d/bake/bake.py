import numpy as np, base64, json, sys, os
LOD=float(os.environ.get('LOD','1'))
from skimage.measure import marching_cubes
import fast_simplification as fs
A=lambda *a: np.array(a,np.float32)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r):
    r=A(*r); q=(p-A(*c)); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/(r*r),axis=1); return k0*(k0-1)/np.maximum(k1,1e-6)
def sph(p,c,r): return np.linalg.norm(p-A(*c),axis=1)-r
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb; a=A(*a);b=A(*b);ba=b-a;pa=p-a
    h=np.clip(pa@ba/(ba@ba),0,1); return np.linalg.norm(pa-h[:,None]*ba,axis=1)-(ra+(rb-ra)*h)
def mir(p): q=p.copy(); q[:,0]=np.abs(q[:,0]); return q
# ---- eklemler (sol = +x) ----
S2=.70710678
SH=A(.2,1.45,-.005); EL=SH+.29*A(S2,-S2,0); WR=EL+.265*A(S2,-S2,0); D=A(S2,-S2,0); PN=A(-S2,-S2,0) # avuç yönü
HIP=A(.098,.96,0); KN=A(.104,.52,.012); AN=A(.106,.1,-.012)
BONES=[('root',-1,(0,0,0)),('pelvis',0,(0,1.0,0)),('spine',1,(0,1.12,0)),('chest',2,(0,1.28,0)),('neck',3,(0,1.52,-.01)),('head',4,(0,1.6,0)),
('uaL',3,SH),('faL',6,EL),('haL',7,WR),('uaR',3,SH*A(-1,1,1)),('faR',9,EL*A(-1,1,1)),('haR',10,WR*A(-1,1,1)),
('thL',1,HIP),('shL',12,KN),('ftL',13,AN),('thR',1,HIP*A(-1,1,1)),('shR',15,KN*A(-1,1,1)),('ftR',16,AN*A(-1,1,1)),
('lidL',5,(.062,1.79,.108)),('lidR',5,(-.062,1.79,.108)),('mouth',5,(0,1.672,.14)),('brL',5,(.062,1.852,.15)),('brR',5,(-.062,1.852,.15)),
('fgL',8,WR+D*.088),('fgR',11,(WR+D*.088)*A(-1,1,1)),('hair',5,(0,1.86,-.15)),('eyL',5,(.062,1.79,.108)),('eyR',5,(-.062,1.79,.108))]
BI={b[0]:i for i,b in enumerate(BONES)}
def arm(q):
    m=lambda t,a,b: tuple(a+(b-a)*t)
    d=cap(q,SH,EL,.06,.047)
    d=smin(d,ell(q,SH+A(.016,.006,.0),(.074,.082,.076)),.018); d=smin(d,ell(q,SH+A(.05,-.045,.004),(.05,.066,.055)),.016)
    d=smin(d,ell(q,m(.5,SH,EL)+A(.0,.0,.022),(.045,.062,.041)),.02)   # pazu
    d=smin(d,ell(q,m(.45,SH,EL)+A(.012,.012,-.026),(.048,.07,.036)),.022)
    d=smin(d,cap(q,EL,WR,.047,.033),.03)
    d=smin(d,cap(q,m(.12,EL,WR),m(.42,EL,WR),.052,.043),.018); d=smin(d,ell(q,m(.22,EL,WR)+A(0,.0,.024),(.04,.062,.03)),.02)
    # avuç
    u=(q-WR)@D; v=(q-WR)[:,2]; w=(q-WR)@PN
    b=np.stack([np.abs(u-.05)-.036,np.abs(v+.002)-.032-.12*np.clip(u-.02,0,.05),np.abs(w-.004)-.007],1)
    palm=np.linalg.norm(np.maximum(b,0),axis=1)+np.minimum(b.max(1),0)-.015
    d=smin(d,palm,.03)
    L=lambda u,v,w: tuple(WR+D*u+A(0,0,1)*v+PN*w)
    for i,(v0,l) in enumerate([(.038,.074),(.013,.084),(-.012,.079),(-.036,.062)]):
        s=v0*1.25
        a,bb,c=L(.085,v0,.004),L(.085+l*.52,(v0+s)/2,.012),L(.085+l*.93,s,.034)
        f=np.minimum(cap(q,a,bb,.0148,.0138),cap(q,bb,c,.0138,.0118)); d=smin(d,f,.009)
    a,bb,c=L(.02,.03,.008),L(.055,.066,.02),L(.092,.078,.03)
    d=smin(d,smin(cap(q,a,bb,.02,.0165),cap(q,bb,c,.0165,.0135),.006),.014)
    return d
def torso(q,off=0):
    d=ell(q,(0,1.365,-.004),(.196+off,.185+off,.122+off))
    d=smin(d,ell(q,(0,1.13,0),(.138+off,.2+off,.1+off)),.12); d=smin(d,ell(q,(.13,1.3,-.03),(.062+off,.12+off,.07+off)),.05)
    d=smin(d,ell(q,(.085,1.385,.075),(.085+off,.065+off,.045+off)),.05)       # göğüs
    d=smin(d,cap(q,(.03,1.505,-.02),(.17,1.468,-.01),.05+off,.055+off),.05)     # trapez-omuz
    return d
def upper(p):
    q=mir(p); d=torso(q,-.004); d=smin(d,arm(q),.045)
    d=smin(d,cap(p,(0,1.46,-.02),(0,1.66,-.004),.066,.06),.045); return d
def leg(p):
    q=mir(p); d=cap(q,HIP,KN,.085,.056)
    d=smin(d,ell(q,(.103,.527,.03),(.042,.046,.04)),.02); d=smin(d,ell(q,(.11,.66,.03),(.062,.13,.055)),.03)  # diz
    d=smin(d,cap(q,KN,AN,.05,.036),.03)
    d=smin(d,ell(q,(.108,.385,-.028),(.05,.1,.05)),.02); d=smin(d,ell(q,(.122,.40,-.01),(.036,.08,.04)),.02)  # baldır
    return d
def shoe(p):
    q=mir(p)-A(.106,0,0); 
    d=ell(q,(.004,.05,.125),(.06,.056,.092)); d=smin(d,ell(q,(0,.062,-.02),(.052,.07,.066)),.05)
    d=smin(d,cap(q,(0,.06,.02),(0,.075,.1),.055,.045),.03)
    d=smin(d,cap(q,(0,.09,-.016),(0,.165,-.014),.053,.054),.03)
    d=smax(d,sph(q,(0,.215,-.012),.05)*-1,.01)
    sole=np.linalg.norm(np.maximum(np.stack([np.abs(q[:,0]-.002)-(.036+.012*np.exp(-((q[:,2]-.12)/.06)**2)),np.abs(q[:,1]-.02)-.006,np.abs(q[:,2]-.055)-.125],1),0),axis=1)-.018
    d=np.minimum(d,sole) if False else smin(d,sole,.008)
    for i in range(4):   # bağcık
        z=.045+i*.024; y=.139-i*.0135; d=smin(d,cap(q,(-.026,y,z),(.026,y,z),.0055),.004)
    d=smin(d,ell(q,(0,.155,.045),(.03,.045,.014)),.012) # dil
    return smax(d,-(q[:,1]-.002),.006)
def sock(p):
    q=mir(p); d=smax(cap(q,KN,AN,.056,.044),q[:,1]-.27,.012); d=smin(d,smax(ell(q,(.108,.385,-.028),(.056,.13,.056)),q[:,1]-.27,.012),.03)
    return d
def folds(p,a,f): return a*np.sin(p[:,0]*f*1.3+np.sin(p[:,1]*17)*1.7+p[:,2]*f*.9)*np.sin(p[:,1]*9+p[:,0]*6)
def ah(q): return ell(q,(.24,1.43,-.005),(.083,.112,.14))
def nh(p): return np.minimum(ell(p,(0,1.56,.02),(.09,.085,.1)),cap(p,(0,1.5,.12),(0,1.425,.16),.045,.012))
def jersey(p):
    q=mir(p); fl=np.clip((1.2-p[:,1])/.25,0,1)
    d=torso(q,.012)-.01*fl
    d=smin(d,ell(q,(0,1.03,-.002),(.166,.12,.128)),.07)
    d+=folds(p,.0045,26)*np.clip((1.38-p[:,1])/.2,0,1)
    d=smax(d,-(p[:,1]-(.945+.012*np.sin(p[:,0]*14+1))),.012)
    d=smax(d,-ah(q),.012); d=smax(d,-nh(p),.01); return d
def shorts(p):
    q=mir(p); s_=np.clip((.93-p[:,1])/.33,0,1); cx=.103+.016*s_; r_=.094+.022*s_
    ang=np.arctan2(p[:,2],q[:,0]-cx)
    e=np.sqrt(((q[:,0]-cx)*1.02)**2+((p[:,2]-.004)/1.12)**2)-r_
    w=ell(q,(0,1.0,-.004),(.166,.13,.128)); w=smin(w,ell(q,(.07,.93,-.055),(.085,.09,.075)),.04); d=smin(e,w,.035)
    d+=.0045*s_*np.sin(ang*5+p[:,1]*11)+.0035*np.sin(p[:,1]*30+ang*2)*np.sin(ang*3+1)*np.clip((1-p[:,1])/.2,0,1)
    d=smax(d,.006*(1-s_)+.004-q[:,0]-np.clip((p[:,1]-.835)*3,0,1),.012)
    d=smax(d,p[:,1]-1.045,.02); d=smax(d,-(p[:,1]-(.605+.006*np.sin(ang*3))),.008)
    in_=np.sqrt((q[:,0]-cx)**2+(p[:,2]/1.12)**2)-r_+.011; return smax(d,-smax(in_,p[:,1]-.67,.02),.008)
def cran(p,o=0): return ell(p,(0,1.822,-.014),(.152+o,.158+o,.166+o))
def headb(p):
    q=mir(p); d=cran(p)
    d=smin(d,ell(q,(0,1.715,.032),(.112,.112,.112)),.075)
    d=smin(d,ell(q,(.062,1.667,.045),(.056,.044,.075)),.035)  # çene hattı
    d=smin(d,ell(q,(0,1.622,.098),(.046,.03,.034)),.03)
    d=smin(d,ell(q,(.076,1.722,.098),(.042,.036,.036)),.035)
    d=smin(d,cap(q,(.022,1.845,.142),(.092,1.842,.112),.016,.013),.03) # kaş kemeri
    d=smax(d,-ell(q,(.062,1.79,.158),(.046,.04,.03)),.022)
    d=smin(d,cap(q,(0,1.80,.14),(0,1.75,.17),.0125,.0165),.02)
    d=smin(d,ell(q,(0,1.739,.174),(.0215,.018,.021)),.012)
    d=smin(d,ell(q,(.02,1.734,.158),(.0135,.012,.016)),.009)
    d=smax(d,-ell(q,(.012,1.716,.176),(.0065,.006,.008)),.004)
    # dudaklar
    d=smin(d,cap(q,(0,1.6835,.146),(.036,1.688,.127),.0085,.004),.012)
    d=smin(d,cap(q,(0,1.6625,.143),(.03,1.6715,.127),.010,.004),.012)
    # kulak
    e=ell(q,(.158,1.77,-.012),(.019,.05,.034)); e=smax(e,-ell(q,(.174,1.775,-.004),(.012,.033,.02)),.008)
    e=smin(e,ell(q,(.154,1.728,-.002),(.013,.017,.016)),.012)
    d=smin(d,e,.014)
    d=smin(d,cap(p,(0,1.5,-.016),(0,1.68,-.004),.0605,.06),.03)
    return d
def hline(p): # saç çizgisi (yüz tarafı oyuk)
    q=mir(p); f=ell(q,(0,1.745,.17),(.135,.142,.17)); s=ell(q,(.17,1.70,.05),(.09,.105,.075)); return np.minimum(f,s)
def base(p,o,yb=1.70): d=cran(p,o); d=smax(d,-hline(p),.02); return smax(d,yb-p[:,1]-.25*np.clip(p[:,2]+.1,0,1),.02)
def h_kisa(p): return base(p,.012)+0*p[:,0]
def h_quiff(p):
    d=base(p,.013); d2=ell(p,(.0,1.965,.07),(.125,.055,.1)); 
    for i in range(7):
        x=-.105+i*.035; d2=smin(d2,cap(p,(x*.8,1.94,.0),(x*1.0+.03,2.02-.35*abs(x),.13),.03,.012),.022)
    return smin(d,smax(d2,-ell(p,(0,1.8,.16),(.12,.13,.1)),.02),.03)
def h_afro(p):
    d=ell(p,(0,1.90,-.045),(.225,.205,.215)); d=smax(d,-ell(mir(p),(0,1.745,.17),(.135,.15,.2)),.04); d=smax(d,1.72-p[:,1],.05)
    return d+.006*np.sin(p[:,0]*48)*np.sin(p[:,1]*46+1)*np.sin(p[:,2]*47+2)
def h_topuz(p):
    d=base(p,.011); d+=.003*np.sin(np.arctan2(p[:,0],p[:,2]+.02)*22); d=smin(d,ell(p,(0,1.995,-.075),(.07,.062,.068)),.018); return d
def h_dread(p):
    d=base(p,.014,1.74); rng=np.random.RandomState(4)
    for i in range(26):
        a=rng.uniform(.62,2*np.pi-.62); e=rng.uniform(.1,1.1); dirv=A(np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e))
        s=A(0,1.822,-.014)+dirv*A(.152,.158,.166); m=s+A(dirv[0]*.05,-.01+.02*np.sin(e),dirv[2]*.05-.01); t=m+A(dirv[0]*.035,-.095,dirv[2]*.03-.015)
        d=smin(d,smin(cap(p,s,m,.0175,.017),cap(p,m,t,.017,.013),.008),.006)
    return d
def h_kuyruk(p):
    d=base(p,.012); d+=.0025*np.sin(np.arctan2(p[:,0],p[:,1]-1.85)*20)
    d=smin(d,cap(p,(0,1.90,-.17),(0,1.915,-.215),.03,.045),.02); d=smin(d,cap(p,(0,1.915,-.215),(0,1.80,-.275),.05,.046),.03); return smin(d,cap(p,(0,1.80,-.275),(0,1.64,-.265),.046,.012),.03)
def h_sapka(p):
    d=cran(p,.024); d=smax(d,1.862+.10*(-p[:,2]).clip(-.1,.12)-p[:,1],.012); br=ell(p,(0,1.868,.185),(.105,.012,.098)); br=np.minimum(br,1e3); d=smin(d,br,.012); d=smin(d,sph(p,(0,2.0,-.014),.014),.006)
    return smin(d,smax(base(p,.008,1.745),p[:,1]-1.88,.01),.004)
def h_uzun(p):
    d=base(p,.014); q=mir(p); d2=smin(ell(q,(.10,1.72,-.075),(.062,.17,.09)),ell(p,(0,1.70,-.13),(.125,.2,.062)),.05); d2=smax(d2,-ell(q,(0,1.72,.09),(.128,.2,.14)),.02); d2=smax(d2,1.54+.012*np.sin(p[:,0]*70)-p[:,1],.02)
    d=smin(d,d2,.03); return d+.0025*np.sin(np.arctan2(p[:,0],p[:,2])*26)*np.clip((1.9-p[:,1])*4,0,1)
def x_robot(p):
    q=mir(p); d=smax(cran(p,.012),-(p[:,1]-1.80)-.4*np.clip(-p[:,2],0,1),.012); d=smax(d,-hline(p),.01); d=smin(d,cap(p,(0,1.97,-.02),(0,2.07,-.02),.011),.008); d=smin(d,sph(p,(0,2.085,-.02),.026),.004)
    return smin(d,cap(q,(.15,1.77,-.01),(.186,1.77,-.01),.04),.008)
def beard(p):
    q=mir(p); d=headb(p)-.009; d=smax(d,p[:,1]-1.735-.35*np.clip(q[:,0]-.1,0,1),.012); d=smax(d,-ell(q,(0,1.725,.15),(.078,.052,.09)),.012)
    d=smax(d,-(p[:,1]-1.585),.02); d=smax(d,-(p[:,2]-.005),.012); d=smax(d,-ell(q,(0,1.676,.16),(.042,.02,.05)),.006); return d
def band(p): d=cran(p,.02); d=np.abs(d)-.0+.0; return smax(smax(cran(p,.02),np.abs(p[:,1]-1.898-.12*(-p[:,2]))-.019,.008),-1e3+0*d,.001)
def wrist(p):
    q=mir(p); c=WR-D*.045; u=(q-c)@D; r=np.linalg.norm((q-c)-u[:,None]*D,axis=1); return smax(r-.045,np.abs(u)-.026,.012)

def mesh(f,lo,hi,h,tris):
    tris=max(60,int(tris*LOD)); h=h*(1.25 if LOD<1 else 1)
    lo=A(*lo);hi=A(*hi);n=np.ceil((hi-lo)/h).astype(int)+1
    ax=[lo[i]+h*np.arange(n[i],dtype=np.float32) for i in range(3)]
    out=np.empty(n,np.float32)
    Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij'); yz=np.stack([Y.ravel(),Z.ravel()],1)
    B=max(1,int(4e5//len(yz)))
    for i in range(0,n[0],B):
        xs=ax[0][i:i+B]; P=np.concatenate([np.repeat(xs,len(yz))[:,None],np.tile(yz,(len(xs),1))],1).astype(np.float32); out[i:i+B]=f(P).reshape(len(xs),n[1],n[2])
    v,t,_,_=marching_cubes(out,0,spacing=(h,)*3); v=(v+lo).astype(np.float32); t=t[:,::-1].astype(np.int32)
    if len(t)>tris: v,t=fs.simplify(v,t,1-tris/len(t),agg=4)
    v=v.astype(np.float32); e=.0015; N=np.stack([f(v+A(*(e*np.eye(3)[i])))-f(v-A(*(e*np.eye(3)[i]))) for i in range(3)],1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    # yön kontrolü
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]; 
    if ((np.cross(b-a,c-a)*N[t[:,0]]).sum(1)>0).mean()<.5: t=t[:,::-1]
    return v,N,t
def segd(v,a,b): return np.maximum(cap(v,a,b,0),1e-4)
SEG={'pelvis':((-.07,.98,0),(.07,.98,0)),'spine':((0,1.1,0),(0,1.22,0)),'chest':((-.09,1.38,0),(.09,1.38,0)),'neck':((0,1.52,-.01),(0,1.6,0)),
 'uaL':(SH+D*.03,EL),'faL':(EL,WR),'haL':(WR,WR+D*.08),'fgL':(WR+D*.105,WR+D*.17),'thL':(HIP-A(0,.05,0),KN),'shL':(KN,AN),'ftL':(AN,AN+A(0,-.05,.12))}
for k in ['uaL','faL','haL','fgL','thL','shL','ftL']:
    a,b=SEG[k]; SEG[k[:-1]+'R']=(np.array(a)*A(-1,1,1),np.array(b)*A(-1,1,1))
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def weights(v,kind):
    W=np.zeros((len(v),len(BONES)),np.float32); sx=v[:,0]; q=mir(v)
    def torsoW(m):
        y=v[:,1]; c=ss(y,1.16,1.34); p=1-ss(y,.98,1.14); s=np.clip(1-c-p,0,1); n=ss(y,1.5,1.58); W[:,BI['chest']]+=m*c*(1-n); W[:,BI['neck']]+=m*c*n; W[:,BI['pelvis']]+=m*p; W[:,BI['spine']]+=m*s
    for_side=lambda n: np.where(sx>=0,BI[n+'L'],BI[n+'R']); idx=np.arange(len(v))
    if kind=='upper':
        u=(q-SH)@D; r=q[:,0]; a=ss(u+.35*(q[:,1]-1.45),-.055,.075); 
        L1,L2=.29,.555
        e=ss(u,L1-.05,L1+.05); w=ss(u,L2-.03,L2+.02); f=ss(u,L2+.075,L2+.1); th=ss(v[:,2],.045,.055); f=f*(1-th)
        W[idx,for_side('ua')]+=a*(1-e); W[idx,for_side('fa')]+=a*e*(1-w); W[idx,for_side('ha')]+=a*e*w*(1-f); W[idx,for_side('fg')]+=a*e*w*f
        torsoW(1-a)
    elif kind=='jersey':
        a=.45*ss(q[:,0],.13,.21)*ss(q[:,1],1.36,1.46); torsoW(1-a); W[idx,for_side('ua')]+=a
        y=v[:,1]; t=(1-ss(y,.93,1.06))*.35*ss(q[:,0],0,.07); W*=(1-t)[:,None]; W[idx,for_side('th')]+=t
    elif kind=='leg':
        k=ss(v[:,1],.46,.575); an=1-ss(v[:,1],.08,.14); h=ss(v[:,1],.93,1.03)
        W[:,BI['pelvis']]+=h; W[idx,for_side('th')]+=(1-h)*k; W[idx,for_side('sh')]+=(1-h)*(1-k)*(1-an); W[idx,for_side('ft')]+=(1-h)*(1-k)*an
    elif kind=='shorts':
        l=(1-ss(v[:,1],.86,1.01)); sL=ss(sx,-.012-.05*ss(v[:,1],.8,.92),.012+.05*ss(v[:,1],.8,.92)); W[:,BI['pelvis']]+=1-l; W[:,BI['thL']]+=l*sL; W[:,BI['thR']]+=l*(1-sL)
    elif kind=='shoe':
        a=ss(v[:,1],.12,.19)*.6; W[idx,for_side('ft')]+=1-a; W[idx,for_side('sh')]+=a
    elif kind=='head':
        n=1-ss(v[:,1],1.56,1.64)*1; n=np.where(v[:,2]>.075,0,n); W[:,BI['head']]+=1-n; W[:,BI['neck']]+=n
    elif kind=='wrist': W[idx,for_side('fa')]+=1
    elif kind=='tail': t=ss(-v[:,2],.175,.22); W[:,BI['head']]+=1-t; W[:,BI['hair']]+=t
    else: W[:,BI[kind]]=1
    return W
OUT={}
LEG=.1
def warp(v): v=v.copy(); y=v[:,1]; v[:,1]=np.where(y<.2,y,np.where(y<.96,.2+(y-.2)*(.76+LEG)/.76,y+LEG)); return v
def allsdf(p): return np.minimum.reduce([upper(p),leg(p),jersey(p),shorts(p),headb(p),shoe(p)])
def ao(v,n):
    a=np.ones(len(v))
    for d,k in ((.02,.35),(.05,.4),(.11,.4)): a-=k*np.clip(1-np.maximum(allsdf(v+n*d),0)/d,0,1)*.8
    return np.clip(a,.25,1)
def pack(name,ms):
    V=[];N=[];AOo=[];T=[];PT=[];AX=[];SI=[];SW=[];o=0
    for v,n,t,part,aux,W in ms:
        AOo.append(np.ones(len(v)) if part in(8,11) else ao(v,n));V.append(warp(v));N.append(n);T.append(t+o);o+=len(v);PT.append(np.full(len(v),part,np.uint8));AX.append(np.broadcast_to(aux,len(v)))
        i=np.argsort(-W,axis=1)[:,:4]; w=np.take_along_axis(W,i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); SI.append(i.astype(np.uint8)); SW.append(wi.astype(np.uint8))
    b=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    V=np.concatenate(V);T=np.concatenate(T); 
    OUT[name]={'n':len(V),'p':b((V*12000).round().astype(np.int16)),'nr':b((np.concatenate(N)*127).round().astype(np.int8)),'i':b(T.astype(np.uint16)),'pt':b(np.concatenate(PT)),'ao':b((np.concatenate(AOo)*255).astype(np.uint8)),'ax':b((np.clip(np.concatenate(AX),-.12,.12)*1000).round().astype(np.int8)),'si':b(np.concatenate(SI)),'sw':b(np.concatenate(SW))}
    print(name,len(V),len(T))
def M(f,lo,hi,h,tr,part,kind,aux=None):
    v,n,t=mesh(f,lo,hi,h,tr); return (v,n,t,part,(aux(v) if aux else 0.),weights(v,kind))
# göz, kapak, kaş, ağız: elle örülen yüzeyler
def uvs(c,r,nu,nv,th0,th1,scale=(1,1,1)):
    if LOD<1: nu,nv=(nu*2)//3,(nv*2)//3
    th=np.linspace(th0,th1,nv); ph=np.linspace(0,2*np.pi,nu); TH,PH=np.meshgrid(th,ph,indexing='ij'); n=np.stack([np.sin(TH)*np.cos(PH),np.sin(TH)*np.sin(PH),np.cos(TH)],-1).reshape(-1,3).astype(np.float32)
    t=[]; 
    for i in range(nv-1):
        for j in range(nu-1): a=i*nu+j; t+=[[a,a+nu,a+1],[a+1,a+nu,a+nu+1]]
    t=np.array(t); v=n*r*A(*scale)+A(*c); g=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (g*n[t[:,0]]).sum()<0: t=t[:,::-1]
    return v.astype(np.float32),n,t
E='E'
ms=[M(lambda p:smax(upper(p),1.2-p[:,1],.01) if False else upper(p),(-.86,.76,-.2),(.86,1.63,.2),.0062,4600,0,'upper')]
v,n,t,pt,ax,W=ms[0]
keep=~((np.abs(v[:,0])<.2)&(v[:,1]<1.3)); tk=keep[t].all(1); t=t[tk]; u=np.unique(t); mp=-np.ones(len(v),int); mp[u]=np.arange(len(u)); ms[0]=(v[u],n[u],mp[t],0,0.,W[u])
ms.append(M(lambda p:smax(leg(p),p[:,1]-.8,.01),(-.24,.06,-.12),(.24,.84,.12),.008,1100,0,'leg'))
ms.append(M(sock,(-.2,.09,-.12),(.2,.3,.1),.0065,420,6,'leg'))
ms.append(M(shoe,(-.2,-.01,-.11),(.2,.24,.24),.0055,1500,4,'shoe'))
ms.append(M(jersey,(-.27,.88,-.2),(.27,1.58,.22),.0065,2600,1,'jersey',lambda v:np.minimum(np.minimum(ah(mir(v)),nh(v)),v[:,1]-.95)))
ms.append(M(shorts,(-.3,.56,-.2),(.3,1.08,.2),.0065,2000,2,'shorts',lambda v:v[:,1]-.612))
ms.append(M(headb,(-.2,1.52,-.2),(.2,2.0,.22),.0048,3600,0,'head'))
for s,L in ((1,'L'),(-1,'R')):
    c=(s*.062,1.79,.108)
    v,n,t=uvs(c,.0425,21,12,0,1.75); 
    ms.append((v,n,t,8,0.,weights(v,'ey'+L)))
    # üst kapak: yarım küre kabuk
    v,n,t=uvs((0,0,0),.0462,25,8,0,np.pi/2); R=np.array([[1,0,0],[0,0,1],[0,-1,0]],np.float32) # kutup +y
    v=v@R.T;n=n@R.T; g=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (g*n[t[:,0]]).sum()<0: t=t[:,::-1]
    v=(v+A(*c)).astype(np.float32); ms.append((v,n.astype(np.float32),t,0,0.,weights(v,'lid'+L)))
    br=lambda p,s=s: smin(cap(p,(s*.026,1.853,.158),(s*.066,1.866,.15),.0085,.0092),cap(p,(s*.066,1.866,.15),(s*.106,1.85,.118),.0092,.005),.01)
    ms.append(M(br,(min(s*.01,s*.13),1.83,.09),(max(s*.01,s*.13),1.89,.18),.0045,160,7,'br'+L))
# ağız yaması: yüz yüzeyine izdüşüm
nx,ny=15,9; g=[]; 
for j in range(ny):
    for i in range(nx):
        a=i/(nx-1)*2-1; b=j/(ny-1); x=a*.05; top=1.684+.013*a*a; bot=1.684+.013*a*a-.042*(1-abs(a)**2.4); g.append((x,top+(bot-top)*b,.24))
g=np.array(g,np.float32)
for _ in range(60): g[:,2]-=np.clip(headb(g),-.01,.01)*.8
e=.002; n=np.stack([headb(g+A(*(e*np.eye(3)[i])))-headb(g-A(*(e*np.eye(3)[i]))) for i in range(3)],1); n/=np.linalg.norm(n,axis=1,keepdims=True)
b_=np.repeat(np.arange(ny)/(ny-1),nx).astype(np.float32); g[:,2]+=.0035
t=[]
for j in range(ny-1):
    for i in range(nx-1): a=j*nx+i; t+=[[a,a+nx,a+1],[a+1,a+nx,a+nx+1]]
ms.append((g,A(0,0,1)[None].repeat(len(g),0),np.array(t),11,b_*.1,weights(g,'mouth')))
pack('body',ms)
lo,hi=(-.26,1.55,-.33),(.26,2.14,.24)
for nm,f,tr,k in [('kisa',h_kisa,900,'head'),('quiff',h_quiff,1900,'head'),('afro',h_afro,2400,'head'),('topuz',h_topuz,1300,'head'),('dread',h_dread,3200,'head'),('kuyruk',h_kuyruk,1500,'tail')]:
    pack('h_'+nm,[M(f,lo,hi,.0062,tr,7,k)])
for nm,f,tr in [('sapka',h_sapka,1500),('uzun',h_uzun,1700),('robot',x_robot,1500)]: pack('h_'+nm,[M(f,(-.24,1.5,-.26),(.24,2.14,.3),.006,tr,7,'head')])
pack('x_sakal',[M(beard,(-.2,1.55,-.05),(.2,1.8,.22),.005,1100,7,'head')])
pack('x_bant',[M(lambda p:smax(cran(p,.0215),np.abs(p[:,1]-1.893+.1*p[:,2])-.02,.008),(-.2,1.84,-.21),(.2,1.95,.18),.006,700,14,'head')])
pack('x_bilek',[M(wrist,(-.7,1.0,-.08),(.7,1.25,.08),.006,520,14,'wrist')])
OUT['bones']=[[b[0],b[1],[float(round(float(x),5)) for x in warp(np.array([b[2]],np.float64))[0]]] for b in BONES]
s='export default '+json.dumps(OUT); open('src/charLo.js' if LOD<1 else 'src/charData.js','w').write(s); print(len(s)//1024,'KB')
