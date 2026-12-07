// Derby Under Lights — configuration.
// One place for every number that shapes the game: pitch, teams, physics,
// match length and the rules. Nothing here is copied from another game;
// the teams, names and colours are invented for this entry.

export const VIEW = { width: 1280, height: 800 };

// The pitch lives inside the stands. Play runs left to right.
export const PITCH = {
  x: 100,
  y: 96,
  width: 1080,
  height: 608,
  goalDepth: 34,
  goalHalf: 78, // half the height of a goal mouth
  lineWidth: 3,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Ember City',
    short: 'EMB',
    shirt: '#e63946',
    shirtDark: '#9d1f2b',
    shorts: '#ffffff',
    socks: '#e63946',
    attackDir: 1, // attacks to the right in the first half
    crowd: '#f4a261',
  },
  {
    id: 1,
    name: 'Harbor Rovers',
    short: 'HAR',
    shirt: '#0e7490',
    shirtDark: '#155e75',
    shorts: '#0f172a',
    socks: '#0e7490',
    attackDir: -1,
    crowd: '#38bdf8',
  },
];

// Formation slots, in pitch fractions (x along the pitch, y across it),
// for the team attacking to the right. Index 0 is the goalkeeper.
export const FORMATION = [
  { x: 0.045, y: 0.5 }, // goalkeeper
  { x: 0.26, y: 0.22 }, // left back
  { x: 0.26, y: 0.78 }, // right back
  { x: 0.52, y: 0.5 }, // midfielder
  { x: 0.74, y: 0.5 }, // forward
];

export const PLAYER = {
  radius: 12,
  baseSpeed: 218, // px per second, walking with the ball
  sprintMultiplier: 1.38,
  offBallSpeed: 238,
  staminaMax: 100,
  sprintDrain: 24, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  staminaRegenIdle: 20,
  controlRadius: 20, // ball is "owned" inside this distance
  tackleRadius: 18,
  tackleCooldown: 0.45,
};

export const BALL = {
  radius: 7,
  friction: 0.62, // velocity kept per second (exponential decay)
  stopSpeed: 8,
  dribbleOffset: 15, // ball sits this far ahead of its carrier
  passSpeed: 560,
  passLead: 0.45, // seconds of the receiver's motion to lead by
  shotSpeedMin: 620,
  shotSpeedMax: 1080,
  shotChargeTime: 0.7, // seconds holding shoot to reach full power
  shotRise: 300, // upward velocity at full power, so a shot rises
  gravity: 620, // pulls the ball's height back down
  maxHeight: 130,
  crossbarHeight: 26, // a ball higher than this flies over the goal
  trapDelay: 0.18, // seconds a loose ball needs before it can be owned
};

export const MATCH = {
  realSeconds: 120, // a full match lasts two real minutes
  gameMinutes: 90, // shown on the clock
  halfAt: 45, // game minutes: half-time whistle
  halfTimePause: 3.5, // real seconds of half-time
  goalPause: 3.2, // real seconds the GOAL banner stays up
  kickoffPause: 1.6, // real seconds before play resumes after a goal
  setPiecePause: 1.4, // real seconds before a throw-in / corner restarts
  restartCountdown: 0.9,
};

export const AI = {
  thinkEvery: 0.12, // seconds between AI decisions
  pressDistance: 420, // defenders inside this chase the carrier
  pressers: 2, // how many defenders press the carrier at once
  shootRange: 380, // inside this, an AI forward may shoot
  shootChance: 0.22, // per think tick, when in range and lined up
  shootCooldown: 2.5, // seconds between one team's AI shots
  passWhenPressed: 0.4, // chance an AI carrier passes when closed down
  passRange: 420,
  gkRush: 150, // goalkeeper comes out this far for a loose ball
};

export const CROWD = {
  rows: 5,
  cols: 96,
  excitementDecay: 0.12, // per second after a goal
};
