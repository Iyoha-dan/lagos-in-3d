// The loading screen (components/Intro.astro). The orange route is the progress bar: it chases
// how far the page has really got, never faster than a full route in 1.5 s, and each stop pops in
// as the line reaches it. When the line arrives on Victoria Island the map tilts back into the 3D
// map's angle and fades, and the 3D camera settles in from above (stage.ts waits for that).
//
// What counts as loaded:
// - 3D on a wide screen: the 3D code, the first frame, then the Kenney models (owa:stage events).
// - Phones: the 3D waits for the first touch (main.ts), so the line waits for the fonts and the
//   still of the opening map that stands in for it.
// It never waits more than 7 s, and Skip, Escape or any scroll ends it at once.

const root = document.documentElement;

export function runIntro() {
  const found = document.querySelector<HTMLElement>('[data-intro]');
  if (!found) {
    root.classList.remove('has-intro');
    return;
  }
  const el = found;
  const map = el.querySelector<HTMLElement>('[data-intro-map]')!;
  const paper = el.querySelector<HTMLElement>('[data-intro-paper]')!;
  const meta = el.querySelector<HTMLElement>('[data-intro-meta]')!;
  const skipButton = el.querySelector<HTMLButtonElement>('[data-intro-skip]')!;
  const routes = [...el.querySelectorAll<SVGPathElement>('[data-intro-route]')];
  const bar = el.querySelector<HTMLElement>('[data-intro-bar]')!;
  const pins = [...el.querySelectorAll<SVGGElement>('[data-at]')].map((g) => ({ g, at: Number(g.dataset.at) }));

  let goal = 0.12;
  let shown = 0;
  let last = performance.now();
  let raf = 0;
  let over = false;
  const reach = (p: number) => (goal = Math.max(goal, p));

  // ---------- what the line waits for ----------
  const steps: Record<string, number> = { module: 0.34, frame: 0.56, kits: 1 };
  let frameCap = 0;
  const onStage = (e: Event) => {
    const step = (e as CustomEvent<string>).detail;
    reach(steps[step] ?? 0);
    // The models stream in after the first frame; don't hold the page back for a slow link.
    if (step === 'frame') frameCap = window.setTimeout(() => reach(1), 3500);
  };
  if (root.classList.contains('has-poster')) {
    const poster = new Image();
    poster.src = `/stills/poster-phone-${root.dataset.theme === 'dark' ? 'dark' : 'light'}.webp`;
    document.fonts.ready.then(() => reach(0.56));
    poster
      .decode()
      .catch(() => {})
      .then(() => document.fonts.ready)
      .then(() => reach(1));
  } else {
    addEventListener('owa:stage', onStage);
  }
  const cap = window.setTimeout(() => reach(1), 7000);

  // ---------- drawing the line ----------
  function tick(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    shown = Math.min(goal, shown + dt / 1.5);
    const offset = String(1000 - shown * 1000);
    routes.forEach((r) => (r.style.strokeDashoffset = offset));
    bar.style.transform = `scaleX(${shown})`;
    pins.forEach((p) => {
      if (shown >= p.at - 0.005) p.g.classList.add('is-on');
    });
    if (shown >= 1) {
      raf = 0;
      window.setTimeout(handOff, 260);
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);

  // ---------- the end ----------
  function cleanUp() {
    cancelAnimationFrame(raf);
    clearTimeout(cap);
    clearTimeout(frameCap);
    removeEventListener('owa:stage', onStage);
    removeEventListener('keydown', onKey);
    removeEventListener('wheel', skip);
    removeEventListener('touchmove', skip);
    removeEventListener('scroll', onScroll);
  }
  function finish() {
    // Someone who tabbed to Skip lands on the first link of the page, not on nothing.
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    root.classList.remove('has-intro', 'intro-leaving');
    if (hadFocus) document.querySelector<HTMLElement>('.skip')?.focus({ preventScroll: true });
  }
  function release() {
    // Let the page scroll again and tell the 3D camera to settle in.
    root.classList.add('intro-leaving');
    window.dispatchEvent(new CustomEvent('owa:intro-done'));
  }

  // The map tilts back into the 3D map's three-quarter view while the paper fades off it.
  async function handOff() {
    if (over) return;
    over = true;
    cleanUp();
    release();
    // Towards where the 3D map sits: right of the copy on wide screens, below it on phones.
    const wide = innerWidth >= 900;
    const tilt = wide
      ? `translate(${Math.round(innerWidth * 0.19)}px, ${Math.round(innerHeight * 0.12)}px) rotateX(54deg) rotateZ(-10deg) scale(1.02)`
      : `translate(${Math.round(innerWidth * 0.07)}px, ${Math.round(innerHeight * 0.24)}px) rotateX(48deg) rotateZ(14deg) scale(1.08)`;
    meta.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(8px)' }], {
      duration: 260,
      easing: 'ease-in',
      fill: 'forwards',
    });
    skipButton.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    map.animate(
      [
        { transform: 'perspective(1600px)', opacity: 1 },
        { transform: `perspective(1600px) ${tilt}`, opacity: 1, offset: 0.55 },
        { transform: `perspective(1600px) ${tilt} translateY(-24px)`, opacity: 0 },
      ],
      { duration: 1000, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' },
    );
    await paper
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 700,
        delay: 380,
        easing: 'ease-out',
        fill: 'forwards',
      })
      .finished.catch(() => {});
    finish();
  }

  function skip() {
    if (over) return;
    over = true;
    cleanUp();
    release();
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' })
      .finished.catch(() => {})
      .then(finish);
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') skip();
  };
  // A browser putting a reloaded page back where it was counts as a scroll too.
  const onScroll = () => {
    if (scrollY > 0) skip();
  };
  skipButton.addEventListener('click', skip);
  addEventListener('keydown', onKey);
  addEventListener('wheel', skip, { passive: true });
  addEventListener('touchmove', skip, { passive: true });
  addEventListener('scroll', onScroll, { passive: true });
}
