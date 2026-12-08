// game.js — the match itself: state, score, clock, kickoff, goals,
// full time, and the deterministic shot scenes used for screenshots.
// It owns the players and the ball; physics.js moves them, ai.js thinks
// for them, render.js draws them.

import {
  PITCH,
  GOAL_W,
  FORMATION,
  MATCH_SECONDS,
  GOAL_CELEBRATION,
  PLAYER_R,
  STAMINA_MAX,
  STAMINA_DRAIN,
  STAMINA_REGEN,
  STAMINA_MIN_SPRINT,
  PASS_SPEED,
  SHOT_BASE_SPEED,
  SHOT_CHARGE_SPEED,
  SHOT_CHARGE_TIME,
  SHOT_RISE,
  seededRandom,
  clamp,
  dist,
} from './config.js';
import { makeBall, makePlayer, resetBall, moveBall, movePlayer, tryControl, kickBall, nudgeBall } from './physics.js';
import { AI, nearestToBall } from './ai.js';
import { Sounds } from './audio.js';
import { makeCrowd, makeConfetti } from './render.js';

export class Game {
  constructor() {
    this.random = seededRandom(20261208);
    this.sounds = new Sounds();
    this.ai = new AI(this.random);
    this.crowd = makeCrowd(seededRandom(77));
    this.ball = makeBall();
    this.players = [];
    for (const team of ['red', 'blue']) {
      for (const slot of FORMATION) {
        this.players.push(makePlayer(team, slot));
      }
    }
    this.state = 'menu'; // menu | playing | goal | fulltime
    this.score = { red: 0, blue: 0 };
    this.clock = MATCH_SECONDS;
    this.stats = { shots: { red: 0, blue: 0 }, passes: { red: 0, blue: 0 } };
    this.controlled = null;
    this.charging = false;
    this.charge = 0;
    this.goalTimer = 0;
    this.goalScorer = null;
    this.confetti = [];
    this.time = 0;
    this.excited = false;
    this.setupKickoff();
  }

  teamPlayers(team) {
    return this.players.filter((p) => p.team === team);
  }

  // Put everyone in formation for a kickoff, ball on the centre spot.
  setupKickoff() {
    resetBall(this.ball);
    for (const p of this.players) {
      const slot = FORMATION.find((s) => s.num === p.num);
      const dir = p.team === 'red' ? 1 : -1;
      p.x = PITCH.x + (dir === 1 ? slot.x : 1 - slot.x) * PITCH.w;
      p.y = PITCH.y + slot.y * PITCH.h;
      p.homeX = p.x;
      p.homeY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = STAMINA_MAX;
      p.kickCooldown = 0;
      p.faceX = dir;
      p.faceY = 0;
    }
    this.controlled = nearestToBall(this.teamPlayers('red'), this.ball);
    this.charging = false;
    this.charge = 0;
    this.confetti = [];
    this.excited = false;
  }

  startMatch() {
    this.score = { red: 0, blue: 0 };
    this.clock = MATCH_SECONDS;
    this.stats = { shots: { red: 0, blue: 0 }, passes: { red: 0, blue: 0 } };
    this.setupKickoff();
    this.state = 'playing';
    this.sounds.unlock();
    this.sounds.whistle(1);
  }

  onGoal(team) {
    this.score[team] += 1;
    this.goalScorer = team;
    this.state = 'goal';
    this.goalTimer = GOAL_CELEBRATION;
    this.excited = true;
    const gx = team === 'red' ? PITCH.x + PITCH.w : PITCH.x;
    this.confetti = makeConfetti(this.random, gx, PITCH.y + PITCH.h / 2, team);
    this.sounds.cheer();
    this.sounds.whistle(1);
  }

  onShot(player) {
    this.stats.shots[player.team] += 1;
    this.sounds.kick(1);
  }

  onPass(player) {
    this.stats.passes[player.team] += 1;
    this.sounds.kick(0.5);
  }

  // Aim from the carrier toward the opponent's goal, with a small spread.
  shootAt(carrier, tx, ty, power) {
    const dx = tx - carrier.x;
    const dy = ty - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = SHOT_BASE_SPEED + SHOT_CHARGE_SPEED * power;
    const spread = (this.random() - 0.5) * 0.12 * (1 - power * 0.5);
    const ang = Math.atan2(dy, dx) + spread;
    kickBall(this.ball, carrier, Math.cos(ang) * speed, Math.sin(ang) * speed, SHOT_RISE * power);
    this.onShot(carrier);
  }

