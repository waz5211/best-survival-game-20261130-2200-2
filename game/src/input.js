// input.js — keyboard and mouse state, in one place. The game reads this
// module instead of touching DOM events directly.

export const keys = new Set(); // keys currently held down
const pressed = new Set(); // keys pressed since the last frame ended
export const mouse = {
  x: 0, // canvas-space coordinates
  y: 0,
  worldX: 0, // world-space coordinates, filled in by main.js each frame
  worldY: 0,
  down: false,
  clicked: false, // true for exactly one frame after a press
  rightClicked: false,
};

let canvasEl = null;

export function bindInput(canvas) {
  canvasEl = canvas;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
    if (e.button === 2) mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function keyPressed(code) {
  if (!pressed.has(code)) return false;
  pressed.delete(code); // consume, so one press fires once
  return true;
}

export function keyDown(code) {
  return keys.has(code);
}

// Call at the end of every frame: single-frame flags expire.
export function endFrameInput() {
  mouse.clicked = false;
  mouse.rightClicked = false;
  pressed.clear();
}

// Movement vector from WASD / arrows, normalised.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keyDown('KeyA') || keyDown('ArrowLeft')) x -= 1;
  if (keyDown('KeyD') || keyDown('ArrowRight')) x += 1;
  if (keyDown('KeyW') || keyDown('ArrowUp')) y -= 1;
  if (keyDown('KeyS') || keyDown('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function canvasElement() {
  return canvasEl;
}
