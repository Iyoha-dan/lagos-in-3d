// The Lagos pieces the kits don't have, built from plain shapes: the danfo, Owa's van, the kiosk
// under its umbrella, black rooftop water tanks, people, a keke, map pins. Each prop is one geometry
// with vertex colours, so it draws in one call and can be instanced (a motor park full of danfos).
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const c = new Color();

function paint(g: BufferGeometry, hex: number) {
  const geo = g.index ? g.toNonIndexed() : g;
  c.setHex(hex).convertSRGBToLinear();
  const n = geo.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new BufferAttribute(colors, 3));
  geo.deleteAttribute('uv');
  return geo;
}

type At = { x?: number; y?: number; z?: number; ry?: number; rz?: number; rx?: number };
function place(g: BufferGeometry, at: At) {
  if (at.rx) g.rotateX(at.rx);
  if (at.rz) g.rotateZ(at.rz);
  if (at.ry) g.rotateY(at.ry);
  g.translate(at.x ?? 0, at.y ?? 0, at.z ?? 0);
  return g;
}
// A box whose bottom sits at y.
const box = (w: number, h: number, d: number, hex: number, at: At = {}) =>
  place(paint(new BoxGeometry(w, h, d), hex), { ...at, y: (at.y ?? 0) + h / 2 });
const cyl = (r: number, h: number, hex: number, at: At = {}, seg = 10, r2 = r) =>
  place(paint(new CylinderGeometry(r, r2, h, seg), hex), { ...at, y: (at.y ?? 0) + h / 2 });
const ball = (r: number, hex: number, at: At = {}) => place(paint(new SphereGeometry(r, 10, 7), hex), at);

const merge = (parts: BufferGeometry[]) => {
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
};

export const COLORS = {
  danfo: 0xffd84a,
  stripe: 0x14181a,
  glass: 0x26323a,
  tyre: 0x1a1c1e,
  rack: 0x3b3f42,
  kraft: 0xc89a5e,
  kraft2: 0xb5864c,
  owa: 0xe4572e,
};

// The danfo: about 0.72 long, nose towards +x. Yellow with the two black bands, roof rack with parcels.
export function danfoGeometry(withLoad = true) {
  const L = 0.72;
  const W = 0.28;
  const parts = [
    box(L, 0.2, W, COLORS.danfo, { y: 0.07 }),
    box(L * 0.86, 0.1, W * 0.96, COLORS.danfo, { y: 0.27, x: -0.03 }),
    // windows down both sides and the windscreen
    box(L * 0.8, 0.075, W + 0.012, COLORS.glass, { y: 0.28, x: -0.04 }),
    box(0.02, 0.08, W * 0.86, COLORS.glass, { y: 0.27, x: L * 0.4 }),
    // the two black bands
    box(L + 0.006, 0.022, W + 0.014, COLORS.stripe, { y: 0.19 }),
    box(L + 0.006, 0.022, W + 0.014, COLORS.stripe, { y: 0.135 }),
    // bumpers and lights
    box(0.03, 0.04, W * 0.98, COLORS.stripe, { y: 0.06, x: L / 2 }),
    box(0.03, 0.04, W * 0.98, COLORS.stripe, { y: 0.06, x: -L / 2 }),
    box(0.012, 0.03, 0.05, 0xfff4cf, { y: 0.11, x: L / 2 + 0.004, z: 0.09 }),
    box(0.012, 0.03, 0.05, 0xfff4cf, { y: 0.11, x: L / 2 + 0.004, z: -0.09 }),
    box(0.012, 0.03, 0.04, 0xc8221a, { y: 0.11, x: -L / 2 - 0.004, z: 0.1 }),
    box(0.012, 0.03, 0.04, 0xc8221a, { y: 0.11, x: -L / 2 - 0.004, z: -0.1 }),
  ];
  for (const x of [L * 0.32, -L * 0.3])
    for (const z of [W / 2, -W / 2]) parts.push(cyl(0.058, 0.05, COLORS.tyre, { x, z, y: 0.058, rx: Math.PI / 2 }, 10));
  // roof rack: two rails and cross bars
  for (const z of [W * 0.42, -W * 0.42]) parts.push(box(L * 0.8, 0.018, 0.016, COLORS.rack, { y: 0.39, x: -0.03, z }));
  for (const x of [-0.3, -0.05, 0.2]) parts.push(box(0.016, 0.018, W * 0.86, COLORS.rack, { y: 0.385, x }));
  if (withLoad) {
    parts.push(box(0.13, 0.08, 0.12, COLORS.kraft, { y: 0.405, x: -0.22, z: 0.05 }));
    parts.push(box(0.1, 0.06, 0.1, COLORS.kraft2, { y: 0.405, x: -0.22, z: -0.07, ry: 0.2 }));
    parts.push(box(0.12, 0.07, 0.14, COLORS.kraft2, { y: 0.405, x: 0.12, z: -0.02, ry: -0.15 }));
  }
  return merge(parts);
}

