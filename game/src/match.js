// The match: clock, score, phases and restarts. A match runs title ->
// kickoff -> playing, pauses for goals, throw-ins, corners and half-time,
// and ends at full time with a result screen. Every restart puts the ball
// back in play through the same kickoff/set-piece path.

import { AI, BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { Ball } from './ball.js';
import { TeamAI, bestPassTarget, buildTeams, nearestOpponent, placeKickoff } from './players.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  SETPIECE: 'setpiece',
  FULLTIME: 'fulltime',
};

export class Match {
  constructor() {
    this.teams = buildTeams();
    this.ball = new Ball();
    this.ai = new TeamAI();
    this.phase = PHASE.TITLE;
    this.phaseTimer = 0;
    this.score = [0, 0];
    this.clock = 0; // real seconds of play elapsed
    this.half = 1;
    this.kickoffTeam = 0;
    this.controlled = this.teams[0][4];
    this.controlled.controlled = true;
    this.excitement = 0; // crowd energy 0..1
    this.banner = null; // { text, sub, until }
    this.lastEvent = 'Welcome to Derby Under Lights';
    this.events = [];
    this.shotCharge = 0; // 0..1 while the player holds shoot
    this.onGoal = null; // set by main.js: (team) => sounds + cheer
    this.onWhistle = null;
    this.onKick = null;
    placeKickoff(this.teams, 0);
    this.ball.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  }

  get gameMinutes() {
    return (this.clock / MATCH.realSeconds) * MATCH.gameMinutes;
  }

