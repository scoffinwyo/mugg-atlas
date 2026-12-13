// Generates the app icons: a gold serif M (Newsreader) on the espresso background.
// Needs playwright (npm i -D playwright && npx playwright install chromium). Run: node scripts/make-icons.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'fs';
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const font = readFileSync(`${root}/src/fonts/newsreader-latin.woff2`).toString('base64');
const b = await chromium.launch();
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>@font-face{font-family:N;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:200 800}
  html,body{margin:0;width:${size}px;height:${size}px;background:#1a1411;display:grid;place-items:center;overflow:hidden}
  span{font:600 ${Math.round(size * 0.58)}px/1 N,Georgia,serif;color:#cb9d69;transform:translateY(${Math.round(size * 0.062)}px)}</style><span>M</span>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  writeFileSync(`${root}/public/${name}`, await p.screenshot({ type: 'png' }));
}
await b.close();
writeFileSync(`${root}/public/icon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1a1411"/><text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Newsreader, Georgia, 'Times New Roman', serif" font-weight="600" font-size="58" fill="#cb9d69">M</text></svg>`);
