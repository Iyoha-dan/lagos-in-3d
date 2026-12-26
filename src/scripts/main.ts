// Page controller: theme toggle, 3D/still toggle, the example tracker, and lazy-loading the 3D map.
// The 3D code (three.js, GSAP, Lenis) is only downloaded when html[data-view="3d"].
import { EXAMPLE_CODE } from '../data/route';
import { runIntro } from './intro';

const root = document.documentElement;
if (root.classList.contains('has-intro')) runIntro();

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice just isn't remembered */
  }
}

// ---------- theme ----------
const themeButton = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
function syncThemeButton() {
  const dark = root.dataset.theme === 'dark';
  themeButton?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.content = dark ? '#0F1A1E' : '#EEF0E8';
  });
}
function setTheme(next: 'light' | 'dark', sweep: boolean) {
  root.dataset.theme = next;
  store('owa-theme', next);
  syncThemeButton();
  window.dispatchEvent(new CustomEvent('owa:theme', { detail: { sweep } }));
}

// The switch: the sun or moon rises out of the toggle, then the new theme spreads out from it.
// The toggle sits in the fixed header, so this reads the same at the hero and halfway down the
// route. Reduced motion, and browsers without view transitions, switch at once as before.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let sweeping = false;
async function sweepTheme(next: 'light' | 'dark') {
  const box = themeButton!.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const body = document.createElement('div');
  body.className = `sky-body ${next === 'dark' ? 'is-moon' : 'is-sun'}`;
  body.setAttribute('aria-hidden', 'true');
  body.style.left = `${x}px`;
  body.style.top = `${y}px`;
  document.body.append(body);
  const at = 'translate(-50%, -50%)';
  try {
    // 1. It comes up from behind the button's bottom edge.
    await body.animate(
      [
        { transform: `${at} translateY(16px) scale(0.3)`, opacity: 0 },
        { opacity: 1, offset: 0.45 },
        { transform: `${at} translateY(0) scale(1)`, opacity: 1 },
      ],
      { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    ).finished;

    // 2. The new theme spreads from it, out to the farthest corner, with a soft edge.
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 90;
    root.style.setProperty('--sweep-x', `${x}px`);
    root.style.setProperty('--sweep-y', `${y}px`);
    root.classList.add('theme-sweep');
    const t = document.startViewTransition(() => setTheme(next, true));
    await t.ready;
    root.animate(
      { '--sweep': ['0px', `${reach}px`] },
      { duration: 820, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    );
    await t.finished;
  } finally {
    root.classList.remove('theme-sweep');
    if (root.dataset.theme !== next) setTheme(next, false);
    // 3. The map's light settles from dusk to night (or dawn to day), and the body sets.
    window.dispatchEvent(new CustomEvent('owa:theme-settle'));
    await body
      .animate([{ opacity: 1 }, { transform: `${at} scale(0.6)`, opacity: 0 }], {
        duration: 320,
        easing: 'cubic-bezier(0.55, 0, 1, 0.45)',
        fill: 'forwards',
      })
      .finished.catch(() => {});
    body.remove();
  }
}

themeButton?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  if (sweeping) return;
  if (reduceMotion.matches || !('startViewTransition' in document)) {
    setTheme(next, false);
    return;
  }
  sweeping = true;
  sweepTheme(next).finally(() => (sweeping = false));
});
syncThemeButton();

// ---------- 3D / still ----------
const why: Record<string, string> = {
  'reduced-motion': 'Still view, because your device asks for reduced motion.',
  'no-webgl': 'Still view, because this browser can’t show 3D.',
  chosen: 'Still view is on.',
};
const viewButton = document.querySelector<HTMLButtonElement>('[data-view-toggle]');
const viewLabel = document.querySelector<HTMLElement>('[data-view-label]');
function syncViewLabel() {
  if (!viewLabel || !viewButton) return;
  if (root.dataset.view === '3d') {
    viewLabel.textContent = '3D view is on.';
    viewButton.textContent = 'Switch to still view';
    viewButton.hidden = false;
  } else {
    viewLabel.textContent = why[root.dataset.why ?? ''] ?? 'Still view is on.';
    viewButton.textContent = 'Switch to 3D view';
    viewButton.hidden = root.dataset.why === 'no-webgl';
  }
}
function fallBackToStill() {
  root.dataset.view = 'still';
  root.dataset.why = 'no-webgl';
  syncViewLabel();
  loadStills();
  // Nothing left to wait for: let the loading screen go.
  window.dispatchEvent(new CustomEvent('owa:stage', { detail: { step: 'failed', part: 1 } }));
}
syncViewLabel();
viewButton?.addEventListener('click', () => {
  store('owa-view', root.dataset.view === '3d' ? 'still' : '3d');
  const url = new URL(location.href);
  url.searchParams.delete('view');
  location.replace(url);
});