// Owa's small van for the last stretch on the Island: white, with an orange band.
export function vanGeometry() {
  const L = 0.5;
  const W = 0.24;
  const parts = [
    box(L, 0.2, W, 0xf4f4ef, { y: 0.06 }),
    box(L * 0.3, 0.1, W * 0.96, 0xf4f4ef, { y: 0.26, x: -L * 0.32 }),
    box(L * 0.62, 0.1, W * 0.96, 0xf4f4ef, { y: 0.26, x: -0.04 }),
    box(0.02, 0.075, W * 0.84, COLORS.glass, { y: 0.24, x: L / 2 - 0.02 }),
    box(0.12, 0.06, W + 0.01, COLORS.glass, { y: 0.24, x: L * 0.3 }),
    box(L + 0.004, 0.035, W + 0.012, COLORS.owa, { y: 0.15 }),
    box(0.03, 0.035, W * 0.98, COLORS.stripe, { y: 0.05, x: L / 2 }),
  ];
  for (const x of [L * 0.3, -L * 0.3])
    for (const z of [W / 2, -W / 2]) parts.push(cyl(0.05, 0.045, COLORS.tyre, { x, z, y: 0.05, rx: Math.PI / 2 }, 10));
  return merge(parts);
}

// A Lagos kiosk: painted box, counter, an Owa sticker, and a big striped umbrella.
// An umbrella canopy: 12 wedges in two alternating colours, with a downward copy so the underside is lit.
function canopyGeometry(cx: number, top: number, cz: number, R: number, hexA: number, hexB: number) {
  const seg = 12;
  const pos: number[] = [];
  const col: number[] = [];
  const a = new Color(hexA).convertSRGBToLinear();
  const b = new Color(hexB).convertSRGBToLinear();
  const apex = [cx, top, cz];
  const rim = top - R * 0.23;
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * Math.PI * 2;
    const t1 = ((i + 1) / seg) * Math.PI * 2;
    pos.push(...apex, cx + Math.cos(t1) * R, rim, cz + Math.sin(t1) * R, cx + Math.cos(t0) * R, rim, cz + Math.sin(t0) * R);
    const k = i % 2 ? a : b;
    for (let j = 0; j < 3; j++) col.push(k.r, k.g, k.b);
  }
  const canopy = new BufferGeometry();
  canopy.setAttribute('position', new Float32BufferAttribute(pos, 3));
  canopy.setAttribute('color', new Float32BufferAttribute(col, 3));
  canopy.computeVertexNormals();
  const under = canopy.clone();
  const p = under.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const t = p[i + 3 + k];
      p[i + 3 + k] = p[i + 6 + k];
      p[i + 6 + k] = t;
    }
  }
  under.computeVertexNormals();
  return [canopy, under];
}

// A roadside trader: a table of goods under a big umbrella, as along any Lagos junction.
const TRADER_UMBRELLAS: [number, number][] = [
  [0x2c5d9a, 0xf4efe4],
  [0x2f7a4a, 0xf2c230],
  [0xd23a2c, 0xf4efe4],
  [0xe0a21a, 0x2c5d9a],
];
export function traderGeometry(kind: number) {
  const [a, b] = TRADER_UMBRELLAS[kind % TRADER_UMBRELLAS.length];
  return merge([
    box(0.36, 0.16, 0.24, 0x8a6a48),
    box(0.1, 0.06, 0.1, [0xe4572e, 0x2f7a4a, 0xf2c230][kind % 3], { x: -0.09, y: 0.16 }),
    box(0.1, 0.05, 0.1, 0xf4efe4, { x: 0.05, y: 0.16 }),
    box(0.08, 0.07, 0.08, 0xc89a5e, { x: 0.1, y: 0.16, z: 0.05 }),
    cyl(0.01, 0.44, 0x5a5e60, { x: 0.1, z: -0.1 }),
    ...canopyGeometry(0.1, 0.5, -0.1, 0.27, a, b),
  ]);
}

export function kioskGeometry() {
  const parts = [
    box(0.46, 0.4, 0.34, 0x2f6fa8),
    box(0.47, 0.06, 0.35, 0xf2f2ea, { y: 0.4 }),
    box(0.5, 0.025, 0.12, 0xe9e3d3, { y: 0.22, z: 0.22 }),
    box(0.11, 0.11, 0.008, COLORS.danfo, { y: 0.27, x: 0.14, z: 0.174 }),
    cyl(0.012, 0.62, 0x5a5e60, { x: -0.36, z: 0.18 }),
  ];
  parts.push(...canopyGeometry(-0.36, 0.72, 0.18, 0.52, 0xd23a2c, 0xf4efe4));
  return merge(parts);
}

