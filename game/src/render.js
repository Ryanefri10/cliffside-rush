// Everything on screen: the coastal headland, the sea and its waves, the cliffs, the
// circuit with its kerbs and checkered start line, skid marks, particles, the four cars
// (each a different silhouette), the speed lines, and the HUD and screens — score at the
// top, credits and lap in a corner, position and best lap, speed, countdown lights and
// the game-over panel with the final score. The interface stays off the road.

import { FIELD, PALETTE, ROAD_HALF } from './config.js';
import { PHASE_COUNTDOWN, PHASE_OVER, PHASE_RACE, PHASE_TITLE, formatTime } from './physics.js';
import { frameAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const KERB_CURVE = 0.004;

/** A car's body, drawn pointing right (the caller rotates it to its heading). */
function drawCarShape(ctx, car) {
  const c = car.color;
  const d = car.dark;
  ctx.fillStyle = '#16181d';
  // Wheels.
  ctx.fillRect(-9, -11, 7, 5);
  ctx.fillRect(4, -11, 7, 5);
  ctx.fillRect(-9, 6, 7, 5);
  ctx.fillRect(4, 6, 7, 5);
  ctx.fillStyle = c;
  ctx.strokeStyle = d;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (car.body === 'longtail') {
    ctx.moveTo(15, 0);
    ctx.lineTo(9, -8);
    ctx.lineTo(-13, -8);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-16, 5);
    ctx.lineTo(-13, 8);
    ctx.lineTo(9, 8);
  } else if (car.body === 'hatch') {
    ctx.moveTo(12, 0);
    ctx.lineTo(8, -9);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-12, -5);
    ctx.lineTo(-12, 5);
    ctx.lineTo(-8, 9);
    ctx.lineTo(8, 9);
  } else if (car.body === 'compact') {
    ctx.moveTo(11, 0);
    ctx.lineTo(7, -8);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-6, 8);
    ctx.lineTo(7, 8);
  } else {
    // wedge
    ctx.moveTo(16, 0);
    ctx.lineTo(8, -8);
    ctx.lineTo(-10, -8);
    ctx.lineTo(-13, -4);
    ctx.lineTo(-13, 4);
    ctx.lineTo(-10, 8);
    ctx.lineTo(8, 8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit and nose stripe.
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  ctx.fillRect(-2, -5, 7, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(9, -1.5, 5, 3);
  // Rear wing for the longtail, roof stripe for the rest.
  if (car.body === 'longtail') {
    ctx.fillStyle = d;
    ctx.fillRect(-17, -10, 3, 20);
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(-8, -1.5, 8, 3);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function padScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;

  function fit() {
    const scale = Math.min(canvas.clientWidth / W, canvas.clientHeight / H);
    const dw = Math.floor(W * scale);
    const dh = Math.floor(H * scale);
    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw;
      canvas.height = dh;
    }
    ctx.setTransform(dw / W, 0, 0, dh / H, 0, 0);
  }

  function drawSea(time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PALETTE.sea);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Slow rolling waves, drawn as pale arcs along the shore.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      const y = 14 + row * 12 + Math.sin(time * 0.7 + row * 1.7) * 3;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 20) {
        const yy = y + Math.sin((x + time * 30 + row * 90) * 0.02) * 3;
        if (x === -20) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    for (let row = 0; row < 3; row += 1) {
      const y = H - 26 + row * 12 + Math.cos(time * 0.6 + row * 2.1) * 3;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 20) {
        const yy = y + Math.sin((x - time * 26 + row * 70) * 0.02) * 3;
        if (x === -20) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawLand() {
    // The headland: a sandy beach edge, then grass inside, holding the whole circuit.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.roundRect(78, 52, 1124, 396, 90);
    ctx.fill();
    ctx.fillStyle = PALETTE.grass;
    ctx.beginPath();
    ctx.roundRect(92, 66, 1096, 368, 78);
    ctx.fill();
    // Grass tufts and rocks, seeded by position so they never move.
    for (let i = 0; i < 46; i += 1) {
      const x = 110 + ((i * 197) % 1060);
      const y = 84 + ((i * 131) % 330);
      if (Math.abs(y - 240) < 150 && x > 120 && x < 1160) {
        // Keep the middle clear: the track runs through it.
        if ((x + y) % 3 === 0) continue;
      }
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassDark : '#7fae6b';
      ctx.beginPath();
      ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Cliff rocks along the sea edge.
    ctx.fillStyle = PALETTE.cliff;
    for (let i = 0; i < 9; i += 1) {
      const x = 100 + i * 130;
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x + 22, 44);
      ctx.lineTo(x + 44, 60);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.cliffDark;
    for (let i = 0; i < 7; i += 1) {
      const x = 130 + i * 160;
      ctx.beginPath();
      ctx.moveTo(x, 446);
      ctx.lineTo(x + 20, 462);
      ctx.lineTo(x + 40, 446);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTrack(race) {
    const track = race.track;
    const pts = track.pts;
    const count = track.count;
    // Road body: a filled ribbon along the centreline.
    ctx.beginPath();
    for (let i = 0; i <= count; i += 1) {
      const f = frameAt(track, i);
      const x = f.x + f.nx * ROAD_HALF;
      const y = f.y + f.ny * ROAD_HALF;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = count; i >= 0; i -= 1) {
      const f = frameAt(track, i);
      ctx.lineTo(f.x - f.nx * ROAD_HALF, f.y - f.ny * ROAD_HALF);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.asphalt;
    ctx.fill();
    // Centre dashes.
    ctx.strokeStyle = 'rgba(232, 232, 232, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    for (let i = 0; i <= count; i += 1) {
      const p = pts[i % count];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Edge lines.
    ctx.strokeStyle = 'rgba(232, 232, 232, 0.8)';
    ctx.lineWidth = 1.5;
    for (const side of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= count; i += 1) {
        const f = frameAt(track, i);
        const x = f.x + f.nx * ROAD_HALF * side * 0.92;
        const y = f.y + f.ny * ROAD_HALF * side * 0.92;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // Red/white kerbs where the road bends hard.
    for (let i = 0; i < count; i += 4) {
      if (Math.abs(track.curvature[i]) < KERB_CURVE) continue;
      const f = frameAt(track, i);
      const side = track.curvature[i] > 0 ? 1 : -1;
      ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
      const x = f.x + f.nx * ROAD_HALF * side;
      const y = f.y + f.ny * ROAD_HALF * side;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.heading);
      ctx.fillRect(-3, -5, 6, 10);
      ctx.restore();
    }
    // The checkered start/finish line at s = 0.
    const f0 = frameAt(track, 0);
    ctx.save();
    ctx.translate(f0.x, f0.y);
    ctx.rotate(f0.heading);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.fillRect(-4 + row * 4, -ROAD_HALF + col * (ROAD_HALF * 2 / 8), 4, ROAD_HALF * 2 / 8);
      }
    }
    ctx.restore();
  }

  function drawSkids(race) {
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const m of race.skidMarks) {
      ctx.globalAlpha = Math.min(0.55, m.a);
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(race) {
    for (const p of race.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255, 180, 60, ${a})`;
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(217, 192, 138, ${a * 0.7})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5 + (1 - a) * 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(200, 200, 200, ${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + (1 - a) * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCars(race) {
    const cars = [race.player, ...race.rivals];
    for (const car of cars) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);
      if (car.spin > 0) ctx.globalAlpha = 0.85;
      drawCarShape(ctx, car);
      ctx.restore();
      // Name tag above each rival, and the player's tag in gold.
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = car === race.player ? PALETTE.gold : 'rgba(244, 246, 248, 0.9)';
      ctx.fillText(car.name, car.x, car.y - 20);
    }
    // A soft ring under the player so it is easy to find in the pack.
    ctx.strokeStyle = 'rgba(255, 207, 63, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(race.player.x, race.player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawSpeedLines(race) {
    const speed = Math.hypot(race.player.vx, race.player.vy);
    if (speed < 220 || race.phase !== PHASE_RACE) return;
    const a = Math.min(0.28, (speed - 220) / 260);
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 2;
    const ang = Math.atan2(race.player.vy, race.player.vx);
    for (let i = 0; i < 6; i += 1) {
      const t = (i * 0.37 + speed * 0.002) % 1;
      const r = 90 + t * 320;
      const side = i % 2 === 0 ? 1 : -1;
      const px = race.player.x + Math.cos(ang + side * 0.9) * r;
      const py = race.player.y + Math.sin(ang + side * 0.9) * r;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(ang) * 18, py - Math.sin(ang) * 18);
      ctx.stroke();
    }
  }

  function drawClouds(time) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 271 + time * (6 + i * 2)) % 1400) - 60;
      const y = 30 + i * 88;
      ctx.beginPath();
      ctx.ellipse(x, y, 46, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 30, y + 4, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(race, best) {
    const player = race.player;
    const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * 0.9);
    // Top bar.
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    ctx.fillRect(0, 0, W, 52);
    // Credits, top-left, with the lap (round) under them.
    text(ctx, 'CREDITS', 14, 20, 12, PALETTE.muted, 'left', '700');
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < race.credits ? PALETTE.gold : 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(78 + i * 18, 16, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, `LAP ${race.lap}/3`, 14, 44, 15, PALETTE.text, 'left', '800');
    // Score, top-centre, with the best under it.
    text(ctx, `SCORE ${padScore(race.score)}`, W / 2, 24, 22, PALETTE.text, 'center', '800');
    text(ctx, `BEST ${padScore(best)}`, W / 2, 44, 12, PALETTE.muted, 'center', '700');
    // Position and best lap, top-right.
    const posWord = ['1st', '2nd', '3rd', '4th'][race.position - 1];
    text(ctx, `${posWord}  /  4`, W - 14, 24, 20, race.position === 1 ? PALETTE.gold : PALETTE.text, 'right', '800');
    text(ctx, `BEST LAP ${formatTime(race.bestLapMs)}`, W - 14, 44, 12, PALETTE.muted, 'right', '700');
    // Speed, bottom-right, off the road; lap time, bottom-left.
    text(ctx, `${speedKmh}`, W - 16, H - 14, 34, PALETTE.text, 'right', '800');
    text(ctx, 'km/h', W - 16, H - 44, 12, PALETTE.muted, 'right', '700');
    const lapTime = race.phase === PHASE_OVER ? player.lastLapMs : race.timeMs - player.lapStartMs;
    text(ctx, `LAP ${formatTime(lapTime)}`, 14, H - 14, 14, PALETTE.text, 'left', '700');
    text(ctx, 'P pause · M mute · T autopilot', 14, H - 34, 11, PALETTE.muted, 'left', '600');
    // Off-road warning.
    if (player.dist > ROAD_HALF && race.phase === PHASE_RACE) {
      text(ctx, 'OFF TRACK — SLOW DOWN', W / 2, 78, 16, '#ff9d5c', 'center', '800');
    }
  }

  function drawCountdown(race) {
    const t = race.countdownMs / 1000;
    const label = t > 2.2 ? '3' : t > 1.2 ? '2' : t > 0.2 ? '1' : 'GO!';
    // Starting lights.
    for (let i = 0; i < 3; i += 1) {
      const on = t <= 3.2 - i;
      ctx.fillStyle = on ? '#ff3b30' : 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.arc(W / 2 - 34 + i * 34, 96, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = label === 'GO!' ? '#7ee787' : PALETTE.text;
    ctx.fillText(label, W / 2, 250);
  }

  function drawTitle(race, best) {
    ctx.fillStyle = 'rgba(8, 14, 22, 0.62)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'CLIFFSIDE RUSH', W / 2, 150, 64, PALETTE.gold, 'center', '900');
    text(ctx, 'COASTAL CLIFF CIRCUIT  ·  3 LAPS  ·  4 CARS', W / 2, 182, 17, PALETTE.text, 'center', '700');
    text(ctx, 'Out-brake the pack through the hairpin. Keep it on the asphalt.', W / 2, 208, 15, PALETTE.muted, 'center', '600');
    panel(ctx, W / 2 - 250, 232, 500, 96);
    text(ctx, '↑ / W  accelerate      ↓ / S  brake & reverse', W / 2, 262, 15, PALETTE.text, 'center', '600');
    text(ctx, '← → / A D  steer      SPACE  handbrake drift', W / 2, 288, 15, PALETTE.text, 'center', '600');
    text(ctx, 'Mouse: steer toward the pointer, hold to accelerate', W / 2, 314, 15, PALETTE.text, 'center', '600');
    text(ctx, 'PRESS ENTER OR CLICK TO START', W / 2, 372, 22, PALETTE.text, 'center', '800');
    if (best > 0) text(ctx, `BEST SCORE ${padScore(best)}`, W / 2, 402, 15, PALETTE.gold, 'center', '700');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 14, 22, 0.6)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, 220, 52, PALETTE.text, 'center', '900');
    text(ctx, 'P to resume  ·  M to mute', W / 2, 258, 17, PALETTE.muted, 'center', '600');
  }

  function drawOver(race, best) {
    ctx.fillStyle = 'rgba(8, 14, 22, 0.66)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 280, 66, 560, 348);
    const posWord = ['1st', '2nd', '3rd', '4th'][race.position - 1];
    text(ctx, race.overReason || 'RACE OVER', W / 2, 116, 30, PALETTE.gold, 'center', '900');
    text(ctx, `FINAL SCORE  ${padScore(race.score)}`, W / 2, 168, 30, PALETTE.text, 'center', '800');
    text(ctx, `POSITION  ${posWord} of 4`, W / 2, 210, 17, PALETTE.text, 'center', '700');
    text(ctx, `TOTAL TIME  ${formatTime(race.totalMs)}`, W / 2, 238, 17, PALETTE.text, 'center', '700');
    text(ctx, `BEST LAP  ${formatTime(race.bestLapMs)}`, W / 2, 266, 17, PALETTE.text, 'center', '700');
    text(ctx, `LAPS  ${Math.min(3, race.player.lap)}/3`, W / 2, 294, 17, PALETTE.text, 'center', '700');
    text(ctx, `BEST  ${padScore(best)}`, W / 2, 322, 17, PALETTE.muted, 'center', '700');
    text(ctx, 'PRESS ENTER TO RACE AGAIN', W / 2, 376, 18, PALETTE.text, 'center', '800');
  }

  return {
    draw(race, screen, best, time) {
      fit();
      drawSea(time);
      drawLand();
      drawTrack(race);
      drawSkids(race);
      drawParticles(race);
      drawCars(race);
      drawSpeedLines(race);
      drawClouds(time);
      if (screen === SCREEN_TITLE) {
        drawHud(race, best);
        drawTitle(race, best);
      } else if (screen === SCREEN_COUNTDOWN) {
        drawHud(race, best);
        drawCountdown(race);
      } else if (screen === SCREEN_PLAY) {
        drawHud(race, best);
      } else if (screen === SCREEN_PAUSED) {
        drawHud(race, best);
        drawPaused();
      } else if (screen === SCREEN_OVER) {
        drawHud(race, best);
        drawOver(race, best);
      }
    },
  };
}