  get clockText() {
    const total = Math.floor(this.gameMinutes);
    const minutes = Math.min(90, total);
    const seconds = Math.floor((this.gameMinutes - total) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  get halfText() {
    if (this.phase === PHASE.FULLTIME) return 'FULL TIME';
    if (this.phase === PHASE.HALFTIME) return 'HALF TIME';
    return this.half === 1 ? '1ST HALF' : '2ND HALF';
  }

  get resultText() {
    if (this.score[0] > this.score[1]) return `${TEAMS[0].name} win the derby!`;
    if (this.score[1] > this.score[0]) return `${TEAMS[1].name} win the derby!`;
    return 'Honours even — a derby draw.';
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = 0;
    this.half = 1;
    this.kickoffTeam = 0;
    this.events = [];
    this.excitement = 0;
    this.banner = null;
    this.beginKickoff(0);
    this.logEvent('Kick off — Ember City get us under way.');
  }

  beginKickoff(team) {
    this.kickoffTeam = team;
    placeKickoff(this.teams, team);
    this.ball.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    const forward = this.teams[team][4];
    this.giveBall(forward);
    this.phase = PHASE.KICKOFF;
    this.phaseTimer = MATCH.kickoffPause;
    this.banner = { text: 'KICK OFF', sub: `${TEAMS[team].name} to start`, until: this.phaseTimer };
    this.switchControlToNearest();
  }

  giveBall(player) {
    if (this.ball.owner) this.ball.owner.hasBall = false;
    this.ball.owner = player;
    this.ball.lastOwner = null;
    player.hasBall = true;
    this.ball.lastTouch = player.team;
  }

  releaseBall() {
    if (this.ball.owner) {
      this.ball.lastOwner = this.ball.owner;
      this.ball.owner.hasBall = false;
    }
    this.ball.owner = null;
  }

  logEvent(text) {
    this.lastEvent = text;
    this.events.unshift(text);
    if (this.events.length > 6) this.events.pop();
  }

  // The human's controlled player: the nearest outfield player to the
  // ball on their team, re-chosen whenever possession changes or the ball
  // goes loose. The goalkeeper is never controlled: they stay AI-driven
  // and play the ball out themselves, so the goal is never left empty
  // by the human running their keeper up the pitch.
  switchControlToNearest() {
    const mine = this.teams[0].filter((p) => p.slot !== 0);
    let best = mine[0];
    let bestDist = Infinity;
    for (const player of mine) {
      const d = player.distanceTo(this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best !== this.controlled) {
      this.controlled.controlled = false;
      this.controlled = best;
      this.controlled.controlled = true;
    }
  }

  // --- human actions -------------------------------------------------

  passToTeammate(from) {
    const mate = bestPassTarget(from, this.teams[from.team]);
    if (!mate) return false;
    this.passBall(from, mate.x + mate.vxLead(), mate.y + mate.vyLead());
    return true;
  }

  passTowardPoint(from, x, y) {
    // A through-ball to a spot: lead the nearest mate to the click, or
    // roll it into space when nobody is near.
    let target = null;
    let bestDist = 130;
    for (const mate of this.teams[from.team]) {
      if (mate === from) continue;
      const d = Math.hypot(mate.x - x, mate.y - y);
      if (d < bestDist) {
        bestDist = d;
        target = mate;
      }
    }
    if (target) this.passBall(from, target.x + target.vxLead(), target.y + target.vyLead());
    else this.passBall(from, x, y);
    return true;
  }

  passBall(from, tx, ty) {
    const angle = Math.atan2(ty - from.y, tx - from.x);
    const dist = Math.hypot(tx - from.x, ty - from.y);
    const speed = Math.min(BALL.passSpeed, 380 + dist * 0.55);
    this.releaseBall();
    this.ball.kick(angle, speed, 0);
    this.ball.lastTouch = from.team;
    this.onKick?.(0.3);
    this.logEvent(`${TEAMS[from.team].short} pass — ${from.number} finds a team-mate.`);
  }

  shoot(from, power) {
    const dir = TEAMS[from.team].attackDir;
    const goalX = dir > 0 ? PITCH.x + PITCH.width : PITCH.x;
    const centerY = PITCH.y + PITCH.height / 2;
    // Aim: at the far post, nudged by the direction the shooter moves.
    // A hard-hit shot is likelier to fly wide: power trades accuracy.
    let aimY = centerY + (from.y > centerY ? -1 : 1) * (30 + power * 45);
    if (Math.random() < 0.1 + power * 0.12) {
      aimY = centerY + (Math.random() < 0.5 ? -1 : 1) * (PITCH.goalHalf + 25 + Math.random() * 60);
    }
    const angle = Math.atan2(aimY - from.y, goalX - from.x);
    const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * power;
    this.releaseBall();
    this.ball.kick(angle, speed, 0.35 + power * 0.65);
    this.ball.lastTouch = from.team;
    this.onKick?.(0.5 + power * 0.5);
    this.logEvent(`${TEAMS[from.team].short} ${from.number} shoots!`);
  }

  // --- AI actions (called from the AI brain) -------------------------

  aiPass(from, mate) {
    this.passBall(from, mate.x, mate.y);
  }

  aiShoot(player) {
    // One AI shot per team every few seconds: no shot spam.
    if (this.now - (this.lastAiShotAt?.[player.team] ?? -10) < AI.shootCooldown) return;
    this.lastAiShotAt = this.lastAiShotAt ?? {};
    this.lastAiShotAt[player.team] = this.now;
    this.shoot(player, 0.45 + Math.random() * 0.4);
  }

  // --- tackling and possession ---------------------------------------

  updatePossession(dt, now) {
    const ball = this.ball;
    // A goalkeeper can save a shot: a loose ball flying at their goal,
    // low enough to reach, that passes close to them is caught or parried.
    if (!ball.owner && ball.speed > 300 && ball.z < BALL.crossbarHeight) {
      for (let t = 0; t < 2; t++) {
        const gk = this.teams[t][0];
        const ownGoalX = TEAMS[t].attackDir > 0 ? PITCH.x : PITCH.x + PITCH.width;
        const comingAtMe = (TEAMS[t].attackDir > 0 && ball.vx < 0) || (TEAMS[t].attackDir < 0 && ball.vx > 0);
        if (!comingAtMe) continue;
        if (now - gk.tackleAt < PLAYER.tackleCooldown) continue;
        if (gk.distanceTo(ball.x, ball.y) < 46 && Math.abs(ball.x - ownGoalX) < 260) {
          gk.tackleAt = now;
          if (Math.random() < 0.65) {
            // Caught cleanly: the keeper has it and plays it out.
            this.giveBall(gk);
            this.logEvent(`${TEAMS[t].short} keeper claims the shot.`);
          } else {
            // Parried away from goal, still loose.
            const away = TEAMS[t].attackDir > 0 ? 1 : -1;
            const angle = (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 4) + (away > 0 ? 0 : Math.PI);
            ball.kick(angle, 430, 0.25);
            ball.lastTouch = t;
            this.logEvent(`${TEAMS[t].short} keeper parries it away!`);
          }
          return;
        }
      }
    }
    // A loose ball can be trapped by the first player close enough.
    // Anyone may trap it at once, except the player who just lost it:
    // they wait a beat, so a pass or a tackle cannot be re-trapped by
    // the same boots that let it go.
    if (!ball.owner && ball.z < 12) {
      let best = null;
      let bestDist = PLAYER.controlRadius;
      for (const team of this.teams) {
        for (const player of team) {
          if (player === ball.lastOwner && ball.looseTimer < BALL.trapDelay) continue;
          const d = player.distanceTo(ball.x, ball.y);
          if (d < bestDist) {
            bestDist = d;
            best = player;
          }
        }
      }
      if (best) {
        this.giveBall(best);
        if (best.team === 0) this.switchControlToNearest();
        return;
      }
    }
    // A defender close to the carrier can win it with a tackle.
    if (ball.owner) {
      const carrier = ball.owner;
      for (const team of this.teams) {
        if (team === this.teams[carrier.team]) continue;
        for (const op of team) {
          if (now - op.tackleAt < PLAYER.tackleCooldown) continue;
          if (op.distanceTo(carrier.x, carrier.y) < PLAYER.tackleRadius) {
            op.tackleAt = now;
            // Whoever loses the ball cannot tackle straight back: a
            // short delay stops two players winning it off each
            // other every frame in a scrum.
            carrier.tackleAt = now + 0.25;
            // A clean tackle wins the ball outright; otherwise the ball
            // spills loose upfield from the tackler's own goal, so a
            // tackle near your own line clears it instead of knocking
            // it into your own net.
            if (Math.random() < 0.45) {
              this.giveBall(op);
              if (op.team === 0) this.switchControlToNearest();
              this.logEvent(`${TEAMS[op.team].short} ${op.number} wins it back!`);
              return;
            }
            const ownGoalX = TEAMS[op.team].attackDir > 0 ? PITCH.x : PITCH.x + PITCH.width;
            const centerY = PITCH.y + PITCH.height / 2;
            const angle = Math.atan2(carrier.y - centerY, carrier.x - ownGoalX) + (Math.random() - 0.5) * 0.9;
            this.releaseBall();
            ball.kick(angle, 380, 0);
            ball.lastTouch = op.team;
            this.logEvent(`${TEAMS[op.team].short} ${op.number} wins it back!`);
            return;
          }
        }
      }
    }
  }

  // --- the main update -----------------------------------------------

  update(dt, input, now) {
    this.now = now;
    // Crowd energy always decays back to calm.
    this.excitement = Math.max(0, this.excitement - 0.12 * dt);

    if (this.phase === PHASE.TITLE) return;
    if (this.phase === PHASE.FULLTIME) return;

    if (this.phase === PHASE.KICKOFF || this.phase === PHASE.GOAL ||
        this.phase === PHASE.HALFTIME || this.phase === PHASE.SETPIECE) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === PHASE.HALFTIME) this.startSecondHalf();
        else if (this.phase === PHASE.GOAL) this.beginKickoff(this.pendingKickoff);
        else this.phase = PHASE.PLAYING;
      }
      this.ball.update(dt);
      return;
    }

    // Playing: the clock runs, and the match can end.
    this.clock += dt;
    if (this.gameMinutes >= MATCH.halfAt && this.half === 1) {
      this.halfTime();
      return;
    }
    if (this.clock >= MATCH.realSeconds) {
      this.fullTime();
      return;
    }

    this.ai.think(dt, this);
    this.updateHuman(dt, input);
    this.updateAIPlayers(dt);
    this.ball.update(dt);
    this.updatePossession(dt, now);
    this.checkBoundaries();
  }

