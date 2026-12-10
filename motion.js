// Scroll and camera dynamics use time-based damping, independent of refresh rate.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const damp = (value, target, rate, dt) => mix(value, target, 1 - Math.exp(-rate * Math.min(dt, .05)));
export const stationZ = i => -6 - i * 7;

export function buildTimeline(chapters, height, endTop) {
  const frames = [{ y: 0, z: 7.5, focus: 0, index: -1 }, { y: height * .5, z: 3.5, focus: 0, index: -1 }];
  chapters.forEach((top, i) => {
    const startZ = i ? stationZ(i - 1) + 2 : .6;
    const stopZ = stationZ(i) + 4.6;
    frames.push({ y: top - height * .65, z: startZ, focus: 0, index: i });
    frames.push({ y: top + height * .25, z: stopZ, focus: 1, index: i });
    frames.push({ y: top + height * 1.85, z: stopZ, focus: 1, index: i });
    frames.push({ y: top + height * 2.45, z: stationZ(i) + 2, focus: 0, index: i });
  });
  frames.push({ y: endTop, z: -47, focus: 0, index: -1 });
  for(let i=1;i<frames.length;i++)frames[i].y=Math.max(frames[i-1].y,frames[i].y);
  return frames;
}

export function sampleTimeline(frames, y) {
  if (y <= frames[0].y) return { ...frames[0] };
  for (let j = 1; j < frames.length; j++) {
    if (y > frames[j].y) continue;
    const a = frames[j - 1], b = frames[j];
    const t = clamp((y - a.y) / Math.max(1, b.y - a.y));
    // Focus stays associated with its own display until the camera returns to the aisle.
    return { z: mix(a.z, b.z, t), focus: mix(a.focus, b.focus, t), index: b.focus > 0 ? b.index : a.index };
  }
  return { ...frames.at(-1) };
}

export class SmoothScroll {
  constructor({ reducedMotion = false } = {}) {
    this.reduced = reducedMotion;
    this.current = this.target = window.scrollY;
    this.lastWritten = this.current;
    this.tween = null;
    this.max = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
    this.modalOpen = () => !!document.querySelector('dialog[open]');
    window.addEventListener('wheel', e => {
      if (this.reduced || matchMedia('(pointer: coarse)').matches || this.modalOpen() || e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      this.tween = null;
      const multiplier = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      this.target = clamp(this.target + e.deltaY * multiplier, 0, this.max());
    }, { passive: false });
    window.addEventListener('scroll', () => {
      if (Math.abs(scrollY - this.lastWritten) > 2) {
        this.current = this.target = scrollY;
        this.tween = null;
      }
    }, { passive: true });
    window.addEventListener('touchstart', () => { this.tween = null; }, { passive: true });
  }
  to(y, duration = 2.2) {
    y = clamp(y, 0, this.max());
    if (this.reduced) { this.current = this.target = this.lastWritten = y; window.scrollTo(0, y); return; }
    this.tween = { start: this.current, end: y, elapsed: 0, duration };
  }
  update(dt) {
    if (this.modalOpen()) return this.current;
    if (this.tween) {
      const t = this.tween;
      t.elapsed += dt;
      const progress = clamp(t.elapsed / t.duration);
      this.target = mix(t.start, t.end, 1 - (1 - progress) ** 4);
      this.current = this.target;
      if (progress === 1) this.tween = null;
    } else {
      this.target = clamp(this.target, 0, this.max());
      this.current = this.reduced ? this.target : damp(this.current, this.target, 5.33, dt);
      if (Math.abs(this.target - this.current) < .1) this.current = this.target;
    }
    if (Math.abs(window.scrollY - this.current) > .1) {
      this.lastWritten = this.current;
      window.scrollTo(0, this.current);
    }
    return this.current;
  }
}
