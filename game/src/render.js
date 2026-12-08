// render.js — everything the eye sees: pitch, crowd, players, ball,
// scoreboard, banners and screens. No game logic lives here; it only
// draws the state game.js hands it.

import {
  CANVAS_W,
  CANVAS_H,
  PITCH,
  GOAL_W,
  GOAL_DEPTH,
  TEAMS,
  BALL_R,
  PLAYER_R,
} from './config.js';

// Crowd dots in the stands, placed once with a seeded random so the
// stands look the same every load.
export function makeCrowd(random) {
  const dots = [];
  const palette = ['#f4d35e', '#ee964b', '#faf0ca', '#8ecae6', '#ff8fa3', '#b5e48c', '#ffffff'];
  const bands = [
    { x0: 8, y0: 8, x1: CANVAS_W - 8, y1: PITCH.y - 14 }, // top stand
    { x0: 8, y0: PITCH.y + PITCH.h + 14, x1: CANVAS_W - 8, y1: CANVAS_H - 8 }, // bottom stand
    { x0: 8, y0: PITCH.y - 8, x1: PITCH.x - 14, y1: PITCH.y + PITCH.h + 8 }, // left stand
    { x0: PITCH.x + PITCH.w + 14, y0: PITCH.y - 8, x1: CANVAS_W - 8, y1: PITCH.y + PITCH.h + 8 }, // right stand
  ];
  for (const b of bands) {
    for (let x = b.x0 + 4; x < b.x1; x += 11) {
      for (let y = b.y0 + 5; y < b.y1; y += 11) {
        if (random() < 0.72) {
          dots.push({
            x: x + random() * 5,
            y: y + random() * 5,
            c: palette[Math.floor(random() * palette.length)],
            ph: random() * Math.PI * 2,
          });
        }
      }
    }
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time) {
  // Stands background.
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Mowing stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3a9e4f' : '#328c45';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
  }

  // Touchlines and halfway line.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Penalty and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 118), PITCH.y + 78, 118, PITCH.h - 156);
    ctx.strokeRect(Math.min(x0, x0 + dir * 48), PITCH.y + 148, 48, PITCH.h - 296);
    // Penalty spot and arc.
    const sx = x0 + dir * 82;
    ctx.beginPath();
    ctx.arc(sx, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, PITCH.y + PITCH.h / 2, 52, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    const gw = GOAL_DEPTH;
    // Net: pale mesh inside a white frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - GOAL_W / 2, gw, GOAL_W);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL_W / 2 + (i * GOAL_W) / 6);
      ctx.lineTo(gx + gw, cy - GOAL_W / 2 + (i * GOAL_W) / 6);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * gw) / 3, cy - GOAL_W / 2);
      ctx.lineTo(gx + (i * gw) / 3, cy + GOAL_W / 2);
      ctx.stroke();
    }
    // Frame posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, cy - GOAL_W / 2, gw, GOAL_W);
  }
}

export function drawCrowd(ctx, crowd, excited, time) {
  for (const d of crowd) {
    const jump = excited ? Math.abs(Math.sin(time * 9 + d.ph)) * 5 : Math.sin(time * 1.5 + d.ph) * 0.8;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + PLAYER_R - 2, PLAYER_R - 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring under the player you control.
  if (controlled) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = team.kit;
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Direction tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER_R - 2), p.y + p.faceY * (PLAYER_R - 2));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Stamina bar under the controlled player.
  if (controlled) {
    const w = 34;
    const x = p.x - w / 2;
    const y = p.y + PLAYER_R + 7;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 1, y - 1, w + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#80ed99' : '#ffb703';
    roundRect(ctx, x, y, (w * p.stamina) / 100, 5, 2);
    ctx.fill();
  }
}

