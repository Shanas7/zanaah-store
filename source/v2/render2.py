"""Photo-style fabric renders: irregular drapery, weave micro-texture, soft studio light, depth of field, film grade."""
import numpy as np, json, io, base64, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

def lin(h):
    h=h.lstrip('#');c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)

def aniso_noise(rng,H,W,sx,sy):
    n=rng.standard_normal((H,W)).astype(np.float32)
    n=gaussian_filter(n,(sy,sx));return n/(n.std()+1e-6)

M={ # material
 "jersey": dict(fold=1.0,soft=3.0,micro=.010,mtype="knit",wrap=.45,amb=.10,shin=10,spec=.10,sheen=.30,gl=0),
 "satin":  dict(fold=1.0,soft=2.6,micro=.002,mtype="weft",wrap=.30,amb=.07,shin=34,spec=.75,sheen=.10,gl=0),
 "shimmer":dict(fold=.9,soft=1.8,micro=.020,mtype="crinkle",wrap=.30,amb=.08,shin=30,spec=1.0,sheen=.20,gl=1.0),
 "organza":dict(fold=.9,soft=1.6,micro=.014,mtype="crinkle",wrap=.40,amb=.14,shin=26,spec=.8,sheen=.25,gl=.7),
 "chiffon":dict(fold=.8,soft=2.4,micro=.004,mtype="grid",wrap=.55,amb=.16,shin=18,spec=.35,sheen=.25,gl=0),
}
def render(kind,colors,W=1000,H=1250,seed=1,angle=0.0):
    m=M[kind];rng=np.random.default_rng(seed)
    S=2  # supersample-free: work at full res
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    # rotate coordinates for fold direction
    ca,sa=np.cos(angle),np.sin(angle);cx,cy=W/2,H/2
    u=(xx-cx)*ca+(yy-cy)*sa+cx; v=-(xx-cx)*sa+(yy-cy)*ca+cy
    # irregular folds: elongated noise along v, domain-warped
    base=np.zeros((H,W),np.float32)
    big=aniso_noise(rng,H,W,95,330)*1.0+aniso_noise(rng,H,W,45,190)*.45+aniso_noise(rng,H,W,18,90)*.15
    warp=aniso_noise(rng,H,W,120,120)*70
    coords=np.array([np.clip(v,0,H-1),np.clip(u+warp,0,W-1)])
    h=map_coordinates(big,coords,order=1,mode='reflect')
    # sharpen ridges a little (fabric creases)
    h=np.sign(h)*np.abs(h)**0.85*m["fold"]*60
    h=gaussian_filter(h,m["soft"])
    # micro texture
    if m["mtype"]=="knit":
        mt=np.sin(2*np.pi*u/3.2)*0.5+np.sin(2*np.pi*(v/3.0+0.5*np.sin(2*np.pi*u/6.4)))*0.5
    elif m["mtype"]=="weft":
        mt=np.sin(2*np.pi*v/2.2)
    elif m["mtype"]=="grid":
        mt=np.sin(2*np.pi*u/2.6)*np.sin(2*np.pi*v/2.6)
    else:
        n=aniso_noise(rng,H,W,1.2,9)
        mt=np.sin(2*np.pi*(u/7.0+n*0.35))
    h2=h+mt*m["micro"]*60
    gy,gx=np.gradient(h2)
    N=np.dstack([-gx,-gy,np.full_like(h,1.0)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
    L=np.array([-.55,-.62,.56]);L/=np.linalg.norm(L)
    F=np.array([.7,.3,.65]);F/=np.linalg.norm(F)
    V=np.array([0,0,1.]);Hh=(L+V)/np.linalg.norm(L+V)
    w=m["wrap"];d1=np.clip((N@L+w)/(1+w),0,1);d2=np.clip(N@F,0,1)
    nh=np.clip(N@Hh,0,1);nv=np.clip(N@V,0,1)
    cav=gaussian_filter(h,25)-h;ao=np.clip(1-cav/55,0.45,1.06)
    c0=lin(colors[0])
    if len(colors)>1:
        bd=(u-W*0.52+30*np.sin(v/140));mk=1/(1+np.exp(-bd/3.0))
        alb=c0*(1-mk[...,None])+lin(colors[1])*mk[...,None]
        ao=ao*(1-0.5*np.exp(-((bd-6)/12)**2)*mk)
    else: alb=np.broadcast_to(c0,(H,W,3)).astype(np.float32)
    # subtle dye variation
    alb=alb*(1+0.05*aniso_noise(rng,H,W,80,80)[...,None])
    metal=kind in("shimmer","organza")
    sc=(0.4+0.6*alb/np.maximum(alb.max(axis=2,keepdims=True),1e-3)) if metal else np.array([1,.97,.93])
    spec=(nh**m["shin"])[...,None]*m["spec"]*sc
    sheen=((1-nv)**2.5)[...,None]*m["sheen"]*(0.5+0.5*alb)
    col=alb*(m["amb"]+1.05*d1[...,None]+0.22*d2[...,None])*ao[...,None]+spec*ao[...,None]+sheen
    if m["gl"]:
        g=(rng.random((H,W))>0.9975).astype(np.float32)*rng.random((H,W)).astype(np.float32)
        g=gaussian_filter(g,0.8)*10*(0.2+3*nh**12)
        col+=g[...,None]*m["gl"]*sc
    # depth of field: sharp band through centre, soft top & bottom
    blur=np.dstack([gaussian_filter(col[...,i],7) for i in range(3)])
    dof=np.clip((np.abs((yy/H-0.52)+(xx/W-.5)*0.25)-0.22)/0.25,0,1)[...,None]
    col=col*(1-dof)+blur*dof
    # filmic + warm grade
    col=col*1.1;col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14)
    col=np.clip(col,0,1)
    srgb=np.where(col<=0.0031308,col*12.92,1.055*col**(1/2.4)-0.055)
    srgb=srgb*np.array([1.02,1.0,0.97])+np.array([0.012,0.008,0.004])
    r=np.sqrt(((xx/W-.5)*1.0)**2+((yy/H-.5)*0.9)**2)
    srgb*=(1-0.28*np.clip(r-.3,0,1)**1.5)[...,None]
    srgb+=rng.normal(0,0.012,(H,W,1))*np.array([1,1,1])
    return Image.fromarray((np.clip(srgb,0,1)*255+.5).astype(np.uint8))

def enc(im,q=86):
    b=io.BytesIO();im.save(b,"JPEG",quality=q,optimize=True,progressive=True);return "data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()

JOBS={
 "tie-cap":("jersey",["#363434"],11,.15),"tie-cap-2":("jersey",["#363434"],12,-.4),"hijab-cap":("jersey",["#302e2e"],13,.5),
 "moja-shimmer":("shimmer",["#c99a52"],21,.2),"moja-shimmer-2":("shimmer",["#26324f","#efe3c2"],22,.1),
 "zera-sky":("organza",["#a9c4dc"],31,-.2),"moja-rose":("jersey",["#c98d93"],41,.3),"zera-satin":("satin",["#5f7a96"],51,-.1),
 "moja-lilac":("jersey",["#b7a3c9"],61,.1),"moja-wine":("jersey",["#4a1622"],71,-.3),"moja-duo":("jersey",["#26324f","#302e2e"],81,.05),
 "pearl-chiffon":("chiffon",["#efe6d4"],91,.25),"zera-gift":("organza",["#b9cfe3","#e6c2c0"],101,.1),
}
BIG={"mojaImg":("jersey",["#6e2434","#c98d93"],121,1.45),"zeraImg":("shimmer",["#d8bd8a"],131,1.5)}
if __name__=="__main__":
    only=sys.argv[1:];out={}
    try: out=json.load(open("gen/gen2.json"))
    except Exception: pass
    for k,(kind,cols,sd,ang) in JOBS.items():
        if only and k not in only: continue
        im=render(kind,cols,seed=sd,angle=ang);im.save(f"gen/r2-{k}.jpg",quality=90);out[k]=enc(im)
    for k,(kind,cols,sd,ang) in BIG.items():
        if only and k not in only: continue
        im=render(kind,cols,W=1600,H=1100,seed=sd,angle=ang);im.save(f"gen/r2-{k}.jpg",quality=90);out[k]=enc(im,84)
    json.dump(out,open("gen/gen2.json","w"))
    print({k:len(v)//1024 for k,v in out.items()})
