// Packs the Kenney models the page uses into one compressed GLB per kit, in public/models/.
// Source: the CC0 kits downloaded from kenney.nl into _downloads/ (see ASSETS.md).
// Each model becomes a top-level node named after its file, so the page can find it by name.
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { mkdirSync, statSync } from 'node:fs';

export const KITS = {
  roads: ['bridge-pillar-wide', 'light-square', 'light-curved', 'traffic-light', 'electricity-pole'],
  commercial: [
    'building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h',
    'building-skyscraper-a', 'building-skyscraper-b', 'building-skyscraper-c', 'building-skyscraper-d', 'building-skyscraper-e',
    'low-detail-building-a', 'low-detail-building-b', 'low-detail-building-c', 'low-detail-building-d',
    'low-detail-building-e', 'low-detail-building-f', 'low-detail-building-g', 'low-detail-building-h',
    'low-detail-building-wide-a', 'low-detail-building-wide-b',
  ],
  suburban: ['building-type-a', 'building-type-c', 'building-type-f', 'building-type-h', 'building-type-k', 'building-type-o', 'tree-large', 'tree-small'],
  cars: ['sedan', 'taxi', 'van', 'truck', 'suv'],
};
const SOURCE = { roads: 'city-kit-roads', commercial: 'city-kit-commercial', suburban: 'city-kit-suburban', cars: 'car-kit' };

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
mkdirSync('public/models', { recursive: true });

for (const [kit, names] of Object.entries(KITS)) {
  let target = null;
  for (const name of names) {
    const doc = await io.read(`_downloads/${SOURCE[kit]}/Models/GLB format/${name}.glb`);
    // Wrap the model's root nodes in one node named after the file.
    const scene = doc.getRoot().listScenes()[0];
    const wrapper = doc.createNode(name);
    for (const child of scene.listChildren()) {
      scene.removeChild(child);
      wrapper.addChild(child);
    }
    scene.addChild(wrapper);
    if (!target) {
      target = doc;
      continue;
    }
    const map = mergeDocuments(target, doc);
    const mainScene = target.getRoot().listScenes()[0];
    const merged = map.get(doc.getRoot().listScenes()[0]);
    for (const child of merged.listChildren()) mainScene.addChild(child);
    merged.dispose();
  }
  await target.transform(dedup(), prune(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = `public/models/${kit}.glb`;
  await io.write(out, target);
  console.log(out, `${(statSync(out).size / 1024).toFixed(0)} KB`, names.length, 'models');
}
