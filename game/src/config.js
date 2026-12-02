// Every tuning number, colour and car in one place. The playfield is a fixed 1280x480
// logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. The circuit is a coastal cliff loop: a fast bottom straight, a right-hand
// kink, a top-right sweeper, a chicane, a long top straight and a tight left hairpin.

export const FIELD = { width: 1280, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A race is 3 laps, 4 cars (the player + 3 rivals). */
export const LAPS = 3;
export const CREDITS = 3;

/** Half the road's width, in pixels. A car's centre further than this from the centreline is off the asphalt. */
export const ROAD_HALF = 23;

/** Centreline control points, in driving order, starting on the start/finish straight. */
export const TRACK_POINTS = [
  [300, 398], [560, 402], [820, 390], [1010, 358], [1110, 308], [1152, 232],
  [1118, 152], [1002, 112], [906, 130], [836, 100], [700, 94], [520, 96],
  [372, 102], [252, 128], [172, 184], [134, 260], [140, 334], [192, 376],
];

/** How many samples each spline segment is cut into when the track is built. */
export const TRACK_SAMPLES_PER_SEGMENT = 24;

/** The four cars. The player drives COMET; the rivals each play differently. */
export const CARS = {
  player: { name: 'COMET', color: '#ffcf3f', dark: '#8a6d00', topSpeed: 285, accel: 250, brake: 430, grip: 1.0, body: 'wedge' },
  vex: { name: 'VEX', color: '#e5484d', dark: '#7c1d20', topSpeed: 296, accel: 225, brake: 400, grip: 0.92, body: 'longtail' },
  mira: { name: 'MIRA', color: '#2ec4b6', dark: '#0f5f58', topSpeed: 280, accel: 245, brake: 420, grip: 1.0, body: 'hatch' },
  juno: { name: 'JUNO', color: '#9b5de5', dark: '#4a2a7d', topSpeed: 270, accel: 275, brake: 440, grip: 1.05, body: 'compact' },
};

/** Rivals, in grid order behind the player (the player starts last and fights through). */
export const RIVAL_KEYS = ['vex', 'mira', 'juno'];

/** Points for a finished lap, and the fastest-lap bonus. */
export const SCORE = {
  lap: 1000,
  lapTimeBonusMs: 15000,
  lapTimeBonusDiv: 20,
  bestLap: 500,
  perSecond: [6, 3, 1, 0],
  finish: [2000, 1200, 800, 400],
  finishTimeBonusMs: 60000,
  finishTimeBonusDiv: 50,
};

export const PALETTE = {
  seaDeep: '#0d4d6e',
  sea: '#14688f',
  seaLight: '#1b7fae',
  sand: '#d9c08a',
  grass: '#6f9e5f',
  grassDark: '#5d8a4f',
  cliff: '#8a6f52',
  cliffDark: '#6b543d',
  asphalt: '#3a3f47',
  asphaltLight: '#464c56',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2ede2',
  lineWhite: '#e8e8e8',
  panel: 'rgba(12, 18, 28, 0.82)',
  text: '#f4f6f8',
  muted: '#9aa7b5',
  gold: '#ffcf3f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'cliffside-rush.best';
