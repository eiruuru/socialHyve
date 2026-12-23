#!/usr/bin/env node
/* eslint-disable no-undef */
/**
 * App icons, splash screens and the link preview picture, all drawn from the
 * same mark. Run: npm run generate:images (needs Playwright's Chromium).
 */
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const art = async (name) => `data:image/svg+xml;base64,${(await readFile(path.join(pub, 'demo', `${name}.svg`))).toString('base64')}`;

const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 -6 108 108" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="50,12 84,31.5 84,70.5 50,90 16,70.5 16,31.5" stroke="#FFF8F0" stroke-width="13"/>
  <path d="M12 64 Q17 80 4 96 Q22 88 30 78 Z" fill="#FFF8F0"/>
  <polyline points="35,43 44,50 35,57" stroke="#FFF8F0" stroke-width="6.5"/>
  <polyline points="65,43 56,50 65,57" stroke="#FFF8F0" stroke-width="6.5"/>
  <path d="M82 8 a14 14 0 0 1 12 12" stroke="#F8C025" stroke-width="6"/>
  <path d="M82 0 a24 24 0 0 1 20 20" stroke="#F8C025" stroke-width="6"/>
</svg>`;

const page = (body, css = '') => `<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600&family=Outfit:wght@600;700&display=swap">
<style>*{box-sizing:border-box;margin:0}body{height:100vh;background:#231F20;color:#FFF8F0;font-family:Outfit;display:flex;align-items:center;justify-content:center;overflow:hidden}${css}</style>${body}`;

const ICONS = [
  ['icons/icon-192.png', 192, 0.66],
  ['icons/icon-512.png', 512, 0.66],
  ['icons/icon-maskable-512.png', 512, 0.54],
  ['icons/apple-touch-icon.png', 180, 0.66],
  ['icons/app-store-1024.png', 1024, 0.66],
];
const SPLASHES = [
  ['splash/splash-iphone-14-pro-max.png', 1284, 2778],
  ['splash/splash-iphone-se.png', 750, 1334],
  ['splash/splash-ipad-pro.png', 2048, 2732],
];

await mkdir(path.join(pub, 'icons'), { recursive: true });
await mkdir(path.join(pub, 'splash'), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH });
const tab = await browser.newPage();

async function draw(file, width, height, html) {
  await tab.setViewportSize({ width, height });
  await tab.setContent(html, { waitUntil: 'networkidle' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(pub, file) });
  console.log(`${file} ${width}x${height}`);
}

for (const [file, size, scale] of ICONS) await draw(file, size, size, page(mark(Math.round(size * scale))));

for (const [file, width, height] of SPLASHES) {
  const unit = Math.min(width, 1400) / 100;
  await draw(file, width, height, page(`<div style="text-align:center">${mark(Math.round(unit * 26))}<p style="font-size:${unit * 7}px;font-weight:600;letter-spacing:-.02em;margin-top:${unit * 3}px">socialhyve<span style="color:#F8C025">.</span></p></div>`));
}

const cards = [
  ['tidal-iced', 'Tue', 'Approved'],
  ['clay-bowls', 'Wed', 'Approved'],
  ['fern-leaves', 'Thu', 'Waiting'],
];
const cardHtml = (await Promise.all(cards.map(async ([name, day, state]) => `<div class="card"><img src="${await art(name)}"><p><b>${day}</b><span class="${state.toLowerCase()}">${state}</span></p></div>`))).join('');
await draw('og-image.png', 1200, 630, page(`<main><header>${mark(54)}<span>socialhyve.</span></header><h1>Plan a month of posts in one sitting.</h1></main><div class="cards">${cardHtml}</div>`, `
  body{display:block;position:relative}
  main{position:absolute;left:64px;top:56px;width:560px}
  header{display:flex;align-items:center;gap:12px;font-size:32px;font-weight:600;letter-spacing:-.02em}
  h1{font-size:84px;line-height:1;font-weight:700;letter-spacing:-.03em;margin-top:104px}
  .cards{position:absolute;left:646px;top:64px;display:grid;grid-template-columns:250px 250px;gap:20px}
  .card{background:#fff;color:#231F20;border-radius:24px;overflow:hidden}
  .card:nth-child(2){margin-top:72px}.card:nth-child(3){margin-top:-72px}
  .card img{display:block;width:100%;height:250px;object-fit:cover}
  .card p{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;font:600 20px Manrope}
  .card b{font:600 24px Outfit}
  .card span{border-radius:99px;padding:4px 12px;font-size:17px}
  .approved{background:#E8F1E5;color:#3B7136}.waiting{background:#FDEFC8;color:#8A5C00}`));

await browser.close();