  updateHuman(dt, input) {
    const player = this.controlled;
    const move = input.moveVector();
    player.moveDirection(move, dt, input.sprinting);
    player.clampToPitch();
    const click = input.consumeClick();
    if (this.ball.owner === player) {
      if (input.passPressed) this.passToTeammate(player);
      if (click) this.passTowardPoint(player, click.x, click.y);
      if (input.shootJustReleased) this.shoot(player, input.shootPower);
      this.shotCharge = input.shootHeld ? Math.min(1, input.shootHeldTime / 0.7) : 0;
    } else {
      // Chase the ball when it is loose and we are the nearest outfield
      // player to it.
      if (!this.ball.owner) {
        const d = player.distanceTo(this.ball.x, this.ball.y);
        const nearest = this.teams[0]
          .filter((p) => p.slot !== 0)
          .reduce((a, b) => (a.distanceTo(this.ball.x, this.ball.y) < b.distanceTo(this.ball.x, this.ball.y) ? a : b));
        if (nearest === player && d < 400) player.moveToward(this.ball.x, this.ball.y, dt, input.sprinting);
      }
      this.shotCharge = 0;
      // Click a team-mate to take control of them (never the goalkeeper).
      if (click) {
        let best = null;
        let bestDist = 30;
        for (const mate of this.teams[0]) {
          if (mate.slot === 0) continue;
          const d = Math.hypot(mate.x - click.x, mate.y - click.y);
          if (d < bestDist) {
            bestDist = d;
            best = mate;
          }
        }
        if (best && best !== this.controlled) {
          this.controlled.controlled = false;
          this.controlled = best;
          this.controlled.controlled = true;
        }
      }
    }
  }

