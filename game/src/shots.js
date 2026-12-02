// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, the player's car steered
// by the same autopilot driver the rivals use, so the frame is what a real race looks
// like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { PHASE_OVER, PHASE_RACE, resetRace, startCountdown, stepRace } from './physics.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 10;
const BATTLE_SECONDS = 20;
const END_LIMIT_STEPS = 60000;

/** Run the race forward with the autopilot driving the player's car. */
function runAutopilot(race, seconds) {
  race.phase = PHASE_RACE;
  race.autopilot = true;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepRace(race, null, STEP);
    if (race.phase === PHASE_OVER) break;
  }
}

/**
 * Set `race` to the named scene (start, play, battle or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, race) {
  resetRace(race);
  if (name === 'play') {
    runAutopilot(race, PLAY_SECONDS);
    return { screen: race.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: race.score };
  }
  if (name === 'battle') {
    runAutopilot(race, BATTLE_SECONDS);
    return { screen: race.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: race.score };
  }
  if (name === 'end') {
    race.autopilot = true;
    race.phase = PHASE_RACE;
    for (let i = 0; i < END_LIMIT_STEPS; i += 1) {
      stepRace(race, null, STEP);
      if (race.phase === PHASE_OVER) break;
    }
    return { screen: SCREEN_OVER, best: race.score };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    // The title scene idles: the cars sit on the grid while the sea moves behind them.
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

export { startCountdown };
