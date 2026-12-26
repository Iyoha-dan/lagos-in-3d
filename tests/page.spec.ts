import { expect, test, type Page } from '@playwright/test';

type OwaState = { s: number; story: number; route: number; active: number; labels: number; kits: number; runner: number; lenis: number };
const state = (page: Page) => page.evaluate(() => window.__owa!.state() as unknown as OwaState);

// Scroll so an anchor's centre sits at the viewport's centre, as a reader would.
async function scrollToAnchor(page: Page, name: string) {
  await page.evaluate((n) => {
    const el = document.querySelector<HTMLElement>(`[data-anchor="${n}"]`)!;
    const r = el.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top + r.height / 2 - innerHeight / 2);
  }, name);
}

// Every test but the loading-screen ones starts as a second look in the same visit, so the
// loading screen (once a visit) doesn't sit over what they check.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('owa-intro', '1'));
});

async function open3d(page: Page, path = '/') {
  await page.goto(path);
  const view = await page.locator('html').getAttribute('data-view');
  test.skip(view !== '3d', 'This browser has no WebGL, so the 3D view is not shown.');
  await page.waitForFunction(() => window.__owa?.ready === true, null, { timeout: 30_000 });
}

// Stops the page from getting a WebGL context, like an old phone or a locked-down browser.
async function blockWebGL(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error overriding for the test
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type.startsWith('webgl') || type === 'experimental-webgl') return null;
      // @ts-expect-error passthrough
      return original.call(this, type, ...rest);
    };
  });
}

test.describe('3D view', () => {
  test('draws the map, loads the Kenney models and labels the stops', async ({ page }) => {
    await open3d(page);
    await expect(page.locator('.stage-canvas')).toBeVisible();
    await expect(page.locator('.hero .still')).toBeHidden();
    expect(await page.evaluate(() => window.__owa!.frames)).toBeGreaterThan(0);
    await expect.poll(async () => (await state(page)).kits, { timeout: 20_000 }).toBe(1);
    await expect.poll(async () => (await state(page)).labels).toBeGreaterThanOrEqual(4);
    expect((await state(page)).lenis).toBe(1);
  });

  test('scrolling carries the parcel from Yaba to the gate on Victoria Island', async ({ page }) => {
    await open3d(page);
    await scrollToAnchor(page, 'yaba');
    await expect.poll(async () => (await state(page)).active, { timeout: 10_000 }).toBe(0);
    const atYaba = (await state(page)).route;
    await scrollToAnchor(page, 'bridge');
    await expect.poll(async () => (await state(page)).active, { timeout: 10_000 }).toBe(2);
    const onBridge = (await state(page)).route;
    expect(onBridge).toBeGreaterThan(atYaba);
    await scrollToAnchor(page, 'vi');
    await expect.poll(async () => (await state(page)).runner, { timeout: 10_000 }).toBe(1);
    expect((await state(page)).route).toBeGreaterThan(0.95);
  });

  test('the live card follows the parcel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open3d(page);
    await scrollToAnchor(page, 'obalende');
    await expect(page.locator('[data-live-status]')).toHaveText('With your runner at Obalende', { timeout: 10_000 });
  });

  test('the copy is real HTML, not drawn in the canvas', async ({ page }) => {
    await open3d(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Watch your parcel cross the lagoon.');
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(5);
    await expect(page.locator('.stage')).toHaveAttribute('aria-hidden', 'true');
  });
});