// The black plastic water tank you see on Lagos roofs.
export function tankGeometry(k = 1) {
  return merge([cyl(0.1 * k, 0.17 * k, 0x33383c, {}, 10), cyl(0.06 * k, 0.03 * k, 0x454b50, { y: 0.17 * k }, 8)]);
}

// A person, about 0.26 tall, in a shirt of the given colour.
export function personGeometry(shirt: number) {
  return merge([
    cyl(0.025, 0.09, 0x2b2f33, { x: 0, z: 0.02 }, 6),
    cyl(0.025, 0.09, 0x2b2f33, { x: 0, z: -0.02 }, 6),
    cyl(0.045, 0.1, shirt, { y: 0.09 }, 8, 0.04),
    ball(0.035, 0x5a3a26, { y: 0.225 }),
  ]);
}

// The runner: an Owa-yellow vest over dark clothes.
export function runnerGeometry() {
  return merge([
    cyl(0.025, 0.09, 0x2b2f33, { z: 0.022 }, 6),
    cyl(0.025, 0.09, 0x2b2f33, { z: -0.022 }, 6),
    cyl(0.047, 0.1, COLORS.danfo, { y: 0.09 }, 8, 0.042),
    ball(0.035, 0x4a2f1e, { y: 0.225 }),
    box(0.03, 0.04, 0.03, 0x1d2022, { y: 0.255 }),
  ]);
}

// A keke (tricycle taxi): yellow with a green band and a black canopy.
export function kekeGeometry() {
  return merge([
    box(0.3, 0.1, 0.16, COLORS.danfo, { y: 0.04 }),
    box(0.3, 0.03, 0.165, 0x2e8b57, { y: 0.1 }),
    box(0.26, 0.012, 0.17, 0x1a1c1e, { y: 0.25 }),
    box(0.012, 0.12, 0.012, 0x1a1c1e, { y: 0.13, x: 0.12, z: 0.07 }),
    box(0.012, 0.12, 0.012, 0x1a1c1e, { y: 0.13, x: 0.12, z: -0.07 }),
    box(0.012, 0.12, 0.012, 0x1a1c1e, { y: 0.13, x: -0.12, z: 0.07 }),
    box(0.012, 0.12, 0.012, 0x1a1c1e, { y: 0.13, x: -0.12, z: -0.07 }),
    cyl(0.04, 0.03, COLORS.tyre, { x: 0.14, y: 0.04, rx: Math.PI / 2 }, 8),
    cyl(0.04, 0.03, COLORS.tyre, { x: -0.1, z: 0.08, y: 0.04, rx: Math.PI / 2 }, 8),
    cyl(0.04, 0.03, COLORS.tyre, { x: -0.1, z: -0.08, y: 0.04, rx: Math.PI / 2 }, 8),
  ]);
}

// The motor park shelter at Obalende: a long roof on posts.
export function shelterGeometry(length: number) {
  const parts = [box(length, 0.03, 0.7, 0x8c9599, { y: 0.48 })];
  for (let x = -length / 2 + 0.1; x <= length / 2; x += length / 4) {
    parts.push(box(0.03, 0.48, 0.03, 0x4b5256, { x, z: 0.3 }), box(0.03, 0.48, 0.03, 0x4b5256, { x, z: -0.3 }));
  }
  return merge(parts);
}

// The gate at the end of the route: a wall with a green steel gate.
export function gateGeometry() {
  return merge([
    box(0.9, 0.3, 0.06, 0xe8e2d4, { x: -0.75 }),
    box(0.9, 0.3, 0.06, 0xe8e2d4, { x: 0.75 }),
    box(0.6, 0.34, 0.05, 0x2f5e45),
    box(0.62, 0.03, 0.07, 0x1d3a2b, { y: 0.34 }),
    box(0.08, 0.38, 0.08, 0xd9d2c2, { x: -0.32 }),
    box(0.08, 0.38, 0.08, 0xd9d2c2, { x: 0.32 }),
  ]);
}

// A plain parcel box with tape, for the hero parcel.
export function parcelGeometry() {
  return merge([box(0.12, 0.085, 0.1, COLORS.owa), box(0.124, 0.012, 0.03, 0xf5d9a8, { y: 0.075 })]);
}

// A map pin's post; the round head is a separate mesh so it can change colour.
export function pinPostGeometry() {
  return merge([cyl(0.02, 0.7, 0x13201f, {}, 6)]);
}
