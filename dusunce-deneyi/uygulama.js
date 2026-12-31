/* Düşünce Deneyi: hikâye dosyalarını (hikayeler/) okuyup oynatır. Burada hikâyeye ait hiçbir söz, renk ya da yer yoktur.
   Hikâye dosyası dışarıdan gelebildiği için metin sayfaya hiçbir zaman HTML olarak basılmaz, resim de süzülür. */
"use strict";
const $=id=>document.getElementById(id), sahne=$("sahne"), {uyar,ilkUyan,sayfalar}=Okuyucu;
let H=null, ad=null, resim="", s={}, sira=0; /* açık hikâye, ad kalıbı, seçimler, sahne sırası */

/* Tek dosyalık sürümde hikâyeler sayfanın içine gömülüdür (araclar/tek_dosya.cjs), yoksa hikayeler/ klasöründen okunur. */
async function dosyaOku(yol){
  const g=document.querySelector('script[data-dosya="'+CSS.escape(yol)+'"]');
  if(g) return JSON.parse(g.textContent);
  const y=await fetch("hikayeler/"+encodeURIComponent(yol),{cache:"no-cache"});
  if(!y.ok) throw new Error("“"+yol+"” bulunamadı.");
  return y.text();
}

/* ---- Metni ekrana çevirme ---- */
function adlariBoya(t){
  if(!ad||!ad.kalip) return [t];
  const l=[]; let son=0;
  for(const m of t.matchAll(ad.kalip)){
    const b=document.createElement("b"); b.className="ad"; b.style.color="var(--k-"+ad.sahip(m[0])+")"; b.textContent=m[0];
    l.push(t.slice(son,m.index),b); son=m.index+m[0].length;
  }
  l.push(t.slice(son)); return l;
}
/* ==sonradan öğrenilen söz== altı çizili, ____ ise "burada bir şeyi atladı" boşluğu olur. */
function bicimle(t){
  return t.split(/(==.+?==|_{4,})/).flatMap(p=>{
    if(/^_{4,}$/.test(p)){const b=el("span","bosluk");b.setAttribute("role","img");b.setAttribute("aria-label","Burada bir şeyi atladı");return [b];}
    if(/^==.+==$/.test(p)){const m=document.createElement("mark");m.append(...adlariBoya(p.slice(2,-2)));return [m];}
    return adlariBoya(p);
  });
}
function el(etiket,sinif,yazi){const e=document.createElement(etiket);if(sinif)e.className=sinif;if(yazi!==undefined)e.append(...bicimle(yazi));return e;}
function goster(parcalar){sahne.replaceChildren(...parcalar);scrollTo(0,0);}
const paragraflar=l=>l.map(p=>el("p",p.dip?"dip":"",p.yazi));
function dugmeler(...l){const k=el("div","secenekler");k.append(...l);return k;}
function dugme(sinif,yazi,is){const b=el("button",sinif,yazi);b.onclick=is;return b;}
const ileri=(yazi,is)=>dugmeler(dugme("ileri",yazi,is));
const listeye=()=>dugme("sade","Bütün hikâyeler",anaSayfa);