  passTo(carrier) {
    const mates = this.teamPlayers(carrier.team).filter((m) => m !== carrier);
    // Best target: the teammate most forward and nearest the carrier's facing.
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - carrier.x;
      const dy = m.y - carrier.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      const facing = dx * carrier.faceX + dy * carrier.faceY;
      const score = facing * 1.4 - d * 0.3 + this.random() * 20;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return;
    const tx = best.x + best.vx * 0.3;
    const ty = best.y + best.vy * 0.3;
    const d = Math.hypot(tx - carrier.x, ty - carrier.y) || 1;
    kickBall(this.ball, carrier, ((tx - carrier.x) / d) * PASS_SPEED, ((ty - carrier.y) / d) * PASS_SPEED, 0);
    this.onPass(carrier);
  }

  // The human player: movement, sprint stamina, charge-and-release shots,
  // passes. Called every frame while playing.
  updateHuman(input, dt) {
    const p = this.controlled;
    if (!p) return;
    const mv = input.moveVector();
    const wantSprint = input.down('shift') && (mv.x !== 0 || mv.y !== 0);
    const canSprint = p.stamina > STAMINA_MIN_SPRINT || p.sprinting;
    p.sprinting = wantSprint && canSprint;
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
    movePlayer(p, mv.x, mv.y, dt, p.sprinting);
    if (p.kickCooldown > 0) p.kickCooldown -= dt;

    if (this.ball.carrier === p) {
      // Hold SPACE (or left mouse) to charge a shot, release to fire.
      const holding = input.down(' ') || input.mouse.left;
      if (holding && !this.charging) {
        this.charging = true;
        this.charge = 0;
      }
      if (this.charging) {
        this.charge = Math.min(1, this.charge + dt / SHOT_CHARGE_TIME);
        if (!holding) {
          const dir = p.team === 'red' ? 1 : -1;
          const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
          // Aim at the goal, nudged by the mouse — but never outside the
          // mouth (a mouse that never moved sits at 0,0 and would aim
          // over the bar).
          const mouthY = PITCH.y + PITCH.h / 2;
          const goalY = clamp(
            mouthY + (input.mouse.y - mouthY) * 0.25,
            mouthY - GOAL_W / 2 + 12,
            mouthY + GOAL_W / 2 - 12,
          );
          this.shootAt(p, goalX, goalY, this.charge);
          this.charging = false;
          this.charge = 0;
        }
      }
      // X or right-click passes to the best teammate.
      if (input.consumePress('x') || input.consumeMouse('right')) {
        this.passTo(p);
        this.charging = false;
        this.charge = 0;
      }
    } else {
      this.charging = false;
      this.charge = 0;
    }
  }

