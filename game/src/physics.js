// The simulation: one car's physics, and the race around it — the countdown, laps,
// positions, score, credits, collisions, skid marks and particles. Every number a car
// needs lives on the car; every number the race needs lives on the race.

import { buildTrack, frameAtDistance, nearestOnTrack } from './track.js';
import { createDriver } from './rivals.js';
import { CARS, CREDITS, LAPS, RIVAL_KEYS, ROAD_HALF, SCORE, STEP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_LAP = 1;
export const EVENT_BEST_LAP = 2;
export const EVENT_CREDIT = 4;
export const EVENT_FINISH = 8;
export const EVENT_DNF = 16;

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_OVER = 'over';

const CAR_RADIUS = 13;
const REVERSE_MAX = 90;

/** A car at a grid slot: `behind` pixels back from the start line, `lat` across the road. */
export function createCar(spec, track, behind, lat) {
  const frame = frameAtDistance(track, track.length - behind);
  return {
    key: spec.key,
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    body: spec.body,
    topSpeed: spec.topSpeed,
    accel: spec.accel,
    brake: spec.brake,
    grip: spec.grip,
    x: frame.x + frame.nx * lat,
    y: frame.y + frame.ny * lat,
    angle: frame.heading,
    vx: 0,
    vy: 0,
    seg: 0,
    s: track.length - behind,
    dist: Math.abs(lat),
    lap: 0,
    progress: track.length - behind,
    lapStartMs: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    finished: false,
    finishMs: 0,
    spin: 0,
    invulnerable: 0,
    offroadTime: 0,
    slip: 0,
  };
}

/** One fixed step of a car's physics under a control input. */
export function stepCar(car, ctrl, track, dt) {
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += 9 * dt;
    car.vx *= 1 - 2.2 * dt;
    car.vy *= 1 - 2.2 * dt;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    return;
  }
  const offroad = car.dist > ROAD_HALF;
  // Forward and lateral speed, split along the car's heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let fwd = car.vx * fx + car.vy * fy;
  let lat = car.vx * -fy + car.vy * fx;
  // Steering bites harder the faster the car goes, then fades at the top end.
  const authority = Math.max(-1, Math.min(1, fwd / 60)) / (1 + Math.max(0, fwd) / 260);
  car.angle += ctrl.steer * 2.9 * authority * dt * (fwd >= 0 ? 1 : -1);
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  fwd = car.vx * nx + car.vy * ny;
  lat = car.vx * -ny + car.vy * nx;
  // Engine, brake and drag.
  const top = offroad ? Math.min(car.topSpeed, 130) : car.topSpeed;
  if (ctrl.throttle) fwd += car.accel * (offroad ? 0.5 : 1) * ctrl.throttle * dt;
  if (ctrl.brake) {
    fwd -= car.brake * ctrl.brake * dt;
    if (fwd < -REVERSE_MAX) fwd = -REVERSE_MAX;
  }
  fwd -= fwd * 0.22 * dt;
  if (fwd > top) fwd = top;
  // Lateral grip: the tyres kill sideways slide, unless the handbrake is pulled.
  const gripRate = ctrl.handbrake ? 2.0 : 9.0 * car.grip;
  lat *= Math.exp(-gripRate * dt);
  car.slip = Math.abs(lat) + (ctrl.handbrake && Math.abs(fwd) > 120 ? 90 : 0);
  car.vx = nx * fwd + -ny * lat;
  car.vy = ny * fwd + nx * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  // Where the car is on the track now.
  const near = nearestOnTrack(track, car.x, car.y, car.seg);
  car.seg = near.index;
  car.dist = near.dist;
  car.s = near.s;
  car.progress = car.lap * track.length + car.s;
}

/** Push two overlapping cars apart and trade a little of their speed. Returns true on a hard hit. */
function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const rel = Math.abs((b.vx - a.vx) * ux + (b.vy - a.vy) * uy);
  const damp = 0.35;
  const aVx = a.vx;
  const aVy = a.vy;
  a.vx = a.vx * (1 - damp) + b.vx * damp;
  a.vy = a.vy * (1 - damp) + b.vy * damp;
  b.vx = b.vx * (1 - damp) + aVx * damp;
  b.vy = b.vy * (1 - damp) + aVy * damp;
  return rel > 160;
}

