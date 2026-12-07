// Players: movement, stamina, tackling, and the AI that runs both teams.
// The human controls one player (the nearest to the ball on their team);
// every other player is driven here, with a small think tick so decisions
// feel deliberate instead of twitchy.

import { AI, FORMATION, PITCH, PLAYER, TEAMS } from './config.js';

let nextNumber = 1;

export class Player {
  constructor(team, slot) {
    this.team = team;
    this.slot = slot;
    this.number = nextNumber++;
    this.x = 0;
    this.y = 0;
    this.vx = 0; // estimated velocity, so passes can be led ahead
    this.vy = 0;
    this.facing = team.attackDir > 0 ? 0 : Math.PI;
    this.stamina = PLAYER.staminaMax;
    this.sprinting = false;
    this.tackleAt = -10;
    this.controlled = false;
    this.targetX = 0;
    this.targetY = 0;
    this.hasBall = false;
    this.homeX = 0;
    this.homeY = 0;
  }

  get speed() {
    const tired = 0.72 + (0.28 * this.stamina) / PLAYER.staminaMax;
    const sprint = this.sprinting && this.stamina > 1 ? PLAYER.sprintMultiplier : 1;
    // A player without the ball is quicker than one dribbling with it.
    const base = this.hasBall ? PLAYER.baseSpeed : PLAYER.offBallSpeed;
    return base * tired * sprint;
  }

  moveToward(tx, ty, dt, sprint = false) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    this.sprinting = sprint && this.stamina > 1;
    const step = Math.min(dist, this.speed * dt);
    this.vx = (dx / dist) * this.speed;
    this.vy = (dy / dist) * this.speed;
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    this.facing = Math.atan2(dy, dx);
    this.spendStamina(dt);
  }

  moveDirection(dir, dt, sprint = false) {
    if (dir.x === 0 && dir.y === 0) {
      this.sprinting = false;
      this.regenStamina(dt, true);
      return;
    }
    this.sprinting = sprint && this.stamina > 1;
    this.vx = dir.x * this.speed;
    this.vy = dir.y * this.speed;
    this.x += dir.x * this.speed * dt;
    this.y += dir.y * this.speed * dt;
    this.facing = Math.atan2(dir.y, dir.x);
    this.spendStamina(dt);
  }

  // Where this player will be when a pass arrives: lead by their velocity.
  vxLead() {
    return this.vx * 0.45;
  }

  vyLead() {
    return this.vy * 0.45;
  }

  spendStamina(dt) {
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.sprintDrain * dt);
    } else {
      this.regenStamina(dt, false);
    }
  }

  regenStamina(dt, idle) {
    const rate = idle ? PLAYER.staminaRegenIdle : PLAYER.staminaRegen;
    this.stamina = Math.min(PLAYER.staminaMax, this.stamina + rate * dt);
  }

  clampToPitch(margin = 6) {
    // Players stay inside the lines; the ball is checked against the
    // lines separately, so a carrier can still play it over one.
    this.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.width - margin, this.x));
    this.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, this.y));
  }

  distanceTo(x, y) {
    return Math.hypot(this.x - x, this.y - y);
  }
}

// Build both teams from the formation, placed on their own half.
export function buildTeams() {
  nextNumber = 1;
  const teams = [[], []];
  for (let t = 0; t < 2; t++) {
    for (let s = 0; s < FORMATION.length; s++) {
      const player = new Player(t, s);
      teams[t].push(player);
    }
  }
  return teams;
}

// Place a team at kickoff: formation on its half, facing the way it attacks.
// The team not kicking off stays outside the centre circle, so nobody
// starts the match standing on the ball.
export function placeKickoff(teams, attackingTeam) {
  const centerX = PITCH.x + PITCH.width / 2;
  const centerY = PITCH.y + PITCH.height / 2;
  for (let t = 0; t < 2; t++) {
    const dir = TEAMS[t].attackDir;
    for (const player of teams[t]) {
      const slot = FORMATION[player.slot];
      // Mirror the formation for the team attacking left.
      const fx = dir > 0 ? slot.x : 1 - slot.x;
      const px = PITCH.x + fx * PITCH.width;
      const py = PITCH.y + slot.y * PITCH.height;
      // The forward of the kicking-off team starts on the ball.
      if (t === attackingTeam && player.slot === 4) {
        player.x = PITCH.x + PITCH.width / 2 - dir * 24;
        player.y = PITCH.y + PITCH.height / 2;
      } else {
        player.x = px;
        player.y = py;
      }
      // Nobody but the kick-off taker stands inside the centre circle.
      if (!(t === attackingTeam && player.slot === 4)) {
        const dx = player.x - centerX;
        const dy = player.y - centerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 110) {
          const push = 110 - dist;
          const len = Math.max(1, dist);
          player.x += (dx / len) * push;
          player.y += (dy / len) * push;
        }
      }
      player.homeX = player.x;
      player.homeY = player.y;
      player.facing = dir > 0 ? 0 : Math.PI;
      player.hasBall = false;
      player.stamina = PLAYER.staminaMax;
    }
  }
}

