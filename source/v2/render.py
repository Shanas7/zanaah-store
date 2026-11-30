"""Procedural HD fabric renders (silk, satin, jersey, shimmer, chiffon) for the Zanaah store."""
import numpy as np, json, io, base64, sys
from PIL import Image
from scipy.ndimage import gaussian_filter

def hex2lin(h):
    h=h.lstrip('#');c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)

KIND={
 #        folds amp  freq  crinkle  bump  amb  shin  spec  rim  glitter knit
 "satin":  dict(n=3,big=1.0,f=(0.7,1.8),cr=0.0,bump=1.5,amb=.10,shin=22,spec=1.7,rim=.10,gl=0,knit=0,soft=1.2),
 "jersey": dict(n=4,big=0.8,f=(0.9,2.4),cr=0.0,bump=1.4,amb=.14,shin=9, spec=.12,rim=.28,gl=0,knit=.05,soft=1.6),
 "shimmer":dict(n=3,big=0.9,f=(0.8,2.0),cr=1.0,bump=1.6,amb=.12,shin=20,spec=1.2,rim=.18,gl=1.0,knit=0,soft=1.0),
 "organza":dict(n=3,big=0.8,f=(0.9,2.2),cr=.55,bump=1.4,amb=.20,shin=28,spec=.70,rim=.22,gl=.8,knit=0,soft=1.0),
 "chiffon":dict(n=4,big=0.6,f=(1.0,2.6),cr=0.0,bump=1.2,amb=.24,shin=18,spec=.30,rim=.20,gl=0,knit=0,soft=2.0),
}

