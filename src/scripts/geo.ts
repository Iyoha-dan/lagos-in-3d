// The map's geography, in map units (1 unit ≈ one road tile ≈ 7 m, squeezed: Lagos is far bigger).
// x runs west → east, z runs north → south (three.js: y is up). Not to scale, but in the right order:
// Yaba and Ojuelegba on the Mainland, Third Mainland Bridge over the lagoon, Lagos Island (Obalende),
// then Victoria Island across the creek.
import { CatmullRomCurve3, Vector3 } from 'three';
import type { StopId } from '../data/route';

export type XZ = [number, number];

export const BOARD = { x0: -27, x1: 31, z0: -15, z1: 15 };

export const LAND: Record<'mainland' | 'island' | 'vi', XZ[]> = {
  mainland: [
    [-27, -15], [-6.5, -15], [-5.2, -11], [-6.6, -7], [-5.2, -3], [-4.3, 0.6], [-4.8, 5], [-6.2, 9.5], [-5.4, 15], [-27, 15],
  ],
  island: [
    [8.2, -4.2], [12, -5.6], [15, -3.2], [15.4, 2], [15, 6.6], [11.2, 8.6], [8.2, 7.2], [7.4, 3.2], [7.6, -0.8],
  ],
  vi: [
    [17.8, -6.2], [24, -7.2], [31, -6.4], [31, 9.4], [22.4, 10.4], [17.8, 8.4], [17.2, 2.2],
  ],
};

// Where the parcel goes. The route starts a little north of Yaba so the danfo can pull in.
// y is the deck height on the two bridges.
const ROUTE_POINTS: [number, number, number][] = [
  [-15.4, 0, -12.5],
  [-15.2, 0, -9.6],
  [-15, 0, -7], // Yaba
  [-15.3, 0, -3.8],
  [-16, 0, -0.6],
  [-16.2, 0, 2.6], // Ojuelegba
  [-14.2, 0, 3.7],
  [-10.2, 0, 3.3],
  [-6.6, 0, 2],
  [-4.9, 0.06, 1.3],
  [-3.2, 0.42, 0.7],
  [-0.6, 0.52, -0.2],
  [1.8, 0.52, -0.6], // Third Mainland Bridge
  [4.2, 0.52, -0.3],
  [6.3, 0.4, 0.7],
  [7.9, 0.04, 1.7],
  [9.8, 0, 2.7],
  [11.2, 0, 3.2], // Obalende
  [12.9, 0, 3.4],
  [14.9, 0.22, 3.4],
  [16.4, 0.24, 3.2],
  [17.9, 0, 2.9],
  [19.6, 0, 2.6],
  [21, 0, 2.3], // Victoria Island
];

export const route = new CatmullRomCurve3(
  ROUTE_POINTS.map(([x, y, z]) => new Vector3(x, y, z)),
  false,
  'centripetal',
);

export const STOP_POINTS: Record<StopId, Vector3> = {
  yaba: new Vector3(-15, 0, -7),
  ojuelegba: new Vector3(-16.2, 0, 2.6),
  bridge: new Vector3(1.8, 0.52, -0.6),
  obalende: new Vector3(11.2, 0, 3.2),
  vi: new Vector3(21, 0, 2.3),
};

// The route parameter (0..1) nearest each stop, found by sampling.
const spaced = route.getSpacedPoints(2000);
function nearestT(p: Vector3) {
  let best = 0;
  let bestD = Infinity;
  spaced.forEach((v, i) => {
    const d = v.distanceToSquared(p);
    if (d < bestD) {
      bestD = d;
      best = i / (spaced.length - 1);
    }
  });
  return best;
}
export const STOP_T: Record<StopId, number> = Object.fromEntries(
  (Object.keys(STOP_POINTS) as StopId[]).map((k) => [k, nearestT(STOP_POINTS[k])]),
) as Record<StopId, number>;

// Side streets, as straight segments (x0, z0, x1, z1). The route road is drawn from the curve.
export const STREETS: [number, number, number, number][] = [
  // Mainland grid
  [-26.4, -7, -6.4, -7],
  [-26.4, -1.6, -5.4, -1.6],
  [-26.4, 6.6, -5.4, 6.6],
  [-26.4, 11.4, -6, 11.4],
  [-21.4, -14.6, -21.4, 14.6],
  [-10.8, -14.6, -10.8, 14.6],
  [-26.4, 3.2, -16.2, 3.2],
  // Lagos Island
  [7.8, -0.4, 15.1, -0.4],
  [11.8, -5, 11.8, 8.2],
  [8, 6, 14.8, 6],
  // Victoria Island
  [18, -2.4, 30.6, -2.4],
  [18, 6.4, 30.6, 6.4],
  [24.6, -6.6, 24.6, 9.8],
  [21, 2.3, 30.6, 2.3],
];

export const LAGOON_LABEL = new Vector3(1.2, 0, 7.5);

// Places kept clear of buildings: the kiosk, the motor park, the gate on VI.
// Ojuelegba's flyover: an overhead road across the junction, ramps down at both ends.
export const FLYOVER = { x0: -23.6, x1: -9.4, z: 1.0, height: 0.74, ramp: 2.8 };
export const flyoverY = (x: number) => {
  const d = Math.min(x - FLYOVER.x0, FLYOVER.x1 - x);
  const t = Math.max(0, Math.min(1, d / FLYOVER.ramp));
  return FLYOVER.height * t * t * (3 - 2 * t);
};

export const CLEAR: { x: number; z: number; r: number }[] = [
  { x: -14.1, z: -7.6, r: 1.6 },
  { x: 11.2, z: 4.6, r: 2.4 },
  { x: 21.3, z: 1.0, r: 1.5 },
  { x: -16.2, z: 2.6, r: 1.4 },
];

export function inPolygon(x: number, z: number, poly: XZ[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0;
  const x = ax + t * dx - px;
  const z = az + t * dz - pz;
  return Math.sqrt(x * x + z * z);
}

// A small seeded random generator, so the city is the same on every load.
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
