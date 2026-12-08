// ai.js — every brain that is not the human player.
// Teammates support the carrier, opponents press, pass and shoot, and
// goalkeepers guard the line. Decisions run on a short tick so the game
// stays cheap; a seeded random keeps screenshot scenes deterministic.

import { PITCH, FORMATION, PLAYER_R, BALL_R, PASS_SPEED, SHOT_BASE_SPEED, SHOT_RISE, dist, clamp } from './config.js';
import { kickBall } from './physics.js';

export class AI {
  constructor(random) {
    this.random = random;
    this.timer = 0;
    // Per-player decisions, recomputed every DECIDE seconds.
    this.orders = new Map();
  }

  // Where a player stands when the team does not have the ball, shifted
  // toward the ball so the shape stays compact.
  homePosition(p, ball) {
    const slot = FORMATION.find((s) => s.num === p.num);
    const dir = p.team === 'red' ? 1 : -1;
    const fx = PITCH.x + (dir === 1 ? slot.x : 1 - slot.x) * PITCH.w;
    const fy = PITCH.y + slot.y * PITCH.h;
    const pull = p.role === 'GK' ? 0.12 : 0.3;
    const bx = PITCH.x + PITCH.w / 2 + (ball.x - (PITCH.x + PITCH.w / 2)) * pull;
    const by = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * pull;
    // Goalkeepers stay near their line, tracking the ball's height.
    if (p.role === 'GK') {
      const gx = dir === 1 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
      const gy = clamp(by, PITCH.y + 70, PITCH.y + PITCH.h - 70);
      return { x: gx, y: gy };
    }
    return { x: fx * (1 - pull) + bx * pull, y: fy * (1 - pull) + by * pull };
  }

