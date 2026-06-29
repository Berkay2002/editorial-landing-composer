#!/usr/bin/env -S npx -y tsx
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ImageManifest, ImageSlot } from '../schema';
import { loadDesignSystem } from './design-system-loader';

interface PlaceholderTokens {
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  accent: string;
  border: string;
}

const DEFAULT_TOKENS: PlaceholderTokens = {
  bg: '#ffffff',
  surface: '#f7f7f7',
  fg: '#111111',
  muted: '#707070',
  accent: '#111111',
  border: '#d9d9d9',
};

function arg(name: string, fallback = ''): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function token(css: string, name: string, fallback: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return match?.[1]?.trim() || fallback;
}

function tokensFromCss(css: string): PlaceholderTokens {
  return {
    bg: token(css, 'bg', DEFAULT_TOKENS.bg),
    surface: token(css, 'surface', DEFAULT_TOKENS.surface),
    fg: token(css, 'fg', DEFAULT_TOKENS.fg),
    muted: token(css, 'muted', DEFAULT_TOKENS.muted),
    accent: token(css, 'accent', DEFAULT_TOKENS.accent),
    border: token(css, 'border', DEFAULT_TOKENS.border),
  };
}

function svg(slot: ImageSlot, tokens: PlaceholderTokens): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${slot.width}" height="${slot.height}" viewBox="0 0 ${slot.width} ${slot.height}">
  <defs>
    <filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.12 0 0 0 0 0.11 0 0 0 0 0.09 0 0 0 0.05 0"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="${esc(tokens.bg)}"/>
  <rect width="100%" height="100%" filter="url(#n)" opacity="0.55"/>
  <rect x="28" y="28" width="${slot.width - 56}" height="${slot.height - 56}" fill="${esc(tokens.surface)}" stroke="${esc(tokens.border)}" stroke-width="2"/>
  <line x1="56" y1="${slot.height / 2}" x2="${slot.width - 56}" y2="${slot.height / 2}" stroke="${esc(tokens.border)}" stroke-width="1"/>
  <line x1="${slot.width / 2}" y1="56" x2="${slot.width / 2}" y2="${slot.height - 56}" stroke="${esc(tokens.border)}" stroke-width="1"/>
  <circle cx="${slot.width - 104}" cy="104" r="42" fill="none" stroke="${esc(tokens.accent)}" stroke-width="5" stroke-dasharray="9 10"/>
  <text x="56" y="92" font-family="ui-monospace, Menlo, monospace" font-size="24" fill="${esc(tokens.fg)}">${esc(slot.id)}</text>
  <text x="56" y="130" font-family="ui-monospace, Menlo, monospace" font-size="16" fill="${esc(tokens.muted)}">${slot.width} x ${slot.height} / ${esc(slot.ratio)}</text>
  <foreignObject x="56" y="${slot.height - 210}" width="${slot.width - 112}" height="150">
    <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: system-ui, sans-serif; font-size: 22px; line-height: 1.25; color: ${esc(tokens.fg)};">${esc(slot.purpose)}</div>
  </foreignObject>
</svg>`;
}

async function main(): Promise<void> {
  const manifestPath = process.argv[2];
  if (!manifestPath || manifestPath.startsWith('--')) {
    throw new Error('Usage: placeholder.ts assets/image-manifest.json --out=assets [--design-system=<id-or-path>] [--design-system-root=<path>]');
  }

  const outDir = resolve(process.cwd(), arg('out', 'assets'));
  const manifest = JSON.parse(await readFile(resolve(process.cwd(), manifestPath), 'utf8')) as ImageManifest;
  const designSystemRef = arg('design-system', '');
  const rootArg = arg('design-system-root', '');
  const tokens = designSystemRef
    ? tokensFromCss((await loadDesignSystem(designSystemRef, rootArg)).rootTokensCss)
    : DEFAULT_TOKENS;
  await mkdir(outDir, { recursive: true });

  for (const slot of manifest.slots) {
    await writeFile(resolve(outDir, slot.file.replace(/\.png$/i, '.svg')), svg(slot, tokens), 'utf8');
  }

  console.log(`wrote ${manifest.slots.length} SVG placeholder(s) to ${outDir}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
