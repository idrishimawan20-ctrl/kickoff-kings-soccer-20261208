// physics.js — ball and player movement, collisions, goals.
// Pure motion: no AI, no scoring decisions, no drawing.

import {
  PITCH,
  GOAL_W,
  GOAL_DEPTH,
  CROSSBAR_Z,
  BALL_R,
  BALL_FRICTION,
  BALL_BOUNCE,
  BALL_CONTROL_R,
  BALL_CONTROL_SPEED,
  DRIBBLE_OFFSET,
  GRAVITY_Z,
  PLAYER_R,
  PLAYER_ACCEL,
  PLAYER_SPEED,
  SPRINT_MULT,
  clamp,
} from './config.js';

export function makeBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, spin: 0 };
}

export function makePlayer(team, slot) {
  return {
    team,
    role: slot.role,
    num: slot.num,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    homeX: 0,
    homeY: 0,
    stamina: 100,
    sprinting: false,
    kickCooldown: 0,
    faceX: team === 'red' ? 1 : -1,
    faceY: 0,
  };
}

// Place the ball at the centre spot, still.
export function resetBall(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.spin = 0;
}

// Move a player toward a desired velocity with acceleration and drag.
export function movePlayer(p, tx, ty, dt, sprint) {
  const speed = PLAYER_SPEED * (sprint ? SPRINT_MULT : 1);
  p.vx += tx * PLAYER_ACCEL * dt;
  p.vy += ty * PLAYER_ACCEL * dt;
  const sp = Math.hypot(p.vx, p.vy);
  const max = speed;
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  // Drag so players stop promptly when input ends.
  const drag = Math.exp(-6 * dt);
  p.vx *= drag;
  p.vy *= drag;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (sp > 20) {
    p.faceX = p.vx / sp;
    p.faceY = p.vy / sp;
  }
  // Keep players on the pitch. They may step into the goal mouth's
  // depth, but never behind the goal line outside the mouth — otherwise
  // a dribbler can get pinned behind the goal with the ball.
  const mouthCy = PITCH.y + PITCH.h / 2;
  const inMouth = p.y > mouthCy - GOAL_W / 2 && p.y < mouthCy + GOAL_W / 2;
  const minX = inMouth ? PITCH.x - GOAL_DEPTH + PLAYER_R : PITCH.x + PLAYER_R;
  const maxX = inMouth ? PITCH.x + PITCH.w + GOAL_DEPTH - PLAYER_R : PITCH.x + PITCH.w - PLAYER_R;
  p.x = clamp(p.x, minX, maxX);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

// The goal mouth on each side: the vertical span of the pitch the ball
// may cross to score. Left goal is BLU's, right goal is RED's.
export function goalMouth(side) {
  const cy = PITCH.y + PITCH.h / 2;
  if (side === 'left') return { x: PITCH.x, y0: cy - GOAL_W / 2, y1: cy + GOAL_W / 2 };
  return { x: PITCH.x + PITCH.w, y0: cy - GOAL_W / 2, y1: cy + GOAL_W / 2 };
}

// Advance the ball one tick. Returns 'red' | 'blue' | null when a goal is
// scored (the team that scored), otherwise null.
export function moveBall(ball, dt) {
  if (ball.carrier) {
    // Dribbling: the ball rides just ahead of its carrier.
    const c = ball.carrier;
    ball.x = c.x + c.faceX * DRIBBLE_OFFSET;
    ball.y = c.y + c.faceY * DRIBBLE_OFFSET;
    ball.z = 0;
    ball.vx = c.vx;
    ball.vy = c.vy;
    ball.vz = 0;
    return null;
  }

  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  // Height: a shot rises, gravity pulls it back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY_Z * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  const left = goalMouth('left');
  const right = goalMouth('right');
  const inLeftMouth = ball.y > left.y0 && ball.y < left.y1;
  const inRightMouth = ball.y > right.y0 && ball.y < right.y1;

  // Goal line crossings (only while the ball is under the crossbar).
  if (ball.x - BALL_R <= PITCH.x && inLeftMouth && ball.z < CROSSBAR_Z) return 'blue';
  if (ball.x + BALL_R >= PITCH.x + PITCH.w && inRightMouth && ball.z < CROSSBAR_Z) return 'red';

  // Side walls and goal lines bounce, except through a goal mouth where
  // the ball flies into the net (and is caught there).
  if (ball.x - BALL_R < PITCH.x) {
    if (inLeftMouth && ball.z < CROSSBAR_Z) {
      ball.x = PITCH.x - GOAL_DEPTH + BALL_R;
      ball.vx = Math.abs(ball.vx) * BALL_BOUNCE * 0.4;
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * BALL_BOUNCE;
    }
  }
  if (ball.x + BALL_R > PITCH.x + PITCH.w) {
    if (inRightMouth && ball.z < CROSSBAR_Z) {
      ball.x = PITCH.x + PITCH.w + GOAL_DEPTH - BALL_R;
      ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE * 0.4;
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE;
    }
  }
  if (ball.y - BALL_R < PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * BALL_BOUNCE;
  }
  if (ball.y + BALL_R > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * BALL_BOUNCE;
  }

  // Goal posts: small circles at each mouth corner; the ball bounces off.
  for (const mouth of [left, right]) {
    for (const py of [mouth.y0, mouth.y1]) {
      const dx = ball.x - mouth.x;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + 3;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = mouth.x + nx * min;
        ball.y = py + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= BALL_BOUNCE;
          ball.vy *= BALL_BOUNCE;
        }
      }
    }
  }
  return null;
}

// Try to trap the free ball. Returns the player who now carries it, or null.
export function tryControl(ball, players) {
  if (ball.carrier || ball.z > 6) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_CONTROL_SPEED) return null;
  let best = null;
  let bestD = BALL_CONTROL_R;
  for (const p of players) {
    if (p.kickCooldown > 0) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) ball.carrier = best;
  return best;
}

// Kick the ball away from a player: pass or shot. Frees the carrier.
export function kickBall(ball, from, vx, vy, vz = 0) {
  ball.carrier = null;
  ball.x = from.x + from.faceX * (PLAYER_R + BALL_R + 2);
  ball.y = from.y + from.faceY * (PLAYER_R + BALL_R + 2);
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  from.kickCooldown = 0.35;
}

// A loose ball nudged by a running player (shoulder charge / interception).
export function nudgeBall(ball, p) {
  if (ball.carrier) return;
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (d < PLAYER_R + BALL_R + 2) {
    const nx = (ball.x - p.x) / (d || 1);
    const ny = (ball.y - p.y) / (d || 1);
    ball.vx += nx * 60;
    ball.vy += ny * 60;
  }
}