/* ---- Renkler ve resim ---- */
function yak(yer,bakis,kim){
  const st=document.body.style, kisiler=H?Object.values(H.kisiler):[];
  document.body.dataset.bakis=bakis;
  const ton=bakis==="o"?H.kisiler[kim].tonlar:(H&&H.kisiler.sen?H.kisiler.sen.tonlar:{});
  for(const r of Okuyucu.RENKLER) ton[r]?st.setProperty("--"+r,ton[r]):st.removeProperty("--"+r);
  for(const k of kisiler) if(k.renk) st.setProperty("--k-"+k.id,bakis==="o"?k.koyu:k.renk);
  document.querySelectorAll("#resim [data-yer]").forEach(g=>g.classList.toggle("yanik",g.dataset.yer===yer));
}
const SVG_OLUR=new Set(["svg","g","path","rect","circle","ellipse","line","polyline","polygon","text","tspan","title"]);
const SVG_ALAN=/^(xmlns|viewBox|role|aria-label|class|data-yer|data-kisi|d|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|dx|dy|width|height|points|transform|text-anchor|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|opacity|preserveAspectRatio)$/;
function resmiKoy(metin){
  $("resim").replaceChildren();
  if(!metin) return;
  const k=new DOMParser().parseFromString(metin,"image/svg+xml").documentElement;
  if(k.nodeName!=="svg") return;
  for(const e of [k,...k.querySelectorAll("*")]){
    if(!SVG_OLUR.has(e.nodeName)){e.remove();continue;}
    for(const a of [...e.attributes]) if(!SVG_ALAN.test(a.name)||/url\(/i.test(a.value)) e.removeAttribute(a.name);
  }
  k.querySelectorAll("[data-kisi]").forEach(e=>{if(H.kisiler[e.dataset.kisi])e.style.fill="var(--k-"+e.dataset.kisi+")";});
  $("resim").append(document.importNode(k,true));
}

/* ---- Kayıt: yalnız bu cihazda ---- */
const kayitAdi=h=>"dusunce-deneyi-"+h.kimlik;
function kaydet(){try{localStorage.setItem(kayitAdi(H),JSON.stringify({s,sahne:H.sahneler[sira].id}))}catch(e){}}
function kayitSil(){try{localStorage.removeItem(kayitAdi(H))}catch(e){}}
/* Hikâye sonradan değişmiş, eski seçimlerden biri kalkmışsa kayıt sayılmaz. */
function kayitOku(h){
  try{
    const k=JSON.parse(localStorage.getItem(kayitAdi(h))), i=k.sahne?h.sahneler.findIndex(o=>o.id===k.sahne):k.sira, t={};
    if(!(i>0&&i<h.sahneler.length)) return null;
    for(const [n,d] of Object.entries(k.s)){
      if(n[0]==="_") continue; /* ilk sürümün kaydı seçilen sözü de tutuyordu */
      if(!h.sahneler.some(o=>o.id===n&&o.secenekler.some(c=>c.id===d))) return null;
      t[n]=d;
    }
    for(let j=0;j<i;j++) if(uyar(h.sahneler[j].kosul,t)&&!t[h.sahneler[j].id]) return null;
    return uyar(h.sahneler[i].kosul,t)?{s:t,sira:i}:null;
  }catch(e){return null}
}

/* ---- Hikâye listesi ---- */
async function anaSayfa(){
  H=null;ad=null;resmiKoy("");yak("","sen");document.title="Düşünce Deneyi";
  const kutu=el("div","secenekler"), not=el("p","dip","Cevapların yalnızca bu cihazda durur, hiçbir yere gönderilmez.");
  goster([el("h1","","Düşünce Deneyi"),el("p","","Bir olayın içine giriyorsun, ne yapacağını sen seçiyorsun. Sonra aynı olayı bir de ötekinden dinliyorsun."),
    kutu,dugmeler(dugme("sade","Dosyadan hikâye aç",()=>$("dosya").click())),not]);
  let adlar;
  try{adlar=(await dosyaOku("liste.txt")).split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith("//"));}
  catch(e){kutu.replaceChildren(el("p","","Hikâye klasörüne ulaşılamadı. Elindeki hikâye dosyasını aşağıdan açabilirsin."));return;}
  const kartlar=await Promise.all(adlar.map(async d=>{
    try{
      const metin=await dosyaOku(d), h=Okuyucu.oku(metin), b=el("button","hikaye");
      b.append(el("b","",h.baslik||d));
      if(h.ozet) b.append(h.ozet);
      const durum=h.hatalar.length?"Dosyada düzeltilecek "+h.hatalar.length+" yer var":kayitOku(h)?"Yarım kaldı, kaldığın yerden sürer":h.sure;
      if(durum) b.append(el("small","",durum));
      b.onclick=()=>hikayeAc(metin,d); return b;
    }catch(e){return el("p","dip",e.message);}
  }));
  kutu.replaceChildren(...kartlar);
}
$("dosya").onchange=async e=>{const d=e.target.files[0];e.target.value="";if(d) hikayeAc(await d.text(),d.name);};

async function hikayeAc(metin,dosyaAdi){
  const h=Okuyucu.oku(metin);
  if(h.hatalar.length){
    H=null;ad=null;resmiKoy("");yak("","sen");
    const u=el("ul","yol");
    h.hatalar.slice(0,20).forEach(x=>{const li=el("li"),n=document.createElement("b"),y=document.createElement("span");n.textContent=x.satir+". satır";y.textContent=x.ne;li.append(n,y);u.append(li);});
    return goster([el("p","kim",dosyaAdi),el("h2","","Bu dosyada düzeltilecek yerler var"),u,dugmeler(listeye())]);
  }
  H=h;ad=Okuyucu.adKalibi(h);document.title="Düşünce Deneyi: "+h.baslik;
  try{resim=h.resim?await dosyaOku(h.resim):"";}catch(e){resim="";}
  if(H===h){resmiKoy(resim);kapak();}
}

