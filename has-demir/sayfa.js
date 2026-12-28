// Has Demir sayfası: ocağı yakma, kıvılcımlar, sefer durakları, mektuplar, kedi
(() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const sakin = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Alttaki resimler: üst kısım açılınca sırayla arka planda iner, kaydırınca hazır olur
  const indir = (u) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; });
  const kok = document.currentScript.src.replace(/sayfa\.js.*$/, '');
  const arkadan = async () => {
    if (navigator.connection && navigator.connection.saveData) return;
    const sira = [];
    for (const i of $$('main img[loading=lazy], main img[data-src]')) sira.push(i);
    const is = async () => {
      for (let i; (i = sira.shift());) {
        const u = i.dataset.src || i.src;
        await indir(u);
        if (i.dataset.src) { i.src = u; i.removeAttribute('data-src'); } else i.loading = 'eager';
      }
    };
    await Promise.all([is(), is(), is()]);
    for (const f of ['kedi-yalan', 'kedi-uyu']) await indir(kok + 'img/' + f + '.webp?v=4');
  };
  if (document.readyState === 'complete') arkadan(); else addEventListener('load', arkadan);

  // Ocak
  const ocak = $('.ocak'), tuval = $('.ocak canvas');
  const yak = () => {
    if (!ocak.classList.contains('sonuk')) return;
    ocak.classList.replace('sonuk', 'yaniyor');
    if (!sakin) kivilcim();
  };
  $$('.yak, .korluk').forEach((d) => d.addEventListener('click', () => {
    yak();
    $('.oyna-ilk').focus({ preventScroll: true });
  }));
  addEventListener('scroll', () => { if (scrollY > innerHeight * 0.35) yak(); }, { passive: true });

  function kivilcim() {
    const c = tuval.getContext('2d'), P = 3;
    let k = [], gorunur = true, patla = 46;
    const boy = () => { tuval.width = tuval.clientWidth / P; tuval.height = tuval.clientHeight / P; };
    boy(); addEventListener('resize', boy);
    const agiz = () => {
      const a = $('.alev').getBoundingClientRect(), o = ocak.getBoundingClientRect();
      return [(a.left - o.left + a.width * 0.5) / P, (a.top - o.top + a.height * 0.5) / P];
    };
    let son = 0;
    const ciz = (t) => {
      if (!gorunur) return;
      requestAnimationFrame(ciz);
      if (t - son < 33) return;
      son = t;
      const [x, y] = agiz();
      for (let i = patla > 0 ? 6 : Math.random() < 0.35 ? 1 : 0; i > 0; i--, patla--)
        k.push({ x: x + Math.random() * 14 - 7, y, vx: Math.random() * 1.5 - 0.35, vy: -0.7 - Math.random() * 1.5, o: 1, s: 0.007 + Math.random() * 0.012 });
      c.clearRect(0, 0, tuval.width, tuval.height);
      k = k.filter((p) => (p.o -= p.s) > 0);
      for (const p of k) {
        p.x += p.vx + Math.sin(t / 400 + p.y / 9) * 0.25; p.y += p.vy; p.vy *= 0.994;
        c.fillStyle = p.o > 0.65 ? '#ffe28a' : p.o > 0.35 ? '#ff9a3c' : '#c4421f';
        c.globalAlpha = Math.min(1, p.o * 1.8);
        c.fillRect(p.x | 0, p.y | 0, 1, 1);
      }
    };
    new IntersectionObserver(([e]) => { const b = gorunur; gorunur = e.isIntersecting; if (gorunur && !b) requestAnimationFrame(ciz); }).observe(ocak);
    requestAnimationFrame(ciz);
  }

  // Seçim düğmeleri
  const sec = (dugmeler, is) => dugmeler.forEach((d) => d.addEventListener('click', () => {
    dugmeler.forEach((x) => x.setAttribute('aria-pressed', x === d));
    is(d);
  }));

  // Sefer
  sec($$('.yerler button'), (d) => {
    $$('.yer').forEach((y) => {
      const bu = y.dataset.yer === d.dataset.yer;
      if (bu) y.querySelectorAll('img[data-src]').forEach((i) => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
      y.classList.toggle('acik', bu);
    });
    $('.manzara').dataset.yer = d.dataset.yer;
    $('.yer-soz').textContent = d.dataset.soz;
  });
  const aksam = $('.aksam');
  aksam.addEventListener('click', () => {
    const g = $('.sefer').classList.toggle('gece');
    aksam.textContent = g ? aksam.dataset.gun : aksam.dataset.gece;
  });

  // Mektuplar
  sec($$('.muhurler button'), (d) => {
    $('.mektup h3').textContent = d.dataset.sehir;
    $('.mektup p').textContent = d.dataset.metin;
    $('.mektup .imza').textContent = d.dataset.kim;
  });

  // Kedi: dokundukça hâl değiştirir
  const kedi = $('.kedi'), hal = ['', 'yalan', 'uyu'];
  let h = 0;
  kedi.addEventListener('click', () => { h = (h + 1) % 3; kedi.className = ('kedi ' + hal[h]).trim(); });
})();
