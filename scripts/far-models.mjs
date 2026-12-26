// Works out a simpler version of each Kenney model for when it is far from the camera, as a list of
// triangles over the model's own vertices (so it needs no extra vertex data on the graphics card).
// Reads public/models/*.glb (run pack-models first) and writes src/data/far-models.json.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';

const ERROR = 0.025; // of the model's size
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const floats = (a, size) => {
  const out = new Float32Array(a.getCount() * size);
  for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, []).slice(0, size), i * size);
  return out;
};
const far = {};
let before = 0;
let after = 0;
for (const kit of ['commercial', 'suburban', 'roads', 'cars']) {
  const doc = await io.read(`public/models/${kit}.glb`);
  for (const node of doc.getRoot().listScenes()[0].listChildren()) {
    const parts = [];
    node.traverse((child) => {
      for (const prim of child.getMesh()?.listPrimitives() ?? []) {
        const index = Uint32Array.from(prim.getIndices().getArray());
        const pos = floats(prim.getAttribute('POSITION'), 3);
        const uv = floats(prim.getAttribute('TEXCOORD_0'), 2);
        // The uvs pick colours from a palette, so they weigh in: a window mustn't smear into a wall.
        let [slim] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, uv, 2, [1, 1], null, 3, ERROR, ['Permissive', 'Prune']);
        if (!slim.length) slim = index;
        slim = Uint32Array.from(slim);
        before += index.length / 3;
        after += slim.length / 3;
        // near: how many indices the full version has, so the page can tell if the two ever drift apart.
        parts.push({ near: index.length, count: slim.length, data: Buffer.from(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(slim.buffer), slim.length, 4)).toString('base64') });
      }
    });
    far[node.getName()] = parts;
  }
}
const json = JSON.stringify(far);
writeFileSync('src/data/far-models.json', json);
console.log(`${Object.keys(far).length} models, ${before} -> ${after} triangles, ${(json.length / 1024).toFixed(0)} KB`);