// Still frames load only in the still view (in 3D they are never shown).
function loadStills() {
  document.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((img) => {
    img.src = img.dataset.src!;
    img.removeAttribute('data-src');
  });
}
if (root.dataset.view === 'still') loadStills();

// ---------- example tracker (works in both views) ----------
const form = document.querySelector<HTMLFormElement>('[data-tracker]');
const input = form?.querySelector<HTMLInputElement>('input');
const msg = document.querySelector<HTMLElement>('[data-tracker-msg]');
const result = document.querySelector<HTMLElement>('[data-track-result]');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!input || !msg || !result) return;
  const code = input.value.trim().toUpperCase().replace(/\s+/g, '').replace(/^OW(?=\d)/, 'OW-');
  const fail = (text: string) => {
    input.setAttribute('aria-invalid', 'true');
    msg.textContent = text;
    msg.classList.add('is-error');
    result.hidden = true;
    input.focus();
  };
  if (!code) return fail('Type a tracking code first. It starts with OW, like OW-4821.');
  if (code !== EXAMPLE_CODE)
    return fail(`No parcel with the code ${code}. Check the code in your text, or try the example, ${EXAMPLE_CODE}.`);
  input.removeAttribute('aria-invalid');
  msg.classList.remove('is-error');
  msg.textContent = `Found ${EXAMPLE_CODE}. It’s on Third Mainland Bridge.`;
  result.hidden = false;
  window.dispatchEvent(new CustomEvent('owa:tracked'));
});
input?.addEventListener('input', () => {
  if (input.getAttribute('aria-invalid')) {
    input.removeAttribute('aria-invalid');
    msg?.classList.remove('is-error');
    if (msg) msg.textContent = '';
  }
});

// ---------- the 3D map ----------
declare global {
  interface Window {
    __owa?: { ready: boolean; frames: number; state: () => Record<string, number | string>; error?: string };
  }
}

if (root.dataset.view === '3d') {
  window.__owa = { ready: false, frames: 0, state: () => ({}) };
  const start = () => {
    // Make the WebGL context here, after first paint, and hand it to the stage. No context:
    // show the still frames, and never download the 3D code.
    const canvas = document.querySelector<HTMLCanvasElement>('.stage-canvas');
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl =
        canvas?.getContext('webgl2', {
          alpha: true,
          antialias: !matchMedia('(pointer: coarse)').matches,
          powerPreference: 'high-performance',
          stencil: false,
        }) ?? null;
    } catch {
      gl = null;
    }
    if (!canvas || !gl) {
      fallBackToStill();
      return;
    }
    // Fetch the models alongside the 3D code rather than after it (seconds, on a slow link), but let
    // the code go first.
    for (const kit of ['commercial', 'suburban', 'roads', 'cars']) {
      const link = document.createElement('link');
      Object.assign(link, { rel: 'preload', as: 'fetch', href: `/models/${kit}.glb`, crossOrigin: 'anonymous', fetchPriority: 'low' });
      document.head.append(link);
    }
    import('./stage')
      .then((m) => {
        window.dispatchEvent(new CustomEvent('owa:stage', { detail: { step: 'module', part: 1 } }));
        return m.startStage(canvas, gl);
      })
      .catch((err) => {
        console.error(err);
        if (window.__owa) window.__owa.error = String(err);
        fallBackToStill();
      });
  };
  // Behind the loading screen the 3D starts at once, on phones too: that is what the wait is for.
  // Without it (a second look in the same visit), phones show a still of the opening map (the
  // poster, set in the head) and start the 3D on the first touch or scroll, or after a few seconds:
  // three.js takes a long breath to parse on a phone, and it shouldn't land while someone is reading
  // the headline. Wider screens start when idle.
  // It starts once the headline and the flat map have painted in their own fonts (or after 1 s).
  if (root.classList.contains('has-intro'))
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1000))]).then(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(start, 0))),
    );
  else if (root.classList.contains('has-poster')) {
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'] as const;
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      events.forEach((e) => removeEventListener(e, go));
      start();
    };
    events.forEach((e) => addEventListener(e, go, { passive: true, once: true }));
    setTimeout(go, 4000);
  } else if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 });
  else setTimeout(start, 200);
}
