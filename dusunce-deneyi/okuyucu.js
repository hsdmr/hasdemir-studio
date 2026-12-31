/* Hikâye dosyasını (.txt) okur, uygulamanın oynatacağı yapıya çevirir. Yazım kuralları: NASIL_YAZILIR.md
   Hem tarayıcıda (window.Okuyucu) hem araclar/ içindeki node betiklerinde kullanılır. */
(function(kok){
"use strict";
const HARF={"ı":"i","ş":"s","ğ":"g","ü":"u","ö":"o","ç":"c","â":"a","î":"i","û":"u"};
/* "KOŞUL", "koşul" ve "kosul" aynı sayılsın diye. */
const sade=t=>t.trim().toLocaleLowerCase("tr").replace(/[ışğüöçâîû]/g,h=>HARF[h]).replace(/\s+/g," ");

const RENKLER=["zemin","yazi","soluk","cizgi","dugme","vurgu","duvar","cam"];
const ALANLAR={
  hikaye:["kimlik","baslik","ust yazi","ozet","tanitim","sure","sahne sayisi","resim"],
  kisi:["ad","metindeki adlari","renk","koyu",...RENKLER],
  sahne:["ad","yer","kosul","kapali goz"],
  secenek:["yazi","kosul","acildi"],
  goz:["yer"],
  son:["baslik","liste basligi","liste","liste bossa","soru basligi","soru"]
};
const COKLU=new Set(["tanitim","yer","acildi","liste"]);
const KOSULLU=new Set(["yer","acildi","liste"]);

function karistir(renk,oteki,oran){
  const p=r=>[1,3,5].map(i=>parseInt(r.slice(i,i+2),16)), a=p(renk), b=p(oteki);
  return "#"+a.map((x,i)=>Math.round(x+(b[i]-x)*oran).toString(16).padStart(2,"0")).join("");
}
/* Kişinin yalnız "renk"i yazılmışsa sayfasının öbür tonlarını ondan çıkarır. */
function tonlar(k){
  const r=k.renk, siyah="#000000", v={zemin:r,yazi:"#1c1813",vurgu:"#1c1813",soluk:karistir(r,siyah,.64),cizgi:karistir(r,siyah,.28),
    dugme:karistir(r,"#ffffff",.35),duvar:karistir(r,siyah,.15),cam:karistir(r,siyah,.45)};
  for(const a of RENKLER) if(k[a]) v[a]=k[a];
  return v;
}

/* "zarf=al|geri & simit!=kiz" -> [{sahne,esit,degerler}], hepsi birden doğru olmalı. */
function kosulOku(t){
  return t.split("&").map(p=>{
    const m=p.trim().match(/^([^=!|]+?)\s*(!?=)\s*([^=!]+)$/);
    if(!m) throw new Error("“"+t.trim()+"” koşulu anlaşılmadı. Örnek: {zarf=al} ya da {zarf=al|geri & simit!=kiz}");
    return {sahne:sade(m[1]),esit:m[2]==="=",degerler:m[3].split("|").map(sade)};
  });
}
const uyar=(k,s)=>!k||k.every(p=>p.degerler.includes(s[p.sahne])===p.esit);
const ilkUyan=(l,s)=>{const x=(l||[]).find(y=>uyar(y.kosul,s));return x?x.deger:undefined;};
/* Seçimlere göre görünecek sayfalar; boş kalan sayfa atlanır. */
const sayfalar=(l,s)=>l.map(p=>p.filter(x=>uyar(x.kosul,s))).filter(p=>p.length);

function oku(metin){
  const hatalar=[], hata=(satir,ne)=>hatalar.push({satir,ne});
  const h={kimlik:"",kisiler:{},sahneler:[],son:null,resim:""}, bas={};
  const kosullar=[]; /* sonda denetlenir: {satir,kosul,sahneSirasi,kendisi} */
  let tur="", hedef=null, sahne=null, yazi=null, blok=null, no=0;
  const kosul=(t,kendisi)=>{try{const k=kosulOku(t);kosullar.push({satir:no,kosul:k,sira:sahne&&tur!=="son"?h.sahneler.length-1:h.sahneler.length,kendisi});return k;}catch(e){hata(no,e.message);return null;}};
  const birles=(a,b)=>a&&b?[...a,...b]:a||b||null;
  const yaziBaslat=()=>{yazi=[[]];blok=null;return yazi;};

  function alan(satir){
    const m=satir.match(/^([\p{L} ]+?)\s*(?:\{([^}]*)\})?\s*:\s*(.*)$/u);
    if(!m) return false;
    const ad=sade(m[1]);
    if(!ALANLAR[tur]||!ALANLAR[tur].includes(ad)) return false;
    let k=null;
    if(m[2]!==undefined){
      if(!KOSULLU.has(ad)) hata(no,"“"+m[1].trim()+"” alanına koşul konmaz.");
      k=kosul(m[2],tur==="goz");
    }
    const deger=m[3].trim();
    if(!deger){hata(no,"“"+m[1].trim()+"” boş kalmış.");return true;}
    if(tur==="kisi"&&(ad==="renk"||ad==="koyu"||RENKLER.includes(ad))&&!/^#[0-9a-f]{6}$/i.test(deger)){hata(no,"“"+deger+"” renk değil. Örnek: #f29b76");hedef[ad]="#cccccc";return true;}
    if(COKLU.has(ad)) (hedef[ad]=hedef[ad]||[]).push({kosul:k,deger,satir:no});
    else if(hedef[ad]!==undefined) hata(no,"“"+m[1].trim()+"” iki kere yazılmış.");
    else hedef[ad]=ad==="kosul"?kosul(deger):deger;
    return true;
  }

  for(const ham of metin.replace(/^\uFEFF/,"").split(/\r?\n/)){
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
          hedef=h.kisiler[id]={id,satir:no};
        }else if(ad==="sahne"){
          if(!id||/[=|&!{}\s]/.test(id)) hata(no,"Sahnenin kısa adı tek kelime olmalı. Örnek: # SAHNE telefon");
          if(h.sahneler.some(o=>o.id===id)) hata(no,"“"+id+"” sahnesi iki kere yazılmış.");
          sahne=hedef={id,satir:no,metin:null,secenekler:[],goz:null}; h.sahneler.push(sahne);
        }else if(ad==="son") hedef=h.son={satir:no};
        else {hata(no,"“"+m[2]+"” başlığı bilinmiyor. Olanlar: HİKÂYE, KİŞİ, SAHNE, SON"); tur=""; hedef=null;}
      }else{
        if(!sahne){hata(no,"“## "+m[2]+"” bir sahnenin içinde olmalı.");tur="";hedef=null;continue;}
        tur=ad;
        if(ad==="metin"){hedef=null;if(sahne.metin)hata(no,"Bu sahnede ikinci METİN var.");sahne.metin=yaziBaslat();}
        else if(ad==="secenek"){
          if(!id||/[=|&!{}\s]/.test(id)) hata(no,"Seçeneğin kısa adı tek kelime olmalı. Örnek: ## SEÇENEK sor");
          if(sahne.secenekler.some(c=>c.id===id)) hata(no,"“"+id+"” seçeneği bu sahnede iki kere yazılmış.");
          hedef={id,satir:no,sonra:yaziBaslat()};sahne.secenekler.push(hedef);
        }else if(ad==="goz"){
          if(sahne.goz) hata(no,"Bu sahnede ikinci GÖZ var.");
          hedef=sahne.goz={kim:id,satir:no,sayfalar:yaziBaslat()};
        }else {hata(no,"“"+m[2]+"” başlığı bilinmiyor. Sahnede olanlar: METİN, SEÇENEK, GÖZ"); tur=""; hedef=null;}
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
  }

  /* Başlık alanlarını yerine koy, eksikleri söyle. */
  h.kimlik=bas.kimlik?sade(bas.kimlik).replace(/ /g,"-"):"";
  h.baslik=bas.baslik||""; h.ustYazi=bas["ust yazi"]||""; h.ozet=bas.ozet||""; h.sure=bas.sure||""; h.resim=bas.resim||"";
  h.tanitim=(bas.tanitim||[]).map(x=>x.deger); h.sahneSayisi=parseInt(bas["sahne sayisi"],10)||0;
  if(!h.kimlik) hata(1,"# HİKÂYE altında “kimlik” yok.");
  if(!h.baslik) hata(1,"# HİKÂYE altında “başlık” yok.");
  if(h.resim&&!/^[\p{L}\d_-]+\.svg$/u.test(h.resim)) hata(1,"“resim” yalnız dosya adı olmalı ve .svg ile bitmeli.");
  for(const k of Object.values(h.kisiler)){
    if(k.id!=="sen"){
      if(!k.ad) hata(k.satir,"Kişinin “ad”ı yok.");
      if(!k.renk){hata(k.satir,"Kişinin “renk”i yok.");k.renk="#cccccc";}
      k.koyu=k.koyu||karistir(k.renk,"#000000",.62);
      k.tonlar=tonlar(k);
    }else k.tonlar=Object.fromEntries(RENKLER.filter(a=>k[a]).map(a=>[a,k[a]]));
    k.adlar=(k["metindeki adlari"]||k.ad||"").split(",").map(x=>x.trim()).filter(Boolean);
  }
  if(!h.sahneler.length) hata(1,"Hikâyede hiç sahne yok.");
  h.sahneler.forEach((o,i)=>{
    if(!o.ad){hata(o.satir,"Sahnenin “ad”ı yok.");o.ad=o.id;}
    if(i===0&&o.kosul) hata(o.satir,"İlk sahneye koşul konmaz.");
    o.metin=o.metin||[[]];
    if(!o.metin[0].length) hata(o.satir,"“"+o.id+"” sahnesinin METİN'i yok.");
    if(!o.secenekler.length) hata(o.satir,"“"+o.id+"” sahnesinde seçenek yok.");
    else if(o.secenekler.every(c=>c.kosul)) hata(o.satir,"“"+o.id+"” sahnesinde herkese açık seçenek yok.");
    for(const c of o.secenekler){
      if(!c.yazi){hata(c.satir,"Seçeneğin “yazı”sı yok.");c.yazi=c.id;}
      if(!c.sonra[0].length) hata(c.satir,"“"+c.id+"” seçilince ne olacağı yazılmamış.");
      c.sonra=c.sonra[0];
    }
    if(o.goz){
      if(!h.kisiler[o.goz.kim]||o.goz.kim==="sen") hata(o.goz.satir,"“"+o.goz.kim+"” diye bir kişi yok.");
      if(!o.goz.sayfalar[0].length) hata(o.goz.satir,"GÖZ boş.");
    }
  });
  for(const {satir,kosul,sira,kendisi} of kosullar) for(const p of kosul){
    const i=h.sahneler.findIndex(o=>o.id===p.sahne);
    if(i<0){hata(satir,"“"+p.sahne+"” diye bir sahne yok.");continue;}
    if(i>sira||(i===sira&&!kendisi)) hata(satir,"“"+p.sahne+"” sahnesinde daha seçim yapılmadı, buraya koşul olamaz.");
    for(const d of p.degerler) if(!h.sahneler[i].secenekler.some(c=>c.id===d)) hata(satir,"“"+p.sahne+"” sahnesinde “"+d+"” diye bir seçenek yok.");
  }
  hatalar.sort((a,b)=>a.satir-b.satir);
  h.hatalar=hatalar;
  return h;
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

const Okuyucu={oku,uyar,ilkUyan,sayfalar,adKalibi,RENKLER};
if(typeof module!=="undefined"&&module.exports) module.exports=Okuyucu; else kok.Okuyucu=Okuyucu;
})(this);
