// Keyboard and mouse state, kept in one place so the game loop reads input
// without touching the DOM. Movement keys, sprint, pass, shoot (with a
// charge while held), pause, mute and restart live here.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.shootHeldTime = 0;
    this.shootReleased = false;
    this.shootPower = 0;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.justPressed.add(event.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.mouse.clicked = true;
    });
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  pressed(...codes) {
    return codes.some((code) => this.justPressed.has(code));
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  get sprinting() {
    return this.down('ShiftLeft', 'ShiftRight');
  }

  get passPressed() {
    return this.pressed('Space');
  }

  get shootHeld() {
    return this.down('KeyX', 'KeyK');
  }

  get shootJustReleased() {
    return this.shootReleased;
  }

  consumeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked ? { x: this.mouse.clickX, y: this.mouse.clickY } : null;
  }

  // Called once a frame: tracks how long shoot has been held and whether
  // it was released this frame, then clears the edge-triggered presses.
  endFrame(dt) {
    if (this.shootHeld) {
      this.shootHeldTime += dt;
    } else if (this.shootHeldTime > 0) {
      this.shootReleased = true;
      this.shootPower = Math.min(1, this.shootHeldTime / 0.7);
      this.shootHeldTime = 0;
    } else {
      this.shootReleased = false;
      this.shootPower = 0;
    }
    this.justPressed.clear();
  }
}