export function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball lifts off it when it rises.
  const lift = ball.z * 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3, BALL_R, BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  const r = BALL_R + ball.z * 0.012;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagon patches, rotating with the ball's spin so it reads at speed.
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawScoreboard(ctx, game) {
  const w = 250;
  const h = 40;
  const x = (CANVAS_W - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(10,20,35,0.88)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillStyle = TEAMS.red.kit;
  ctx.fillText('RED', x + 34, y + h / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(`${game.score.red} - ${game.score.blue}`, x + w / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAMS.blue.kit;
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('BLU', x + w - 34, y + h / 2 + 1);

  // Clock sits under the score, on its own dark pill so it stays legible
  // where it crosses the touchline.
  const t = Math.max(0, Math.ceil(game.clock));
  const mm = Math.floor(t / 60);
  const ss = String(t % 60).padStart(2, '0');
  const label = `${mm}:${ss}`;
  ctx.font = 'bold 13px Arial, sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(10,20,35,0.88)';
  roundRect(ctx, x + w / 2 - tw / 2 - 8, y + h + 2, tw + 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h + 13);
}

export function drawBanner(ctx, text, sub, color) {
  ctx.fillStyle = 'rgba(10,20,35,0.72)';
  ctx.fillRect(0, CANVAS_H / 2 - 64, CANVAS_W, 108);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.fillText(text, CANVAS_W / 2, CANVAS_H / 2 - 14);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText(sub, CANVAS_W / 2, CANVAS_H / 2 + 32);
  }
}

function drawButton(ctx, label, x, y, w, h, hover) {
  ctx.fillStyle = hover ? '#ffd60a' : '#f4d35e';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#7a5b00';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#1d3557';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  return { x, y, w, h };
}

export function drawMenu(ctx, mouse, time) {
  ctx.fillStyle = 'rgba(10,25,45,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('KICKOFF KINGS', CANVAS_W / 2, 150);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('5-a-side soccer — first to the final whistle wins', CANVAS_W / 2, 190);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('Move: WASD / Arrows      Shoot: hold SPACE (or click)      Pass: X or right-click', CANVAS_W / 2, 240);
  ctx.fillText('Sprint: SHIFT (drains stamina)      You control the red player with the yellow ring', CANVAS_W / 2, 266);
  ctx.fillText('2-minute match — RED attacks right, BLU attacks left', CANVAS_W / 2, 292);
  const btn = { x: CANVAS_W / 2 - 110, y: 340, w: 220, h: 56 };
  const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
  drawButton(ctx, '▶  KICK OFF', btn.x, btn.y, btn.w, btn.h, hover || Math.sin(time * 3) > 0);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('An original game built for the make.fun soccer bounty', CANVAS_W / 2, 440);
  return btn;
}

export function drawFullTime(ctx, game, mouse) {
  ctx.fillStyle = 'rgba(10,25,45,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 140);
  const winner =
    game.score.red > game.score.blue ? 'RED WINS!' : game.score.blue > game.score.red ? 'BLU WINS!' : 'IT’S A DRAW!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(winner, CANVAS_W / 2, 196);
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(`${game.score.red}  –  ${game.score.blue}`, CANVAS_W / 2, 258);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText(`Shots: RED ${game.stats.shots.red}  •  BLU ${game.stats.shots.blue}      Passes: RED ${game.stats.passes.red}  •  BLU ${game.stats.passes.blue}`, CANVAS_W / 2, 312);
  const btn = { x: CANVAS_W / 2 - 110, y: 360, w: 220, h: 56 };
  const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
  drawButton(ctx, '↻  PLAY AGAIN', btn.x, btn.y, btn.w, btn.h, hover);
  return btn;
}

export function drawChargeBar(ctx, game) {
  if (!game.charging) return;
  const w = 130;
  const h = 12;
  const x = game.controlled.x - w / 2;
  const y = game.controlled.y - PLAYER_R - 22;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 5);
  ctx.fill();
  const frac = game.charge;
  ctx.fillStyle = frac > 0.75 ? '#e63946' : frac > 0.4 ? '#ffb703' : '#80ed99';
  roundRect(ctx, x, y, w * frac, h, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', x + w / 2, y - 8);
}

// Confetti pieces that burst when a goal is scored.
export function makeConfetti(random, x, y, team) {
  const colors = team === 'red' ? ['#e63946', '#ffd60a', '#ffffff'] : ['#2a6fd6', '#ffd60a', '#ffffff'];
  const pieces = [];
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2;
    const sp = 120 + random() * 260;
    pieces.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 120,
      c: colors[i % colors.length],
      s: 4 + random() * 4,
      rot: random() * Math.PI,
      vr: (random() - 0.5) * 12,
      life: 1,
    });
  }
  return pieces;
}

export function drawConfetti(ctx, pieces, dt) {
  for (const p of pieces) {
    p.vy += 520 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt * 0.7;
    if (p.life <= 0) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export { drawPlayer, roundRect };
