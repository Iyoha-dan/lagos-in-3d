// The loading screen (components/Intro.astro). The orange route is the progress bar: it chases
// how far the page has really got, never faster than a full route in 1.5 s, and each stop pops in
// as the line reaches it. When the line arrives on Victoria Island the map tilts back into the 3D
// map's angle and fades, and the 3D camera settles in from above (stage.ts waits for that).
//
// What it waits for, on every screen (owa:stage events from main.ts and stage.ts): the 3D code, the
// first frame, the Kenney models, and then every stop drawn once out of sight, so the graphics card
// has the whole map before anyone sees it and the first scroll is smooth.
// It never waits more than 15 s, and Skip, Escape or any scroll ends it at once. If the 3D can't
// run at all it leaves straight away, over the still view.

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
  const note = el.querySelector<HTMLElement>('[data-intro-note]')!;
  const percent = el.querySelector<HTMLElement>('[data-intro-percent]')!;
  // The parcel at the head of the line keeps pulsing, so a slow stretch never looks stuck.
  const heads = [...el.querySelectorAll<SVGGElement>('[data-intro-head]')];
  const trail = map.dataset.trail!.split(' ').map((p) => p.split(',').map(Number));
  const pins = [...el.querySelectorAll<SVGGElement>('[data-at]')].map((g) => ({ g, at: Number(g.dataset.at) }));

  let goal = 0.08;
  let shown = 0;
  let last = performance.now();
  let raf = 0;
  let over = false;
  const reach = (p: number) => (goal = Math.max(goal, p));

  // ---------- what the line waits for ----------
  // Where each step takes the line, from and to, and what the note says once it has started.
  const steps: Record<string, [from: number, to: number]> = {
    module: [0, 0.2],
    frame: [0, 0.34],
    models: [0.34, 0.66],
    built: [0, 0.72],
    stops: [0.72, 0.98],
    ready: [0, 1],
  };
  const notes: Record<string, string> = { frame: 'Loading the buildings and traffic', built: 'Drawing the five stops' };
  const onStage = (e: Event) => {
    const { step, part } = (e as CustomEvent<{ step: string; part: number }>).detail;
    if (step === 'failed') return skip();
    const [from, to] = steps[step] ?? [0, 0];
    reach(from + (to - from) * part);
    if (notes[step]) note.textContent = notes[step];
  };
  addEventListener('owa:stage', onStage);
  const cap = window.setTimeout(() => reach(1), 15000);
  // The way out if the drawing itself ever fails: nobody gets left behind the map.
  const bail = window.setTimeout(skip, 18000);

  // ---------- drawing the line ----------
  function tick(now: number) {
    // Never negative: a frame is stamped with when it began, which can be before this script ran.
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    shown = Math.min(goal, shown + dt / 1.5);
    const offset = String(1000 - shown * 1000);
    routes.forEach((r) => (r.style.strokeDashoffset = offset));
    bar.style.transform = `scaleX(${shown})`;
    const text = `${Math.round(shown * 100)}%`;
    if (percent.textContent !== text) percent.textContent = text;
    const i = Math.min(trail.length - 2, Math.floor(shown * (trail.length - 1)));
    const f = shown * (trail.length - 1) - i;
    const [x, y] = trail[i].map((v, k) => v + (trail[i + 1][k] - v) * f);
    heads.forEach((h) => h.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`));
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
    clearTimeout(bail);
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
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
    // A timer, not the animation's end: on a busy graphics card that can come seconds late.
    window.setTimeout(finish, 230);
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
