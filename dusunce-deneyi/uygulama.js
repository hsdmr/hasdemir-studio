/* Düşünce Deneyi: hikâye dosyalarını (hikayeler/) okuyup oynatır. Burada hikâyeye ait hiçbir söz, renk ya da yer yoktur.
   Hikâye dosyası dışarıdan gelebildiği için metin sayfaya hiçbir zaman HTML olarak basılmaz, resim de süzülür. */
"use strict";
const $=id=>document.getElementById(id), sahne=$("sahne"), {uyar,ilkUyan,sayfalar}=Okuyucu;
let H=null, O=null, ad=null, s={}, sira=0; /* açık hikâye, oynanan kişinin hikâyesi, ad kalıbı, seçimler, sahne sırası */
let gelen=null; /* arkadaşın bağlantısıyla açıldıysa {kod, setler:{kişi:{sahne:seçenek}}} */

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
  const l=[ana,...await Promise.all(Okuyucu.ekDosyalar(ana.metin).map(async d=>({ad:d,metin:await al(d)})))];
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

/* ---- Kayıt: yalnız bu cihazda. Her kişinin yarım kalanı ayrı durur, bitenler bir arada.
   Arkadaşla oynanan, kendi başına oynadıklarına karışmaz: yarımı bağlantının adıyla durur, bitince "bitti"ye yazılmaz. ---- */
