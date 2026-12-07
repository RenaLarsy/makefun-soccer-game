// Derby Under Lights — the game loop and the scenes.
// Wires the match, the renderer, input and sound together, runs the loop at
// a fixed step, and stages the four screenshot scenes the entry ships:
// ?shot=start (kickoff), ?shot=play (mid-match), ?shot=goal (celebration)
// and ?shot=end (full time). Each scene is the real match state, set up
// deterministically, and rendered by the same code as live play.

import { PITCH, TEAMS } from './config.js';
import { mulberry32, range } from './random.js';
import { Match, PHASE } from './match.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const match = new Match();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();

let paused = false;
let lastTime = 0;
let elapsed = 0; // seconds since the page loaded, for tackle cooldowns

match.onGoal = (team) => {
  sounds.cheer();
  sounds.setExcitement(1);
  sounds.whistle('goal');
  const goalX = TEAMS[team].attackDir > 0 ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  renderer.spawnConfetti(goalX, goalY, [TEAMS[team].shirt, '#fde047', '#f8fafc', TEAMS[team].crowd]);
};
match.onWhistle = (kind) => sounds.whistle(kind);
match.onKick = (power) => sounds.kick(power);

function startPlaying() {
  sounds.ensure();
  match.startMatch();
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (!lastTime) lastTime = timestamp;
  let dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  if (dt > 0.05) dt = 0.05; // a stalled tab never jumps the match forward
  elapsed += dt;

  if (input.pressed('KeyM')) {
    sounds.setMuted(!sounds.muted);
  }
  if (input.pressed('KeyP') && match.phase === PHASE.PLAYING) {
    paused = !paused;
  }
  if (input.pressed('Enter') && match.phase === PHASE.TITLE) {
    startPlaying();
  }
  if (input.pressed('KeyR') && match.phase === PHASE.FULLTIME) {
    startPlaying();
  }
  if (input.pressed('Enter') && match.phase === PHASE.FULLTIME) {
    startPlaying();
  }

  if (!paused) {
    match.update(dt, input, elapsed);
    sounds.setExcitement(match.excitement);
  }
  renderer.draw(match);
  input.endFrame(dt);
}

// --- screenshot scenes -------------------------------------------------
// Each scene sets the match to a fixed, seeded state and freezes it there,
// so the screenshot is a real render of the game's own code.

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

function scatterPlayers(rng, match) {
  for (const team of match.teams) {
    for (const player of team) {
      if (player.slot === 0) continue; // keepers stay on their line
      player.x = PITCH.x + range(rng, 0.08, 0.92) * PITCH.width;
      player.y = PITCH.y + range(rng, 0.08, 0.92) * PITCH.height;
      player.facing = range(rng, 0, Math.PI * 2);
      player.stamina = range(rng, 45, 100);
    }
  }
}

function stageShot(name) {
  const rng = mulberry32(777);
  match.phase = PHASE.PLAYING;
  match.score = [0, 0];
  match.clock = 0;
  match.half = 1;
  match.banner = null;
  match.excitement = 0;
  // Reset the half-time swap so scenes always read left-to-right.
  TEAMS[0].attackDir = 1;
  TEAMS[1].attackDir = -1;

  if (name === 'start') {
    match.phase = PHASE.KICKOFF;
    match.phaseTimer = 99; // frozen on the kickoff banner
    match.beginKickoff(0);
    match.phaseTimer = 99;
    match.banner = { text: 'KICK OFF', sub: 'Ember City to start', until: 99 };
  } else if (name === 'play') {
    match.score = [1, 0];
    match.clock = 53.3; // 40:00 on the clock, first half
    scatterPlayers(rng, match);
    // A pass travelling across the middle, with its trail behind it.
    const carrier = match.teams[0][3];
    match.giveBall(carrier);
    carrier.x = PITCH.x + PITCH.width * 0.42;
    carrier.y = PITCH.y + PITCH.height * 0.62;
    carrier.facing = -0.4;
    match.passBall(carrier, PITCH.x + PITCH.width * 0.68, PITCH.y + PITCH.height * 0.3);
    match.ball.x = PITCH.x + PITCH.width * 0.55;
    match.ball.y = PITCH.y + PITCH.height * 0.45;
    match.ball.vx = 420;
    match.ball.vy = -260;
    for (let i = 0; i < 8; i++) {
      match.ball.trail.push({
        x: match.ball.x - i * 14,
        y: match.ball.y + i * 8,
        z: 0,
      });
    }
    match.excitement = 0.35;
    match.logEvent('Ember City 4 threads a pass through midfield.');
  } else if (name === 'goal') {
    match.score = [2, 1];
    match.clock = 104.5; // 78:22 on the clock, second half
    match.half = 2;
    scatterPlayers(rng, match);
    match.ball.x = PITCH.x + PITCH.width + 12;
    match.ball.y = PITCH.y + PITCH.height / 2 - 20;
    match.ball.z = 0;
    match.ball.trail = [];
    match.phase = PHASE.GOAL;
    match.phaseTimer = 99;
    match.excitement = 1;
    match.banner = { text: 'GOAL!', sub: 'Harbor Rovers — 2 : 1', until: 99 };
    renderer.spawnConfetti(PITCH.x + PITCH.width, PITCH.y + PITCH.height / 2, ['#0e7490', '#fde047', '#f8fafc']);
    match.logEvent('GOAL! Harbor Rovers score — 2-1.');
  } else if (name === 'end') {
    match.score = [3, 2];
    match.clock = 120;
    match.phase = PHASE.FULLTIME;
    match.logEvent('Full time: Ember City 3-2 Harbor Rovers.');
  }
  // Freeze the scene: the loop still draws, but the match does not advance.
  match.update = () => {};
  renderer.draw(match);
}

if (shot) {
  stageShot(shot);
  // Keep drawing (crowd bounce, confetti) without advancing the match.
  (function drawLoop() {
    requestAnimationFrame(drawLoop);
    renderer.draw(match);
  })();
} else {
  requestAnimationFrame(frame);
}
