// Many copies of one Kenney model, drawn cheaply: each frame only the copies the camera can see (or
// whose shadow it can see) go to the graphics card, and copies far enough away that nobody could
// tell use a simpler version of the model (src/data/far-models.json, made by scripts/far-models.mjs).
// Without this every building in the city was drawn twice a frame, even from a street corner.
import { BufferGeometry, DynamicDrawUsage, type Frustum, InstancedMesh, type Material, Matrix4, type Object3D, Sphere, Vector3 } from 'three';

export type View = {
  frustum: Frustum;
  eye: Vector3;
  pixels: number; // how many pixels one unit covers at a distance of one unit
  shadowRun: number; // how far a shadow reaches along the ground, per unit of height
  slack: number; // how many pixels off the simpler version may be
};
export type Model = { geo: BufferGeometry; far: BufferGeometry | null; mat: Material };

export const FAR_ERROR = 0.025; // the same number as in scripts/far-models.mjs
const HIDDEN = 0;
const NEAR = 1;
const FAR = 2;

export class Crowd {
  readonly near: InstancedMesh;
  readonly far: InstancedMesh | null;
  private readonly all: Float32Array;
  private readonly balls: Sphere[];
  private readonly shown: Uint8Array;
  private readonly model: Sphere;
  private readonly span: number;
  private stale = true;

  constructor(model: Model, readonly count: number, parent: Object3D, castShadow = true, receiveShadow = true) {
    const make = (geo: BufferGeometry) => {
      const mesh = new InstancedMesh(geo, model.mat, count);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.frustumCulled = false; // done here, copy by copy
      parent.add(mesh);
      return mesh;
    };
    this.near = make(model.geo);
    this.far = model.far ? make(model.far) : null;
    this.all = new Float32Array(count * 16);
    this.balls = Array.from({ length: count }, () => new Sphere());
    this.shown = new Uint8Array(count);
    this.model = model.geo.boundingSphere!;
    const size = model.geo.boundingBox!.getSize(new Vector3());
    this.span = Math.max(size.x, size.y, size.z) / (this.model.radius || 1);
  }

  place(i: number, m: Matrix4) {
    m.toArray(this.all, i * 16);
    this.balls[i].copy(this.model).applyMatrix4(m);
    this.stale = true;
  }

  // Returns quickly when the same copies are showing as last time, which is most frames.
  update(v: View) {
    let changed = this.stale;
    for (let i = 0; i < this.count; i++) {
      const b = this.balls[i];
      let as = HIDDEN;
      if (b.radius > 0) {
        const r = b.radius;
        b.radius = r + Math.max(0, b.center.y + r) * v.shadowRun;
        if (v.frustum.intersectsSphere(b)) {
          const away = Math.max(0.1, b.center.distanceTo(v.eye) - r);
          as = this.far && (r * this.span * FAR_ERROR * v.pixels) / away < v.slack ? FAR : NEAR;
        }
        b.radius = r;
      }
      if (this.shown[i] !== as) {
        this.shown[i] = as;
        changed = true;
      }
    }
    if (!changed) return;
    this.stale = false;
    this.fill(this.near, NEAR);
    if (this.far) this.fill(this.far, FAR);
  }

  private fill(mesh: InstancedMesh, as: number) {
    const to = mesh.instanceMatrix.array as Float32Array;
    let n = 0;
    for (let i = 0; i < this.count; i++) if (this.shown[i] === as) to.set(this.all.subarray(i * 16, i * 16 + 16), n++ * 16);
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) mesh.instanceMatrix.needsUpdate = true;
  }
}