  // Pick the best pass target for the carrier: a teammate who is forward
  // and open, scored by how far up the pitch the pass goes.
  pickPassTarget(carrier, teammates) {
    const dir = carrier.team === 'red' ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const m of teammates) {
      if (m === carrier) continue;
      const dx = (m.x - carrier.x) * dir;
      const dy = m.y - carrier.y;
      const d = Math.hypot(dx, dy);
      if (d < 40) continue;
      // Prefer forward passes, but keep a safe sideways option open.
      let score = dx * 1.6 - Math.abs(dy) * 0.4 - d * 0.15;
      score += this.random() * 30;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  // Aim a shot: at the far corner of the goal, away from the keeper.
  aimShot(shooter, keeper) {
    const dir = shooter.team === 'red' ? 1 : -1;
    const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    const farY = keeper && keeper.y > cy ? cy - 42 : cy + 42;
    const dx = goalX - shooter.x;
    const dy = farY - shooter.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  // One decision tick for every AI-controlled player.
  decide(game, dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.22;

    const { ball, players } = game;
    const carrier = ball.carrier;

    for (const p of players) {
      if (p === game.controlled) continue; // the human's player
      const mates = players.filter((q) => q.team === p.team);
      const foes = players.filter((q) => q.team !== p.team);
      const order = { tx: p.x, ty: p.y, act: 'hold' };

      if (carrier === p) {
        // I have the ball: dribble up the pitch, pass under pressure,
        // shoot when close enough to the goal.
        const dir = p.team === 'red' ? 1 : -1;
        const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
        const goalDist = Math.abs(goalX - p.x);
        const nearestFoe = foes.reduce((a, b) =>
          dist(p.x, p.y, a.x, a.y) < dist(p.x, p.y, b.x, b.y) ? a : b);
        const pressure = dist(p.x, p.y, nearestFoe.x, nearestFoe.y);
        const keeper = foes.find((q) => q.role === 'GK');

        if (goalDist < 260 && p.role !== 'GK') {
          const aim = this.aimShot(p, keeper);
          order.act = 'shoot';
          order.aim = aim;
          order.power = 0.75 + this.random() * 0.25;
        } else if (pressure < 55 && this.random() < 0.75) {
          const target = this.pickPassTarget(p, mates);
          if (target) {
            order.act = 'pass';
            order.target = target;
          }
        } else {
          // Dribble: push toward the goal, steering around the nearest foe.
          order.act = 'dribble';
          const avoid = pressure < 90 ? (p.y < nearestFoe.y ? -1 : 1) : 0;
          order.tx = p.x + dir * 120;
          order.ty = clamp(p.y + avoid * 70, PITCH.y + 30, PITCH.y + PITCH.h - 30);
        }
      } else if (carrier && carrier.team === p.team) {
        // My team has it: spread out to offer a pass, staying upfield.
        const dir = p.team === 'red' ? 1 : -1;
        const home = this.homePosition(p, ball);
        order.tx = clamp(home.x + dir * 60, PITCH.x + 30, PITCH.x + PITCH.w - 30);
        order.ty = home.y;
        order.act = 'support';
      } else if (carrier) {
        // They have it: the nearest outfield player presses, the rest
        // drop into a compact shape between ball and goal.
        const outfield = mates.filter((q) => q.role !== 'GK');
        const nearest = outfield.reduce((a, b) =>
          dist(ball.x, ball.y, a.x, a.y) < dist(ball.x, ball.y, b.x, b.y) ? a : b);
        if (p === nearest) {
          order.tx = ball.x;
          order.ty = ball.y;
          order.act = 'press';
        } else {
          const home = this.homePosition(p, ball);
          order.tx = home.x;
          order.ty = home.y;
          order.act = 'mark';
        }
      } else {
        // Loose ball: the nearest player on each side chases it.
        const nearest = mates.reduce((a, b) =>
          dist(ball.x, ball.y, a.x, a.y) < dist(ball.x, ball.y, b.x, b.y) ? a : b);
        if (p === nearest) {
          order.tx = ball.x;
          order.ty = ball.y;
          order.act = 'chase';
        } else {
          const home = this.homePosition(p, ball);
          order.tx = home.x;
          order.ty = home.y;
          order.act = 'shape';
        }
      }

      // Goalkeepers never leave their box to chase or dribble.
      if (p.role === 'GK' && order.act !== 'hold') {
        const home = this.homePosition(p, ball);
        order.tx = home.x;
        order.ty = home.y;
        if (carrier === p) {
          // A keeper who somehow has the ball clears it upfield.
          const dir = p.team === 'red' ? 1 : -1;
          order.act = 'pass';
          order.target = mates.reduce((a, b) => (b.role === 'MF' ? b : a), mates[0]);
          order.clearDir = dir;
        }
      }
      this.orders.set(p, order);
    }
  }

  // Act on the current orders for one player: returns a move target and
  // fires passes/shots when the order says so.
  actOnOrder(game, p, ball) {
    const order = this.orders.get(p);
    if (!order) return { x: 0, y: 0, sprint: false };
    const dx = order.tx - p.x;
    const dy = order.ty - p.y;
    const d = Math.hypot(dx, dy);
    const move = d > 6 ? { x: dx / d, y: dy / d, sprint: order.act === 'press' || order.act === 'chase' } : { x: 0, y: 0, sprint: false };

    if (ball.carrier === p) {
      if (order.act === 'pass' && order.target) {
        const t = order.target;
        const tx = t.x + t.vx * 0.25;
        const ty = t.y + t.vy * 0.25;
        const dd = Math.hypot(tx - p.x, ty - p.y) || 1;
        kickBall(ball, p, ((tx - p.x) / dd) * PASS_SPEED, ((ty - p.y) / dd) * PASS_SPEED, 0);
        game.onPass(p);
      } else if (order.act === 'shoot' && order.aim) {
        const power = SHOT_BASE_SPEED + 320 * (order.power ?? 0.8);
        kickBall(ball, p, order.aim.x * power, order.aim.y * power, SHOT_RISE * 0.7);
        game.onShot(p);
      }
    }
    return move;
  }
}

// Distance from a player to the ball, for picking the human's player.
export function nearestToBall(players, ball) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
