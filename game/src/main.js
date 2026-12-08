// main.js — wiring and the game loop. One job: start the match, step it
// on a fixed tick, and draw every frame.

import { CANVAS_W, CANVAS_H } from './config.js';
import { Input } from './input.js';
import { Game } from './game.js';
import {
  drawPitch,
  drawGoals,
  drawCrowd,
  drawPlayer,
  drawBall,
  drawScoreboard,
  drawBanner,
  drawMenu,
  drawFullTime,
  drawChargeBar,
  drawConfetti,
  roundRect,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const game = new Game();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261208);

// Screenshot scenes: stage a deterministic match state, then run the
// simulation a short fixed burst so the frame looks alive (players in
// motion, ball travelling), and freeze it for the screenshot.
let frozen = false;
if (shot) {
  game.applyShot(shot, seed);
  if (shot === 'play') {
    // 45 fixed ticks of real play: the red midfielder dribbles forward
    // while the blue defence closes in. Same input shape as Input.
    const scripted = {
      moveVector: () => ({ x: 0.9, y: -0.2 }),
      down: () => false,
      consumePress: () => false,
      consumeMouse: () => false,
      mouse: { left: false, x: 0, y: 0 },
    };
    for (let i = 0; i < 45; i++) game.update(scripted, 1 / 60);
  }
  frozen = true;
}

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
let menuButton = null;
let againButton = null;

function hitButton(btn, m) {
  return !!btn && m.x >= btn.x && m.x <= btn.x + btn.w && m.y >= btn.y && m.y <= btn.y + btn.h;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!frozen) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (game.state === 'menu') {
        const keyStart = input.consumePress('enter', ' ');
        if ((hitButton(menuButton, input.mouse) && input.consumeMouse('left')) || keyStart) {
          game.sounds.unlock();
          game.sounds.click();
          game.startMatch();
        }
      } else if (game.state === 'fulltime') {
        const keyRestart = input.consumePress('r', 'enter', ' ');
        if ((hitButton(againButton, input.mouse) && input.consumeMouse('left')) || keyRestart) {
          game.sounds.click();
          game.startMatch();
        }
      } else {
        game.update(input, STEP);
      }
      input.endFrame();
    }
  }

  // ---- draw ----
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawPitch(ctx, game.time);
  drawCrowd(ctx, game.crowd, game.excited, game.time);
  drawGoals(ctx);
  for (const p of game.players) drawPlayer(ctx, p, p === game.controlled && game.state === 'playing', game.time);
  drawBall(ctx, game.ball);
  drawConfetti(ctx, game.confetti, frozen ? 0 : dt);
  if (game.state !== 'menu') drawScoreboard(ctx, game);
  drawChargeBar(ctx, game);

  if (game.state === 'menu') {
    menuButton = drawMenu(ctx, input.mouse, game.time);
  } else if (game.state === 'goal') {
    const scorer = game.goalScorer === 'red' ? 'RED' : 'BLU';
    drawBanner(ctx, 'GOAL!', `${scorer} scores — ${game.score.red} : ${game.score.blue}`, '#ffd60a');
  } else if (game.state === 'fulltime') {
    againButton = drawFullTime(ctx, game, input.mouse);
  }

  // Small controls reminder along the bottom edge while playing, on a
  // dark pill so it reads over the crowd.
  if (game.state === 'playing') {
    const hint = 'WASD move  •  SPACE hold & release to shoot  •  X pass  •  SHIFT sprint';
    ctx.font = '12px Arial, sans-serif';
    const hw = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(10,20,35,0.7)';
    roundRect(ctx, CANVAS_W / 2 - hw / 2 - 10, CANVAS_H - 22, hw + 20, 18, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(hint, CANVAS_W / 2, CANVAS_H - 8);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