  updateAIPlayers(dt) {
    for (const team of this.teams) {
      for (const player of team) {
        if (player.controlled) continue;
        if (player.hasBall) {
          // The carrier dribbles toward its AI target, bursting into
          // a sprint when nobody is close enough to challenge.
          const nearestFoe = nearestOpponent(player, this.teams[1 - player.team]);
          const burst = !nearestFoe || nearestFoe.dist > 60;
          player.moveToward(player.targetX, player.targetY, dt, burst);
        } else {
          const d = Math.hypot(player.targetX - player.x, player.targetY - player.y);
          if (d > 6) {
            const sprint = d > 40 && player.stamina > 30;
            player.moveToward(player.targetX, player.targetY, dt, sprint);
          } else {
            player.regenStamina(dt, true);
          }
        }
        player.clampToPitch();
      }
    }
  }

  // Out of bounds, goals, and restarts. Which team attacks which goal
  // follows attackDir, so it stays right after the half-time swap.
  // The ball is checked even while a player carries it: dribbling it
  // over the line is a goal (or out of play) just as a shot is.
  checkBoundaries() {
    const ball = this.ball;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.width;
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.height;
    const centerY = PITCH.y + PITCH.height / 2;

    // Which team attacks the goal on each side right now.
    const attacksLeft = TEAMS.findIndex((t) => t.attackDir === -1);
    const attacksRight = TEAMS.findIndex((t) => t.attackDir === 1);

    // Over a goal line.
    if (ball.x < left || ball.x > right) {
      const inMouth = Math.abs(ball.y - centerY) < PITCH.goalHalf;
      const attackingTeam = ball.x < left ? attacksLeft : attacksRight;
      if (inMouth && ball.z < BALL.crossbarHeight) {
        this.releaseBall();
        this.goal(attackingTeam);
        return;
      }
      // Off target: corner if a defender touched it last, goal kick if
      // an attacker did.
      const lastTouch = ball.lastTouch ?? attackingTeam;
      this.releaseBall();
      if (lastTouch === attackingTeam) this.goalKick(1 - attackingTeam);
      else this.corner(attackingTeam, ball.x < left ? left : right, ball.y);
      return;
    }
    // Over a touchline: a throw-in to the other team.
    if (ball.y < top || ball.y > bottom) {
      const throwTeam = ball.lastTouch === 0 ? 1 : 0;
      this.releaseBall();
      this.throwIn(throwTeam, ball.x, ball.y < top ? top + 4 : bottom - 4);
    }
  }

