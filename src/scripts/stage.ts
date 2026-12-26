// The 3D map, driven by scroll. Loaded lazily by main.ts, only when html[data-view="3d"].
//
// How scroll drives it: every element with [data-anchor] is a keyframe. A ScrollTrigger runs from
// each anchor's centre to the next one's, so the story position s is the sum of their progress
// (0 at the hero, 1 at Yaba, ... 7 at "Send a parcel"). The camera pose is blended between the two
// keyframes s sits between, and it dips to street level at each stop and lifts again in between.
// Where the map lands on the page comes from camera.setViewOffset, so the copy never moves.
//
// From the portfolio's 3D desk and Wait First: draw only when something changed, one shadow-casting
// directional light with manual shadow updates, compile before the intro, cap the pixel ratio on
// touch screens, and give the main thread back between setup steps.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Frustum,
  HemisphereLight,
  MathUtils,
  Matrix4,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { animate } from 'motion';
import { EXAMPLE_CODE, stops, type StopId } from '../data/route';
import { LAGOON_LABEL, route, STOP_POINTS, STOP_T } from './geo';
import { buildWorld } from './world';

gsap.registerPlugin(ScrollTrigger);

type Pose = {
  target: Vector3;
  dist: number;
  yaw: number;
  pitch: number;
  fx: number; // where the target sits on screen, 0..1 from the left
  fy: number; // 0..1 from the top
  p: number; // story progress: -1 before Yaba, 0 at Yaba ... 4 at Victoria Island
};

const STOP_IDS: StopId[] = ['yaba', 'ojuelegba', 'bridge', 'obalende', 'vi'];
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = MathUtils.lerp;