/* ---- Oyun ---- */
function kapak(){
  yak("sen","sen");
  const k=kayitOku(H), bastan=()=>{s={};sira=0;kayitSil();oku(0);};
  const l=k?[dugme("ileri","Kaldığın yerden devam et",()=>{s=k.s;sira=k.sira;oku(0);}),dugme("","Baştan başla",bastan)]:[dugme("ileri","Başla",bastan)];
  goster([...(H.ustYazi?[el("p","kim",H.ustYazi)]:[]),el("h1","",H.baslik),...H.tanitim.map(t=>el("p","",t)),
    dugmeler(...l,listeye()),...(H.sure?[el("p","dip",H.sure+".")]:[])]);
}
function oku(sayfa){
  const o=H.sahneler[sira], l=sayfalar(o.metin,s); yak(ilkUyan(o.yer,s),"sen");
  if(sayfa===0) kaydet();
  const kacinci=H.sahneler.slice(0,sira+1).filter(x=>uyar(x.kosul,s)).length;
  const bas=sayfa===0?[el("p","kim","Sahne "+kacinci+(H.sahneSayisi?" / "+H.sahneSayisi:"")),el("h2","",o.ad)]:[];
  if(sayfa<l.length-1) return goster([...bas,...paragraflar(l[sayfa]),ileri("Devam et",()=>oku(sayfa+1))]);
  goster([...bas,...paragraflar(l[sayfa]),dugmeler(...o.secenekler.filter(c=>uyar(c.kosul,s)).map(c=>{
    const neden=ilkUyan(c.acildi,s), b=dugme(neden?"yeni":"",c.yazi,()=>sec(o,c));
    if(neden) b.append(el("small","",neden));
    b.dataset.id=c.id; return b;}))]);
}
function sec(o,c){
  s[o.id]=c.id;
  const l=[el("p","secilen",c.yazi),...paragraflar(c.sonra.filter(p=>uyar(p.kosul,s)))], sonMu=sonraki()<0;
  if(o.goz) l.push(ileri("Bir de ondan dinle",()=>goz(o,0)));
  else{
    if(o["kapali goz"]){const b=dugme("","Bir de ondan dinle",null);b.disabled=true;l.push(dugmeler(b),el("p","dip",o["kapali goz"]));}
    l.push(ileri(sonMu?"Bitir":"Devam et",ilerle));
  }
  goster(l);
}
function goz(o,sayfa){
  const kisi=H.kisiler[o.goz.kim]; yak(ilkUyan(o.goz.yer,s),"o",kisi.id);
  const l=sayfalar(o.goz.sayfalar,s), bas=sayfa===0?[el("p","kim","Onun gözünden"),el("h2","",kisi.ad)]:[];
  goster([...bas,...paragraflar(l[sayfa]),ileri("Devam et",()=>sayfa<l.length-1?goz(o,sayfa+1):ilerle())]);
}
function sonraki(){for(let i=sira+1;i<H.sahneler.length;i++) if(uyar(H.sahneler[i].kosul,s)) return i; return -1;}
function ilerle(){const i=sonraki();if(i<0) return son();sira=i;oku(0);}
function son(){
  yak("sen","sen");kayitSil();
  const b=H.son||{}, liste=l=>{const u=el("ul","yol");u.append(...l);return u;}, l=[el("h2","",b.baslik||"Hikâye bitti")];
  l.push(liste(H.sahneler.filter(o=>s[o.id]).map(o=>{const li=el("li");li.append(el("b","",o.ad),el("span","",o.secenekler.find(c=>c.id===s[o.id]).yazi));return li;})));
  if(b.liste){
    const x=b.liste.filter(y=>uyar(y.kosul,s));
    if(x.length||b["liste bossa"]) l.push(el("h3","",b["liste basligi"]||""),x.length?liste(x.map(y=>el("li","",y.deger))):el("p","",b["liste bossa"]));
  }
  if(b.soru) l.push(el("h3","",b["soru basligi"]||"Aklında kalsın"),el("p","",b.soru));
  l.push(dugmeler(dugme("ileri","Baştan, bu kez başka seç",()=>{s={};sira=0;oku(0);}),listeye()));
  goster(l);
}
anaSayfa();