test.describe('still view', () => {
  test('without WebGL the page shows still frames and never loads the 3D code', async ({ page }) => {
    await blockWebGL(page);
    const loaded: string[] = [];
    page.on('request', (r) => loaded.push(r.url()));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-view', 'still');
    await expect(page.locator('[data-view-label]')).toHaveText('Still view, because this browser can’t show 3D.');
    await expect(page.locator('[data-view-toggle]')).toBeHidden();
    const still = page.locator('.hero .still img:visible');
    await expect(still).toHaveCount(1);
    await expect.poll(() => still.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    expect(loaded.some((u) => u.includes('/models/'))).toBe(false);
    expect(loaded.some((u) => /stage|three/i.test(u))).toBe(false);
  });

  test('reduced motion gets the still view, and it can be switched back to 3D', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-view', 'still');
    await expect(page.locator('[data-view-label]')).toHaveText('Still view, because your device asks for reduced motion.');
    await expect(page.locator('.stop .still')).toHaveCount(5);
    await page.getByRole('button', { name: 'Switch to 3D view' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-view', '3d');
    await context.close();
  });
});

test.describe('tracker', () => {
  test('the example code finds the parcel; other codes explain what went wrong', async ({ page }) => {
    await page.goto('/?view=still');
    const input = page.getByLabel('Tracking code');
    const track = page.getByRole('button', { name: 'Track', exact: true });
    await track.click();
    await expect(page.locator('[data-tracker-msg]')).toContainText('Type a tracking code first');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill('ow-1234');
    await track.click();
    await expect(page.locator('[data-tracker-msg]')).toContainText('No parcel with the code OW-1234');
    await input.fill('ow4821');
    await track.click();
    await expect(page.locator('[data-track-result]')).toBeVisible();
    await expect(page.locator('[data-tracker-msg]')).toContainText('It’s on Third Mainland Bridge');
    await expect(input).not.toHaveAttribute('aria-invalid');
  });
});

test.describe('phone and theme', () => {
  test('a phone draws only what it can see, and nothing makes a touch wait', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    await page.addInitScript(() => {
      const w = window as unknown as { __tris: number; __blocking: string[] };
      w.__tris = 0;
      w.__blocking = [];
      const gl = WebGL2RenderingContext.prototype;
      const [one, many] = [gl.drawElements, gl.drawElementsInstanced];
      gl.drawElements = function (...a) {
        w.__tris += a[1] / 3;
        return one.apply(this, a);
      };
      gl.drawElementsInstanced = function (...a) {
        w.__tris += (a[1] / 3) * a[4];
        return many.apply(this, a);
      };
      const listen = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type: string, fn: EventListenerOrEventListenerObject | null, opt?: boolean | AddEventListenerOptions) {
        const site = !String(fn).includes('_hitTargetInterceptor'); // Playwright's own
        if (site && /^touch(start|move)$/.test(type) && typeof opt === 'object' && opt.passive === false) w.__blocking.push(type);
        return listen.call(this, type, fn as EventListener, opt);
      };
    });
    await page.goto('/?intro=0');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await page.evaluate(() => scrollTo(0, 3));
    await expect(page.locator('html')).toHaveClass(/stage-live/, { timeout: 45_000 });
    const perFrame = (anchor: string) =>
      page.evaluate(async (name) => {
        const w = window as unknown as { __tris: number };
        const next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        document.querySelector(`[data-anchor="${name}"]`)!.scrollIntoView({ block: 'center', behavior: 'instant' });
        for (let i = 0; i < 4; i++) await next();
        w.__tris = 0;
        const from = window.__owa!.frames;
        for (let i = 0; i < 4; i++) {
          scrollBy(0, i % 2 ? 3 : -3);
          await next();
        }
        return w.__tris / (window.__owa!.frames - from);
      }, anchor);
    // Shadows and picture together. The whole city in full detail is about 860,000.
    const [corner, overview] = [await perFrame('ojuelegba'), await perFrame('hero')];
    expect(corner).toBeGreaterThan(20_000);
    expect(corner).toBeLessThan(220_000);
    expect(overview).toBeLessThan(400_000);
    expect(await page.evaluate(() => (window as unknown as { __blocking: string[] }).__blocking)).toEqual([]);
    await page.close();
  });

  test('a phone shows the poster first, then starts the 3D on the first scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const loaded: string[] = [];
    page.on('request', (r) => loaded.push(r.url()));
    await page.goto('/?view=3d');
    const view = await page.locator('html').getAttribute('data-view');
    test.skip(view !== '3d', 'This browser has no WebGL, so the 3D view is not shown.');
    await expect(page.locator('html')).toHaveClass(/has-poster/);
    await expect(page.locator('.stage-poster')).toBeVisible();
    await page.waitForTimeout(800);
    expect(loaded.some((u) => /stage/.test(u))).toBe(false);
    await page.mouse.wheel(0, 300);
    await page.waitForFunction(() => window.__owa?.ready === true, null, { timeout: 30_000 });
    await expect(page.locator('html')).toHaveClass(/stage-live/, { timeout: 20_000 });
    await expect(page.locator('.stage-poster')).toBeHidden();
  });

  for (const view of ['3d', 'still']) {
    test(`no sideways scroll on a phone (${view})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(`/?view=${view}`);
      await expect(page.getByRole('link', { name: 'Send a parcel' }).first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('the theme toggle switches to dark and remembers it', async ({ page }) => {
    await page.goto('/?theme=light&view=still');
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/?view=still');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('mid-route, the moon rises from the toggle and night spreads from it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open3d(page, '/?theme=light');
    await scrollToAnchor(page, 'obalende');
    await page.waitForFunction(() => Math.abs((window.__owa!.state().s as number) - 4) < 0.05);
    const toggle = page.getByRole('button', { name: 'Switch to dark mode' });
    await toggle.click();
    // The moon comes up first; the theme has not changed yet.
    await expect(page.locator('.sky-body.is-moon')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    // A second tap during the switch is ignored rather than flipping it back halfway.
    await toggle.click({ force: true });
    await expect(page.locator('html')).toHaveClass(/theme-sweep/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).not.toHaveClass(/theme-sweep/, { timeout: 4000 });
    await expect(page.locator('.sky-body')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('with reduced motion the theme switches at once, with no sun or moon', async ({ browser }) => {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto('/?theme=light');
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.sky-body')).toHaveCount(0);
    await page.close();
  });
});

// Notes each step the 3D reports, and when the loading screen starts to leave.
const recordSteps = (page: Page) =>
  page.addInitScript(() => {
    const steps: string[] = ((window as unknown as { __steps: string[] }).__steps = []);
    addEventListener('owa:stage', (e) => steps.push((e as CustomEvent<{ step: string }>).detail.step));
    addEventListener('owa:intro-done', () => steps.push('leaves'));
  });

test.describe('loading screen', () => {
  test('a first visit draws the route, then hands over to the 3D map, once a visit', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await recordSteps(page);
    await page.goto('/');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await expect(page.locator('html')).toHaveClass(/has-intro/);
    await expect(page.locator('[data-intro]')).toBeVisible();
    await expect(page.getByText('Loading the map of Lagos')).toBeVisible();
    // The hero is in the page underneath from the start, for search engines and screen readers.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Watch your parcel cross the lagoon.');
    await expect(page.locator('.i-stop.is-on')).toHaveCount(10, { timeout: 30_000 });
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator('html')).not.toHaveClass(/has-intro|intro-leaving/);
    expect(await page.evaluate(() => window.__owa?.ready)).toBe(true);
    // It held on until the models were in and stops had been drawn behind it (all of them on a real
    // graphics card; this browser draws in software, so it stops when its time is up).
    const steps = await page.evaluate(() => (window as unknown as { __steps: string[] }).__steps);
    expect(steps.filter((s) => s === 'stops').length).toBeGreaterThan(0);
    expect(steps.indexOf('ready')).toBeGreaterThan(steps.indexOf('stops'));
    expect(steps.indexOf('leaves')).toBeGreaterThan(steps.indexOf('ready'));
    // And the map is back at the top of the story, not at the last stop it drew.
    expect(await page.evaluate(() => window.__owa!.state().s)).toBe(0);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/has-intro/);
    await page.close();
  });

  test('Skip, Escape and scrolling each end it at once', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto('/?intro=1');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 3_000 });
    await page.goto('/?intro=1');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 3_000 });
    await page.goto('/?intro=1');
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, 300);
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 3_000 });
    await page.close();
  });

  test('a keyboard user who skips lands on the page', async ({ browser }) => {
    const page = await browser.newPage();
    await page.goto('/?intro=1');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await page.getByRole('button', { name: 'Skip' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 3_000 });
    await expect(page.locator('.skip')).toBeFocused();
    await page.close();
  });

  test('never with reduced motion, in the still view, or on a link to part of the page', async ({ browser }) => {
    const calm = await browser.newContext({ reducedMotion: 'reduce' });
    const p1 = await calm.newPage();
    await p1.goto('/');
    await expect(p1.locator('html')).not.toHaveClass(/has-intro/);
    await expect(p1.locator('[data-intro]')).toBeHidden();
    await calm.close();
    const page = await browser.newPage();
    await page.goto('/?view=still');
    await expect(page.locator('html')).not.toHaveClass(/has-intro/);
    await page.goto('/#track');
    await expect(page.locator('html')).not.toHaveClass(/has-intro/);
    await page.close();
  });

  test('it leaves at once if the 3D cannot run, and does not wait for models that fail', async ({ browser }) => {
    const old = await browser.newPage();
    await blockWebGL(old);
    await old.goto('/?intro=1');
    await expect(old.locator('[data-intro]')).toHaveCount(0, { timeout: 3_000 });
    await expect(old.locator('html')).toHaveAttribute('data-view', 'still');
    await old.close();
    const page = await browser.newPage();
    await recordSteps(page);
    await page.route('**/*.glb', (r) => r.abort());
    await page.goto('/?intro=1');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 25_000 });
    // It left because the failure was reported, not because the 15 s limit ran out.
    const steps = await page.evaluate(() => (window as unknown as { __steps: string[] }).__steps);
    expect(steps.indexOf('ready')).toBeGreaterThan(-1);
    expect(steps.indexOf('leaves')).toBeGreaterThan(steps.indexOf('ready'));
    await page.close();
  });

  test('a first frame stamped before the script started does not strand anyone', async ({ browser }) => {
    // Browsers stamp a frame with when it began, which on a busy phone is before the script ran.
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      const real = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => real((t) => cb(t - 5000));
    });
    await page.goto('/?intro=1');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 25_000 });
    expect(errors).toEqual([]);
    await page.close();
  });

  test('a phone gets the upright map, and the live 3D is ready when it leaves', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await recordSteps(page);
    await page.addInitScript(() => addEventListener('owa:intro-done', () => ((window as unknown as { __at: number }).__at = window.__owa!.frames)));
    await page.goto('/?intro=1');
    test.skip((await page.locator('html').getAttribute('data-view')) !== '3d', 'No WebGL here.');
    await expect(page.locator('.intro-svg.is-tall')).toBeVisible();
    await expect(page.locator('.intro-svg.is-wide')).toBeHidden();
    await expect(page.locator('[data-intro]')).toHaveCount(0, { timeout: 25_000 });
    // No touch needed: the 3D drew behind the loading screen and has replaced the still picture.
    const steps = await page.evaluate(() => (window as unknown as { __steps: string[] }).__steps);
    expect(steps.indexOf('ready')).toBeGreaterThan(-1);
    expect(steps.indexOf('leaves')).toBeGreaterThan(steps.indexOf('ready'));
    await expect(page.locator('html')).toHaveClass(/stage-live/);
    await expect(page.locator('.stage-poster')).toBeHidden();
    // The opening view is drawn again as it leaves: Safari can still be showing a rehearsed stop.
    await expect.poll(() => page.evaluate(() => window.__owa!.frames - (window as unknown as { __at: number }).__at)).toBeGreaterThanOrEqual(2);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(sideways).toBe(false);
    await page.close();
  });
});