function formatTime(ms) {
  if (!ms) return '--:--.--';
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/** A fresh race: the player last on the grid, three rivals ahead, 3 laps, 3 credits. */
export function createRace(random) {
  const track = buildTrack();
  const player = createCar({ key: 'player', ...CARS.player }, track, 160, -11);
  const rivals = RIVAL_KEYS.map((key, i) => {
    const spec = CARS[key];
    return createCar({ key, ...spec }, track, 40 + i * 40, i % 2 === 0 ? 11 : -11);
  });
  const drivers = {};
  for (const rival of rivals) {
    const skill = rival.key === 'vex' ? 0.86 : rival.key === 'mira' ? 0.9 : 0.82;
    drivers[rival.key] = createDriver(rival, skill, 1);
  }
  const race = {
    track,
    random,
    player,
    rivals,
    drivers,
    phase: PHASE_TITLE,
    countdownMs: 0,
    timeMs: 0,
    score: 0,
    credits: CREDITS,
    position: 4,
    bestLapMs: 0,
    totalMs: 0,
    lap: 1,
    posAccum: 0,
    overReason: '',
    skidMarks: [],
    particles: [],
    events: EVENT_NONE,
    autopilot: false,
    playerDriver: createDriver(CARS.player, 0.95, 1.12),
  };
  return race;
}

/** Back on the grid, same seed, everything reset. */
export function resetRace(race) {
  const fresh = createRace(race.random);
  for (const key of Object.keys(fresh)) race[key] = fresh[key];
  race.phase = PHASE_TITLE;
}

/** Rank the cars by progress (laps count), best first. */
function rankCars(race) {
  return [race.player, ...race.rivals].slice().sort((a, b) => b.progress - a.progress);
}

function addSkid(race, car) {
  const marks = race.skidMarks;
  const rearX = car.x - Math.cos(car.angle) * 10;
  const rearY = car.y - Math.sin(car.angle) * 10;
  const px = -Math.sin(car.angle);
  const py = Math.cos(car.angle);
  marks.push({ x1: rearX - px * 6, y1: rearY - py * 6, x2: rearX + px * 6, y2: rearY + py * 6, a: 0.5 });
  if (marks.length > 420) marks.splice(0, marks.length - 420);
}

function addParticles(race, car, kind) {
  for (let i = 0; i < 3; i += 1) {
    race.particles.push({
      x: car.x + (race.random() - 0.5) * 16,
      y: car.y + (race.random() - 0.5) * 16,
      vx: (race.random() - 0.5) * 120,
      vy: (race.random() - 0.5) * 120,
      life: 0.4 + race.random() * 0.4,
      max: 0.8,
      kind,
    });
  }
  if (race.particles.length > 240) race.particles.splice(0, race.particles.length - 240);
}

function stepParticles(race, dt) {
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2 * dt;
    p.vy *= 1 - 2 * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const m of race.skidMarks) m.a -= dt * 0.05;
  race.skidMarks = race.skidMarks.filter((m) => m.a > 0.05);
}

/** A lap line crossed (or un-crossed, if the car went backwards over it). */
function checkLap(race, car, prevS, events) {
  const L = race.track.length;
  if (prevS > L - 150 && car.s < 150) {
    const firstCrossing = car.lap === 0;
    car.lap += 1;
    car.progress = car.lap * L + car.s;
    if (car.finished) return events;
    const lapMs = race.timeMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    car.lapStartMs = race.timeMs;
    if (car === race.player) {
      // The first crossing only ends the run from the grid to the line: it counts as a
      // lap and its points, but it is not a timed lap, so it never sets a best lap.
      race.score += SCORE.lap;
      if (!firstCrossing) {
        race.score += Math.max(0, Math.round((SCORE.lapTimeBonusMs - lapMs) / SCORE.lapTimeBonusDiv));
        if (!race.bestLapMs || lapMs < race.bestLapMs) {
          race.bestLapMs = lapMs;
          race.score += SCORE.bestLap;
          events |= EVENT_BEST_LAP;
        }
      }
      events |= EVENT_LAP;
      if (car.lap >= LAPS) {
        car.finished = true;
        car.finishMs = race.timeMs;
        events |= EVENT_FINISH;
      }
    } else if (car.lap >= LAPS) {
      car.finished = true;
      car.finishMs = race.timeMs;
    }
  } else if (prevS < 150 && car.s > L - 150) {
    car.lap = Math.max(0, car.lap - 1);
    car.progress = car.lap * L + car.s;
  }
  return events;
}

