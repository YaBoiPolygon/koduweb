// The small things that need no 3D: copy button, keeping your place when the language changes, and the tilt of the three sites.
const b = document.querySelector<HTMLButtonElement>('[data-copy]');
b?.addEventListener('click', async () => {
  const was = b.textContent; let ok = false;
  try { await navigator.clipboard.writeText(b.dataset.copy!); ok = true; } catch { const r = document.createRange(), s = getSelection(); r.selectNodeContents(document.querySelector('.mail')!); s?.removeAllRanges(); s?.addRange(r); ok = document.execCommand('copy'); }
  if (ok) { b.textContent = b.dataset.done!; setTimeout(() => (b.textContent = was), 1800); }
});
const KEY = 'koduweb.place';
document.querySelectorAll<HTMLAnchorElement>('[data-lang]').forEach((a) => a.addEventListener('click', () => { try { sessionStorage.setItem(KEY, String(scrollY / (document.documentElement.scrollHeight - innerHeight))); } catch { /* private mode */ } }));
try { const p = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); if (p) { const go = () => scrollTo({ top: +p * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }); go(); new MutationObserver((_, o) => { go(); o.disconnect(); }).observe(document.documentElement, { attributeFilter: ['class'] }); } } catch { /* private mode */ }
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) document.querySelectorAll<HTMLElement>('.shot').forEach((s) => {
  const t = s.firstElementChild as HTMLElement;
  s.addEventListener('pointermove', (e) => { const r = s.getBoundingClientRect(); t.style.transform = `perspective(1100px) rotateY(${(((e.clientX - r.left) / r.width - 0.5) * 7).toFixed(2)}deg) rotateX(${((0.5 - (e.clientY - r.top) / r.height) * 7).toFixed(2)}deg)`; });
  s.addEventListener('pointerleave', () => (t.style.transform = ''));
});
