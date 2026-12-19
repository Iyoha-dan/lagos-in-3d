// Photographs the page's own 3D map at each stop, in light and dark, for the still view
// (reduced motion, no WebGL). Needs the dev server running: npm run dev (port 4441).
// Writes public/stills/<stop>-<theme>.webp at 1200×800.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';

// Each frame carries where it came from (impeccable's provenance), when that tool is installed.
const IMPECCABLE = process.env.IMPECCABLE ?? `${homedir()}/.claude/skills/impeccable/scripts/impeccable${process.platform === 'win32' ? '.cmd' : ''}`;
const ORIGIN = "origin: screenshot of this page's own three.js scene (Owa route map, Kenney CC0 models + code-built props), captured by scripts/stills.mjs at 1200x800; not generated, not stock";

const BASE = process.env.BASE ?? 'http://localhost:4441';
const SHOTS = [
  ['overview', 'hero'],
  ['yaba', 'yaba'],
  ['ojuelegba', 'ojuelegba'],
  ['bridge', 'bridge'],
  ['obalende', 'obalende'],
  ['vi', 'vi'],
];
mkdirSync('public/stills', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
  await page.goto(`${BASE}/?capture&theme=${theme}&view=3d`);
  await page.waitForFunction(() => window.__owa?.ready && window.__owa.state().kits === 1, null, { timeout: 60_000 });
  await page.waitForTimeout(2200);
  for (const [file, anchor] of SHOTS) {
    await page.evaluate((n) => {
      const el = document.querySelector(`[data-anchor="${n}"]`);
      const r = el.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + r.top + r.height / 2 - innerHeight / 2);
    }, anchor);
    await page.waitForTimeout(2400);
    const png = `public/stills/${file}-${theme}.png`;
    await page.screenshot({ path: png });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '78', `public/stills/${file}-${theme}.webp`]);
    rmSync(png);
    if (existsSync(IMPECCABLE)) {
      // .cmd files need a shell on Windows, so quote each argument.
      const win = process.platform === 'win32';
      const args = ['embed-prompt', `public/stills/${file}-${theme}.webp`, '--prompt', ORIGIN].map((a) => (win ? `"${a}"` : a));
      execFileSync(win ? `"${IMPECCABLE}"` : IMPECCABLE, args, { shell: win });
    }
    console.log(file, theme);
  }
  await page.close();
}
// The phone poster: the opening frame at 390x844, exactly as the page opens on a phone, minus the copy.
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
  await page.goto(`${BASE}/?capture=poster&theme=${theme}&view=3d`);
  await page.waitForFunction(() => window.__owa?.ready && window.__owa.state().kits === 1, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const png = `public/stills/poster-phone-${theme}.png`;
  await page.screenshot({ path: png });
  const out = `public/stills/poster-phone-${theme}.webp`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '72', out]);
  rmSync(png);
  if (existsSync(IMPECCABLE)) {
    const win = process.platform === 'win32';
    const args = ['embed-prompt', out, '--prompt', ORIGIN].map((x) => (win ? `"${x}"` : x));
    execFileSync(win ? `"${IMPECCABLE}"` : IMPECCABLE, args, { shell: win });
  }
  console.log('poster', theme);
  await page.close();
}
await browser.close();