  goal(scoringTeam) {
    this.score[scoringTeam]++;
    this.excitement = 1;
    this.phase = PHASE.GOAL;
    this.phaseTimer = MATCH.goalPause;
    this.banner = {
      text: 'GOAL!',
      sub: `${TEAMS[scoringTeam].name} — ${this.score[0]} : ${this.score[1]}`,
      until: this.phaseTimer,
    };
    this.logEvent(`GOAL! ${TEAMS[scoringTeam].name} score — ${this.score[0]}-${this.score[1]}.`);
    this.onGoal?.(scoringTeam);
    // The other team kicks off again.
    this.pendingKickoff = 1 - scoringTeam;
  }

  halfTime() {
    this.half = 2;
    this.phase = PHASE.HALFTIME;
    this.phaseTimer = MATCH.halfTimePause;
    this.banner = { text: 'HALF TIME', sub: `${TEAMS[0].name} ${this.score[0]} : ${this.score[1]} ${TEAMS[1].name}`, until: this.phaseTimer };
    this.logEvent(`Half time: ${this.score[0]}-${this.score[1]}. Teams swap ends.`);
    this.onWhistle?.('short');
  }

  startSecondHalf() {
    // Teams swap ends: flip every attack direction and formation.
    for (const team of TEAMS) team.attackDir *= -1;
    this.beginKickoff(this.kickoffTeam === 0 ? 1 : 0);
  }

  fullTime() {
    this.phase = PHASE.FULLTIME;
    this.banner = null;
    this.logEvent(`Full time: ${TEAMS[0].name} ${this.score[0]}-${this.score[1]} ${TEAMS[1].name}.`);
    this.onWhistle?.('fulltime');
  }

  throwIn(team, x, y) {
    this.setPiece(team, x, y, 'THROW-IN');
  }

  corner(team, goalLineX, ballY) {
    const x = goalLineX < PITCH.x + PITCH.width / 2 ? PITCH.x + 6 : PITCH.x + PITCH.width - 6;
    const y = ballY < PITCH.y + PITCH.height / 2 ? PITCH.y + 8 : PITCH.y + PITCH.height - 8;
    this.setPiece(team, x, y, 'CORNER');
  }

  goalKick(team) {
    const x = team === 0 ? PITCH.x + 90 : PITCH.x + PITCH.width - 90;
    this.setPiece(team, x, PITCH.y + PITCH.height / 2, 'GOAL KICK');
  }

  setPiece(team, x, y, label) {
    const taker = this.teams[team].reduce((a, b) => (a.distanceTo(x, y) < b.distanceTo(x, y) ? a : b));
    taker.x = x;
    taker.y = y;
    // Face infield, so the ball glued ahead of the taker starts in play.
    taker.facing = Math.atan2(PITCH.y + PITCH.height / 2 - y, PITCH.x + PITCH.width / 2 - x);
    this.ball.reset(x, y);
    this.giveBall(taker);
    this.phase = PHASE.SETPIECE;
    this.phaseTimer = MATCH.setPiecePause;
    this.banner = { text: label, sub: `${TEAMS[team].name} to restart`, until: this.phaseTimer };
    this.logEvent(`${label} — ${TEAMS[team].name}.`);
    if (team === 0) this.switchControlToNearest();
  }
}

// Set-piece restarts and the goal-kick taker stand where the ball is put;
// the corner taker walks to the corner arc.
