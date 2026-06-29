#!/usr/bin/env -S npx -y tsx
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EditorialLandingInputs, ImageManifest, ImageSlot, LandingSection, LoadedDesignSystem, MixedText } from '../schema';
import { abs, arg, loadDesignSystem, readJson } from './design-system-loader';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function esc(value: string | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mixed(text: MixedText | undefined): string {
  return (text ?? [])
    .map((segment) => {
      const safe = esc(segment.text);
      if (segment.dot) return `<span class="dot">${safe}</span>`;
      if (segment.em) return `<em>${safe}</em>`;
      return safe;
    })
    .join('');
}

function ext(href: string | undefined): string {
  return href && /^(https?:|mailto:|\/\/)/i.test(href) ? ' target="_blank" rel="noreferrer noopener"' : '';
}

function css(designSystem: LoadedDesignSystem): string {
  const wantsTexture = /\b(paper|grain|noise|tactile|printed|scan|texture)\b/i.test(designSystem.designMarkdown);
  const textureCss = wantsTexture
    ? `
body::before {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  opacity: 0.055;
  mix-blend-mode: multiply;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.8'/></svg>");
  z-index: 1;
}`
    : '';
  return `
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font-body);
  line-height: 1.52;
  overflow-x: hidden;
}
${textureCss}
a { color: inherit; text-decoration: none; }
img { display: block; max-width: 100%; }
.page { position: relative; z-index: 2; }
.container { width: min(1180px, calc(100vw - 48px)); margin: 0 auto; }
.topbar {
  height: 38px;
  border-bottom: 1px solid var(--border);
  display: grid;
  place-items: center;
  font: 11px/1 var(--font-mono);
  color: var(--muted);
  letter-spacing: 0.04em;
}
.nav {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid var(--border);
  background: color-mix(in oklab, var(--bg), transparent 6%);
  backdrop-filter: blur(14px);
  transition: transform var(--motion-base, 220ms) var(--ease-standard, ease);
}
.nav.is-hidden { transform: translateY(-100%); }
.nav-inner {
  min-height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.brand { display: flex; align-items: center; gap: 12px; font-weight: 800; letter-spacing: -0.02em; }
.brand-mark {
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-family: var(--font-display);
}
.nav-links { display: flex; align-items: center; gap: 18px; font-size: 13px; color: var(--muted); }
.nav-links sup { color: var(--accent); margin-left: 3px; }
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  padding: 12px 18px;
  font-weight: 750;
  font-size: 14px;
  transition: transform var(--motion-fast, 150ms) var(--ease-standard, ease), background var(--motion-fast, 150ms) var(--ease-standard, ease), color var(--motion-fast, 150ms) var(--ease-standard, ease);
}
.btn:hover { transform: translateY(-1px); }
.btn.primary { background: var(--accent); color: var(--accent-on); border-color: var(--accent); }
.hero {
  min-height: calc(100vh - 110px);
  display: grid;
  grid-template-columns: 0.82fr 1.18fr;
  gap: clamp(36px, 7vw, 92px);
  align-items: center;
  padding: clamp(64px, 8vw, 110px) 0;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--accent);
  font: 700 11px/1 var(--font-display);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  margin-bottom: 22px;
}
.eyebrow::before { content: ""; width: 26px; height: 1px; background: var(--accent); }
h1, h2 {
  margin: 0;
  font-family: var(--font-display);
  line-height: 0.98;
  letter-spacing: -0.035em;
}
h1 { font-size: clamp(54px, 8.2vw, 112px); max-width: 780px; }
h2 { font-size: clamp(42px, 6vw, 78px); max-width: 920px; }
em { font-family: var(--font-display); font-style: italic; font-weight: 500; letter-spacing: -0.02em; }
.dot { color: var(--accent); }
.lead {
  max-width: 660px;
  margin: 28px 0 0;
  color: var(--muted);
  font-size: clamp(18px, 2vw, 23px);
}
.actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 34px; }
.stats { display: flex; gap: 22px; margin-top: 42px; flex-wrap: wrap; }
.stat {
  min-width: 112px;
  border-top: 1px solid var(--border);
  padding-top: 14px;
}
.stat strong { display: block; font: 800 32px/1 var(--font-display); }
.stat span { color: var(--muted); font-size: 13px; }
.plate {
  position: relative;
  border: 1px solid var(--border);
  background: var(--surface);
  min-height: 460px;
  overflow: hidden;
}
.plate img { width: 100%; height: 100%; object-fit: cover; }
.plate::before,
.plate::after {
  content: "";
  position: absolute;
  width: 34px;
  height: 34px;
  border-color: var(--fg);
  opacity: 0.38;
}
.plate::before { top: 18px; left: 18px; border-top: 1px solid; border-left: 1px solid; }
.plate::after { right: 18px; bottom: 18px; border-right: 1px solid; border-bottom: 1px solid; }
.command {
  margin-top: 20px;
  display: inline-flex;
  gap: 10px;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 10px 14px;
  font: 12px/1 var(--font-mono);
  color: var(--muted);
  background: color-mix(in oklab, var(--surface), transparent 18%);
}
.command button { border: 0; background: transparent; color: var(--fg); font: inherit; cursor: pointer; }
.section { padding: clamp(76px, 9vw, 132px) 0; border-top: 1px solid var(--border); }
.rule {
  display: grid;
  grid-template-columns: 80px 1fr auto;
  gap: 18px;
  align-items: center;
  color: var(--muted);
  font: 12px/1 var(--font-mono);
  margin-bottom: 38px;
}
.rule b { color: var(--accent); font-family: Georgia, serif; font-style: italic; }
.section-grid {
  display: grid;
  grid-template-columns: 0.82fr 1.18fr;
  gap: clamp(32px, 6vw, 80px);
  align-items: start;
}
.section-copy p { color: var(--muted); font-size: 18px; max-width: 680px; }
.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.section-stack {
  display: grid;
  gap: 18px;
}
.section-stack > .plate {
  min-height: 320px;
}
.card {
  border: 1px solid var(--border);
  background: color-mix(in oklab, var(--surface), var(--bg) 20%);
  padding: 24px;
  min-height: 210px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: transform var(--motion-fast, 150ms) var(--ease-standard, ease), border-color var(--motion-fast, 150ms) var(--ease-standard, ease);
}
.card:hover { transform: translateY(-3px); border-color: var(--accent); }
.card img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border: 1px solid var(--border); margin-bottom: 6px; }
.card small { color: var(--accent); font: 700 11px/1 var(--font-mono); text-transform: uppercase; letter-spacing: 0.12em; }
.card h3 { margin: 0; font: 800 24px/1.05 var(--font-display); letter-spacing: -0.02em; }
.card p { margin: 0; color: var(--muted); }
.filters { display: flex; gap: 8px; flex-wrap: wrap; margin: 26px 0 0; }
.filter {
  border: 1px solid var(--border);
  border-radius: 999px;
  background: transparent;
  padding: 9px 14px;
  color: var(--fg);
  cursor: pointer;
}
.filter[aria-pressed="true"] { background: var(--accent); color: var(--surface); border-color: var(--accent); }
[data-reveal] { opacity: 0; transform: translateY(18px); transition: opacity var(--motion-base, 220ms) var(--ease-standard, ease), transform var(--motion-base, 220ms) var(--ease-standard, ease); }
[data-reveal].is-visible { opacity: 1; transform: translateY(0); }
.footer {
  border-top: 1px solid var(--border);
  padding: 58px 0 34px;
}
.footer-grid { display: grid; grid-template-columns: 1.2fr repeat(4, 1fr); gap: 28px; }
.footer h4 { margin: 0 0 14px; font: 800 13px/1 var(--font-display); text-transform: uppercase; letter-spacing: 0.12em; }
.footer a { display: block; color: var(--muted); margin: 9px 0; font-size: 14px; }
.mega {
  margin-top: 56px;
  font: 900 clamp(64px, 14vw, 180px)/0.85 var(--font-display);
  letter-spacing: -0.06em;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
  [data-reveal] { opacity: 1; transform: none; }
}
@media (max-width: 900px) {
  .nav-links { display: none; }
  .hero, .section-grid { grid-template-columns: 1fr; }
  .plate { min-height: 360px; }
  .footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .container { width: min(100vw - 32px, 1180px); }
  .hero { padding-top: 44px; }
  .cards { grid-template-columns: 1fr; }
  .rule { grid-template-columns: 1fr; }
  .footer-grid { grid-template-columns: 1fr; }
}`;
}

function script(): string {
  return `<script>
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = Array.from(document.querySelectorAll('[data-reveal]'));
  if (reduce || !('IntersectionObserver' in window)) {
    reveal.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveal.forEach((el) => io.observe(el));
  }

  const nav = document.querySelector('.nav');
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    nav?.classList.toggle('is-hidden', y > 180 && y > lastY);
    lastY = y;
  }, { passive: true });

  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.getAttribute('data-filter') || 'all';
      document.querySelectorAll('[data-filter]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      document.querySelectorAll('[data-category]').forEach((card) => {
        const category = card.getAttribute('data-category') || '';
        card.toggleAttribute('hidden', filter !== 'all' && category !== filter);
      });
    });
  });

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const text = button.getAttribute('data-copy') || '';
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'copied';
      } catch {
        button.textContent = 'copy failed';
      }
      window.setTimeout(() => { button.textContent = 'copy'; }, 1400);
    });
  });
})();
</script>`;
}

function assetFile(slot: ImageSlot, placeholder: boolean): string {
  return placeholder ? slot.file.replace(/\.png$/i, '.svg') : slot.file;
}

function slotMap(manifest: ImageManifest, placeholder: boolean, assetsPath: string): Record<string, string> {
  const clean = assetsPath.replace(/\/$/, '');
  return Object.fromEntries(manifest.slots.map((slot) => [slot.id, `${clean}/${assetFile(slot, placeholder)}`]));
}

function nav(inputs: EditorialLandingInputs, designSystem: LoadedDesignSystem): string {
  const links = inputs.nav
    .map((item) => `<a href="${esc(item.href)}">${esc(item.label)}${item.count ? `<sup>${esc(item.count)}</sup>` : ''}</a>`)
    .join('');
  return `<div class="topbar">Filed under ${esc(inputs.brand.tagline)} / ${esc(designSystem.name)}</div>
<header class="nav">
  <div class="container nav-inner">
    <a class="brand" href="#top"><span class="brand-mark">${esc(inputs.brand.mark)}</span><span>${esc(inputs.brand.name)}</span></a>
    <nav class="nav-links" aria-label="Primary">${links}</nav>
    <a class="btn primary" href="${esc(inputs.hero.primary.href)}"${ext(inputs.hero.primary.href)}>${esc(inputs.hero.primary.label)}</a>
  </div>
</header>`;
}

function hero(inputs: EditorialLandingInputs, images: Record<string, string>): string {
  const stats = (inputs.hero.stats ?? [])
    .map((stat) => `<div class="stat"><strong>${esc(stat.value)}</strong><span>${esc(stat.label)}${stat.sub ? ` / ${esc(stat.sub)}` : ''}</span></div>`)
    .join('');
  const command = inputs.hero.command
    ? `<div class="command"><span>${esc(inputs.hero.command)}</span><button type="button" data-copy="${esc(inputs.hero.command)}">copy</button></div>`
    : '';
  return `<main id="top" class="container hero">
  <div data-reveal>
    <div class="eyebrow">${esc(inputs.hero.label)}</div>
    <h1>${mixed(inputs.hero.headline)}</h1>
    <p class="lead">${esc(inputs.hero.lead)}</p>
    <div class="actions">
      <a class="btn primary" href="${esc(inputs.hero.primary.href)}"${ext(inputs.hero.primary.href)}>${esc(inputs.hero.primary.label)}</a>
      ${inputs.hero.secondary ? `<a class="btn" href="${esc(inputs.hero.secondary.href)}"${ext(inputs.hero.secondary.href)}>${esc(inputs.hero.secondary.label)}</a>` : ''}
    </div>
    ${command}
    <div class="stats">${stats}</div>
  </div>
  <figure class="plate" data-reveal><img src="${esc(images.hero)}" alt="${esc(inputs.brand.name)} editorial hero plate" /></figure>
</main>`;
}

function filtersFor(section: LandingSection): string {
  const categories = Array.from(new Set((section.cards ?? []).map((card) => card.eyebrow ?? 'work')));
  if (categories.length < 2) return '';
  return `<div class="filters" aria-label="${esc(section.label)} filters">
    <button class="filter" type="button" data-filter="all" aria-pressed="true">All</button>
    ${categories.map((category) => `<button class="filter" type="button" data-filter="${esc(category)}" aria-pressed="false">${esc(category)}</button>`).join('')}
  </div>`;
}

function sectionImage(section: LandingSection, images: Record<string, string>): string {
  const direct = images[section.id] ?? images[section.id === 'proof' ? 'testimonial' : section.id];
  if (!direct) return '';
  return `<figure class="plate" data-reveal><img src="${esc(direct)}" alt="${esc(section.label)} editorial plate" /></figure>`;
}

function cardImage(section: LandingSection, index: number, imageSlot: string | undefined, images: Record<string, string>): string {
  const fallback =
    section.id === 'labs' ? `lab-${index + 1}` :
    section.id === 'method' ? `method-${index + 1}` :
    section.id === 'work' ? `work-${index + 1}` :
    imageSlot ?? '';
  const src = images[imageSlot ?? fallback];
  return src ? `<img src="${esc(src)}" alt="" loading="lazy" />` : '';
}

function systemClass(designSystem: LoadedDesignSystem, groupId: string, preferred: string[]): string {
  const group = designSystem.componentsManifest.groups.find((item) => item.id === groupId);
  const found = preferred.find((name) => group?.classes.includes(name));
  return found ?? '';
}

function cards(section: LandingSection, images: Record<string, string>, designSystem: LoadedDesignSystem): string {
  if (!section.cards?.length) return '';
  const cardClass = systemClass(designSystem, 'cards', ['card', 'tile', 'panel', 'mini-card']);
  return `<div class="cards">
    ${section.cards.map((card, index) => {
      const category = card.eyebrow ?? 'work';
      return `<article class="card${cardClass && cardClass !== 'card' ? ` ${esc(cardClass)}` : ''}" data-category="${esc(category)}" data-reveal>
        ${cardImage(section, index, card.image_slot, images)}
        ${card.eyebrow ? `<small>${esc(card.eyebrow)}</small>` : ''}
        <h3>${esc(card.title)}</h3>
        <p>${esc(card.body)}</p>
        ${card.href ? `<a href="${esc(card.href)}"${ext(card.href)}>Open</a>` : ''}
      </article>`;
    }).join('')}
  </div>`;
}

function section(section: LandingSection, index: number, images: Record<string, string>, designSystem: LoadedDesignSystem): string {
  const cardMarkup = cards(section, images, designSystem);
  const imageMarkup = sectionImage(section, images);
  const visualMarkup = cardMarkup && imageMarkup
    ? `<div class="section-stack">${imageMarkup}${cardMarkup}</div>`
    : cardMarkup || imageMarkup;
  return `<section id="${esc(section.id)}" class="section">
  <div class="container">
    <div class="rule"><b>${esc(section.roman)}</b><span>${esc(section.label)}${section.meta?.length ? ` / ${esc(section.meta.join(' / '))}` : ''}</span><span>${String(index + 1).padStart(3, '0')} / 008</span></div>
    <div class="section-grid">
      <div class="section-copy" data-reveal>
        <div class="eyebrow">${esc(section.label)}</div>
        <h2>${mixed(section.headline)}</h2>
        <p>${esc(section.body)}</p>
        ${section.cta ? `<div class="actions"><a class="btn" href="${esc(section.cta.href)}"${ext(section.cta.href)}>${esc(section.cta.label)}</a></div>` : ''}
        ${filtersFor(section)}
      </div>
      <div>${visualMarkup}</div>
    </div>
  </div>
</section>`;
}

function cta(inputs: EditorialLandingInputs, images: Record<string, string>): string {
  return `<section id="cta" class="section">
  <div class="container section-grid">
    <div data-reveal>
      <div class="eyebrow">${esc(inputs.cta.label)}</div>
      <h2>${mixed(inputs.cta.headline)}</h2>
      <p class="lead">${esc(inputs.cta.lead)}</p>
      <div class="actions"><a class="btn primary" href="${esc(inputs.cta.primary.href)}"${ext(inputs.cta.primary.href)}>${esc(inputs.cta.primary.label)}</a></div>
    </div>
    <figure class="plate" data-reveal><img src="${esc(images.cta)}" alt="${esc(inputs.brand.name)} closing editorial plate" /></figure>
  </div>
</section>`;
}

function footer(inputs: EditorialLandingInputs): string {
  return `<footer class="footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <h4>${esc(inputs.brand.name)}</h4>
        <p>${esc(inputs.brand.description)}</p>
      </div>
      ${inputs.footer.columns.map((column) => `<div><h4>${esc(column.title)}</h4>${column.links.map((link) => `<a href="${esc(link.href)}"${ext(link.href)}>${esc(link.label)}</a>`).join('')}</div>`).join('')}
    </div>
    <div class="mega">${mixed(inputs.footer.mega)}</div>
  </div>
</footer>`;
}

async function main(): Promise<void> {
  const inputsPath = process.argv[2];
  const outputPath = process.argv[3];
  if (!inputsPath || !outputPath || inputsPath.startsWith('--') || outputPath.startsWith('--')) {
    throw new Error('Usage: compose.ts <inputs.json> <output.html> --design-system=<id-or-path> --design-system-root=<path> --manifest=assets/image-manifest.json');
  }

  const rootArg = arg('design-system-root', '');
  const manifestPath = abs(arg('manifest', 'assets/image-manifest.json'), ROOT);
  const inputs = await readJson<EditorialLandingInputs>(abs(inputsPath));
  const designSystemRef = inputs.design_system.path || arg('design-system', inputs.design_system.id);
  const designSystem = await loadDesignSystem(designSystemRef, rootArg);
  const manifest = await readJson<ImageManifest>(manifestPath);
  const placeholder = inputs.imagery.strategy === 'placeholder';
  const images = slotMap(manifest, placeholder, inputs.imagery.assets_path || './assets');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(inputs.brand.name)} - ${esc(inputs.brand.tagline)}</title>
  <meta name="description" content="${esc(inputs.brand.description)}" />
  <style>
${designSystem.rootTokensCss}
${css(designSystem)}
  </style>
</head>
<body>
  <div class="page">
    ${nav(inputs, designSystem)}
    ${hero(inputs, images)}
    ${inputs.sections.map((item, index) => section(item, index, images, designSystem)).join('\n')}
    ${cta(inputs, images)}
    ${footer(inputs)}
  </div>
  ${script()}
</body>
</html>`;

  const out = abs(outputPath);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, html, 'utf8');
  console.log(`wrote ${out}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
