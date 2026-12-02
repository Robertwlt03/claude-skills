const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const GRAVITY = 1800; // px/s²
const JUMP_SPEED = 620; // px/s
const RUN_SPEED = 200; // px/s
const platforms = [
  { x: 0, y: 240, w: 200, h: 30 },
  { x: 260, y: 200, w: 120, h: 16 },
  { x: 400, y: 150, w: 80, h: 16 },
];
const player = { x: 40, y: 200, w: 16, h: 20, vx: 0, vy: 0, onGround: false };
const keys = new Set();

addEventListener("keydown", e => keys.add(e.code));
addEventListener("keyup", e => keys.delete(e.code));

function update(dt) {
  player.vx = (keys.has("ArrowRight") - keys.has("ArrowLeft")) * RUN_SPEED;
  if (keys.has("Space") && player.onGround) {
    player.vy = -JUMP_SPEED;
  }
  player.vy += GRAVITY * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.onGround = false;
  for (const p of platforms) {
    const overlapX = player.x + player.w > p.x && player.x < p.x + p.w;
    const falling = player.vy >= 0;
    const wasAbove = player.y + player.h - player.vy * dt <= p.y;
    if (overlapX && falling && wasAbove && player.y + player.h >= p.y) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  }
  if (player.y > canvas.height) Object.assign(player, { x: 40, y: 200, vy: 0 });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#4a5a6a";
  for (const p of platforms) ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(player.x, player.y, player.w, player.h);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
