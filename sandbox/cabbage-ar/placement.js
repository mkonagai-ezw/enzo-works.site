export const HEIGHT_METERS = 0.42;
export const MASS_KG = 4;
export const HIT_MAX_AGE_MS = 450;

export function acceptableHit(position, normal) {
  if (!position || !normal || ![...position, ...normal].every(Number.isFinite)) return false;
  const length = Math.hypot(...normal);
  // Place upright on a nearly horizontal, upward-facing support surface.
  return length > 0.5 && normal[1] / length >= Math.cos(15 * Math.PI / 180);
}

export class Placement {
  mode = 'preview';
  hit = null;
  tracking = true;
  position = [0, 0, 0];
  yaw = 0;
  generation = 0;
  scan() { this.mode = 'scanning'; this.hit = null; this.generation++; }
  updateHit(position, normal, now) {
    if (this.mode !== 'scanning' || !this.tracking || !acceptableHit(position, normal)) return false;
    this.hit = { position: [...position], time: now }; return true;
  }
  canPlace(now) { return this.mode === 'scanning' && this.tracking && this.hit !== null && now >= this.hit.time && now - this.hit.time <= HIT_MAX_AGE_MS; }
  place(now) {
    if (!this.canPlace(now)) return false;
    this.position = [...this.hit.position]; this.mode = 'placed'; this.hit = null; return true;
  }
  loseTracking() { this.tracking = false; this.hit = null; }
  restoreTracking() { this.tracking = true; }
  preview() { this.mode = 'preview'; this.position = [0,0,0]; this.hit = null; this.tracking = true; this.generation++; }
}