const kayitAdi=(h,ne)=>"dusunce-deneyi-"+h.kimlik+"-"+ne;
const yaz=(n,d)=>{try{localStorage.setItem(n,JSON.stringify(d))}catch(e){}}, al=n=>{try{return JSON.parse(localStorage.getItem(n))}catch(e){return null}};
const yarim=(h,o)=>kayitAdi(h,o.id+(gelen?"-"+gelen.kod:""));
const kaydet=()=>yaz(yarim(H,O),{s,sahne:O.sahneler[sira].id});
const kayitSil=()=>{try{localStorage.removeItem(yarim(H,O))}catch(e){}};
const bitenler=h=>gelen?gelen.setler:al(kayitAdi(h,"bitti"))||{};
const secenekVar=(o,sahne,sec)=>o.sahneler.some(x=>x.id===sahne&&x.secenekler.some(c=>c.id===sec));
/* Hikâye sonradan değişmiş, eski seçimlerden biri kalkmışsa kayıt sayılmaz. */
function kayitOku(h,o){
  try{
    const k=al(yarim(h,o)), i=o.sahneler.findIndex(x=>x.id===k.sahne), t=Okuyucu.yabancilar(h,o.id,bitenler(h));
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

/* ---- Arkadaşla oynama: bitirenin seçimleri bağlantının # sonrasında gider, o kısım hiçbir sunucuya ulaşmaz ---- */
function adresiYaz(kod){try{history.replaceState(null,"",kod?"#b="+kod:location.pathname+location.search)}catch(e){}}
function baglanti(kod){
  const c=document.querySelector('link[rel="canonical"]');
  return (/^https?:$/.test(location.protocol)||!c?location.origin+location.pathname:c.href)+"#b="+kod;
}
function gonderDugmesi(yazi,soz,setler){
  const b=dugme("ileri",yazi,async()=>{
    const url=baglanti(Okuyucu.bagla(H,setler)), metin=soz+" "+url;
    if(navigator.share){try{await navigator.share({text:metin});return;}catch(e){if(e.name==="AbortError")return;}}
    let oldu=false; try{await navigator.clipboard.writeText(metin);oldu=true;}catch(e){}
    let k=b.nextElementSibling; if(!k||!k.classList.contains("kopya")){k=el("div","kopya");b.after(k);}
    const y=document.createElement("textarea");y.readOnly=true;y.rows=4;y.value=metin;y.setAttribute("aria-label","Gönderilecek yazı");y.onfocus=()=>y.select();
    k.replaceChildren(el("p","dip",oldu?"Kopyalandı. Arkadaşına yapıştırıp gönder.":"Bunu kopyalayıp arkadaşına gönder."),y);
  });
  return b;
}
/* Bağlantıyla gelindiyse hikâyesini bulup açar, yoksa listeyi gösterir. */
async function acilis(){
  const kod=(location.hash.match(/^#b=(.+)$/)||[])[1];
  if(!kod) return anaSayfa();
  try{
    const kimlik=Okuyucu.bagKimligi(kod);
    for(const d of await listeOku()){
      const metin=await dosyaOku(d);
      if(Okuyucu.oku(metin).kimlik!==kimlik) continue;
      const h=await hikayeOku({ad:d,metin},dosyaOku), setler=h.hatalar.length?null:Okuyucu.coz(h,kod);
      if(!setler) return olmadi(h.hatalar);
      if(setler==="eski") return olmadi([{ne:"Hikâye, bu bağlantı gönderildikten sonra değişti. Arkadaşın yeniden oynayıp yeni bağlantı göndersin."}]);
      if(setler==="bozuk") return olmadi([{ne:"Bağlantının bir kısmı eksik. Mesajdaki bağlantıya dokunarak aç ya da arkadaşından yeniden iste."}]);
      h.listeden=true; return hikayeAc(h,{kod,setler});
    }
    olmadi([{ne:"Bu bağlantıdaki hikâye burada yok."}]);
  }catch(e){olmadi([{ne:"Hikâye açılamadı. İnternetini denetleyip sayfayı yenile."}]);}
}

/* ---- Hikâye listesi ---- */
const listeOku=async()=>(await dosyaOku("liste.txt")).split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith("//"));
async function anaSayfa(){
  gelen=null;adresiYaz("");H=O=null;ad=null;resmiKoy("");yak("");document.title="Düşünce Deneyi";
  const kutu=el("div","secenekler"), not=el("p","dip","Cevapların yalnızca bu cihazda durur. Bir arkadaşına sen göndermedikçe hiçbir yere gitmez.");
  goster([el("h1","","Düşünce Deneyi"),el("p","","Bir olayın içindeki insanlardan biri oluyorsun, ne yapacağını sen seçiyorsun. Sonra aynı olayı bir de ötekinin yerinden yaşıyorsun."),
    kutu,dugmeler(dugme("sade","Dosyadan hikâye aç",()=>$("dosya").click())),not]);
  let adlar;
  try{adlar=await listeOku();}
  catch(e){kutu.replaceChildren(el("p","","Hikâye klasörüne ulaşılamadı. Elindeki hikâye dosyasını aşağıdan açabilirsin."));return;}
  const kartlar=await Promise.all(adlar.map(async d=>{
    try{
      const h=await hikayeOku({ad:d,metin:await dosyaOku(d)},dosyaOku), b=el("button","hikaye"); h.listeden=true;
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
  gelen=null;  H=O=null;ad=null;resmiKoy("");yak("");
  const u=el("ul","yol");
  hatalar.slice(0,20).forEach(x=>{const li=el("li"),n=document.createElement("b"),y=document.createElement("span");n.textContent=(x.dosya?x.dosya+", ":"")+(x.satir?x.satir+". satır":"");y.textContent=x.ne;if(n.textContent)li.append(n);li.append(y);u.append(li);});
  goster([el("h2","","Bu hikâye açılamadı"),u,dugmeler(listeye())]);
}
async function hikayeAc(h,arkadas=null){
  if(h.hatalar.length) return olmadi(h.hatalar);
  H=h;O=null;gelen=arkadas;ad=Okuyucu.adKalibi(h);document.title="Düşünce Deneyi: "+h.baslik;
  let resim=""; try{resim=h.resim?await dosyaOku(h.resim):"";}catch(e){}
  if(H===h){resmiKoy(resim);gelen&&oynayan().length>1?yanYana():kapak();}
}

/* ---- Oyun ---- */
/* Hikâyenin kapağı: kim olacağını seçersin. */
function kapak(){
  O=null; yak("");
  const biten=bitenler(H);
  const l=Object.values(H.oyunlar).sort((a,b)=>!!a.kapali-!!b.kapali).map(o=>{
    const k=H.kisiler[o.id], b=el("button","kisi"), n=el("b","",k.ad); b.append(n);
    b.style.borderLeftColor=k.renk; if(o.ozet) b.append(...bicimle(o.ozet));
    const onun=gelen&&gelen.setler[o.id];
    b.append(el("small","",onun?(oynayan().length>1?"Oynandı":"Arkadaşın oynadı"):o.kapali||(kayitOku(H,o)?"Yarım kaldı, kaldığın yerden sürer":biten[o.id]?"Bitirdin, istersen yeniden yaşa":o.sure||"")));
    b.disabled=!!(o.kapali||onun); b.dataset.kisi=o.id; b.onclick=()=>kisiKapagi(o); return b;
  });
  goster([...(H.ustYazi?[el("p","kim",H.ustYazi)]:[]),el("h1","",H.baslik),...(gelen?[el("p","",(oynayan().length>1?gelenAdlar()+" oynandı. Kalanlardan birini seç. Onların yaptıkları hikâyenin içinde karşına çıkacak.":"Arkadaşın "+gelenAdlar()+" oldu ve seçimlerini yaptı. Sıra sende. Ne yaptığını hikâyenin içinde göreceksin."))]:H.tanitim.map(t=>el("p","",t))),
    el("h3","","Kim olacaksın?"),dugmeler(...l,listeye()),
    ...(!gelen&&H.listeden&&oynanir(H).length>1?[el("p","dip","Arkadaşınla da oynanır: sen bitir, sırayı ona gönder, o da başka biri olsun.")]:[])]);
}
const oynayan=()=>Object.keys(gelen.setler);
const gelenAdlar=()=>oynayan().map(x=>H.kisiler[x].ad).join(", ").replace(/, ([^,]*)$/," ve $1");
function kisiKapagi(o){
  O=o; yak(o.yer,o.id);
  const k=kayitOku(H,o), biten=bitenler(H), bastan=()=>{s=Okuyucu.yabancilar(H,o.id,bitenler(H));sira=0;kayitSil();oku(0);};
  const l=k?[dugme("ileri","Kaldığın yerden devam et",()=>{s=k.s;sira=k.sira;oku(0);}),dugme("","Baştan başla",bastan)]:[dugme("ileri","Başla",bastan)];
  const once=oynanir(H).filter(x=>x!==o&&biten[x.id]).map(x=>H.kisiler[x.id].ad);
  goster([el("p","kim",H.baslik),el("h1","",H.kisiler[o.id].ad),...o.tanitim.map(t=>el("p","",t)),
    dugmeler(...l,dugme("sade","Başka birini seç",kapak)),
    ...(once.length?[el("p","dip",gelen?(oynayan().length>1?gelenAdlar()+" oynandı, yaptıkları":"Arkadaşın "+gelenAdlar()+" oldu, yaptıkları")+" bu hikâyede de geçerli.":once.join(", ")+" olarak yaptığın seçimler bu hikâyede de geçerli.")]:[]),...(o.sure?[el("p","dip",o.sure+".")]:[])]);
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
const liste=l=>{const u=el("ul","yol");u.append(...l);return u;};
/* Kişinin sonundaki liste (söyleyemedikleri gibi); koşulları yalnız kendi seçimlerine baktığı için bağlantıdan da çıkar. */
function sonListesi(b,s){
  const x=(b.liste||[]).filter(y=>uyar(y.kosul,s));
  return x.length?liste(x.map(y=>el("li","",y.deger))):b["liste bossa"]?el("p","",b["liste bossa"]):null;
}
function son(){
  const benim=Object.fromEntries(Object.entries(s).filter(([n])=>!n.includes("."))), biten={...bitenler(H),[O.id]:benim};
  yak(O.yer,O.id);kayitSil();
  const arkadasla=!!gelen;
  if(arkadasla){gelen={setler:biten,kod:Okuyucu.bagla(H,biten)};adresiYaz(gelen.kod);} else yaz(kayitAdi(H,"bitti"),biten);
  const b=O.son||{}, l=[el("h2","",b.baslik||"Hikâye bitti")];
  l.push(liste(O.sahneler.filter(o=>s[o.id]).map(o=>{const li=el("li");li.append(el("b","",o.ad),el("span","",o.secenekler.find(c=>c.id===s[o.id]).yazi));return li;})));
  const x=sonListesi(b,s); if(x) l.push(el("h3","",b["liste basligi"]||""),x);
  if(b.soru) l.push(el("h3","",b["soru basligi"]||"Aklında kalsın"),el("p","",b.soru));
  if(arkadasla){l.push(ileri(oynayan().length>2?"Hepsini yan yana gör":"İkinizinkini yan yana gör",yanYana));return goster(l);}
  const kalan=oynanir(H).filter(o=>o!==O), yeni=kalan.filter(o=>!biten[o.id]), bastan=()=>kisiKapagi(O), gonder=H.listeden&&kalan.length;
  if(gonder) l.push(el("p","dip","Sırayı gönderirsen arkadaşın başka biri olur, senin yaptıkların onun hikâyesine düşer. Bitirince o da sana gönderir, ikinizin sonu yan yana gelir."));
  l.push(dugmeler(...(gonder?[gonderDugmesi("Sırayı arkadaşına gönder","“"+H.baslik+"” hikâyesinde ben "+H.kisiler[O.id].ad+" oldum. Sıra sende.",{[O.id]:benim})]:[]),
    ...(kalan.length?[yeni.length===1?dugme(gonder?"":"ileri","Şimdi "+H.kisiler[yeni[0].id].ad+" ol",()=>kisiKapagi(yeni[0])):dugme(gonder?"":"ileri","Başka biri ol",kapak)]:[]),
    dugme(kalan.length?"":"ileri","Baştan, bu kez başka seç",bastan),listeye()));
  goster(l);
}
/* Oynayanların sonu yan yana. Dönüş bağlantısı da doğrudan burayı açar, oynanmamış kişi kaldıysa buradan sürer. */
function yanYana(){
  O=null;yak("");
  const k=el("div","ikili"), adlar=oynayan(), iki=adlar.length<3;
  k.append(...adlar.map(x=>{
    const b=H.oyunlar[x].son||{}, d=el("section"), n=el("h3","",H.kisiler[x].ad);
    d.style.borderTopColor=H.kisiler[x].renk;
    d.append(n,...(b["liste basligi"]?[el("p","kim",b["liste basligi"])]:[]),sonListesi(b,gelen.setler[x])||"");return d;
  }));
  goster([el("p","kim",H.baslik),el("h2","",iki?"İkiniz de bitirdiniz":"Hepsi yan yana"),k,
    dugmeler(gonderDugmesi("Bunu arkadaşına gönder","“"+H.baslik+"” bitti, "+(iki?"ikimizin sonu":"hepsinin sonu")+" burada.",gelen.setler),...(oynanir(H).some(o=>!gelen.setler[o.id])?[dugme("","Başka biri olarak sürdür",kapak)]:[]),listeye())]);
}
addEventListener("hashchange",acilis);
acilis();