  // One fixed step of the match.
  update(input, dt) {
    this.time += dt;
    if (this.state === 'goal') {
      this.goalTimer -= dt;
      for (const p of this.players) {
        // Players jog back toward their kickoff spots during the celebration.
        const dx = p.homeX - p.x;
        const dy = p.homeY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 4) movePlayer(p, dx / d, dy / d, dt, false);
      }
      if (this.goalTimer <= 0) {
        this.setupKickoff();
        this.state = 'playing';
      }
      return;
    }
    if (this.state !== 'playing') return;

    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = 'fulltime';
      this.sounds.whistle(2);
      return;
    }

    this.ai.decide(this, dt);

    // The human's player, then every AI player.
    this.updateHuman(input, dt);
    for (const p of this.players) {
      if (p === this.controlled) continue;
      if (p.kickCooldown > 0) p.kickCooldown -= dt;
      const move = this.ai.actOnOrder(this, p, this.ball);
      const wantSprint = move.sprint && p.stamina > STAMINA_MIN_SPRINT;
      if (wantSprint) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
      else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
      movePlayer(p, move.x, move.y, dt, wantSprint);
    }

    // Ball: trap it, nudge it, move it, check for a goal.
    tryControl(this.ball, this.players);
    for (const p of this.players) nudgeBall(this.ball, p);
    const scorer = moveBall(this.ball, dt);
    if (scorer) this.onGoal(scorer);

    // Tackles: a defender glued to the carrier can poke the ball loose,
    // so pressing wins the ball back and dribbling through a crowd is
    // punished — but at ~0.55/s the carrier still gets ~2 s of contact
    // to pass or shoot first. The seeded random keeps it deterministic.
    if (this.ball.carrier && this.state === 'playing') {
      const c = this.ball.carrier;
      for (const f of this.players) {
        if (f.team === c.team || f.kickCooldown > 0) continue;
        if (dist(f.x, f.y, c.x, c.y) < PLAYER_R + 4 && this.random() < dt * 0.55) {
          const ang = Math.atan2(c.y - f.y, c.x - f.x) + (this.random() - 0.5);
          this.ball.carrier = null;
          this.ball.x = c.x + Math.cos(ang) * 24;
          this.ball.y = c.y + Math.sin(ang) * 24;
          this.ball.vx = Math.cos(ang) * 170;
          this.ball.vy = Math.sin(ang) * 170;
          f.kickCooldown = 0.5;
          break;
        }
      }
    }

    // Auto-switch: while RED has the ball you always control the carrier
    // (switching mid-dribble to a teammate ahead would hand your dribble
    // to the AI); otherwise you control the red player nearest the ball.
    const next = this.ball.carrier && this.ball.carrier.team === 'red'
      ? this.ball.carrier
      : nearestToBall(this.teamPlayers('red'), this.ball);
    if (next !== this.controlled) {
      this.controlled = next;
      this.charging = false;
      this.charge = 0;
    }
  }

  // ---- deterministic scenes for screenshots (?shot=...&seed=N) ----
  // Each scene stages a real match state with the seeded random, so the
  // same query always renders the same frame. The game then runs normally.
  applyShot(name, seed) {
    this.random = seededRandom(seed || 20261208);
    this.ai = new AI(this.random);
    if (name === 'start') {
      this.setupKickoff();
      this.state = 'playing';
      this.clock = MATCH_SECONDS;
      this.score = { red: 0, blue: 0 };
    } else if (name === 'play') {
      this.setupKickoff();
      this.state = 'playing';
      this.clock = 72;
      this.score = { red: 1, blue: 0 };
      // Midfield tussle: red midfielder carries the ball up the pitch,
      // a blue defender closing in, the rest in support shape.
      const mf = this.teamPlayers('red').find((p) => p.role === 'MF');
      mf.x = PITCH.x + PITCH.w * 0.55;
      mf.y = PITCH.y + PITCH.h * 0.42;
      mf.faceX = 1;
      mf.faceY = -0.2;
      this.ball.carrier = mf;
      const df = this.teamPlayers('blue').find((p) => p.role === 'DF' && p.y < PITCH.y + PITCH.h / 2);
      df.x = mf.x + 70;
      df.y = mf.y - 30;
      const fw = this.teamPlayers('red').find((p) => p.role === 'FW');
      fw.x = PITCH.x + PITCH.w * 0.78;
      fw.y = PITCH.y + PITCH.h * 0.3;
      this.controlled = mf;
    } else if (name === 'goal') {
      this.setupKickoff();
      this.state = 'goal';
      this.clock = 47;
      this.score = { red: 2, blue: 1 };
      this.goalScorer = 'red';
      this.goalTimer = GOAL_CELEBRATION;
      this.excited = true;
      this.ball.x = PITCH.x + PITCH.w - 8;
      this.ball.y = PITCH.y + PITCH.h / 2 - 10;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.confetti = makeConfetti(this.random, PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2, 'red');
      // Pre-scatter the confetti ~0.35 s into its burst so a frozen
      // screenshot shows it spread over the goal instead of one dot.
      for (const pc of this.confetti) {
        pc.x += pc.vx * 0.35;
        pc.y += pc.vy * 0.35 + 0.5 * 520 * 0.35 * 0.35;
        pc.rot += pc.vr * 0.35;
        pc.life -= 0.35 * 0.7;
      }
      const scorer = this.teamPlayers('red').find((p) => p.role === 'FW');
      scorer.x = PITCH.x + PITCH.w - 90;
      scorer.y = PITCH.y + PITCH.h / 2 + 40;
      scorer.faceX = -1;
    } else if (name === 'end') {
      this.setupKickoff();
      this.state = 'fulltime';
      this.clock = 0;
      this.score = { red: 2, blue: 1 };
      this.stats = { shots: { red: 9, blue: 6 }, passes: { red: 21, blue: 17 } };
    }
  }
}
