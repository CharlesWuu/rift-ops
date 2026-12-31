'use strict';
class Combat {
  constructor() {
    this.hp = 100;
    this.ammo = 30;
    this.score = this.kills = this.cooldown = this.loading = 0;
    this.wave = 1;
  }
  tick(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.loading > 0) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) this.ammo = 30;
    }
  }
  fire() {
    if (!this.hp || !this.ammo || this.loading || this.cooldown) return false;
    this.ammo--;
    this.cooldown = .1;
    return true;
  }
  reload() {
    if (this.ammo === 30 || this.loading || !this.hp) return false;
    this.loading = 1.6;
    return true;
  }
  damage(n) { this.hp = Math.max(0, this.hp - n); }
  hit(headshot) {
    this.score += headshot ? 150 : 100;
    this.kills++;
  }
  nextWave() {
    this.wave++;
    this.hp = Math.min(100, this.hp + 30);
    this.ammo = 30;
    this.cooldown = this.loading = 0;
  }
}
// Segment vs. axis-aligned wall footprint.
function clearPath(a, b, boxes) {
  return !boxes.some(box => {
    let near = 0, far = 1;
    for (const axis of ['x','z']) {
      const d = b[axis] - a[axis];
      const lo = box[axis+'1'] - a[axis], hi = box[axis+'2'] - a[axis];
      if (Math.abs(d) < 1e-8) {
        if (lo > 0 || hi < 0) return false;
        continue;
      }
      near = Math.max(near, Math.min(lo/d, hi/d));
      far = Math.min(far, Math.max(lo/d, hi/d));
    }
    return near <= far;
  });
}
function moveBody(body, dx, dz, boxes, radius) {
  const free = (x,z) => !boxes.some(b => x > b.x1-radius && x < b.x2+radius &&
    z > b.z1-radius && z < b.z2+radius);
  if (free(body.x + dx, body.z)) body.x += dx;
  if (free(body.x, body.z + dz)) body.z += dz;
}
if (typeof module === 'object') module.exports = {Combat, clearPath, moveBody};
