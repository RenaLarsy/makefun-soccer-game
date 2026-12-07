// The ball: position, velocity and height. A shot rises (height with its
// own gravity) while its shadow stays on the grass, so a driven shot reads
// as travelling through the air. Passes stay low and roll.

import { BALL, PITCH } from './config.js';

export class Ball {
  constructor() {
    this.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    this.trail = [];
    this.lastTouch = null; // the team that last touched it
    this.looseTimer = 0; // time since it became loose
    this.owner = null; // the player carrying it, if any
    this.lastOwner = null; // who had it before it came loose
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the grass
    this.vz = 0;
    this.trail = [];
    this.looseTimer = 0;
    this.owner = null;
    this.lastOwner = null;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Kick it in a direction. rise 0..1 lifts the shot off the grass.
  kick(angle, speed, rise = 0) {
    this.owner = null;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.vz = rise * BALL.shotRise;
    this.looseTimer = 0;
  }

  update(dt) {
    if (this.owner) {
      // Glued just ahead of the carrier, in the direction they face.
      const facing = this.owner.facing;
      this.x = this.owner.x + Math.cos(facing) * BALL.dribbleOffset;
      this.y = this.owner.y + Math.sin(facing) * BALL.dribbleOffset;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
    } else {
      this.looseTimer += dt;
      const drag = Math.exp(-BALL.friction * dt);
      this.vx *= drag;
      this.vy *= drag;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.speed < BALL.stopSpeed && this.z === 0) {
        this.vx = 0;
        this.vy = 0;
      }
      // Height: rise, then gravity brings it back to the grass.
      if (this.z > 0 || this.vz > 0) {
        this.z += this.vz * dt;
        this.vz -= BALL.gravity * dt;
        if (this.z <= 0) {
          this.z = 0;
          this.vz = 0;
        }
        if (this.z > BALL.maxHeight) this.z = BALL.maxHeight;
      }
    }
    // A short fading trail, so a fast ball reads at speed.
    this.trail.push({ x: this.x, y: this.y - this.z, z: this.z });
    if (this.trail.length > 10) this.trail.shift();
  }

  // Where the ball is on the grass (its shadow), ignoring height.
  get ground() {
    return { x: this.x, y: this.y };
  }
}
