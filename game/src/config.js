// config.js — every tunable number for Kickoff Kings lives here.
// One job: constants. Nothing in this file moves, draws or decides.

export const CANVAS_W = 960;
export const CANVAS_H = 600;

// The pitch sits inside the canvas, leaving room for the stands (crowd)
// around it and the scoreboard strip at the top.
export const PITCH = { x: 48, y: 64, w: 864, h: 472 };
export const GOAL_W = 130; // goal-mouth opening, in pitch units (vertical)
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 26; // a shot must be below this height to count

export const MATCH_SECONDS = 120; // 2-minute match

// Teams: RED attacks to the right, BLU attacks to the left.
export const TEAMS = {
  red: {
    name: 'RED',
    short: 'RED',
    kit: '#e63946',
    kitDark: '#9d1c26',
    trim: '#ffffff',
    attackDir: 1,
  },
  blue: {
    name: 'BLU',
    short: 'BLU',
    kit: '#2a6fd6',
    kitDark: '#174a94',
    trim: '#ffffff',
    attackDir: -1,
  },
};

// Formation slots as fractions of the pitch, from the team's own goal
// (x = 0 is the team's own goal line, x = 1 the opponent's).
// 5v5: goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.24, y: 0.26, num: 2 },
  { role: 'DF', x: 0.24, y: 0.74, num: 3 },
  { role: 'MF', x: 0.46, y: 0.5, num: 8 },
  { role: 'FW', x: 0.64, y: 0.5, num: 9 },
];

export const PLAYER_R = 13;
export const PLAYER_SPEED = 175; // px per second, base run
export const PLAYER_ACCEL = 1400;
export const SPRINT_MULT = 1.45;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const STAMINA_MIN_SPRINT = 12; // need this much to start a sprint

export const BALL_R = 8;
export const BALL_FRICTION = 0.55; // per second, exponential damping
export const BALL_BOUNCE = 0.62; // wall / post restitution
export const BALL_CONTROL_R = 26; // how close a player must be to trap it
export const BALL_CONTROL_SPEED = 240; // ball faster than this cannot be trapped
export const DRIBBLE_OFFSET = 20; // ball rides this far ahead of its carrier
export const GRAVITY_Z = 900; // px/s^2, pulls a rising shot back down

export const PASS_SPEED = 430;
export const SHOT_BASE_SPEED = 520;
export const SHOT_CHARGE_SPEED = 480; // extra speed at full charge
export const SHOT_CHARGE_TIME = 0.8; // seconds to full charge
export const SHOT_RISE = 260; // upward (z) velocity of a full-power shot

export const GOAL_CELEBRATION = 2.6; // seconds the GOAL! banner shows

// Deterministic random numbers (mulberry32). Screenshot modes seed the
// match so the same query always stages the same scene.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}
