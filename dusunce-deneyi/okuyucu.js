/* Hikâye dosyasını (.txt) okur, uygulamanın oynatacağı yapıya çevirir. Yazım kuralları: NASIL_YAZILIR.md
   Hem tarayıcıda (window.Okuyucu) hem araclar/ içindeki node betiklerinde kullanılır. */
(function(kok){
"use strict";
const HARF={"ı":"i","ş":"s","ğ":"g","ü":"u","ö":"o","ç":"c","â":"a","î":"i","û":"u"};
/* "KOŞUL", "koşul" ve "kosul" aynı sayılsın diye. */
const sade=t=>t.trim().toLocaleLowerCase("tr").replace(/[ışğüöçâîû]/g,h=>HARF[h]).replace(/\s+/g," ");

const RENKLER=["zemin","yazi","soluk","cizgi","dugme","vurgu","duvar","cam"];
const ALANLAR={
  hikaye:["kimlik","baslik","ust yazi","ozet","tanitim","sure","resim","dosya"],
  kisi:["ad","metindeki adlari","renk","koyu",...RENKLER],
  oyna:["ozet","tanitim","sure","sahne sayisi","yer","kapali"],
  sahne:["ad","yer","kosul","huyu"],
  secenek:["yazi","kosul","acildi"],
  son:["baslik","liste basligi","liste","liste bossa","soru basligi","soru"]
};
const COKLU=new Set(["tanitim","dosya","yer","acildi","liste"]);
const KOSULLU=new Set(["yer","acildi","liste"]);

function karistir(renk,oteki,oran){
  const p=r=>[1,3,5].map(i=>parseInt(r.slice(i,i+2),16)), a=p(renk), b=p(oteki);
  return "#"+a.map((x,i)=>Math.round(x+(b[i]-x)*oran).toString(16).padStart(2,"0")).join("");
}
const isik=r=>{const [a,b,c]=[1,3,5].map(i=>{const x=parseInt(r.slice(i,i+2),16)/255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*a+.7152*b+.0722*c;};
/* Kişinin yalnız "renk"i yazılmışsa sayfasının öbür tonlarını ondan çıkarır. */
function tonlar(k){
  const r=k.renk, siyah="#000000", v={zemin:r,yazi:"#1c1813",vurgu:"#1c1813",soluk:karistir(r,siyah,.64),cizgi:karistir(r,siyah,.28),
    dugme:karistir(r,"#ffffff",.35),duvar:karistir(r,siyah,.15),cam:karistir(r,siyah,.45)};
  for(const a of RENKLER) if(k[a]) v[a]=k[a];
  return v;
}

/* "zarf=al|geri & simit!=kiz veya selim.telefon=sor" -> gruplar: bir grubun hepsi birden doğruysa koşul tutar.
   Noktalı ad (selim.telefon) başka birinin hikâyesindeki seçimdir. */
function kosulOku(t){
  return t.split(/\sveya\s/iu).map(g=>g.split("&").map(p=>{
    const m=p.trim().match(/^([^=!|]+?)\s*(!?=)\s*([^=!]+)$/);
    if(!m) throw new Error("“"+t.trim()+"” koşulu anlaşılmadı. Örnek: {zarf=al} ya da {zarf=al|geri & simit!=kiz}");
    return {sahne:sade(m[1]),esit:m[2]==="=",degerler:m[3].split("|").map(sade)};
  }));
}
const uyar=(k,s)=>!k||k.some(g=>g.every(p=>p.degerler.includes(s[p.sahne])===p.esit));
const birles=(a,b)=>a&&b?a.flatMap(x=>b.map(y=>[...x,...y])):a||b||null;
const ilkUyan=(l,s)=>{const x=(l||[]).find(y=>uyar(y.kosul,s));return x?x.deger:undefined;};
/* Seçimlere göre görünecek sayfalar; boş kalan sayfa atlanır. */
const sayfalar=(l,s)=>l.map(p=>p.filter(x=>uyar(x.kosul,s))).filter(p=>p.length);

/* Ana dosyanın "dosya:" satırlarında adı geçen öbür dosyalar. */
const ekDosyalar=metin=>metin.split(/\r?\n/).map(x=>x.match(/^\s*dosya\s*:\s*(\S.*?)\s*$/iu)).filter(Boolean).map(m=>m[1]);

/* Girdi: tek metin ya da [{ad,metin},…]; önce ana dosya, sonra kişilerin dosyaları. */
function oku(girdi){
  const dosyalar=typeof girdi==="string"?[{ad:"",metin:girdi}]:girdi;
  let sd=0; /* okunan dosyanın sırası */
  const hatalar=[], hata=(satir,ne,d=sd)=>hatalar.push({sd:d,dosya:dosyalar[d].ad,satir,ne});
  const h={kimlik:"",kisiler:{},oyunlar:{},resim:""}, bas={};
  const kosullar=[]; /* sonda denetlenir */
  let tur="", hedef=null, oyun=null, sahne=null, yazi=null, blok=null, no=0;
  const kosul=(t,kendisi)=>{try{const k=kosulOku(t),n=oyun?oyun.sahneler.length:0;kosullar.push({sd,satir:no,kosul:k,oyun,sira:sahne&&tur!=="son"?n-1:n,kendisi,son:tur==="son"});return k;}catch(e){hata(no,e.message);return null;}};
  const yaziBaslat=()=>{yazi=[[]];blok=null;return yazi;};

  function alan(satir){
    const m=satir.match(/^([\p{L} ]+?)\s*(?:\{([^}]*)\})?\s*:\s*(.*)$/u);
    if(!m) return false;
    const ad=sade(m[1]);
    if(!ALANLAR[tur]||!ALANLAR[tur].includes(ad)) return false;
    let k=null;
    if(m[2]!==undefined){
      if(!KOSULLU.has(ad)) hata(no,"“"+m[1].trim()+"” alanına koşul konmaz.");
      k=kosul(m[2],false);
    }
    const deger=m[3].trim();
    if(!deger){hata(no,"“"+m[1].trim()+"” boş kalmış.");return true;}
    if(tur==="kisi"&&(ad==="renk"||ad==="koyu"||RENKLER.includes(ad))&&!/^#[0-9a-f]{6}$/i.test(deger)){hata(no,"“"+deger+"” renk değil. Örnek: #f29b76");hedef[ad]="#cccccc";return true;}
    if(COKLU.has(ad)) (hedef[ad]=hedef[ad]||[]).push({kosul:k,deger,satir:no});
    else if(hedef[ad]!==undefined) hata(no,"“"+m[1].trim()+"” iki kere yazılmış.");
    else hedef[ad]=ad==="kosul"?kosul(deger):deger;
    return true;
  }

  for(sd=0;sd<dosyalar.length;sd++){ no=0;tur="";hedef=oyun=sahne=yazi=blok=null;
  for(const ham of dosyalar[sd].metin.replace(/^\uFEFF/,"").split(/\r?\n/)){
    no++;
    const satir=ham.trim();
    if(!satir||satir.startsWith("//")) continue;
    let m=satir.match(/^(#{1,2})\s*(\S+)\s*(.*)$/);
    if(m){
      const ad=sade(m[2]), id=sade(m[3]); yazi=null; blok=null;
      if(m[1]==="#"){
        tur=ad;
        if(ad!=="sahne") sahne=null;
        if(ad==="hikaye") hedef=bas;
        else if(ad==="kisi"){
          if(!id) hata(no,"Kişinin kısa adı yok. Örnek: # KİŞİ emre");
          if(h.kisiler[id]) hata(no,"“"+id+"” kişisi iki kere yazılmış.");
          hedef=h.kisiler[id]={id,sd,satir:no};
        }else if(ad==="oyna"){
          if(h.oyunlar[id]) hata(no,"“"+id+"” için ikinci OYNA var.");
          hedef=oyun=h.oyunlar[id]={id,sd,satir:no,sahneler:[],son:null,yabanci:new Set()};
        }else if((ad==="sahne"||ad==="son")&&!oyun){hata(no,"“# "+m[2]+"” bir # OYNA başlığının altında olmalı.");tur="";hedef=null;
        }else if(ad==="sahne"){
          if(!id||/[=|&!{}.\s]/.test(id)) hata(no,"Sahnenin kısa adı tek kelime olmalı. Örnek: # SAHNE telefon");
          if(oyun.sahneler.some(o=>o.id===id)) hata(no,"“"+id+"” sahnesi iki kere yazılmış.");
          sahne=hedef={id,satir:no,metin:null,secenekler:[]}; oyun.sahneler.push(sahne);
        }else if(ad==="son") hedef=oyun.son={satir:no};
        else {hata(no,"“"+m[2]+"” başlığı bilinmiyor. Olanlar: HİKÂYE, KİŞİ, OYNA, SAHNE, SON"); tur=""; hedef=null;}
      }else{
        if(!sahne){hata(no,"“## "+m[2]+"” bir sahnenin içinde olmalı.");tur="";hedef=null;continue;}
        tur=ad;
        if(ad==="metin"){hedef=null;if(sahne.metin)hata(no,"Bu sahnede ikinci METİN var.");sahne.metin=yaziBaslat();}
        else if(ad==="secenek"){
          if(!id||/[=|&!{}\s]/.test(id)) hata(no,"Seçeneğin kısa adı tek kelime olmalı. Örnek: ## SEÇENEK sor");
          if(sahne.secenekler.some(c=>c.id===id)) hata(no,"“"+id+"” seçeneği bu sahnede iki kere yazılmış.");
          hedef={id,satir:no,sonra:yaziBaslat()};sahne.secenekler.push(hedef);
        }else {hata(no,"“"+m[2]+"” başlığı bilinmiyor. Sahnede olanlar: METİN, SEÇENEK"); tur=""; hedef=null;}
      }
      continue;
    }
    const yaziBos=yazi&&yazi.length===1&&!yazi[0].length&&!blok;
    if(hedef&&(!yazi||yaziBos)&&alan(satir)) continue;
    if(!yazi){ if(tur) hata(no,"Bu satır anlaşılmadı: “"+satir.slice(0,40)+"”"); continue; }
    if(/^-{3,}$/.test(satir)){
      if(tur==="secenek") hata(no,"Seçeneğin devamı tek sayfadır, --- konmaz.");
      else yazi.push([]);
      blok=null; continue;
    }
    let k=null, t=satir;
    m=satir.match(/^\{([^}]*)\}\s*(.*)$/);
    if(m){
      if(sade(m[1])==="her durumda"){blok=null;t=m[2];}
      else{ k=kosul(m[1],tur!=="metin"); if(!m[2]){blok=k;continue;} t=m[2]; }
      if(!t) continue;
    }else if(satir.startsWith("{")) hata(no,"Süslü parantez kapanmamış.");
    const dip=t.startsWith("~");
    yazi[yazi.length-1].push({kosul:birles(blok,k),yazi:dip?t.slice(1).trim():t,dip});
  }}
  sd=0;

  /* Başlık alanlarını yerine koy, eksikleri söyle. */
  h.kimlik=bas.kimlik?sade(bas.kimlik).replace(/ /g,"-"):"";
  h.baslik=bas.baslik||""; h.ustYazi=bas["ust yazi"]||""; h.ozet=bas.ozet||""; h.sure=bas.sure||""; h.resim=bas.resim||"";
  h.tanitim=(bas.tanitim||[]).map(x=>x.deger);
  if(!h.kimlik) hata(1,"# HİKÂYE altında “kimlik” yok.");
  if(!h.baslik) hata(1,"# HİKÂYE altında “başlık” yok.");
  if(h.resim&&!/^[\p{L}\d_-]+\.svg$/u.test(h.resim)) hata(1,"“resim” yalnız dosya adı olmalı ve .svg ile bitmeli.");
  for(const k of Object.values(h.kisiler)){
    sd=k.sd;
    if(!k.ad){hata(k.satir,"Kişinin “ad”ı yok.");k.ad=k.id;}
    if(!k.renk){hata(k.satir,"Kişinin “renk”i yok.");k.renk="#cccccc";}
    k.koyu=k.koyu||karistir(k.renk,"#000000",.62);
    k.tonlar=tonlar(k); k.acik=isik(k.tonlar.zemin)>.2;
    k.adlar=(k["metindeki adlari"]||k.ad).split(",").map(x=>x.trim()).filter(Boolean);
  }
  sd=0;
  if(!Object.values(h.oyunlar).some(o=>!o.kapali)) hata(1,"Oynanacak kimse yok, # OYNA başlığı gerekiyor.");
  for(const y of Object.values(h.oyunlar)){
    sd=y.sd; y.sahneSayisi=parseInt(y["sahne sayisi"],10)||0; y.tanitim=(y.tanitim||[]).map(x=>x.deger); y.yer=y.yer?y.yer[0].deger:"";
    if(!h.kisiler[y.id]) hata(y.satir,"“"+y.id+"” diye bir kişi yok.");
    if(y.kapali){if(y.sahneler.length)hata(y.satir,"“kapalı” yazan kişinin sahnesi olmaz.");continue;}
    if(!y.sahneler.length) hata(y.satir,"“"+y.id+"” için hiç sahne yok.");
    y.sahneler.forEach((o,i)=>{
      if(!o.ad){hata(o.satir,"Sahnenin “ad”ı yok.");o.ad=o.id;}
      if(i===0&&o.kosul) hata(o.satir,"İlk sahneye koşul konmaz.");
      o.metin=o.metin||[[]];
      if(!o.metin[0].length) hata(o.satir,"“"+o.id+"” sahnesinin METİN'i yok.");
      if(!o.secenekler.length) hata(o.satir,"“"+o.id+"” sahnesinde seçenek yok.");
      else if(o.secenekler.every(c=>c.kosul)) hata(o.satir,"“"+o.id+"” sahnesinde herkese açık seçenek yok.");
      if(o.huyu){o.huyu=sade(o.huyu);if(!o.secenekler.some(c=>c.id===o.huyu)) hata(o.satir,"“huyu: "+o.huyu+"” bu sahnede öyle bir seçenek yok.");}
      for(const c of o.secenekler){
        if(!c.yazi){hata(c.satir,"Seçeneğin “yazı”sı yok.");c.yazi=c.id;}
        if(!c.sonra[0].length) hata(c.satir,"“"+c.id+"” seçilince ne olacağı yazılmamış.");
        c.sonra=c.sonra[0];
      }
    });
  }
  for(const {sd:d,satir,kosul,oyun:y,sira,kendisi,son} of kosullar) for(const p of kosul.flat()){
    if(!y){hata(satir,"Koşul yalnız bir # OYNA başlığının altında olur.",d);continue;}
    const [kim,ne]=p.sahne.includes(".")?p.sahne.split("."):["",p.sahne], baska=kim?h.oyunlar[kim]:y;
    if(!baska||kim===y.id){hata(satir,"“"+p.sahne+"”: “"+kim+"” oynanan başka bir kişi değil.",d);continue;}
    if(kim&&son){hata(satir,"“"+p.sahne+"”: SON listesi yalnız kişinin kendi seçimlerine bakar.",d);continue;}
    const i=baska.sahneler.findIndex(o=>o.id===ne), o=baska.sahneler[i];
    if(!o){hata(satir,"“"+p.sahne+"” diye bir sahne yok.",d);continue;}
    if(kim){y.yabanci.add(p.sahne);if(!o.huyu)hata(satir,"“"+p.sahne+"” burada kullanılıyor ama o sahnenin “huyu” satırı yok.",d);}
    else if(i>sira||(i===sira&&!kendisi)) hata(satir,"“"+p.sahne+"” sahnesinde daha seçim yapılmadı, buraya koşul olamaz.",d);
    for(const x of p.degerler) if(!o.secenekler.some(c=>c.id===x)) hata(satir,"“"+p.sahne+"” sahnesinde “"+x+"” diye bir seçenek yok.",d);
  }
  hatalar.sort((a,b)=>a.sd-b.sd||a.satir-b.satir);
  h.hatalar=hatalar;
  return h;
}

/* Başkalarının hikâyesinden bu hikâyeye yansıyan seçimler: o kişi bitirildiyse seçilen, değilse (ya da oradan geçilmediyse) huyu. */
function yabancilar(h,kisi,bitenler){
  const s={};
  for(const n of h.oyunlar[kisi].yabanci){
    const [kim,ne]=n.split("."), o=h.oyunlar[kim].sahneler.find(x=>x.id===ne), b=(bitenler[kim]||{})[ne];
    s[n]=o.secenekler.some(c=>c.id===b)?b:o.huyu;
  }
  return s;
}

/* Metindeki kişi adlarını bulan kalıp. "Filiz abla" gibi küçük harfle biten adlarda ek de ada dahildir (ablaya). */
function adKalibi(h){
  const sahip=new Map();
  for(const k of Object.values(h.kisiler)) for(const a of k.adlar) sahip.set(a,k.id);
  const adlar=[...sahip.keys()].sort((a,b)=>b.length-a.length);
  if(!adlar.length) return {kalip:null,sahip:()=>""};
  const kac=a=>a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+(/\s\p{Ll}+$/u.test(a)?"\\p{L}*":"");
  return {kalip:new RegExp("(?<!\\p{L})(?:"+adlar.map(kac).join("|")+")(?!\\p{L})","gu"),
    sahip:a=>sahip.get(adlar.find(x=>a.startsWith(x)))};
}

/* ---- Sırayı bağlantıyla gönderme ----
   Bağlantının sonu: kimlik.kişi.damga.seçimler (kişi başına son üçü yinelenir). Her seçim üç harf: iki sahnenin, biri seçeneğin sırası.
   Damga, hikâye sonradan değiştiyse eski bağlantının yanlış okunmasını önler. */
const kodla=t=>encodeURIComponent(t).replace(/\./g,"%2E");
function damga(o){
  let x=2166136261;
  for(const c of o.sahneler.map(y=>y.id+":"+y.secenekler.map(z=>z.id)).join("|")) x=Math.imul(x^c.codePointAt(0),16777619)>>>0;
  return x.toString(36).slice(-5).padStart(5,"0");
}
function bagla(h,setler){
  return [kodla(h.kimlik),...Object.entries(setler).flatMap(([kim,s])=>{
    const o=h.oyunlar[kim];
    return [kodla(kim),damga(o),o.sahneler.map((x,i)=>s[x.id]?i.toString(36).padStart(2,"0")+x.secenekler.findIndex(c=>c.id===s[x.id]).toString(36):"").join("")];
  })].join(".");
}
const bagKimligi=kod=>{try{return decodeURIComponent(kod.split(".")[0])}catch(e){return ""}};
/* {kişi:{sahne:seçenek}} verir; bağlantı bozuksa "bozuk", hikâye değişmişse "eski". */
function coz(h,kod){
  const l=kod.split(".").slice(1), setler={};
  if(!l.length||l.length%3) return "bozuk";
  for(let i=0;i<l.length;i+=3){
    let kim=""; try{kim=decodeURIComponent(l[i])}catch(e){}
    const o=Object.hasOwn(h.oyunlar,kim)?h.oyunlar[kim]:null, s={};
    if(setler[kim]||!/^[0-9a-z]{5}$/.test(l[i+1])) return "bozuk";
    if(!o||o.kapali||l[i+1]!==damga(o)) return "eski";   // kişi kalkmış, kapanmış ya da sahneleri değişmiş
    const p=l[i+2].match(/^(?:[0-9a-z]{3})+$/)?l[i+2].match(/.{3}/g):[];
    let once=-1;
    for(const x of p){
      const n=parseInt(x.slice(0,2),36), y=o.sahneler[n], c=y&&y.secenekler[parseInt(x[2],36)];
      if(!c||n<=once) return "bozuk";
      s[y.id]=c.id; once=n;
    }
    if(!p.length||(o.sahneSayisi&&p.length!==o.sahneSayisi)) return "bozuk";
    setler[kim]=s;
  }
  return setler;
}

const Okuyucu={bagla,coz,bagKimligi,oku,ekDosyalar,uyar,ilkUyan,sayfalar,yabancilar,adKalibi,isik,RENKLER};
if(typeof module!=="undefined"&&module.exports) module.exports=Okuyucu; else kok.Okuyucu=Okuyucu;
})(this);
