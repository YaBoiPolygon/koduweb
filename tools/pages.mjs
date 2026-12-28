import fs from 'node:fs'; import { copy, site, shots } from './copy.mjs';
const esc = (s) => s.replace(/(\w)'(\w)/g, '$1’$2').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), path = { en: '', et: 'et/', ru: 'ru/' };
const arrow = '<svg class="arr" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 11 11 3M4.5 3H11v6.5"/></svg>';
for (const [l, c] of Object.entries(copy)) {
  const up = l === 'en' ? './' : '../', mail = `mailto:${site.email}?subject=${encodeURIComponent(c.subject)}&amp;body=${encodeURIComponent(c.body)}`;
  const langs = Object.entries(copy).map(([k, v]) => `<a href="${up}${path[k]}" hreflang="${k}" lang="${k}" title="${v.name}"${k === l ? ' aria-current="true"' : ''} data-lang>${k.toUpperCase()}</a>`).join('');
  const bar = (t) => `<span class="chrome"><i></i><i></i><i></i><b>${t}</b></span>`;
  const project = ([k, [title, text]], i) => `
  <section class="panel project${i % 2 ? ' flip' : ''}" data-stop="${i + 1}"${i ? '' : ' id="work"'}>
    <a class="shot" href="${shots[k][0]}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><span class="browser">${bar(shots[k][1])}<img src="/work/${k}.webp" alt="${esc(c.shot)} ${esc(title)}" width="1280" height="800" decoding="async"></span><span class="phone"><img src="/work/${k}-mobile.webp" alt="${esc(title)}, ${esc(c.phone)}" width="390" height="844" decoding="async"></span></a>
    <div class="about">${i ? '' : `<h2 class="sr">${esc(c.work)}</h2>`}<h3>${esc(title)}</h3><p>${esc(text)}</p><a class="btn light" href="${shots[k][0]}" target="_blank" rel="noopener" aria-label="${esc(c.open)}: ${esc(title)}">${esc(c.open)} ${arrow}</a></div>
  </section>`;
  const font = l === 'ru' ? ['display-cyrillic', 'text-cyrillic'] : ['display-latin', 'text-latin'];
  const html = `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.title)}</title><meta name="description" content="${esc(c.description)}"><meta name="theme-color" content="#d9d7cc">
<link rel="canonical" href="${site.url}${path[l]}">${Object.keys(copy).map((k) => `<link rel="alternate" hreflang="${k}" href="${site.url}${path[k]}">`).join('')}<link rel="alternate" hreflang="x-default" href="${site.url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(c.title)}"><meta property="og:description" content="${esc(c.description)}"><meta property="og:url" content="${site.url}${path[l]}"><meta property="og:image" content="${site.url}og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">${font.map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('')}
<link rel="stylesheet" href="/src/style.css"><script type="module" src="/src/main.ts"></script>
</head>
<body>
<a class="skip" href="#work">${esc(c.skip)}</a>
<div class="pool" aria-hidden="true"><canvas id="pool"></canvas></div><i class="lip" aria-hidden="true"></i>
<header><a class="logo" href="#top">KoduWeb</a><nav><a href="#work">${esc(c.nav[0])}</a><a href="#contact">${esc(c.nav[1])}</a></nav><div class="lang" role="group" aria-label="${esc(c.lang)}">${langs}</div></header>
<main>
  <section class="panel hero" id="top" data-stop="0"><div class="head"><h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p></div>
    <div class="sheet"><dl>${c.facts.map(([h, p]) => `<div><dt>${esc(h)}</dt><dd>${esc(p)}</dd></div>`).join('')}</dl><p class="acts"><a class="btn red" href="#contact">${esc(c.cta)}</a><a class="btn" href="#work">${esc(c.see)}</a></p></div></section>${Object.entries(c.projects).map(project).join('')}
  <section class="panel yours flip" id="contact" data-stop="4"><div class="browser">${bar(esc(c.yours))}<div class="page"><h2>${esc(c.contact)}</h2><p>${esc(c.contactLead)}</p><p class="acts"><a class="btn red" href="${mail}">${esc(c.write)}</a><button class="btn" type="button" data-copy="${site.email}" data-done="${esc(c.copied)}">${esc(c.copyMail)}</button></p><p class="mail">${site.email}</p></div></div>
    <footer><span>© 2026 ${esc(c.foot)}</span><a href="#top">${esc(c.top)}</a></footer></section>
</main>
</body>
</html>
`;
  if (l !== 'en') fs.mkdirSync(l, { recursive: true }); fs.writeFileSync(path[l] + 'index.html', html);
}
