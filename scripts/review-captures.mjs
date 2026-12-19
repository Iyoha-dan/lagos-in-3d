// Full-page captures for impeccable's finish review that include the fixed 3D map: one
// viewport-sized screenshot per scroll step, stitched top to bottom. Needs the dev server (4441).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';

const OUT = '.impeccable/review';
const TMP = `${OUT}/_tiles`;
mkdirSync(TMP, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://localhost:4441/?theme=light&view=3d');
  await page.mouse.wheel(0, 1); // phones wait for a first scroll before starting the 3D
  await page.waitForFunction(() => window.__owa?.ready && window.__owa.state().kits === 1, null, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const tiles = [];
  for (let y = 0, k = 0; y < total; y += h, k++) {
    const at = Math.min(y, total - h);
    await page.evaluate((v) => window.scrollTo(0, v), at);
    await page.waitForTimeout(k === 0 ? 300 : 2200);
    const file = `${TMP}/${name}-${String(k).padStart(2, '0')}.png`;
    // The last tile overlaps the one before it: keep only its new bottom part.
    const keep = Math.min(h, total - y);
    await page.screenshot({ path: file, clip: { x: 0, y: h - keep, width: w, height: keep } });
    tiles.push(file);
  }
  const inputs = tiles.flatMap((t) => ['-i', t]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `vstack=inputs=${tiles.length}`, `${OUT}/${name}.png`]);
  console.log(name, tiles.length, 'tiles,', total, 'px');
  await page.close();
}
await browser.close();
rmSync(TMP, { recursive: true });