def render(kind,colors,W=1000,H=1250,seed=1,angle=None):
    K=KIND[kind];rng=np.random.default_rng(seed)
    y,x=np.mgrid[0:H,0:W].astype(np.float32);x/=W;y/=W
    th=angle if angle is not None else rng.uniform(-.35,.35)
    ca,sa=np.cos(th),np.sin(th)
    u=x*ca+y*sa; v=-x*sa+y*ca
    h=np.zeros_like(x)
    warp=0.10*np.sin(2*np.pi*(0.55*v+rng.uniform()))+0.05*np.sin(2*np.pi*(1.3*v+rng.uniform()))
    for i in range(K["n"]):
        f=rng.uniform(*K["f"]);ph=rng.uniform(0,6.28);a=K["big"]/(1+i*.45)*(0.55+0.45*np.sin(2*np.pi*rng.uniform(.25,.6)*v+rng.uniform(0,6)))
        s=np.sin(2*np.pi*f*(u+warp*(1+i*.3))+ph+0.6*np.sin(2*np.pi*rng.uniform(.3,.9)*v+ph))
        h+=a*np.sign(s)*np.abs(s)**0.75/f
    # large slow drape
    h+=0.35*np.sin(2*np.pi*(0.35*v+0.2*u)+rng.uniform(0,6))
    if K["cr"]:
        n=gaussian_filter(rng.standard_normal((H//8+1,W//8+1)).astype(np.float32),2)
        n=np.kron(n,np.ones((8,8),np.float32))[:H,:W]
        cr=np.sin(2*np.pi*(55*(u+0.02*n*8)+3*warp))*np.abs(np.sin(2*np.pi*(4*v+n)))**.5
        h+=K["cr"]*0.012*cr
    h=gaussian_filter(h,K["soft"])
    gy,gx=np.gradient(h*W/120*K["bump"])
    N=np.dstack([-gx,-gy,np.ones_like(h)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
    L=np.array([-.62,-.42,.55]);L/=np.linalg.norm(L);V=np.array([0,0,1.])
    Hh=(L+V)/np.linalg.norm(L+V)
    diff=np.clip(N@L,0,1);nh=np.clip(N@Hh,0,1);nv=np.clip(N@V,0,1)
    # ambient occlusion from concavity
    lap=gaussian_filter(h,18)-h
    ao=np.clip(1-lap*11,0.38,1.08)
    # albedo (two-tone blends along a fold)
    c0=hex2lin(colors[0])
    if len(colors)>1:
        bd=u-0.5-0.08*np.sin(6*v);m=1/(1+np.exp(-bd*160))
        ao=ao*(1-0.45*np.exp(-((bd-0.012)/0.018)**2)*m)
        alb=c0[None,None,:]*(1-m[...,None])+hex2lin(colors[1])[None,None,:]*m[...,None]
    else: alb=np.broadcast_to(c0,(H,W,3)).copy()
    if K["knit"]:
        rib=0.5+0.5*np.sin(2*np.pi*u*W/4.2)
        alb=alb*(1-K["knit"]+K["knit"]*2*rib[...,None]*0.5+K["knit"]*.5)
    lum=alb.mean(axis=2,keepdims=True)
    specc=(0.55*alb/np.maximum(lum,1e-3)*0.5+0.5) if kind in("shimmer","organza") else np.array([1,.97,.92])
    spec=(nh**K["shin"])[...,None]*K["spec"]*specc
    rim=((1-nv)**3)[...,None]*K["rim"]*(0.6+0.4*alb)
    col=alb*(K["amb"]+1.15*diff[...,None])*ao[...,None]+spec+rim
    if K["gl"]:
        g=(rng.random((H,W))>0.9965).astype(np.float32)*rng.random((H,W)).astype(np.float32)
        g=gaussian_filter(g,0.7)*9
        col+=(g*(0.25+nh**8*2.5))[...,None]*K["gl"]*np.clip(specc*1.2,0,1.6)
    col=1-np.exp(-col*1.35)
    srgb=np.where(col<=0.0031308,col*12.92,1.055*np.clip(col,0,None)**(1/2.4)-0.055)
    yy,xx=np.mgrid[0:H,0:W];r=np.sqrt(((xx/W-.5)*1.1)**2+((yy/H-.5))**2)
    srgb*=(1-0.22*np.clip(r-.35,0,1)**1.6)[...,None]
    srgb+=rng.normal(0,0.008,(H,W,1))
    return Image.fromarray((np.clip(srgb,0,1)*255+.5).astype(np.uint8))

def enc(im,q=86):
    b=io.BytesIO();im.save(b,"JPEG",quality=q,optimize=True,progressive=True,subsampling=0 if q>90 else 2)
    return "data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()

JOBS={
 "tie-cap":("jersey",["#2b2929"],11,None),
 "tie-cap-2":("jersey",["#2b2929"],12,0.5),
 "hijab-cap":("jersey",["#262424"],13,-0.2),
 "moja-shimmer":("shimmer",["#c99a52"],21,None),
 "moja-shimmer-2":("shimmer",["#1f2a44","#efe3c2"],22,0.2),
 "zera-sky":("organza",["#a9c4dc"],31,None),
 "moja-rose":("jersey",["#c98d93"],41,None),
 "zera-satin":("satin",["#5f7a96"],51,None),
 "moja-lilac":("jersey",["#b7a3c9"],61,None),
 "moja-wine":("jersey",["#6e2434"],71,None),
 "moja-duo":("jersey",["#1f2a44","#262424"],81,0.1),
 "pearl-chiffon":("chiffon",["#efe6d4"],91,None),
 "zera-gift":("organza",["#b9cfe3","#e6c2c0"],101,0.15),
 "story":("satin",["#d8bd8a"],111,0.3),
}
BIG={"mojaImg":("jersey",["#6e2434","#c98d93"],121,0.12),"zeraImg":("organza",["#d8bd8a"],131,0.1),"sceneImg":("jersey",["#722F37"],141,0.15)}
if __name__=="__main__":
    out={};only=sys.argv[1:]
    for k,(kind,cols,sd,ang) in JOBS.items():
        if only and k not in only: continue
        im=render(kind,cols,seed=sd,angle=ang);im.save(f"gen/{k}.jpg",quality=90);out[k]=enc(im)
    for k,(kind,cols,sd,ang) in BIG.items():
        if only and k not in only: continue
        im=render(kind,cols,W=1600,H=1100,seed=sd,angle=ang);im.save(f"gen/{k}.jpg",quality=90);out[k]=enc(im,84)
    if not only: json.dump(out,open("gen/gen.json","w"))
    print({k:len(v)//1024 for k,v in out.items()})
