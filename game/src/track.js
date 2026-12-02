// The circuit: a closed Catmull-Rom spline through the control points, sampled into
// evenly spaced points with a cumulative distance and a curvature at each one. Cars
// measure their progress by the nearest sample, so laps, positions and the AI's racing
// line all read from this one table.

import { TRACK_POINTS, TRACK_SAMPLES_PER_SEGMENT } from './config.js';

/** One Catmull-Rom point between p1 and p2, pulled by p0 and p3. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

/**
 * Build the track from the control points. Returns the sampled centreline (pts), the
 * distance along the track at each sample (cum), the total length, and the curvature
 * (radians turned per pixel) at each sample, positive for a left-hand bend.
 */
export function buildTrack(points = TRACK_POINTS) {
  const n = points.length;
  const per = TRACK_SAMPLES_PER_SEGMENT;
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < per; j += 1) pts.push(splinePoint(p0, p1, p2, p3, j / per));
  }
  const count = pts.length;
  const cum = new Array(count);
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % count];
    cum[i] = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Heading and curvature at each sample, from its neighbours.
  const heading = new Array(count);
  const curvature = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const prev = pts[(i - 1 + count) % count];
    const next = pts[(i + 1) % count];
    heading[i] = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  for (let i = 0; i < count; i += 1) {
    let turn = heading[(i + 1) % count] - heading[(i - 1 + count) % count];
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const seg = Math.max(1, cum[(i + 1) % count] - cum[(i - 1 + count) % count]);
    curvature[i] = turn / seg;
  }
  return { pts, cum, heading, curvature, length, count };
}

/** The unit tangent at sample `index`, and the unit normal pointing to the car's left. */
export function frameAt(track, index) {
  const i = ((index % track.count) + track.count) % track.count;
  const h = track.heading[i];
  return { x: track.pts[i].x, y: track.pts[i].y, heading: h, nx: -Math.sin(h), ny: Math.cos(h) };
}

/** The track point at distance `s` along the track (wraps), with its frame. */
export function frameAtDistance(track, s) {
  let d = ((s % track.length) + track.length) % track.length;
  // Binary search the cumulative table for the sample just before d.
  let lo = 0;
  let hi = track.count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.cum[mid] <= d) lo = mid;
    else hi = mid - 1;
  }
  return frameAt(track, lo);
}

/**
 * The nearest centreline sample to (x, y), searching a window around `hint` (the car's
 * last sample). Returns { index, dist, s }. The window is wide enough for one step at
 * top speed, so a car never jumps to the wrong side of the circuit.
 */
export function nearestOnTrack(track, x, y, hint) {
  const WINDOW = 48;
  const count = track.count;
  let best = hint;
  let bestD2 = Infinity;
  for (let k = -WINDOW; k <= WINDOW; k += 1) {
    const i = ((hint + k) % count + count) % count;
    const p = track.pts[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD2), s: track.cum[best] };
}

/** The sharpest curvature within `ahead` pixels of distance `s` (for braking decisions). */
export function maxCurvatureAhead(track, s, ahead) {
  const step = track.length / track.count;
  const samples = Math.max(1, Math.round(ahead / step));
  let start = 0;
  let lo = 0;
  let hi = track.count - 1;
  const d = ((s % track.length) + track.length) % track.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.cum[mid] <= d) lo = mid;
    else hi = mid - 1;
  }
  start = lo;
  let worst = 0;
  for (let k = 0; k <= samples; k += 1) {
    const c = Math.abs(track.curvature[(start + k) % track.count]);
    if (c > worst) worst = c;
  }
  return worst;
}
