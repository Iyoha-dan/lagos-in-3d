// Builds the map: land and lagoon, roads and the two bridges, the route line, the code-built Lagos
// props, and (once they load) the Kenney CC0 buildings, trees, street lights and traffic, instanced.
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix3,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  type Material,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StopId } from '../data/route';
import farModels from '../data/far-models.json';
import { Crowd, type View } from './crowd';
import {
  BOARD,
  CLEAR,
  distToSegment,
  FLYOVER,
  flyoverY,
  inPolygon,
  LAND,
  rng,
  route,
  STOP_POINTS,
  STOP_T,
  STREETS,
  type XZ,
} from './geo';
import {
  danfoGeometry,
  gateGeometry,
  kekeGeometry,
  kioskGeometry,
  parcelGeometry,
  personGeometry,
  pinPostGeometry,
  runnerGeometry,
  shelterGeometry,
  tankGeometry,
  traderGeometry,
  vanGeometry,
} from './props';

export const ROUTE_SAMPLES = 900;

const THEMES = {
  light: {
    land: 0xe3e4d6,
    water: 0x2c7a86,
    base: 0xb9b29c,
    road: 0x6b7073,
    deck: 0xc9c5b8,
    park: 0xd4d0c4,
    done: 0xe4572e,
    todo: 0xf7f5ee,
    pin: 0x13201f,
    kit: 0xffffff,
  },
  dark: {
    land: 0x2b3639,
    water: 0x0f3a43,
    base: 0x1c2629,
    road: 0x1b2226,
    deck: 0x4a5256,
    park: 0x3b4448,
    done: 0xf2774a,
    todo: 0x3e5257,
    pin: 0xe8ece4,
    kit: 0x9aa6b4,
  },
};

const lambert = (hex: number, extra: Partial<MeshLambertMaterial> = {}) =>
  Object.assign(new MeshLambertMaterial({ color: hex }), extra);

export type World = Awaited<ReturnType<typeof buildWorld>>;

