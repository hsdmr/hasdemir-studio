/* Düşünce Deneyi: hikâye dosyalarını (hikayeler/) okuyup oynatır. Burada hikâyeye ait hiçbir söz, renk ya da yer yoktur.
   Hikâye dosyası dışarıdan gelebildiği için metin sayfaya hiçbir zaman HTML olarak basılmaz, resim de süzülür. */
"use strict";
const $=id=>document.getElementById(id), sahne=$("sahne"), {uyar,ilkUyan,sayfalar}=Okuyucu;
let H=null, O=null, ad=null, s={}, sira=0; /* açık hikâye, oynanan kişinin hikâyesi, ad kalıbı, seçimler, sahne sırası */

/* Tek dosyalık sürümde hikâyeler sayfanın içine gömülüdür (araclar/tek_dosya.cjs), yoksa hikayeler/ klasöründen okunur. */
async function dosyaOku(yol){
  const g=document.querySelector('script[data-dosya="'+CSS.escape(yol)+'"]');
  if(g) return JSON.parse(g.textContent);
  const y=await fetch("hikayeler/"+encodeURIComponent(yol),{cache:"no-cache"});
  if(!y.ok) throw new Error("“"+yol+"” bulunamadı.");
  return y.text();
}

/* Ana dosyayı ve içinde adı geçen kişi dosyalarını birlikte okur. */
async function hikayeOku(ana,al){
  const l=[ana];
  for(const d of Okuyucu.ekDosyalar(ana.metin)) l.push({ad:d,metin:await al(d)});
  return Okuyucu.oku(l);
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
/* Sayfa, kisi verilirse o kişinin renklerine bürünür; adlar açık sayfada koyu, koyu sayfada açık yazılır. */
function yak(yer,kisi){
  const st=document.body.style, k=H&&kisi?H.kisiler[kisi]:null;
  document.body.dataset.sayfa=k&&k.acik?"acik":"koyu";
  for(const r of Okuyucu.RENKLER) k?st.setProperty("--"+r,k.tonlar[r]):st.removeProperty("--"+r);
  if(H) for(const x of Object.values(H.kisiler)) st.setProperty("--k-"+x.id,k&&k.acik?x.koyu:x.renk);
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

/* ---- Kayıt: yalnız bu cihazda. Her kişinin yarım kalanı ayrı durur, bitenler bir arada ---- */
const kayitAdi=(h,ne)=>"dusunce-deneyi-"+h.kimlik+"-"+ne;
const yaz=(n,d)=>{try{localStorage.setItem(n,JSON.stringify(d))}catch(e){}}, al=n=>{try{return JSON.parse(localStorage.getItem(n))}catch(e){return null}};
const kaydet=()=>yaz(kayitAdi(H,O.id),{s,sahne:O.sahneler[sira].id});
const kayitSil=()=>{try{localStorage.removeItem(kayitAdi(H,O.id))}catch(e){}};
const bitenler=h=>al(kayitAdi(h,"bitti"))||{};
const secenekVar=(o,sahne,sec)=>o.sahneler.some(x=>x.id===sahne&&x.secenekler.some(c=>c.id===sec));
/* Hikâye sonradan değişmiş, eski seçimlerden biri kalkmışsa kayıt sayılmaz. */
function kayitOku(h,o){
  try{
    const k=al(kayitAdi(h,o.id)), i=o.sahneler.findIndex(x=>x.id===k.sahne), t=Okuyucu.yabancilar(h,o.id,bitenler(h));
    if(i<1) return null;
    for(const [n,d] of Object.entries(k.s)){
      if(n.includes(".")){const [kim,ne]=n.split(".");if(n in t&&secenekVar(h.oyunlar[kim],ne,d))t[n]=d;continue;}
      if(!secenekVar(o,n,d)) return null;
      t[n]=d;
    }
    for(let j=0;j<i;j++) if(uyar(o.sahneler[j].kosul,t)&&!t[o.sahneler[j].id]) return null;
    return uyar(o.sahneler[i].kosul,t)?{s:t,sira:i}:null;
  }catch(e){return null}
}
const oynanir=h=>Object.values(h.oyunlar).filter(o=>!o.kapali);

/* ---- Hikâye listesi ---- */
async function anaSayfa(){
  H=O=null;ad=null;resmiKoy("");yak("");document.title="Düşünce Deneyi";
  const kutu=el("div","secenekler"), not=el("p","dip","Cevapların yalnızca bu cihazda durur, hiçbir yere gönderilmez.");
  goster([el("h1","","Düşünce Deneyi"),el("p","","Bir olayın içindeki insanlardan biri oluyorsun, ne yapacağını sen seçiyorsun. Sonra aynı olayı bir de ötekinin yerinden yaşıyorsun."),
    kutu,dugmeler(dugme("sade","Dosyadan hikâye aç",()=>$("dosya").click())),not]);
  let adlar;
  try{adlar=(await dosyaOku("liste.txt")).split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith("//"));}
  catch(e){kutu.replaceChildren(el("p","","Hikâye klasörüne ulaşılamadı. Elindeki hikâye dosyasını aşağıdan açabilirsin."));return;}
  const kartlar=await Promise.all(adlar.map(async d=>{
    try{
      const h=await hikayeOku({ad:d,metin:await dosyaOku(d)},dosyaOku), b=el("button","hikaye");
      b.append(el("b","",h.baslik||d));
      if(h.ozet) b.append(h.ozet);
      const durum=h.hatalar.length?"Dosyada düzeltilecek "+h.hatalar.length+" yer var":oynanir(h).some(o=>kayitOku(h,o))?"Yarım kaldı, kaldığın yerden sürer":h.sure;
      if(durum) b.append(el("small","",durum));
      b.onclick=()=>hikayeAc(h); return b;
    }catch(e){return el("p","dip",e.message);}
  }));
  kutu.replaceChildren(...kartlar);
}
/* Birden çok dosya seçilebilir: içinde "dosya:" satırı olan ana dosyadır, öbürleri ondan istenir. */
$("dosya").onchange=async e=>{
  const l=await Promise.all([...e.target.files].map(async d=>({ad:d.name,metin:await d.text()}))); e.target.value="";
  if(!l.length) return;
  const ana=l.find(x=>Okuyucu.ekDosyalar(x.metin).length)||l[0];
  try{hikayeAc(await hikayeOku(ana,async d=>{const x=l.find(y=>y.ad===d);if(!x)throw new Error("Bu hikâye birkaç dosyadan oluşuyor. “"+d+"” dosyasını da birlikte seç.");return x.metin;}));}
  catch(x){olmadi([{ne:x.message}]);}
};
function olmadi(hatalar){
  H=O=null;ad=null;resmiKoy("");yak("");
  const u=el("ul","yol");
  hatalar.slice(0,20).forEach(x=>{const li=el("li"),n=document.createElement("b"),y=document.createElement("span");n.textContent=(x.dosya?x.dosya+", ":"")+(x.satir?x.satir+". satır":"");y.textContent=x.ne;if(n.textContent)li.append(n);li.append(y);u.append(li);});
  goster([el("h2","","Bu hikâye açılamadı"),u,dugmeler(listeye())]);
}
async function hikayeAc(h){
  if(h.hatalar.length) return olmadi(h.hatalar);
  H=h;O=null;ad=Okuyucu.adKalibi(h);document.title="Düşünce Deneyi: "+h.baslik;
  let resim=""; try{resim=h.resim?await dosyaOku(h.resim):"";}catch(e){}
  if(H===h){resmiKoy(resim);kapak();}
}

/* ---- Oyun ---- */
/* Hikâyenin kapağı: kim olacağını seçersin. */
function kapak(){
  O=null; yak("");
  const biten=bitenler(H);
  const l=Object.values(H.oyunlar).sort((a,b)=>!!a.kapali-!!b.kapali).map(o=>{
    const k=H.kisiler[o.id], b=el("button","kisi"), n=el("b","",k.ad); b.append(n);
    b.style.borderLeftColor=k.renk; if(o.ozet) b.append(...bicimle(o.ozet));
    b.append(el("small","",o.kapali||(kayitOku(H,o)?"Yarım kaldı, kaldığın yerden sürer":biten[o.id]?"Bitirdin, istersen yeniden yaşa":o.sure||"")));
    b.disabled=!!o.kapali; b.dataset.kisi=o.id; b.onclick=()=>kisiKapagi(o); return b;
  });
  goster([...(H.ustYazi?[el("p","kim",H.ustYazi)]:[]),el("h1","",H.baslik),...H.tanitim.map(t=>el("p","",t)),
    el("h3","","Kim olacaksın?"),dugmeler(...l,listeye())]);
}
function kisiKapagi(o){
  O=o; yak(o.yer,o.id);
  const k=kayitOku(H,o), biten=bitenler(H), bastan=()=>{s=Okuyucu.yabancilar(H,o.id,bitenler(H));sira=0;kayitSil();oku(0);};
  const l=k?[dugme("ileri","Kaldığın yerden devam et",()=>{s=k.s;sira=k.sira;oku(0);}),dugme("","Baştan başla",bastan)]:[dugme("ileri","Başla",bastan)];
  const once=oynanir(H).filter(x=>x!==o&&biten[x.id]).map(x=>H.kisiler[x.id].ad);
  goster([el("p","kim",H.baslik),el("h1","",H.kisiler[o.id].ad),...o.tanitim.map(t=>el("p","",t)),
    dugmeler(...l,dugme("sade","Başka birini seç",kapak)),
    ...(once.length?[el("p","dip",once.join(", ")+" olarak yaptığın seçimler bu hikâyede de geçerli.")]:[]),...(o.sure?[el("p","dip",o.sure+".")]:[])]);
}
function oku(sayfa){
  const o=O.sahneler[sira], l=sayfalar(o.metin,s); yak(ilkUyan(o.yer,s)||O.yer,O.id);
  if(sayfa===0) kaydet();
  const kacinci=O.sahneler.slice(0,sira+1).filter(x=>uyar(x.kosul,s)).length;
  const bas=sayfa===0?[el("p","kim","Sahne "+kacinci+(O.sahneSayisi?" / "+O.sahneSayisi:"")),el("h2","",o.ad)]:[];
  if(sayfa<l.length-1) return goster([...bas,...paragraflar(l[sayfa]),ileri("Devam et",()=>oku(sayfa+1))]);
  goster([...bas,...paragraflar(l[sayfa]),dugmeler(...o.secenekler.filter(c=>uyar(c.kosul,s)).map(c=>{
    const neden=ilkUyan(c.acildi,s), b=dugme(neden?"yeni":"",c.yazi,()=>sec(o,c));
    if(neden) b.append(el("small","",neden));
    b.dataset.id=c.id; return b;}))]);
}
function sec(o,c){
  s[o.id]=c.id;
  const l=[el("p","secilen",c.yazi),...paragraflar(c.sonra.filter(p=>uyar(p.kosul,s)))], sonMu=sonraki()<0;
  l.push(ileri(sonMu?"Bitir":"Devam et",ilerle));
  goster(l);
}
function sonraki(){for(let i=sira+1;i<O.sahneler.length;i++) if(uyar(O.sahneler[i].kosul,s)) return i; return -1;}
function ilerle(){const i=sonraki();if(i<0) return son();sira=i;oku(0);}
function son(){
  const biten=bitenler(H); biten[O.id]=Object.fromEntries(Object.entries(s).filter(([n])=>!n.includes("."))); yaz(kayitAdi(H,"bitti"),biten);
  yak(O.yer,O.id);kayitSil();
  const b=O.son||{}, liste=l=>{const u=el("ul","yol");u.append(...l);return u;}, l=[el("h2","",b.baslik||"Hikâye bitti")];
  l.push(liste(O.sahneler.filter(o=>s[o.id]).map(o=>{const li=el("li");li.append(el("b","",o.ad),el("span","",o.secenekler.find(c=>c.id===s[o.id]).yazi));return li;})));
  if(b.liste){
    const x=b.liste.filter(y=>uyar(y.kosul,s));
    if(x.length||b["liste bossa"]) l.push(el("h3","",b["liste basligi"]||""),x.length?liste(x.map(y=>el("li","",y.deger))):el("p","",b["liste bossa"]));
  }
  if(b.soru) l.push(el("h3","",b["soru basligi"]||"Aklında kalsın"),el("p","",b.soru));
  const kalan=oynanir(H).filter(o=>o!==O), yeni=kalan.filter(o=>!biten[o.id]), bastan=()=>kisiKapagi(O);
  if(yeni.length===1){const k=H.kisiler[yeni[0].id];l.push(dugmeler(dugme("ileri","Şimdi "+k.ad+" ol",()=>kisiKapagi(yeni[0])),dugme("","Baştan, bu kez başka seç",bastan),listeye()));}
  else l.push(dugmeler(...(kalan.length?[dugme("ileri","Başka biri ol",kapak)]:[]),dugme(kalan.length?"":"ileri","Baştan, bu kez başka seç",bastan),listeye()));
  goster(l);
}
anaSayfa();
