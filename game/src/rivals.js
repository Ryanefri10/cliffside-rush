// The rival drivers: each one steers toward a point ahead on the racing line, brakes
// early for corners (from the curvature ahead), and rubber-bands — a rival left behind
// by the player finds a little extra speed, one pulling away eases off — so the field
// stays close for a whole race. The same driver steers the player's car in autopilot
// (demo / screenshot) mode.

import { frameAtDistance, maxCurvatureAhead } from './track.js';

/**
 * Build a driver for a car. `tuning` is the car's own numbers (topSpeed, accel, grip);
 * `skill` (0..1) sets how cleanly it takes corners; `aggression` lifts its pace.
 */
export function createDriver(tuning, skill = 0.8, aggression = 1) {
  let latTarget = 0;
  let latTimer = 0;
  return {
    /**
     * The control for this step: { steer -1..1, throttle 0..1, brake 0..1, handbrake }.
     * `car` is the car's state, `track` the circuit, `race` the race (for rubber-banding).
     */
    drive(car, track, race, dt, random) {
      // A slowly wandering racing line: each driver picks its own side of the road.
      latTimer -= dt;
      if (latTimer <= 0) {
        latTarget = (random() * 2 - 1) * 11;
        latTimer = 1.5 + random() * 2.5;
      }
      const speed = Math.hypot(car.vx, car.vy);
      const look = 26 + speed * 0.55;
      const aim = frameAtDistance(track, car.s + look);
      const tx = aim.x + aim.nx * latTarget;
      const ty = aim.y + aim.ny * latTarget;
      const want = Math.atan2(ty - car.y, tx - car.x);
      let diff = want - car.angle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      const steer = Math.max(-1, Math.min(1, diff * 2.4));

      // Corner speed: the fastest the car can hold through the sharpest bend ahead.
      const corner = maxCurvatureAhead(track, car.s + speed * 0.45, 90);
      const latAccel = 620 * tuning.grip * (0.75 + skill * 0.45);
      const cornerSpeed = corner > 0.0005 ? Math.sqrt(latAccel / corner) : tuning.topSpeed;
      let target = Math.min(tuning.topSpeed, cornerSpeed) * aggression;

      // Rubber-band: behind the player, a lot faster; ahead of it, a lot slower, so the
      // field stays close for a whole race instead of spreading around the circuit.
      if (race && race.player) {
        const gap = race.player.progress - car.progress;
        const band = Math.max(-0.12, Math.min(0.16, gap / 900));
        target *= 1 + band;
      }

      // Traffic: a car just ahead on the same line is not rammed — match its speed and
      // steer around it to the clear side.
      if (race) {
        const others = [race.player, ...race.rivals].filter((c) => c !== car);
        for (const other of others) {
          const gap = other.progress - car.progress;
          if (gap <= 0 || gap >= 90) continue;
          const fx = Math.cos(car.angle);
          const fy = Math.sin(car.angle);
          const ahead = (other.x - car.x) * fx + (other.y - car.y) * fy;
          if (ahead <= 0 || ahead >= 70) continue;
          const lat = (other.x - car.x) * -fy + (other.y - car.y) * fx;
          if (Math.abs(lat) > 26) continue;
          const otherSpeed = Math.hypot(other.vx, other.vy);
          target = Math.min(target, otherSpeed * 0.98);
          latTarget = lat > 0 ? -12 : 12;
          break;
        }
      }
      const brake = speed > target * 1.03 ? 1 : 0;
      const throttle = brake ? 0 : 1;
      return { steer, throttle, brake, handbrake: false };
    },
  };
}