export function buildWorld() {
  const group = new Group();
  const mats = {
    land: lambert(THEMES.light.land),
    water: lambert(THEMES.light.water),
    base: lambert(THEMES.light.base),
    road: lambert(THEMES.light.road),
    deck: lambert(THEMES.light.deck),
    park: lambert(THEMES.light.park),
    done: new MeshBasicMaterial({ color: THEMES.light.done }),
    todo: new MeshBasicMaterial({ color: THEMES.light.todo }),
    props: new MeshLambertMaterial({ vertexColors: true }),
    glow: new MeshBasicMaterial({ color: 0xffd98a }),
    pin: lambert(THEMES.light.pin),
    pinNow: lambert(0xf5b700, { emissive: new Color(0x3a2a00) }),
    kits: [] as MeshLambertMaterial[],
  };

  // ---------- board, land, lagoon ----------
  const W = BOARD.x1 - BOARD.x0;
  const D = BOARD.z1 - BOARD.z0;
  const cx = (BOARD.x0 + BOARD.x1) / 2;
  const cz = (BOARD.z0 + BOARD.z1) / 2;
  const base = new Mesh(new BoxGeometry(W, 1.2, D), mats.base);
  base.position.set(cx, -0.7, cz);
  base.receiveShadow = true;
  const water = new Mesh(new PlaneGeometry(W, D), mats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set(cx, -0.09, cz);
  water.receiveShadow = true;
  group.add(base, water);

  const landGeoms: BufferGeometry[] = [];
  for (const poly of Object.values(LAND)) {
    const shape = new Shape(poly.map(([x, z]) => ({ x, y: -z }) as never));
    const g = new ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -0.16, 0);
    landGeoms.push(g.toNonIndexed());
  }
  const land = new Mesh(mergeGeometries(landGeoms.map(stripUv)), mats.land);
  land.receiveShadow = true;
  group.add(land);

  // ---------- roads ----------
  const samples: Vector3[] = [];
  const tangents: Vector3[] = [];
  for (let i = 0; i < ROUTE_SAMPLES; i++) {
    const t = i / (ROUTE_SAMPLES - 1);
    samples.push(route.getPointAt(t));
    tangents.push(route.getTangentAt(t));
  }
  const side = (i: number) => new Vector3(-tangents[i].z, 0, tangents[i].x).normalize();

  const streetGeoms: BufferGeometry[] = STREETS.map(([x0, z0, x1, z1]) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = new BoxGeometry(len, 0.02, 0.44);
    g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
    g.translate((x0 + x1) / 2, 0.0, (z0 + z1) / 2);
    return stripUv(g.toNonIndexed());
  });
  streetGeoms.push(ribbon(samples, side, 0.62, 0.014, 0.12));
  const roads = new Mesh(mergeGeometries(streetGeoms), mats.road);
  roads.receiveShadow = true;
  group.add(roads);

  // Bridge decks: parapets and piers wherever the road is off the ground.
  const bridgeParts: BufferGeometry[] = [];
  // One long strip per parapet per bridge (cheaper than a box per sample).
  let runStart = -1;
  for (let i = 0; i <= ROUTE_SAMPLES; i++) {
    const up = i < ROUTE_SAMPLES && samples[i].y >= 0.07;
    if (up && runStart < 0) runStart = i;
    if (!up && runStart >= 0) {
      const idx = Array.from({ length: i - runStart }, (_, k) => runStart + k);
      for (const o of [0.33, -0.33]) {
        const pts = idx.map((k) => samples[k].clone().addScaledVector(side(k), o));
        bridgeParts.push(ribbon(pts, (k) => side(idx[k]), 0.035, 0.08, 0.07));
      }
      runStart = -1;
    }
  }
  const pierGeoms: BufferGeometry[] = [];
  let since = 0;
  for (let i = 1; i < ROUTE_SAMPLES; i++) {
    since += samples[i].distanceTo(samples[i - 1]);
    const p = samples[i];
    if (p.y < 0.2 || since < 0.95) continue;
    since = 0;
    const h = p.y + 0.12;
    const g = new BoxGeometry(0.1, h, 0.5);
    g.rotateY(-Math.atan2(tangents[i].z, tangents[i].x));
    g.translate(p.x, p.y - h / 2 - 0.02, p.z);
    pierGeoms.push(stripUv(g.toNonIndexed()));
  }
  // Ojuelegba flyover: the road deck, its parapets and a pier every 1.2 units.
  const flyPts: Vector3[] = [];
  for (let x = FLYOVER.x0; x <= FLYOVER.x1 + 1e-6; x += 0.2) flyPts.push(new Vector3(x, flyoverY(x), FLYOVER.z));
  const flySide = () => new Vector3(0, 0, 1);
  const flyDeck = new Mesh(ribbon(flyPts, flySide, 0.66, 0.02, 0.1), mats.road);
  flyDeck.castShadow = true;
  flyDeck.receiveShadow = true;
  group.add(flyDeck);
  for (const o of [0.31, -0.31]) {
    bridgeParts.push(ribbon(flyPts.map((p) => p.clone().setZ(p.z + o)), flySide, 0.035, 0.09, 0.08));
  }
  for (let x = FLYOVER.x0 + 1.6; x < FLYOVER.x1 - 1.4; x += 1.2) {
    const h = flyoverY(x);
    if (h < 0.3) continue;
    const g = new BoxGeometry(0.4, h, 0.12);
    g.rotateY(Math.PI / 2);
    g.translate(x, h / 2 - 0.08, FLYOVER.z);
    pierGeoms.push(stripUv(g.toNonIndexed()));
  }
  const deck = new Mesh(mergeGeometries([...bridgeParts, ...pierGeoms]), mats.deck);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // ---------- the route line: pale for the whole trip, orange for the part already travelled ----------
  const lineGeo = ribbon(samples, side, 0.15, 0.03, 0, true);
  const routeTodo = new Mesh(lineGeo, mats.todo);
  const routeDone = new Mesh(lineGeo.clone(), mats.done);
  routeDone.position.y = 0.002;
  routeDone.geometry.setDrawRange(0, 0);
  group.add(routeTodo, routeDone);
  const setRouteProgress = (t: number) => {
    const seg = Math.floor(Math.max(0, Math.min(1, t)) * (ROUTE_SAMPLES - 1));
    routeDone.geometry.setDrawRange(0, seg * 6);
  };

  // ---------- code-built props ----------
  const props = new Group();
  group.add(props);
  const propMesh = (g: BufferGeometry, x: number, y: number, z: number, ry = 0) => {
    const m = new Mesh(g, mats.props);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    props.add(m);
    return m;
  };

  // Yaba: Mama Bisi's kiosk by the road.
  const kiosk = propMesh(kioskGeometry(), -14.38, 0, -7.1, -Math.PI / 2);

  // The hero danfo, its parcel, the van and the runner (moved by the stage).
  const danfo = propMesh(danfoGeometry(true), 0, 0, 0);
  const headlights = new Mesh(new BoxGeometry(0.014, 0.03, 0.2), mats.glow);
  headlights.position.set(0.365, 0.125, 0);
  danfo.add(headlights);
  const van = propMesh(vanGeometry(), 0, 0, 0);
  const parcel = propMesh(parcelGeometry(), 0, 0, 0);
  const runner = propMesh(runnerGeometry(), 21.2, 0, 1.8, 0);

  // Obalende motor park: concrete yard, shelter, rows of danfos.
  const yard = new Mesh(stripUv(new BoxGeometry(4.4, 0.02, 2.4).toNonIndexed()), mats.park);
  yard.position.set(11.6, 0.012, 5.0);
  yard.receiveShadow = true;
  group.add(yard);
  propMesh(shelterGeometry(3.6), 11.6, 0, 5.6, 0);
  const parked: { x: number; z: number; ry: number }[] = [];
  for (let i = 0; i < 6; i++) parked.push({ x: 10.0 + i * 0.62, z: 4.55, ry: Math.PI / 2 });
  for (let i = 0; i < 5; i++) parked.push({ x: 10.3 + i * 0.62, z: 5.6, ry: -Math.PI / 2 });
  instanced(danfoGeometry(false), mats.props, parked.map((p) => ({ ...p, y: 0.02 })), props);

  // People: at the kiosk, the junction, the park, the gate.
  const people = [
    { x: -14.15, z: -7.45, shirt: 0x7a3e8e },
    { x: -14.0, z: -6.7, shirt: 0x2f7a4a },
    { x: -15.3, z: 1.9, shirt: 0xc0392b },
    { x: -15.1, z: 3.25, shirt: 0x2c5d9a },
    { x: -17.0, z: 2.1, shirt: 0xe0a21a },
    { x: -17.1, z: 3.3, shirt: 0x7a3e8e },
    { x: 10.4, z: 5.1, shirt: 0x2c5d9a },
    { x: 11.3, z: 5.05, shirt: 0xc0392b },
    { x: 12.5, z: 5.15, shirt: 0x2f7a4a },
    { x: 13.2, z: 4.0, shirt: 0xe0a21a },
    { x: 21.68, z: 1.62, shirt: 0x2c5d9a },
  ];
  const shirts = [...new Set(people.map((p) => p.shirt))];
  for (const s of shirts) {
    instanced(
      personGeometry(s),
      mats.props,
      people.filter((p) => p.shirt === s).map((p) => ({ x: p.x, y: 0.012, z: p.z, ry: p.x })),
      props,
    );
  }

  // Ojuelegba: kekes at the junction.
  instanced(
    kekeGeometry(),
    mats.props,
    [
      { x: -17.3, z: 2.7, ry: 0.2 },
      { x: -17.7, z: 3.25, ry: 0.1 },
      { x: -15.2, z: 4.3, ry: -0.3 },
      { x: -14.9, z: 1.2, ry: Math.PI / 2 },
    ].map((p) => ({ ...p, y: 0.01 })),
    props,
  );

  const OJ = STOP_POINTS.ojuelegba;
  const traderSpots: XZ[] = [];
  // Ojuelegba: a short queue of danfos on the side road, and traders' umbrellas on every corner.
  instanced(
    danfoGeometry(false),
    mats.props,
    [-18.3, -19.1, -19.9].map((x) => ({ x, y: 0.02, z: 3.08, ry: 0 })),
    props,
  );
  {
    const tr = rng(7);
    const taken: XZ[] = [...people.map((p) => [p.x, p.z] as XZ), [-17.3, 2.7], [-15.2, 4.3], [-14.9, 1.2], [-15.6, 2.2]];
    const near = (x: number, z: number, r: number) => taken.some(([a, b]) => Math.hypot(x - a, z - b) < r);
    const roadDist = (x: number, z: number) => {
      let d = Infinity;
      for (let i = 0; i < ROUTE_SAMPLES - 1; i += 1) d = Math.min(d, distToSegment(x, z, samples[i].x, samples[i].z, samples[i + 1].x, samples[i + 1].z) - 0.31);
      for (const [x0, z0, x1, z1] of STREETS) d = Math.min(d, distToSegment(x, z, x0, z0, x1, z1) - 0.22);
      return d;
    };
    const stalls: Record<number, { x: number; y: number; z: number; ry: number }[]> = { 0: [], 1: [], 2: [], 3: [] };
    let n = 0;
    for (let k = 0; k < 900 && n < 11; k++) {
      const a = tr() * Math.PI * 2;
      const r = 0.8 + tr() * 2.6;
      const x = OJ.x + Math.cos(a) * r;
      const z = OJ.z + Math.sin(a) * r;
      const d = roadDist(x, z);
      if (d < 0.16 || d > 0.3 || near(x, z, 0.55)) continue;
      if (Math.abs(z - FLYOVER.z) < 0.5) continue;
      taken.push([x, z]);
      stalls[n % 4].push({ x, y: 0.01, z, ry: Math.floor(tr() * 4) * (Math.PI / 2) });
      n++;
    }
    for (const kind of [0, 1, 2, 3]) if (stalls[kind].length) instanced(traderGeometry(kind), mats.props, stalls[kind], props);
    traderSpots.push(...Object.values(stalls).flat().map((s) => [s.x, s.z] as XZ));
  }

  // Victoria Island: the gate at the end of the trip.
  propMesh(gateGeometry(), 21.3, 0, 1.42, 0);

  // Map pins, one per stop, beside the road.
  const pinPost = pinPostGeometry();
  const pinHead = new SphereGeometry(0.15, 16, 10);
  const pins = {} as Record<StopId, { head: Mesh; top: Vector3 }>;
  (Object.keys(STOP_POINTS) as StopId[]).forEach((id) => {
    const t = STOP_T[id];
    const p = route.getPointAt(t);
    const tg = route.getTangentAt(t);
    const n = new Vector3(-tg.z, 0, tg.x).normalize();
    const flip = id === 'bridge' ? -1 : id === 'vi' ? -1 : 1;
    // The bridge pin stands on the parapet line, not out in the lagoon.
    const base = p.clone().addScaledVector(n, (id === 'bridge' ? 0.36 : 0.62) * flip);
    const post = new Mesh(pinPost, mats.props);
    post.position.copy(base);
    post.castShadow = true;
    const head = new Mesh(pinHead, mats.pin);
    head.position.set(base.x, base.y + 0.78, base.z);
    head.castShadow = true;
    props.add(post, head);
    pins[id] = { head, top: new Vector3(base.x, base.y + 1.0, base.z) };
  });

  // ---------- Kenney kits: buildings, trees, lights, traffic ----------
  const lampGlow: Vector3[] = [];
  const crowds: Crowd[] = [];
  const cars: { crowd: Crowd; items: { t: number; lane: number; dir: number; speed: number }[]; lift: number; scale: number }[] = [];
  const dummy = new Object3D();

  async function loadKits(onFile?: (done: number, of: number) => void) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const names = ['commercial', 'suburban', 'roads', 'cars'] as const;
    let done = 0;
    const gltfs = await Promise.all(
      names.map(async (n) => {
        const gltf = await loader.loadAsync(`/models/${n}.glb`);
        onFile?.(++done, names.length);
        return gltf;
      }),
    );
    const models = new Map<string, { geo: BufferGeometry; far: BufferGeometry | null; mat: MeshLambertMaterial; size: Box3 }>();
    gltfs.forEach((gltf) => {
      let mat = null as MeshLambertMaterial | null;
      for (const node of gltf.scene.children) {
        const parts: BufferGeometry[] = [];
        node.updateWorldMatrix(true, true);
        node.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          const src = (Array.isArray(m.material) ? m.material[0] : m.material) as MeshLambertMaterial;
          const map = src.map as Texture | null;
          if (!mat && map) {
            const tex = map.clone();
            tex.offset.set(0, 0);
            tex.repeat.set(1, 1);
            tex.rotation = 0;
            tex.colorSpace = SRGBColorSpace;
            tex.needsUpdate = true;
            mat = new MeshLambertMaterial({ map: tex });
            mats.kits.push(mat);
          }
          parts.push(bake(m, map));
        });
        const geo = mergeGeometries(parts.map((p) => keep(p, ['position', 'normal', 'uv'])))!;
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        // GLTFLoader adds _1 to the first node when a child shares its name.
        const name = node.name.replace(/_\d+$/, '');
        models.set(name, { geo, far: farVersion(name, geo, parts), mat: mat as unknown as MeshLambertMaterial, size: geo.boundingBox!.clone() });
      }
    });

    await new Promise((r) => setTimeout(r, 0));
    const rand = rng(4821);
    type Spot = { x: number; y?: number; z: number; ry: number; sx: number; sy: number; sz: number };
    const spots = new Map<string, Spot[]>();
    const put = (name: string, s: Spot) => {
      if (!models.has(name)) return;
      if (!spots.has(name)) spots.set(name, []);
      spots.get(name)!.push(s);
    };
    const routeXZ = samples.map((p) => [p.x, p.z] as XZ);
    // Route segments bucketed by map cell, so each check only looks at nearby road.
    const buckets = new Map<string, number[]>();
    for (let i = 0; i < routeXZ.length - 1; i++) {
      const key = `${Math.floor(routeXZ[i][0])},${Math.floor(routeXZ[i][1])}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(i);
    }
    const nearRoute = (x: number, z: number, r: number) => {
      const cx = Math.floor(x);
      const cz = Math.floor(z);
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++)
          for (const i of buckets.get(`${cx + dx},${cz + dz}`) ?? [])
            if (distToSegment(x, z, routeXZ[i][0], routeXZ[i][1], routeXZ[i + 1][0], routeXZ[i + 1][1]) < r) return true;
      return false;
    };
    const nearStreet = (x: number, z: number, r: number) =>
      STREETS.some(([x0, z0, x1, z1]) => distToSegment(x, z, x0, z0, x1, z1) < r);
    const clear = (x: number, z: number) =>
      CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r) &&
      !(x > FLYOVER.x0 && x < FLYOVER.x1 && Math.abs(z - FLYOVER.z) < 0.85) &&
      traderSpots.every(([a, b]) => Math.hypot(x - a, z - b) > 0.62);
    // Around Yaba and Ojuelegba the blocks are shops and flats packed to the pavement: no bungalows or gardens.
    const hub = (x: number, z: number) => Math.hypot(x - OJ.x, z - OJ.z) < 4.6 || Math.hypot(x - STOP_POINTS.yaba.x, z - STOP_POINTS.yaba.z) < 4;
    const fits = (x: number, z: number, poly: XZ[], h: number) =>
      [[-h, -h], [h, -h], [h, h], [-h, h]].every(([dx, dz]) => inPolygon(x + dx, z + dz, poly));
    const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
    const quarter = () => Math.floor(rand() * 4) * (Math.PI / 2);

    const houses = ['building-type-a', 'building-type-c', 'building-type-f', 'building-type-h', 'building-type-k', 'building-type-o'];
    const shops = ['building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h'];
    const blocks = ['low-detail-building-a', 'low-detail-building-b', 'low-detail-building-c', 'low-detail-building-d', 'low-detail-building-e', 'low-detail-building-f', 'low-detail-building-g', 'low-detail-building-h'];
    const towers = ['building-skyscraper-a', 'building-skyscraper-b', 'building-skyscraper-c', 'building-skyscraper-d', 'building-skyscraper-e'];
    const tanks: Spot[] = [];

    const step = 1.3;
    for (const [zone, poly] of Object.entries(LAND) as [keyof typeof LAND, XZ[]][]) {
      for (let x = BOARD.x0 + 0.8; x < BOARD.x1; x += step) {
        for (let z = BOARD.z0 + 0.8; z < BOARD.z1; z += step) {
          const px = x + (rand() - 0.5) * 0.24;
          const pz = z + (rand() - 0.5) * 0.24;
          if (!fits(px, pz, poly, 0.5)) continue;
          if (!clear(px, pz)) continue;
          if (nearRoute(px, pz, 0.95) || nearStreet(px, pz, 0.72)) {
            // Verges get the odd tree or a pole.
            if (rand() < 0.08 && !nearRoute(px, pz, 0.5) && !nearStreet(px, pz, 0.36)) {
              put(rand() < 0.5 ? 'tree-large' : 'tree-small', { x: px, z: pz, ry: rand() * 6, sx: 1.3, sy: 1.3, sz: 1.3 });
            }
            continue;
          }
          const r = rand();
          let name: string;
          let s: Spot;
          if (zone === 'vi') {
            // Low buildings south of the road near the gate, where the camera looks in from.
            const far = Math.abs(pz - 2.3) > 2.2 && !(pz > 2.3 && px < 26.5);
            if (r < (far ? 0.6 : 0.05)) {
              name = pick(towers);
              const k = 0.85 + rand() * 0.45;
              s = { x: px, z: pz, ry: quarter(), sx: k * 0.9, sy: k * (0.9 + rand() * 0.6), sz: k * 0.9 };
            } else if (r < 0.85) {
              name = pick(shops);
              s = { x: px, z: pz, ry: quarter(), sx: 1, sy: 1 + rand() * 0.5, sz: 1 };
            } else {
              put(pick(['tree-large', 'tree-small']), { x: px, z: pz, ry: rand() * 6, sx: 1.4, sy: 1.4, sz: 1.4 });
              continue;
            }
          } else if (zone === 'island') {
            if (r < 0.12) {
              name = pick(['building-skyscraper-d', 'building-skyscraper-e', 'building-skyscraper-a']);
              s = { x: px, z: pz, ry: quarter(), sx: 0.75, sy: 0.7 + rand() * 0.3, sz: 0.75 };
            } else if (r < 0.62) {
              name = pick(shops);
              s = { x: px, z: pz, ry: quarter(), sx: 0.95, sy: 0.9 + rand() * 0.4, sz: 0.95 };
            } else {
              name = pick(blocks);
              s = { x: px, z: pz, ry: quarter(), sx: 1.7, sy: 0.45 + rand() * 0.35, sz: 1.7 };
            }
          } else {
            const packed = hub(px, pz);
            // South of the Ojuelegba junction is where the camera looks in from: keep it low.
            const low = packed && pz > OJ.z + 0.9 && Math.abs(px - OJ.x) < 4;
            if (low) {
              name = pick(shops);
              const u = 0.78 + rand() * 0.08;
              s = { x: px, z: pz, ry: quarter(), sx: u, sy: u, sz: u };
            } else if (r < (packed ? 0 : 0.14)) {
              name = pick(houses);
              s = { x: px, z: pz, ry: quarter(), sx: 0.78, sy: 0.78, sz: 0.78 };
            } else if (r < (packed ? 1 : 0.6)) {
              name = pick(shops);
              // In the hubs, shops scale evenly so their windows keep their shape.
              const u = 0.98 + rand() * 0.12;
              s = packed
                ? { x: px, z: pz, ry: quarter(), sx: u, sy: u, sz: u }
                : { x: px, z: pz, ry: quarter(), sx: 0.88, sy: 0.75 + rand() * 0.35, sz: 0.88 };
            } else if (r < (packed ? 1 : 0.95)) {
              name = pick(blocks);
              s = { x: px, z: pz, ry: quarter(), sx: 1.65, sy: 0.38 + rand() * 0.25, sz: 1.65 };
            } else {
              put(pick(['tree-large', 'tree-small']), { x: px, z: pz, ry: rand() * 6, sx: 1.4, sy: 1.4, sz: 1.4 });
              continue;
            }
          }
          put(name, s);
          // Black water tanks on flat roofs, mostly on the Mainland.
          if (!name.includes('building-type') && !name.includes('skyscraper') && rand() < (zone === 'vi' ? 0.1 : 0.5)) {
            const h = models.get(name)!.size.max.y * s.sy;
            tanks.push({ x: px + (rand() - 0.5) * 0.3, y: h, z: pz + (rand() - 0.5) * 0.3, ry: 0, sx: 1, sy: 1, sz: 1 });
          }
        }
      }
    }
    // The house behind the gate on VI.
    put('building-type-f', { x: 21.3, z: 0.45, ry: 0, sx: 0.8, sy: 0.8, sz: 0.8 });

    await new Promise((r) => setTimeout(r, 0));
    // Street lights along the route: square lamps on land, curved ones on the bridges.
    let run = 0;
    let flip = 1;
    for (let i = 1; i < ROUTE_SAMPLES; i++) {
      run += samples[i].distanceTo(samples[i - 1]);
      const p = samples[i];
      const onBridge = p.y > 0.2;
      if (run < (onBridge ? 1.4 : 2.1)) continue;
      run = 0;
      const n = side(i);
      for (const sgn of onBridge ? [1, -1] : [(flip = -flip)]) {
        const off = onBridge ? 0.33 : 0.44;
        const lx = p.x + n.x * off * sgn;
        const lz = p.z + n.z * off * sgn;
        if (!onBridge && Object.values(STOP_POINTS).some((s) => Math.hypot(lx - s.x, lz - s.z) < 1.2)) continue;
        const ry = Math.atan2(n.x * sgn, n.z * sgn);
        put(onBridge ? 'light-curved' : 'light-square', { x: lx, y: p.y + (onBridge ? 0.06 : 0.01), z: lz, ry, sx: 1, sy: 1, sz: 1 });
        lampGlow.push(new Vector3(lx - n.x * sgn * 0.19, p.y + (onBridge ? 0.06 : 0.01) + 0.57, lz - n.z * sgn * 0.19));
      }
    }

    await new Promise((r) => setTimeout(r, 0));
    for (const [name, list] of spots) {
      const m = models.get(name)!;
      const crowd = new Crowd(m, list.length, group, !name.startsWith('light'));
      list.forEach((s, i) => {
        dummy.position.set(s.x, s.y ?? 0.005, s.z);
        dummy.rotation.set(0, s.ry, 0);
        dummy.scale.set(s.sx, s.sy, s.sz);
        dummy.updateMatrix();
        crowd.place(i, dummy.matrix);
      });
      crowds.push(crowd);
    }
    if (tanks.length) instanced(tankGeometry(0.72), mats.props, tanks.map((t) => ({ x: t.x, y: t.y!, z: t.z, ry: 0 })), group);

    const glow = new InstancedMesh(new SphereGeometry(0.045, 8, 6), mats.glow, lampGlow.length);
    lampGlow.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      glow.setMatrixAt(i, dummy.matrix);
    });
    glow.computeBoundingSphere();
    glow.name = 'lamp-glow';
    group.add(glow);

    // Traffic on the route road: both directions, kept out of the stops.
    const carNames = ['sedan', 'taxi', 'van', 'truck', 'suv'];
    const trand = rng(77);
    const stopTs = Object.values(STOP_T);
    for (const name of carNames) {
      const m = models.get(name);
      if (!m) continue;
      const items: { t: number; lane: number; dir: number; speed: number }[] = [];
      for (let k = 0; k < 8; k++) {
        let t = trand();
        if (stopTs.some((s) => Math.abs(s - t) < 0.02)) t = (t + 0.05) % 1;
        const dir = trand() < 0.5 ? 1 : -1;
        items.push({ t, dir, lane: dir * 0.15, speed: 0.6 + trand() * 0.5 });
      }
      const crowd = new Crowd(m, items.length, group, true, false);
      crowds.push(crowd);
      cars.push({ crowd, items, lift: -m.size.min.y * 0.17, scale: 0.17 });
    }
  }

  const tmpP = new Vector3();
  const tmpT = new Vector3();
  // Cars drift along with the scroll. Any car about to overlap the danfo or the van steps out of the way.
  function placeTraffic(s: number, avoid: Vector3[] = []) {
    for (const c of cars) {
      c.items.forEach((it, i) => {
        let t = (it.t + it.dir * s * 0.012 * it.speed) % 1;
        if (t < 0) t += 1;
        route.getPointAt(t, tmpP);
        route.getTangentAt(t, tmpT);
        const nx = -tmpT.z;
        const nz = tmpT.x;
        const nl = Math.hypot(nx, nz) || 1;
        dummy.position.set(tmpP.x + (nx / nl) * it.lane, tmpP.y + 0.014 + c.lift, tmpP.z + (nz / nl) * it.lane);
        dummy.rotation.set(0, Math.atan2(tmpT.x * it.dir, tmpT.z * it.dir), 0);
        const blocked = avoid.some((a) => Math.abs(a.x - dummy.position.x) < 0.75 && Math.abs(a.z - dummy.position.z) < 0.75);
        dummy.scale.setScalar(blocked ? 0 : c.scale);
        dummy.updateMatrix();
        c.crowd.place(i, dummy.matrix);
      });
    }
  }
  // Picks which copies of the buildings, trees, lights and traffic to draw, once the camera is set.
  const show = (view: View) => crowds.forEach((c) => c.update(view));

  function setTheme(dark: boolean) {
    const t = dark ? THEMES.dark : THEMES.light;
    mats.land.color.set(t.land);
    mats.water.color.set(t.water);
    mats.base.color.set(t.base);
    mats.road.color.set(t.road);
    mats.deck.color.set(t.deck);
    mats.park.color.set(t.park);
    mats.done.color.set(t.done);
    mats.todo.color.set(t.todo);
    mats.pin.color.set(t.pin);
    for (const k of mats.kits) k.color.set(t.kit);
    headlights.visible = dark;
    const glow = group.getObjectByName('lamp-glow');
    if (glow) glow.visible = dark;
  }

  const allMaterials = (): Material[] => [...Object.values(mats).flat()] as Material[];

  return {
    group,
    mats,
    kiosk,
    danfo,
    van,
    parcel,
    runner,
    pins,
    samples,
    setRouteProgress,
    loadKits,
    placeTraffic,
    show,
    setTheme,
    allMaterials,
    lampsReady: () => group.getObjectByName('lamp-glow') !== undefined,
  };
}

// ---------- helpers ----------

function stripUv(g: BufferGeometry) {
  g.deleteAttribute('uv');
  return g;
}

function keep(g: BufferGeometry, names: string[]) {
  for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k);
  return g;
}

// Instanced copies of one vertex-coloured prop.
function instanced(geo: BufferGeometry, mat: Material, at: { x: number; y: number; z: number; ry: number }[], parent: Object3D) {
  const mesh = new InstancedMesh(geo, mat, at.length);
  const d = new Object3D();
  at.forEach((p, i) => {
    d.position.set(p.x, p.y, p.z);
    d.rotation.set(0, p.ry, 0);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

// A mesh's geometry in plain floats, in its model's space, with the texture transform baked into the uvs.
function bake(mesh: Mesh, map: Texture | null) {
  const src = mesh.geometry;
  const g = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const n = a.count;
    const size = a.itemSize;
    const out = new Float32Array(n * size);
    for (let i = 0; i < n; i++) {
      out[i * size] = a.getX(i);
      if (size > 1) out[i * size + 1] = a.getY(i);
      if (size > 2) out[i * size + 2] = a.getZ(i);
    }
    g.setAttribute(name, new BufferAttribute(out, size));
  }
  if (src.index) g.setIndex(Array.from(src.index.array as ArrayLike<number>));
  g.applyMatrix4(mesh.matrixWorld);
  const uv = g.getAttribute('uv');
  if (map && uv) {
    map.updateMatrix();
    const m: Matrix3 = map.matrix;
    const e = m.elements;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, e[0] * u + e[3] * v + e[6], e[1] * u + e[4] * v + e[7]);
    }
  }
  return g;
}

// The simpler version of a model: its own vertices, fewer triangles. Null (always draw the full one)
// if the models were repacked without running scripts/far-models.mjs again.
function farVersion(name: string, geo: BufferGeometry, parts: BufferGeometry[]) {
  const packed = (farModels as Record<string, { near: number; count: number; data: string }[]>)[name];
  if (!packed || packed.length !== parts.length || packed.some((p, i) => p.near !== parts[i].index?.count)) return null;
  const index: number[] = [];
  let base = 0;
  packed.forEach((p, i) => {
    const out = new Uint32Array(p.count);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(out.buffer), p.count, 4, Uint8Array.from(atob(p.data), (c) => c.charCodeAt(0)));
    for (const v of out) index.push(v + base);
    base += parts[i].getAttribute('position').count;
  });
  const far = new BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) far.setAttribute(k, geo.getAttribute(k));
  far.setIndex(index);
  far.boundingBox = geo.boundingBox;
  far.boundingSphere = geo.boundingSphere;
  return far;
}

// A flat ribbon along the route samples (optionally a slab with sides, for the road).
function ribbon(
  pts: Vector3[],
  side: (i: number) => Vector3,
  width: number,
  lift: number,
  depth: number,
  flat = false,
) {
  const pos: number[] = [];
  const nor: number[] = [];
  const h = width / 2;
  const L: Vector3[] = [];
  const R: Vector3[] = [];
  pts.forEach((p, i) => {
    const n = side(i);
    L.push(new Vector3(p.x + n.x * h, p.y + lift, p.z + n.z * h));
    R.push(new Vector3(p.x - n.x * h, p.y + lift, p.z - n.z * h));
  });
  const tri = (a: Vector3, b: Vector3, c: Vector3, ny = 1) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 3; k++) nor.push(0, ny, 0);
  };
  for (let i = 0; i < pts.length - 1; i++) {
    tri(L[i], L[i + 1], R[i]);
    tri(R[i], L[i + 1], R[i + 1]);
  }
  if (!flat && depth > 0) {
    const down = (v: Vector3) => new Vector3(v.x, v.y - depth, v.z);
    for (let i = 0; i < pts.length - 1; i++) {
      tri(L[i], down(L[i]), L[i + 1], 0);
      tri(down(L[i]), down(L[i + 1]), L[i + 1], 0);
      tri(R[i], R[i + 1], down(R[i]), 0);
      tri(down(R[i]), R[i + 1], down(R[i + 1]), 0);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  if (!flat && depth > 0) g.computeVertexNormals();
  return g;
}
