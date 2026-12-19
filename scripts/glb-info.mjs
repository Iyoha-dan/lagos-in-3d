// Prints each GLB's bounding box, mesh/material count and image URIs (reads the JSON chunk only).
import { readFileSync } from 'node:fs';
for (const file of process.argv.slice(2)) {
  const buf = readFileSync(file);
  const len = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes ?? []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    a.min.forEach((v, i) => (min[i] = Math.min(min[i], v)));
    a.max.forEach((v, i) => (max[i] = Math.max(max[i], v)));
  }
  const f = (v) => v.map((x) => x.toFixed(2)).join(',');
  console.log(file.split('/').pop().padEnd(34), 'min', f(min), 'max', f(max), 'meshes', json.meshes.length, 'nodes', json.nodes.length, 'mats', (json.materials ?? []).map((m) => m.name).join('|'), 'img', (json.images ?? []).map((i) => i.uri).join('|'), `${(buf.length / 1024).toFixed(0)}KB`);
}
