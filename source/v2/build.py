import json, sys
sp, out = sys.argv[1], sys.argv[2]
G = json.load(open(sp+"/gen/gen.json")); G.update(json.load(open(sp+"/gen/gen2.json"))); I = json.load(open(sp+"/ig/imgs2.json"))
def P(id,name,col,cat,price,colors,desc,img,mrp=0,more=(),badge=""):
    return {"badge":badge,"id":id,"name":name,"collection":col,"category":cat,"price":price,"mrp":mrp,"colors":colors,"desc":desc,"imgs":[G[id]]+[G[m] for m in more],"swatch":"#7d6a58","inStock":True,"checkPrice":True}
products=[
 P("tie-cap","Tie Back Cap","MOJA","Caps",249,"Black","Jersey under-cap with long ties. Snug, breathable and holds your hijab in place.","cap-tie",more=("tie-cap-2",),badge="New"),
 P("hijab-cap","Hijab Cap · Jersey Cotton","MOJA","Caps",199,"Black","Soft cotton jersey cap with an elastic back. Packed in a zip pouch.","cap-pack",badge="New"),
 P("moja-shimmer","MOJA Shimmer Hijab","MOJA","Shimmer",449,"Ethnic Gold, Midnight Navy, Cream","Crinkled shimmer that ties into a perfect bow and catches the light.","gold",more=("moja-shimmer-2",),badge="New"),
 P("zera-sky","Organza Shimmer Hijab","ZERA","Shimmer",549,"Sky Blue","Airy organza with a soft shimmer that catches the light.","zera-sky"),
 P("moja-rose","Premium Jersey Hijab","MOJA","Jersey",399,"Rose","Stretchy, breathable jersey that stays put without pins.","jersey-rose"),
 P("zera-satin","Satin Hijab","ZERA","Satin",499,"Steel Blue","Fluid satin with a gentle sheen for weddings and Eid.","zera-satin"),
 P("moja-lilac","Premium Jersey Hijab","MOJA","Jersey",399,"Lilac","The colour you fall for on first sight. Soft and matte.","lilac"),
 P("moja-wine","Premium Jersey Hijab","MOJA","Jersey",399,"Wine","Deep wine jersey for everyday elegance.","wine"),
 P("moja-duo","Premium Jersey Hijab","MOJA","Jersey",399,"Midnight Navy, Black","The everyday essentials, in classic dark shades.","moja-duo"),
 P("pearl-chiffon","Pearl Chiffon Hijab","","Chiffon",349,"Ivory","Light, sheer chiffon. Gift-ready in its own pouch.","chiffon"),
 P("zera-gift","Organza Shimmer Gift Pack","ZERA","Shimmer",599,"Powder Blue, Blush","Our ZERA shimmer in a signature pouch, ready to gift.","zera-pack"),
]
SW={"tie-cap":"#3a3838","hijab-cap":"#343232","moja-shimmer":"#c99a52","zera-sky":"#a9c4dc","moja-rose":"#c98d93","zera-satin":"#5f7a96","moja-lilac":"#b7a3c9","moja-wine":"#6a1f30","moja-duo":"#2c3a5c","pearl-chiffon":"#efe6d4","zera-gift":"#b9cfe3"}
for p in products: p["swatch"]=SW.get(p["id"],p["swatch"])
settings={"storeName":"ZANAAH","byline":"by Sana","tagline":"Premium everyday hijabs",
 "intro":"Soft, comfortable and easy to style. MOJA jersey and ZERA shimmer, chosen by Sana and shipped across India.",
 "storyTitle":"Chosen by Sana, worn every day",
 "story":"ZANAAH began with a simple wish: hijabs that feel premium on an ordinary Tuesday, not just on special days.\n\nEvery piece is picked by hand, felt, draped and tested before it reaches you. If it isn't soft, breathable and easy to style, it doesn't make the edit.",
 "signature":"Sana","mojaText":"Premium jersey hijabs. Stretchy, breathable and pin-free.","zeraText":"Exclusive organza shimmer and satin for days that deserve a little light.",
 "currency":"₹","delivery":60,"freeAbove":999,"upiId":"","payee":"Zanaah Clothing","qr":"","whatsapp":"917510489012","instagram":"zanaah.clothing",
 "storyImg":I["sana"],"mojaImg":G["mojaImg"],"zeraImg":G["zeraImg"]}
data={"v":2,"settings":settings,"products":products}
t=open(sp+"/template.html",encoding="utf8").read()
j=json.dumps(data,ensure_ascii=False).replace("<","\u003c")
open(out,"w",encoding="utf8").write(t.replace("__ZDATA__",j))
print(len(t)//1024+len(j)//1024,"KB")