export async function startStage(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const root = document.documentElement;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const wideQuery = matchMedia('(min-width: 900px)');
  // ?capture: scripts/stills.mjs photographs the map for the still view, centred and without the copy.
  const params = new URLSearchParams(location.search);
  const capture = params.has('capture');
  // ?capture=poster: the phone poster, the opening frame exactly as the page shows it, minus the copy.
  const posterShot = params.get('capture') === 'poster';
  if (capture) root.classList.add('is-capture');

  let pending = false;
  let echo = false; // one more frame is due once things come to rest (see requestRender)
  let width = 0;
  let height = 0;
  // The part of the stage that shows while a phone's address bar is out. The map is composed for it
  // and the stage reaches further down, so the bar sliding away uncovers more map and moves nothing.
  let frameH = 0;
  const frameEl = document.querySelector<HTMLElement>('.stage-frame');
  let s = 0;
  let story = -1;
  let active = -1;
  let labelsShown = 0;
  let kitsLoaded = false;
  let tracked = false;

  // ---------- renderer, scene, camera, light ----------
  const renderer = new WebGLRenderer({ canvas, context, antialias: !coarse, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 400);

  const hemi = new HemisphereLight(0xfff7e8, 0x8a8470, 1.5);
  const ambient = new AmbientLight(0xffffff, 0.3);
  const sun = new DirectionalLight(0xfff6e6, 2.2);
  const sunDir = new Vector3(-0.55, 1, 0.5).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, ambient, sun, sun.target);

  const world = buildWorld();
  scene.add(world.group);
  await breathe();

  // ---------- keyframes ----------
  const P = STOP_POINTS;
  function poses(wide: boolean): Record<string, Pose> {
    const k = wide ? 1 : 1.45;
    const fx = wide ? 0.66 : 0.5;
    const fy = wide ? 0.52 : 0.33;
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    return {
      hero: wide
        ? { target: v(2, 0, 0), dist: 98, yaw: -0.16, pitch: 0.9, fx: 0.69, fy: 0.56, p: -1 }
        : { target: v(-1.5, 0, -4.2), dist: 116, yaw: -1.42, pitch: 1.04, fx: 0.5, fy: 0.79, p: -1 },
      yaba: { target: P.yaba.clone().add(v(0.35, 0.15, 0)), dist: 6.4 * k, yaw: -0.55, pitch: 0.5, fx, fy, p: 0 },
      ojuelegba: { target: P.ojuelegba.clone().add(v(0.4, 0.1, 0.3)), dist: 8.2 * k, yaw: 0.28, pitch: 0.74, fx, fy, p: 1 },
      bridge: { target: v(2.5, 0.5, -0.4), dist: 13 * k, yaw: -1.42, pitch: 0.6, fx, fy, p: 2 },
      obalende: { target: v(11.5, 0.1, 4.0), dist: 7.6 * k, yaw: -0.3, pitch: 0.62, fx, fy, p: 3 },
      vi: { target: v(21.2, 0.25, 1.9), dist: 7 * k, yaw: 0.3, pitch: 0.62, fx, fy, p: 4 },
      track: wide
        ? { target: v(2, 0, 0), dist: 96, yaw: 0.12, pitch: 1.0, fx: 0.69, fy: 0.52, p: 4 }
        : { target: v(1, 0, -1.5), dist: 76, yaw: -1.2, pitch: 1.0, fx, fy: 0.3, p: 4 },
      send: wide
        ? { target: v(-12.5, 0, -3), dist: 30, yaw: -0.62, pitch: 0.78, fx, fy: 0.5, p: 4 }
        : { target: v(-13, 0, -3), dist: 42, yaw: -1.1, pitch: 0.85, fx, fy: 0.3, p: 4 },
    };
  }

  function blend(a: Pose, b: Pose, t: number): Pose {
    const e = ease(t);
    const dip = a.dist < 30 && b.dist < 30 ? Math.sin(Math.PI * e) : 0;
    return {
      target: a.target.clone().lerp(b.target, e),
      dist: mix(a.dist, b.dist, e) + dip * Math.min(a.dist, b.dist) * 1.1,
      yaw: mix(a.yaw, b.yaw, e),
      pitch: mix(a.pitch, b.pitch, e) + dip * 0.22,
      fx: mix(a.fx, b.fx, e),
      fy: mix(a.fy, b.fy, e),
      p: mix(a.p, b.p, t),
    };
  }

  // ---------- smooth scroll + scroll triggers ----------
  // Mouse wheels only. On a touch screen Lenis smooths nothing, but its touch listeners make the
  // browser wait for this page before every scroll. Links to a section still glide there.
  if (coarse) {
    document.addEventListener('click', (e) => {
      if (!(e.target as Element).closest?.('a[href^="#"]')) return;
      root.style.scrollBehavior = 'smooth';
      setTimeout(() => (root.style.scrollBehavior = ''), 100);
    });
  } else {
    const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.12 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const anchors = [...document.querySelectorAll<HTMLElement>('[data-anchor]')];
  const names = anchors.map((a) => a.dataset.anchor!);
  const segments = anchors.slice(0, -1).map((a, i) =>
    ScrollTrigger.create({
      trigger: a,
      start: 'center center',
      endTrigger: anchors[i + 1],
      end: 'center center',
      onUpdate: requestRender,
      onRefresh: requestRender,
    }),
  );

  // ---------- the story: danfo, parcel, van, runner ----------
  const tAt = (id: StopId) => STOP_T[id];
  const lane = 0.15;
  const tmp = new Vector3();
  const tan = new Vector3();
  function onRoute(obj: { position: Vector3; rotation: { y: number } }, t: number) {
    route.getPointAt(t, tmp);
    route.getTangentAt(t, tan);
    const nx = -tan.z;
    const nz = tan.x;
    const nl = Math.hypot(nx, nz) || 1;
    obj.position.set(tmp.x + (nx / nl) * lane, tmp.y + 0.014, tmp.z + (nz / nl) * lane);
    obj.rotation.y = Math.atan2(-tan.z, tan.x);
  }
  const local = (obj: { localToWorld: (v: Vector3) => Vector3; updateMatrixWorld: () => void }, x: number, y: number, z: number) => {
    obj.updateMatrixWorld();
    return obj.localToWorld(new Vector3(x, y, z));
  };
  const counter = new Vector3(-14.6, 0.245, -7.1);
  const gateFront = new Vector3(21.3, 0.012, 1.74);
  const hop = (a: Vector3, b: Vector3, t: number, h = 0.45) =>
    a.clone().lerp(b, t).add(new Vector3(0, Math.sin(Math.PI * t) * h, 0));

  let vehicleT = 0;
  function playStory(p: number) {
    const { danfo, van, parcel, runner } = world;
    const vanStart = tAt('obalende') + 0.012;
    // The danfo
    let dt: number;
    if (p <= 0) dt = mix(0, tAt('yaba'), 1 - Math.pow(1 - clamp01(p + 1), 2));
    else if (p >= 3) dt = tAt('obalende');
    else {
      const k = Math.floor(p);
      const f = p - k;
      const go = ease(clamp01((f - (k === 0 ? 0.28 : 0.12)) / (k === 0 ? 0.72 : 0.88)));
      dt = mix(tAt(STOP_IDS[k]), tAt(STOP_IDS[k + 1]), go);
    }
    onRoute(danfo, dt);

    // The van waits at Obalende, then drives to the gate.
    const f4 = clamp01(p - 3);
    const vt = mix(vanStart, tAt('vi') - 0.006, ease(clamp01((f4 - 0.22) / 0.58)));
    onRoute(van, vt);
    vehicleT = p < 3 ? dt : vt;
    world.setRouteProgress(vehicleT);

    // The parcel: kiosk counter → danfo roof rack → van → the runner's hands → the gate.
    const rack = local(danfo, -0.05, 0.405, 0.04);
    const vanBack = local(van, -0.3, 0.06, 0);
    runner.visible = false;
    parcel.visible = true;
    if (p < 0.02) {
      parcel.position.copy(counter);
      parcel.rotation.y = 0;
    } else if (p < 0.28) {
      parcel.position.copy(hop(counter, rack, ease(clamp01((p - 0.02) / 0.24))));
      parcel.rotation.y = danfo.rotation.y * clamp01((p - 0.02) / 0.24);
    } else if (p < 3) {
      parcel.position.copy(rack);
      parcel.rotation.y = danfo.rotation.y;
    } else if (f4 < 0.2) {
      parcel.position.copy(hop(rack, vanBack, ease(clamp01(f4 / 0.18)), 0.35));
      parcel.rotation.y = van.rotation.y;
    } else if (f4 < 0.82) {
      parcel.visible = false;
    } else {
      // The runner steps out of the van and walks the parcel to the gate.
      const w = ease(clamp01((f4 - 0.82) / 0.18));
      runner.visible = true;
      runner.position.copy(vanBack.clone().setY(0.012).lerp(gateFront, w));
      runner.rotation.y = Math.atan2(-(gateFront.z - vanBack.z), gateFront.x - vanBack.x);
      parcel.position.copy(local(runner, 0.07, 0.1, 0));
      parcel.rotation.y = runner.rotation.y;
    }
    world.placeTraffic(s, [danfo.position, van.position]);
  }

  // ---------- map labels (HTML, so they stay sharp) ----------
  const labelLayer = document.querySelector<HTMLElement>('[data-map-labels]')!;
  const labels = [
    ...STOP_IDS.map((id, i) => ({ id, at: world.pins[id].top, text: stops[i].place, water: false })),
    { id: 'lagoon', at: LAGOON_LABEL, text: 'Lagos Lagoon', water: true },
  ].map((l) => {
    const el = document.createElement('span');
    el.className = 'map-label' + (l.water ? ' is-water' : '');
    el.textContent = l.text;
    labelLayer.append(el);
    return { ...l, el, w: 0, h: 0 };
  });
  // The parcel's own marker: on the overview the bus is a few pixels, so a pin says where it is.
  const marker = document.createElement('span');
  marker.className = 'map-marker';
  marker.innerHTML = `<span class="map-marker-tag">${EXAMPLE_CODE}</span><span class="map-marker-dot"></span>`;
  labelLayer.append(marker);
  let markerW = 0;
  let markerH = 0;
  let markerShown = 0;
  const measureLabels = () => {
    labels.forEach((l) => ((l.w = l.el.offsetWidth), (l.h = l.el.offsetHeight)));
    markerW = marker.offsetWidth;
    markerH = marker.offsetHeight;
  };
  const covers = [...document.querySelectorAll<HTMLElement>('.hero-copy, .stop-card, .panel, .live-card, .site-head')];
  const v3 = new Vector3();
  const markerAt = new Vector3();
  function updateLabels(dist: number) {
    const rects = (capture ? [] : covers).map((c) => c.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < height);
    const boxes: { left: number; top: number; right: number; bottom: number }[] = [];
    labelsShown = 0;
    for (const [i, l] of labels.entries()) {
      v3.copy(l.at).project(camera);
      const x = (v3.x * 0.5 + 0.5) * width;
      const y = (-v3.y * 0.5 + 0.5) * height;
      const left = x - l.w / 2;
      const top = l.water ? y - l.h / 2 : y - l.h - 4;
      const onScreen = v3.z < 1 && left > 8 && left + l.w < width - 8 && top > 8 && top + l.h < height - 8;
      const hidden = rects.some((r) => left < r.right + 6 && left + l.w > r.left - 6 && top < r.bottom + 6 && top + l.h > r.top - 6);
      const show = onScreen && !hidden;
      l.el.style.opacity = show ? '1' : '0';
      l.el.classList.toggle('is-now', i === active);
      if (show) {
        l.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
        boxes.push({ left, top, right: left + l.w, bottom: top + l.h });
        labelsShown++;
      }
    }
    // The parcel marker stands above the parcel; where a stop label is in the way, it stacks above the label.
    // It marks the parcel itself: at the kiosk, on the roof rack, in the van, in the runner's hands.
    markerAt.copy(world.parcel.visible ? world.parcel.position : world.van.position).add(new Vector3(0, 0.35, 0)).project(camera);
    const mx = (markerAt.x * 0.5 + 0.5) * width - markerW / 2;
    let my = (-markerAt.y * 0.5 + 0.5) * height - markerH;
    for (let pass = 0; pass < 2; pass++) {
      const hit = boxes.find((b) => mx < b.right + 2 && mx + markerW > b.left - 2 && my < b.bottom + 2 && my + markerH > b.top - 2);
      if (hit) my = hit.top - markerH - 2;
    }
    const fade = MathUtils.clamp((dist - 22) / 14, 0, 1);
    const mHidden = rects.some((r) => mx < r.right && mx + markerW > r.left && my < r.bottom && my + markerH > r.top);
    markerShown = markerAt.z < 1 && !mHidden ? fade : 0;
    marker.style.opacity = String(markerShown);
    marker.style.transform = `translate(${Math.round(mx)}px, ${Math.round(my)}px)`;
  }

  // ---------- the live tracking card ----------
  const card = document.querySelector<HTMLElement>('[data-live-card]');
  const cardStatus = document.querySelector<HTMLElement>('[data-live-status]');
  const cardNext = document.querySelector<HTMLElement>('[data-live-next]');
  const bars = card ? [...card.querySelectorAll<HTMLElement>('.live-bar span')] : [];
  let cardIdx = -2;
  function updateCard(p: number) {
    if (!card) return;
    const idx = Math.max(0, Math.min(4, Math.round(p)));
    card.style.opacity = s > names.indexOf('vi') + 0.45 ? '0' : '1';
    if (idx === cardIdx) return;
    cardIdx = idx;
    if (cardStatus) cardStatus.textContent = stops[idx].status;
    if (cardNext) cardNext.textContent = stops[idx].next;
    bars.forEach((b, i) => b.classList.toggle('on', i <= idx));
  }

  // ---------- theme ----------
  // Day and night, plus the low, warm light the map passes through when the theme switches:
  // the reveal shows Lagos at dusk (or dawn), then it settles into night (or day).
  type Light = { sky: number; ground: number; hemi: number; amb: number; sun: number; sunI: number; elev: number };
  const LIGHT: Record<'day' | 'night' | 'dusk' | 'dawn', Light> = {
    day: { sky: 0xfff7e8, ground: 0x8a8470, hemi: 1.5, amb: 0.3, sun: 0xfff6e6, sunI: 2.2, elev: 1 },
    night: { sky: 0x7088aa, ground: 0x0c1114, hemi: 0.75, amb: 0.18, sun: 0xa8bde6, sunI: 0.95, elev: 1 },
    dusk: { sky: 0xd8b8b0, ground: 0x2a2630, hemi: 0.9, amb: 0.18, sun: 0xff9a5c, sunI: 2.1, elev: 0.3 },
    dawn: { sky: 0xfff0dc, ground: 0x8a8070, hemi: 1.35, amb: 0.28, sun: 0xffcf9a, sunI: 2.1, elev: 0.32 },
  };
  const tint = new Color();
  function setLight(a: Light, b: Light, t: number) {
    hemi.color.setHex(a.sky).lerp(tint.setHex(b.sky), t);
    hemi.groundColor.setHex(a.ground).lerp(tint.setHex(b.ground), t);
    hemi.intensity = MathUtils.lerp(a.hemi, b.hemi, t);
    ambient.intensity = MathUtils.lerp(a.amb, b.amb, t);
    sun.color.setHex(a.sun).lerp(tint.setHex(b.sun), t);
    sun.intensity = MathUtils.lerp(a.sunI, b.sunI, t);
    sunDir.set(-0.55, MathUtils.lerp(a.elev, b.elev, t), 0.5).normalize();
  }
  function setLamps(on: boolean) {
    const glow = world.group.getObjectByName('lamp-glow');
    if (glow) glow.visible = on;
  }
  let settling: { stop: () => void } | null = null;
  let sweptFrom: Light | null = null;

  function applyTheme(e?: Event) {
    const dark = root.dataset.theme === 'dark';
    world.setTheme(dark);
    settling?.stop();
    settling = null;
    sweptFrom = (e as CustomEvent | undefined)?.detail?.sweep ? (dark ? LIGHT.dusk : LIGHT.dawn) : null;
    if (sweptFrom) {
      // Drawn now, not on the next frame, so the view transition photographs the new map.
      setLight(sweptFrom, sweptFrom, 0);
      setLamps(false);
      frame();
    } else {
      const to = dark ? LIGHT.night : LIGHT.day;
      setLight(to, to, 0);
      requestRender();
    }
  }
  window.addEventListener('owa:theme', applyTheme);
  window.addEventListener('owa:theme-settle', () => {
    const from = sweptFrom;
    if (!from) return;
    sweptFrom = null;
    const dark = root.dataset.theme === 'dark';
    const to = dark ? LIGHT.night : LIGHT.day;
    const k = { t: 0 };
    settling = animate(k, { t: 1 }, {
      duration: 1.2,
      ease: [0.33, 0, 0.2, 1],
      onUpdate: () => {
        setLight(from, to, k.t);
        // The street lamps come on halfway through the dusk.
        setLamps(dark && k.t > 0.45);
        requestRender();
      },
      onComplete: () => (settling = null),
    });
  });
  window.addEventListener('owa:tracked', () => {
    tracked = true;
    requestRender();
  });

  // ---------- frame ----------
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const f = Math.min(h, frameEl?.offsetHeight || h);
    if (w === width && h === height && f === frameH) return;
    width = w;
    height = h;
    frameH = f;
    renderer.setSize(w, h, false);
    camera.aspect = w / f;
    camera.fov = w / f < 0.8 ? 38 : 30;
    measureLabels();
    requestRender();
  }
  new ResizeObserver(resize).observe(canvas);

  // Every change is drawn, then drawn once more when things come to rest: Safari's engine can show a
  // canvas one frame late, which would leave the map a step behind the page.
  function requestRender() {
    echo = true;
    if (pending) return;
    pending = true;
    requestAnimationFrame(frame);
  }

  // No settling-in move when a poster stands in for the first frame, or when photographing it.
  const intro = { lift: root.classList.contains('has-poster') || posterShot ? 0 : 1 };
  // Set while the stops are drawn behind the loading screen: the story position to draw instead of
  // the scroll's own (see warmUp).
  let rehearsing: number | null = null;
  const toScreen = new Matrix4();
  const view = { frustum: new Frustum(), eye: new Vector3(), pixels: 1, shadowRun: 1, slack: coarse ? 1.6 : 0.8 };
  function frame() {
    pending = false;
    resize();
    if (!width || !height) return;
    const ps = poses(wideQuery.matches);
    if (capture && !posterShot) for (const k in ps) Object.assign(ps[k], { fx: 0.5, fy: 0.5, dist: ps[k].dist > 60 ? ps[k].dist * 0.74 : ps[k].dist });
    s = rehearsing ?? segments.reduce((sum, t) => sum + t.progress, 0);
    const i = Math.min(names.length - 2, Math.floor(s));
    const pose = blend(ps[names[i]], ps[names[i + 1]], Math.min(1, s - i));
    if (intro.lift > 0) {
      pose.dist *= 1 + intro.lift * 0.35;
      pose.pitch += intro.lift * 0.18;
      pose.yaw += intro.lift * 0.35;
    }
    story = pose.p;
    const atTrack = names[Math.round(s)] === 'track';
    active = tracked && atTrack ? 2 : s < names.indexOf('vi') + 0.5 ? Math.max(0, Math.min(4, Math.round(story))) : -1;
    STOP_IDS.forEach((id, k) => {
      const head = world.pins[id].head;
      head.material = k === active ? world.mats.pinNow : world.mats.pin;
      // Pins read on the overview and stay small at street level, where they would hide the danfo.
      const size = MathUtils.clamp(pose.dist / 34, 0.32, 1.6);
      head.scale.setScalar(size * (k === active ? 1.3 : 1));
    });

    // Camera orbits the target; the view offset slides the picture so the target sits at (fx, fy).
    const cp = Math.cos(pose.pitch);
    camera.position.set(
      pose.target.x + Math.sin(pose.yaw) * cp * pose.dist,
      pose.target.y + Math.sin(pose.pitch) * pose.dist,
      pose.target.z + Math.cos(pose.yaw) * cp * pose.dist,
    );
    camera.lookAt(pose.target);
    camera.near = Math.max(0.1, pose.dist * 0.02);
    camera.far = pose.dist * 3 + 80;
    camera.setViewOffset(width, frameH, (0.5 - pose.fx) * width, (0.5 - pose.fy) * frameH, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    playStory(story);
    view.frustum.setFromProjectionMatrix(toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    view.eye.copy(camera.position);
    view.pixels = (camera.projectionMatrix.elements[5] * height * renderer.getPixelRatio()) / 2;
    view.shadowRun = Math.hypot(sunDir.x, sunDir.z) / sunDir.y;
    world.show(view);

    // The sun's shadow box follows what the camera looks at, sized to it.
    const size = MathUtils.clamp(pose.dist * 0.5, 5, 36);
    sun.target.position.copy(pose.target);
    sun.position.copy(pose.target).addScaledVector(sunDir, 60);
    const sc = sun.shadow.camera;
    sc.left = -size;
    sc.right = size;
    sc.top = size;
    sc.bottom = -size;
    sc.updateProjectionMatrix();

    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    updateLabels(pose.dist);
    updateCard(story);
    if (window.__owa) window.__owa.frames++;
    if (echo && !pending) {
      echo = false;
      pending = true;
      requestAnimationFrame(frame);
    }
  }

  applyTheme();
  resize();
  await breathe();
  await renderer.compileAsync(scene, camera);
  await breathe();
  ScrollTrigger.refresh();
  await breathe();
  frame();
  // Tells the loading screen how far this has got. part: 0..1 within a step that has several.
  const report = (step: string, part = 1) => window.dispatchEvent(new CustomEvent('owa:stage', { detail: { step, part } }));
  report('frame');

  // The loading screen is still up (not leaving, not skipped).
  const covered = () => root.classList.contains('has-intro') && !root.classList.contains('intro-leaving');

  // Resolves once the graphics card has really finished what it was given, not just been told.
  async function drawn() {
    const sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return;
    context.flush();
    const until = performance.now() + 2000;
    do await new Promise((r) => setTimeout(r, 8));
    while (context.getSyncParameter(sync, context.SYNC_STATUS) !== context.SIGNALED && performance.now() < until);
    context.deleteSync(sync);
  }

  // Draws every stop once behind the loading screen, so textures, shadows and shaders are already
  // on the graphics card and the first scroll doesn't stop to fetch them. Skipping ends it, and a
  // slow graphics card only gets through what it can in 2.5 s (a normal one needs about 1).
  async function warmUp() {
    const stop = () => {
      rehearsing = null;
      requestRender();
    };
    addEventListener('owa:intro-done', stop, { once: true });
    const until = performance.now() + 2500;
    for (let i = 0; i < names.length && covered() && performance.now() < until; i++) {
      rehearsing = i;
      frame();
      await drawn();
      report('stops', (i + 1) / names.length);
    }
    removeEventListener('owa:intro-done', stop);
    rehearsing = null;
    echo = true;
    frame();
    await drawn();
  }

  // The Kenney buildings, trees, lights and traffic stream in after the first frame.
  world
    .loadKits((done, of) => report('models', done / of))
    .then(async () => {
      world.setTheme(root.dataset.theme === 'dark');
      await renderer.compileAsync(scene, camera);
      kitsLoaded = true;
      report('built');
      if (covered()) await warmUp();
      else requestRender();
      // The poster fades out once the 3D frame has everything the poster shows.
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('stage-live')));
      report('ready');
    })
    .catch((err) => {
      // The map, route and danfo still work without them, so don't keep anyone waiting.
      console.error('Kenney models did not load', err);
      report('ready');
    });

  // ---------- intro: the map settles in ----------
  // Behind the loading screen it waits, so the camera comes down as the flat map tilts away.
  const settle = () => animate(intro, { lift: 0 }, { duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: requestRender });
  if (covered())
    addEventListener(
      'owa:intro-done',
      () => {
        // Phones have no move to play here, but the last picture may still be a rehearsed stop.
        requestRender();
        settle();
      },
      { once: true },
    );
  else settle();

  if (window.__owa) {
    window.__owa.ready = true;
    window.__owa.state = () => ({
      s: Math.round(s * 1000) / 1000,
      story: Math.round(story * 1000) / 1000,
      route: Math.round(vehicleT * 1000) / 1000,
      active,
      labels: labelsShown,
      marker: markerShown,
      kits: kitsLoaded ? 1 : 0,
      runner: world.runner.visible ? 1 : 0,
      lenis: root.classList.contains('lenis') ? 1 : 0,
    });
  }
}