/** Lose a credit: the car spins, briefly untouchable, and the race may end there. */
function loseCredit(race, car, events) {
  if (car.invulnerable > 0) return events;
  race.credits -= 1;
  car.spin = 0.9;
  car.invulnerable = 2;
  car.offroadTime = 0;
  events |= EVENT_CREDIT;
  addParticles(race, car, 'spark');
  if (race.credits <= 0) {
    race.phase = PHASE_OVER;
    race.overReason = 'OUT OF CREDITS';
    race.totalMs = race.timeMs;
    events |= EVENT_DNF;
  }
  return events;
}

/**
 * One fixed step of the race. `playerCtrl` is the player's control (or null while the
 * race is not running); the rivals always drive themselves. Returns the events of the step.
 */
export function stepRace(race, playerCtrl, dt) {
  let events = EVENT_NONE;
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownMs -= dt * 1000;
    if (race.countdownMs <= 0) {
      race.phase = PHASE_RACE;
      race.timeMs = 0;
      for (const car of [race.player, ...race.rivals]) car.lapStartMs = 0;
    }
    return events;
  }
  if (race.phase !== PHASE_RACE) return events;

  race.timeMs += dt * 1000;
  const cars = [race.player, ...race.rivals];
  const prevS = new Map(cars.map((c) => [c, c.s]));

  // The player: keyboard/mouse, or the autopilot driver in demo mode.
  const ctrl = race.autopilot
    ? race.playerDriver.drive(race.player, race.track, race, dt, race.random)
    : playerCtrl;
  stepCar(race.player, ctrl, race.track, dt);
  for (const rival of race.rivals) {
    const driver = race.drivers[rival.key];
    stepCar(rival, driver.drive(rival, race.track, race, dt, race.random), race.track, dt);
  }

  // Car-to-car contact.
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      if (collide(cars[i], cars[j])) {
        addParticles(race, cars[i], 'spark');
        if (cars[i] === race.player) events = loseCredit(race, race.player, events);
        else if (cars[j] === race.player) events = loseCredit(race, race.player, events);
      }
    }
  }

  // Off-road scraping: slow, sparking, and costly at speed.
  const player = race.player;
  if (player.invulnerable > 0) player.invulnerable -= dt;
  if (player.dist > ROAD_HALF) {
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > 190) {
      player.offroadTime += dt;
      addParticles(race, player, 'dust');
      if (player.offroadTime > 0.7) events = loseCredit(race, player, events);
    } else {
      player.offroadTime = Math.max(0, player.offroadTime - dt);
    }
  } else {
    player.offroadTime = 0;
  }

  // Skid marks where the tyres are sliding.
  for (const car of cars) {
    if (car.slip > 60 && Math.hypot(car.vx, car.vy) > 100) addSkid(race, car);
  }
  stepParticles(race, dt);

  // Laps, then position and the per-second position points.
  for (const car of cars) events = checkLap(race, car, prevS.get(car), events);
  const ranked = rankCars(race);
  race.position = ranked.indexOf(player) + 1;
  race.lap = Math.min(LAPS, player.lap + 1);
  race.posAccum += dt;
  if (race.posAccum >= 1) {
    race.posAccum -= 1;
    race.score += SCORE.perSecond[race.position - 1];
  }

  if (events & EVENT_FINISH) {
    race.phase = PHASE_OVER;
    race.overReason = 'RACE OVER';
    race.totalMs = race.timeMs;
    race.score += SCORE.finish[race.position - 1];
    race.score += Math.max(0, Math.round((SCORE.finishTimeBonusMs - race.totalMs) / SCORE.finishTimeBonusDiv));
  }
  if (race.phase === PHASE_OVER) {
    // The cars stop where they finished, so the game-over frame is still.
    for (const car of cars) {
      car.vx = 0;
      car.vy = 0;
    }
  }
  return events;
}

/** Start the 3-2-1-GO countdown from the title screen. */
export function startCountdown(race) {
  race.phase = PHASE_COUNTDOWN;
  race.countdownMs = 3200;
}

export { formatTime };
