// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, countdown, play, paused and over.
//
// ?seed=N fixes the rivals' behaviour and the decorative randomness. ?shot=start|play|
// battle|end (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRace, EVENT_CREDIT, EVENT_FINISH, EVENT_LAP, PHASE_COUNTDOWN, PHASE_OVER, PHASE_RACE, PHASE_TITLE, resetRace, startCountdown, stepRace } from './physics.js';
import { ACTION_AUTOPILOT, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  window.__race = {
    screen: scene.screen,
    phase: race.phase,
    score: race.score,
    lap: race.lap,
    lapsDone: race.player.lap,
    speedKmh: 0,
    credits: race.credits,
    position: race.position,
    bestLapMs: race.bestLapMs,
    totalMs: race.totalMs,
    over: race.phase === PHASE_OVER,
    overReason: race.overReason,
    autopilot: race.autopilot,
    playerS: Math.round(race.player.s),
    playerProgress: Math.round(race.player.progress),
    rivals: race.rivals.map((r) => ({ name: r.name, lap: r.lap, progress: Math.round(r.progress), s: Math.round(r.s) })),
  };
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, scene.best, 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastBeep = 4;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each lap.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetRace(race);
    startCountdown(race);
    screen = SCREEN_COUNTDOWN;
    lastBeep = 4;
    audio.unlock();
    announce('Cliffside Rush. Three, two, one, go.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    if (race.score > best) {
      best = race.score;
      saveBest(best);
    }
    audio.fanfare();
    announce(`Race over. Final score ${race.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_AUTOPILOT && screen === SCREEN_PLAY) {
      race.autopilot = !race.autopilot;
      announce(race.autopilot ? 'Autopilot on.' : 'Autopilot off.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_COUNTDOWN) {
      const events = stepRace(race, null, STEP);
      const left = Math.ceil(race.countdownMs / 1000);
      if (left !== lastBeep && left > 0) {
        lastBeep = left;
        audio.beep(false);
      } else if (race.phase === PHASE_RACE && lastBeep !== 0) {
        lastBeep = 0;
        audio.beep(true);
      }
      if (race.phase === PHASE_RACE) screen = SCREEN_PLAY;
      return events;
    }
    const ctrl = {
      steer: input.steer(race.player.x),
      throttle: input.throttle(),
      brake: input.brake(),
      handbrake: input.handbrake(),
    };
    const events = stepRace(race, ctrl, STEP);
    if (events & EVENT_LAP) {
      audio.lap();
      announce(`Lap ${race.lap} of 3. Score ${race.score}.`);
    }
    if (events & EVENT_CREDIT) audio.crash();
    if (events & EVENT_FINISH || race.phase === PHASE_OVER) endRace();
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const speed = Math.hypot(race.player.vx, race.player.vy);
    audio.drive(speed, race.player.slip, screen === SCREEN_PLAY);
    renderer.draw(race, screen, best, now / 1000);
    // The play-test handle: the live state, refreshed every frame.
    window.__race = {
      screen,
      phase: race.phase,
      score: race.score,
      lap: race.lap,
      lapsDone: race.player.lap,
      speedKmh: Math.round(speed * 0.9),
      credits: race.credits,
      position: race.position,
      bestLapMs: race.bestLapMs,
      totalMs: race.totalMs,
      over: race.phase === PHASE_OVER,
      overReason: race.overReason,
      autopilot: race.autopilot,
      playerS: Math.round(race.player.s),
      playerProgress: Math.round(race.player.progress),
      rivals: race.rivals.map((r) => ({ name: r.name, lap: r.lap, progress: Math.round(r.progress), s: Math.round(r.s) })),
    };
  }

  // Leaving the tab pauses a running game rather than letting the race run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Cliffside Rush. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
