// Writes index.html, et/index.html and ru/index.html from copy.mjs. The pages are complete without any script.
import fs from 'node:fs'; import { copy, site, shots } from './copy.mjs';
const esc = (s) => s.replace(/(\w)'(\w)/g, '$1’$2').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), path = { en: '', et: 'et/', ru: 'ru/' };
const arrow = '<svg class="arr" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 11 11 3M4.5 3H11v6.5"/></svg>';
for (const [l, c] of Object.entries(copy)) {
  const up = l === 'en' ? './' : '../', mail = `mailto:${site.email}?subject=${encodeURIComponent(c.subject)}&amp;body=${encodeURIComponent(c.body)}`;
  const langs = Object.entries(copy).map(([k, v]) => `<a href="${up}${path[k] || (up === './' ? '' : '')}" hreflang="${k}" lang="${k}" title="${v.name}"${k === l ? ' aria-current="true"' : ''} data-lang>${k.toUpperCase()}</a>`).join('');
  const project = ([k, [title, text]], i) => `
    <article class="project${i % 2 ? ' flip' : ''}">
      <a class="shot" href="${shots[k][0]}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><span class="tilt">
        <span class="browser"><span class="chrome"><i></i><i></i><i></i><b>${shots[k][1]}</b></span><img src="/work/${k}.webp" alt="${esc(c.shot)} ${esc(title)}" width="1280" height="800" loading="lazy" decoding="async"></span>
        <span class="phone"><img src="/work/${k}-mobile.webp" alt="${esc(title)}, ${esc(c.phone)}" width="390" height="844" loading="lazy" decoding="async"></span></span></a>
      <div class="about"><h3>${esc(title)}</h3><p>${esc(text)}</p><a class="link" href="${shots[k][0]}" target="_blank" rel="noopener" aria-label="${esc(c.open)}: ${esc(title)}">${esc(c.open)} ${arrow}</a></div>
    </article>${i < 2 ? '\n    <div class="gap" aria-hidden="true"></div>' : ''}`;
  const html = `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.title)}</title><meta name="description" content="${esc(c.description)}"><meta name="theme-color" content="#2f55c8">
<link rel="canonical" href="${site.url}${path[l]}">${Object.keys(copy).map((k) => `<link rel="alternate" hreflang="${k}" href="${site.url}${path[k]}">`).join('')}<link rel="alternate" hreflang="x-default" href="${site.url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(c.title)}"><meta property="og:description" content="${esc(c.description)}"><meta property="og:url" content="${site.url}${path[l]}"><meta property="og:image" content="${site.url}og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preload" href="/fonts/${l === 'ru' ? 'cyrillic' : 'latin'}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/src/style.css"><script type="module" src="/src/main.ts"></script>
</head>
<body>
<a class="skip" href="#work">${esc(c.skip)}</a>
<div class="wall" aria-hidden="true"></div><canvas id="run" aria-hidden="true"></canvas>
<header><a class="logo" href="#top">KoduWeb</a><nav><a href="#work">${esc(c.nav[0])}</a><a href="#contact">${esc(c.nav[1])}</a></nav><div class="lang" role="group" aria-label="${esc(c.lang)}">${langs}</div></header>
<main>
  <div class="ride" id="top"><div class="stage">
    <section class="hero"><h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p><p class="acts"><a class="btn" href="#contact">${esc(c.cta)}</a><span class="follow">${esc(c.follow)}<svg class="arr" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5v11M2.5 8 7 12.5 11.5 8"/></svg></span></p></section>
    <button class="house" type="button" aria-label="${esc(c.house)}"></button>
    ${c.cards.map(([h, p, li]) => `<section class="card"><h2>${esc(h)}</h2><p>${esc(p)}</p>${li ? `<ul>${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`).join('\n    ')}
  </div></div>
  <section class="work" id="work"><div class="intro"><h2>${esc(c.work)}</h2><p>${esc(c.workLead)}</p></div>${Object.entries(c.projects).map(project).join('')}</section>
  <section class="contact" id="contact"><div class="gap last" aria-hidden="true"></div>
    <div class="bowl" aria-hidden="true"></div>
    <div class="talk"><h2>${esc(c.contact)}</h2><p class="lead">${esc(c.contactLead)}</p><p class="acts"><a class="btn" href="${mail}">${esc(c.write)}</a><button class="btn line" type="button" data-copy="${site.email}" data-done="${esc(c.copied)}">${esc(c.copyMail)}</button></p><p class="mail">${site.email}</p></div>
  </section>
</main>
<footer><span>© 2026 ${esc(c.foot)}</span><a href="#top">${esc(c.top)}</a></footer>
</body>
</html>
`;
  if (l !== 'en') fs.mkdirSync(l, { recursive: true }); fs.writeFileSync(path[l] + 'index.html', html);
}
