// Everything the eye sees, drawn on one canvas: the stands and crowd, the
// marked pitch, the goals, the two teams, the ball with its shadow and
// trail, and the scoreboard, clock, banners and screens on top.

import { CROWD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { mulberry32 } from './random.js';
import { PHASE } from './match.js';

const STRIPES = ['#2e9e52', '#2a8f4b'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.confetti = [];
    // The crowd is fixed per seat, so the stands look the same every run.
    const rng = mulberry32(20261207);
    this.crowdDots = [];
    for (let row = 0; row < CROWD.rows; row++) {
      for (let col = 0; col < CROWD.cols; col++) {
        this.crowdDots.push({
          x: 30 + col * ((VIEW.width - 60) / CROWD.cols) + rng() * 6,
          y: 18 + row * 11 + rng() * 4,
          top: true,
          phase: rng() * Math.PI * 2,
          color: pickCrowdColor(rng),
        });
        this.crowdDots.push({
          x: 30 + col * ((VIEW.width - 60) / CROWD.cols) + rng() * 6,
          y: VIEW.height - 66 + row * 11 + rng() * 4,
          top: false,
          phase: rng() * Math.PI * 2,
          color: pickCrowdColor(rng),
        });
      }
    }
  }

  draw(match) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawStands(match, ctx);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(match, ctx);
    this.drawBall(match, ctx);
    this.drawConfetti(ctx);
    this.drawScoreboard(match, ctx);
    this.drawBanner(match, ctx);
    if (match.phase === PHASE.TITLE) this.drawTitle(match, ctx);
    if (match.phase === PHASE.FULLTIME) this.drawFullTime(match, ctx);
    if (match.phase === PHASE.PLAYING) this.drawHints(match, ctx);
  }

  drawStands(match, ctx) {
    // Night stands: dark bands top and bottom, floodlight glow corners.
    ctx.fillStyle = '#101828';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const glow = ctx.createRadialGradient(90, 40, 10, 90, 40, 260);
    glow.addColorStop(0, 'rgba(190, 220, 255, 0.20)');
    glow.addColorStop(1, 'rgba(190, 220, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 360, 220);
    const glow2 = ctx.createRadialGradient(VIEW.width - 90, 40, 10, VIEW.width - 90, 40, 260);
    glow2.addColorStop(0, 'rgba(190, 220, 255, 0.20)');
    glow2.addColorStop(1, 'rgba(190, 220, 255, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(VIEW.width - 360, 0, 360, 220);
    ctx.fillStyle = '#1b2a44';
    ctx.fillRect(0, 0, VIEW.width, 84);
    ctx.fillRect(0, VIEW.height - 84, VIEW.width, 84);
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#0b1526';
    ctx.fillRect(0, 84, VIEW.width, 10);
    ctx.fillRect(0, VIEW.height - 94, VIEW.width, 10);
    ctx.fillStyle = '#e8eef7';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DERBY UNDER LIGHTS  •  EMBER CITY vs HARBOR ROVERS', VIEW.width / 2, 80);

    // The crowd: dots that bounce when the excitement is up.
    const excitement = match.excitement;
    for (const dot of this.crowdDots) {
      const jump = excitement > 0.05
        ? Math.abs(Math.sin(this.time * 7 + dot.phase)) * excitement * 7
        : 0;
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x, dot.y - jump, 4, 4);
    }
  }

  drawPitch(ctx) {
    // Mown stripes, then the white markings: boundary, halfway line,
    // centre circle and spot, penalty and six-yard boxes, penalty spots
    // and corner arcs.
    const stripeW = PITCH.width / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = STRIPES[i % 2];
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = PITCH.lineWidth;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Boxes on both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 118, 150, PITCH.height - 236);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 212, 62, PITCH.height - 424);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs: a quarter circle inside each corner of the pitch.
      const corners = [
        { cx: PITCH.x, cy: PITCH.y, a0: 0, a1: Math.PI / 2 },
        { cx: PITCH.x + PITCH.width, cy: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
        { cx: PITCH.x, cy: PITCH.y + PITCH.height, a0: -Math.PI / 2, a1: 0 },
        { cx: PITCH.x + PITCH.width, cy: PITCH.y + PITCH.height, a0: Math.PI, a1: Math.PI * 1.5 },
      ];
      for (const corner of corners) {
        ctx.beginPath();
        ctx.arc(corner.cx, corner.cy, 12, corner.a0, corner.a1);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    // Two goals with netting, drawn as frames beyond each goal line.
    const centerY = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x0, x0 + dir * PITCH.goalDepth), centerY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.strokeRect(Math.min(x0, x0 + dir * PITCH.goalDepth), centerY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      // Netting: a light grid inside the frame.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const gx = x0 + dir * (PITCH.goalDepth * i) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, centerY - PITCH.goalHalf);
        ctx.lineTo(gx, centerY + PITCH.goalHalf);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        const gy = centerY - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.min(x0, x0 + dir * PITCH.goalDepth), gy);
        ctx.lineTo(Math.max(x0, x0 + dir * PITCH.goalDepth), gy);
        ctx.stroke();
      }
    }
  }

  drawPlayers(match, ctx) {
    // Furthest first, so nearer players overlap correctly.
    const all = [...match.teams[0], ...match.teams[1]].sort((a, b) => a.y - b.y);
    for (const player of all) this.drawPlayer(match, player, ctx);
  }

  drawPlayer(match, player, ctx) {
    const team = TEAMS[player.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER.radius * 0.75, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: a shirt circle with a darker ring, shorts below, and the number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + PLAYER.radius * 0.55, PLAYER.radius * 0.42, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y - 1);
    // Facing tick: a short line showing which way the player looks.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.facing) * (PLAYER.radius - 2), player.y + Math.sin(player.facing) * (PLAYER.radius - 2));
    ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius + 6), player.y + Math.sin(player.facing) * (PLAYER.radius + 6));
    ctx.stroke();
    // The controlled player gets a ring and an arrow; the carrier a ball
    // marker is drawn with the ball itself.
    if (player.controlled) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 18);
      ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 8);
      ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 8);
      ctx.closePath();
      ctx.fill();
    }
    if (player.hasBall) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawBall(match, ctx) {
    const ball = match.ball;
    // Trail: fading dots behind a fast ball.
    for (let i = 0; i < ball.trail.length; i++) {
      const point = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.25;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the grass, shrinking as the ball rises.
    const shadowScale = Math.max(0.45, 1 - ball.z / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by its height, with a pentagon patch.
    const by = ball.y - ball.z;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(ball.x - 1.5, by - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Shot power meter above the carrier while charging.
    if (match.phase === PHASE.PLAYING && match.shotCharge > 0 && match.ball.owner === match.controlled) {
      const w = 54;
      const x = match.controlled.x - w / 2;
      const y = match.controlled.y - PLAYER.radius - 30;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 2, y - 2, w + 4, 10);
      ctx.fillStyle = match.shotCharge > 0.66 ? '#ef4444' : '#facc15';
      ctx.fillRect(x, y, w * match.shotCharge, 6);
    }
  }

  spawnConfetti(x, y, colors) {
    for (let i = 0; i < 90; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 260;
      this.confetti.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        life: 1.6 + Math.random() * 0.8,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 3 + Math.random() * 4,
      });
    }
  }

  drawConfetti(ctx) {
    this.confetti = this.confetti.filter((c) => c.life > 0);
    for (const c of this.confetti) {
      c.life -= 1 / 60;
      c.x += c.vx / 60;
      c.y += c.vy / 60;
      c.vy += 260 / 60;
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
  }

  drawScoreboard(match, ctx) {
    // A broadcast-style bar: teams, score, clock and half.
    const w = 460;
    const x = (VIEW.width - w) / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(2, 8, 23, 0.88)';
    roundRect(ctx, x, y, w, 56, 8);
    ctx.fill();
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillRect(x + 8, y + 8, 14, 28);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillRect(x + w - 22, y + 8, 14, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEAMS[0].short, x + 66, y + 23);
    ctx.fillText(TEAMS[1].short, x + w - 66, y + 23);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, x + w / 2 - 40, y + 23);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(match.clockText, x + w / 2 + 78, y + 23);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(match.halfText, x + w / 2, y + 47);
    // Stamina bar for the controlled player, bottom left.
    const stamina = match.controlled.stamina;
    ctx.fillStyle = 'rgba(2, 8, 23, 0.75)';
    roundRect(ctx, 16, VIEW.height - 34, 190, 20, 6);
    ctx.fill();
    ctx.fillStyle = stamina > 35 ? '#4ade80' : '#f87171';
    ctx.fillRect(20, VIEW.height - 30, 130 * (stamina / 100), 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', 156, VIEW.height - 23);
    // Latest event, bottom right.
    ctx.fillStyle = 'rgba(2, 8, 23, 0.75)';
    const eventW = 330;
    roundRect(ctx, VIEW.width - eventW - 16, VIEW.height - 34, eventW, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(match.lastEvent.slice(0, 52), VIEW.width - 26, VIEW.height - 23);
  }

  drawBanner(match, ctx) {
    if (!match.banner || match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME) return;
    const alpha = Math.min(1, match.phaseTimer > 0.4 ? 1 : match.phaseTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(2, 8, 23, 0.72)';
    ctx.fillRect(0, VIEW.height / 2 - 64, VIEW.width, 104);
    ctx.fillStyle = match.banner.text === 'GOAL!' ? '#fde047' : '#f8fafc';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.banner.text, VIEW.width / 2, VIEW.height / 2 - 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(match.banner.sub, VIEW.width / 2, VIEW.height / 2 + 28);
    ctx.restore();
  }

  drawTitle(match, ctx) {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DERBY UNDER LIGHTS', VIEW.width / 2, 250);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText('Ember City  vs  Harbor Rovers  —  5-a-side under the floodlights', VIEW.width / 2, 300);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Move  WASD / Arrows      Sprint  Shift      Pass  Space or Click      Shoot  hold X, release to strike', VIEW.width / 2, 380);
    ctx.fillText('Click a team-mate to control them  •  P pauses  •  M mutes  •  First to the final whistle wins', VIEW.width / 2, 412);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 490);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('A full 90-minute derby in two real minutes. Stamina matters: sprint too much and your legs go.', VIEW.width / 2, 540);
  }

  drawFullTime(match, ctx) {
    ctx.fillStyle = 'rgba(2, 8, 23, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FULL TIME', VIEW.width / 2, 260);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  ${match.score[0]}  –  ${match.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 330);
    ctx.fillStyle = '#fde047';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(match.resultText, VIEW.width / 2, 390);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press R to play the derby again', VIEW.width / 2, 460);
  }

  drawHints(match, ctx) {
    if (match.clock > 12) return;
    ctx.fillStyle = 'rgba(2, 8, 23, 0.7)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move  •  Shift sprint  •  Space pass  •  hold X and release to shoot  •  click to pass there', VIEW.width / 2, VIEW.height - 100);
  }
}

function pickCrowdColor(rng) {
  const roll = rng();
  if (roll < 0.3) return '#e63946';
  if (roll < 0.55) return '#0e7490';
  if (roll < 0.7) return '#f4a261';
  if (roll < 0.85) return '#e2e8f0';
  return '#94a3b8';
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