// Where a player should stand when their team has the ball: their
// formation slot, shifted toward the ball and up the pitch.
function attackingSlot(player, ball, attacking) {
  const dir = TEAMS[player.team].attackDir;
  const slot = FORMATION[player.slot];
  const fx = dir > 0 ? slot.x : 1 - slot.x;
  const shift = attacking ? 0.1 : 0.02;
  const bx = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const x = PITCH.x + (fx + bx * shift + dir * (attacking ? 0.06 : 0)) * PITCH.width;
  const y = PITCH.y + slot.y * PITCH.height + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
  return { x, y };
}

// The AI brain, run on a think tick for every non-controlled player.
export class TeamAI {
  constructor() {
    this.timer = 0;
  }

  think(dt, match) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = AI.thinkEvery;
    const { teams, ball } = match;
    const carrier = ball.owner;
    for (let t = 0; t < 2; t++) {
      for (const player of teams[t]) {
        if (player.controlled) continue;
        this.decide(player, match, carrier);
      }
    }
  }

  decide(player, match, carrier) {
    const { ball, teams } = match;
    const myTeam = teams[player.team];
    const theirTeam = teams[1 - player.team];
    const goalX = TEAMS[player.team].attackDir > 0
      ? PITCH.x + PITCH.width
      : PITCH.x;
    const ownGoalX = TEAMS[player.team].attackDir > 0
      ? PITCH.x
      : PITCH.x + PITCH.width;
    const centerY = PITCH.y + PITCH.height / 2;

    // Goalkeeper: hold the line between the ball and the goal, come out
    // for a loose ball rolling close, and rush to cut out a shot that is
    // heading for the goal.
    if (player.slot === 0) {
      // I have the ball (a goal kick, or a save): play it out to a
      // team-mate up the pitch instead of standing on it.
      if (carrier === player) {
        const mate = bestPassTarget(player, myTeam);
        if (mate) {
          match.aiPass(player, mate);
        } else {
          const dir = TEAMS[player.team].attackDir;
          player.targetX = player.x + dir * 160;
          player.targetY = centerY;
        }
        return;
      }
      const guardX = ownGoalX + (TEAMS[player.team].attackDir > 0 ? 26 : -26);
      const t = Math.max(-1, Math.min(1, (ball.y - centerY) / (PITCH.goalHalf * 1.4)));
      player.targetX = guardX;
      player.targetY = centerY + t * PITCH.goalHalf * 0.7;
      // A carrier bearing down on my goal: come off the line to cut the
      // angle, staying between the carrier and the goal's centre, rather
      // than charging out and leaving the goal empty behind me.
      if (carrier && carrier.team !== player.team) {
        const distToMyGoal = Math.hypot(ownGoalX - carrier.x, centerY - carrier.y);
        if (distToMyGoal < 170) {
          const t = Math.max(0, Math.min(1, (distToMyGoal - 60) / 170));
          const guardT = Math.max(-1, Math.min(1, (carrier.y - centerY) / (PITCH.goalHalf * 1.4)));
          player.targetX = ownGoalX + (TEAMS[player.team].attackDir > 0 ? 26 : -26) + (TEAMS[player.team].attackDir > 0 ? 1 : -1) * (1 - t) * 44;
          player.targetY = centerY + guardT * PITCH.goalHalf * 0.8;
        }
      }
      if (!ball.owner && ball.speed < 200 && player.distanceTo(ball.x, ball.y) < AI.gkRush) {
        player.targetX = ball.x;
        player.targetY = ball.y;
      }
      // A shot is coming at my goal: get across to cut it out.
      if (!ball.owner && ball.speed > 300) {
        const comingAtMe = (player.team === 0 && ball.vx < 0) || (player.team === 1 && ball.vx > 0);
        const nearGoal = Math.abs(ball.x - ownGoalX) < 420;
        if (comingAtMe && nearGoal && ball.z < 30) {
          player.targetX = ownGoalX + (TEAMS[player.team].attackDir > 0 ? 14 : -14);
          player.targetY = Math.max(centerY - PITCH.goalHalf - 30, Math.min(centerY + PITCH.goalHalf + 30, ball.y));
        }
      }
      return;
    }

    // I have the ball: dribble up the pitch, pass when pressed, shoot
    // when I am close and lined up.
    if (carrier === player) {
      const distToGoal = Math.hypot(goalX - player.x, centerY - player.y);
      const pressed = theirTeam.some((op) => op.distanceTo(player.x, player.y) < 70);
      if (distToGoal < AI.shootRange && Math.abs(player.y - centerY) < 190 && Math.random() < AI.shootChance) {
        match.aiShoot(player);
        return;
      }
      if (pressed && Math.random() < AI.passWhenPressed) {
        const mate = bestPassTarget(player, myTeam);
        if (mate) {
          match.aiPass(player, mate);
          return;
        }
      }
      // Dribble toward goal, steering away from the nearest opponent.
      const nearest = nearestOpponent(player, theirTeam);
      let dirX = (goalX - player.x) / Math.max(1, distToGoal);
      let dirY = (centerY - player.y) / Math.max(1, distToGoal);
      if (nearest && nearest.dist < 60) {
        const away = Math.atan2(player.y - nearest.player.y, player.x - nearest.player.x);
        dirX = dirX * 0.5 + Math.cos(away) * 0.5;
        dirY = dirY * 0.5 + Math.sin(away) * 0.5;
      }
      player.targetX = player.x + dirX * 120;
      player.targetY = player.y + dirY * 120;
      return;
    }

    // My team has the ball: make myself available up the pitch.
    if (carrier && carrier.team === player.team) {
      const slot = attackingSlot(player, ball, true);
      player.targetX = slot.x;
      player.targetY = slot.y;
      return;
    }

    // They have the ball: the nearest three press it, the rest hold shape.
    // Pressers run at where the carrier is going, not where they are,
    // so they cut the run off instead of trailing it forever.
    if (carrier) {
      const d = player.distanceTo(carrier.x, carrier.y);
      const rank = myTeam
        .filter((p) => p.slot !== 0 && !p.controlled)
        .map((p) => ({ p, d: p.distanceTo(carrier.x, carrier.y) }))
        .sort((a, b) => a.d - b.d);
      const pressing = rank.slice(0, AI.pressers).some((entry) => entry.p === player);
      if (pressing && d < AI.pressDistance) {
        player.targetX = carrier.x + carrier.vx * 0.3;
        player.targetY = carrier.y + carrier.vy * 0.3;
      } else {
        const slot = attackingSlot(player, ball, false);
        player.targetX = slot.x;
        player.targetY = slot.y;
      }
      return;
    }

    // Loose ball: the nearest player on each team chases it, running at
    // where it is going so they meet it instead of trailing it.
    const myNearest = myTeam
      .filter((p) => p.slot !== 0 && !p.controlled)
      .reduce((best, p) => (p.distanceTo(ball.x, ball.y) < best.distanceTo(ball.x, ball.y) ? p : best), player);
    if (myNearest === player) {
      player.targetX = ball.x + ball.vx * 0.25;
      player.targetY = ball.y + ball.vy * 0.25;
    } else {
      const slot = attackingSlot(player, ball, false);
      player.targetX = slot.x;
      player.targetY = slot.y;
    }
  }
}

export function nearestOpponent(player, opponents) {
  let best = null;
  let bestDist = Infinity;
  for (const op of opponents) {
    const d = player.distanceTo(op.x, op.y);
    if (d < bestDist) {
      bestDist = d;
      best = op;
    }
  }
  return best ? { player: best, dist: bestDist } : null;
}

export function bestPassTarget(carrier, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier) continue;
    const d = carrier.distanceTo(mate.x, mate.y);
    if (d < 50 || d > AI.passRange) continue;
    // Prefer a mate up the pitch, in space, roughly where we face.
    const dir = TEAMS[carrier.team].attackDir;
    const forward = (mate.x - carrier.x) * dir;
    const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
    let diff = Math.abs(angle - carrier.facing);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const score = forward * 0.5 - diff * 90 + (d < 300 ? 40 : 0) - d * 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
