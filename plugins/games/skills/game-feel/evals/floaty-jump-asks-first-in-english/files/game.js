const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const GRAVITY = 700; // px/s²
const JUMP_SPEED = 420; // px/s
const RUN_SPEED = 170; // px/s
// Level 1: the last gap is as wide as a full jump allows.
const platforms = [
  { x: 0, y: 220, w: 200, h: 60 },
  { x: 290, y: 200, w: 120, h: 80 },
  { x: 604, y: 200, w: 200, h: 80 },
];
const player = { x: 40, y: 190, w: 16, h: 20, vx: 0, vy: 0, onGround: false };
const camera = { x: 0 };
const keys = new Set();

addEventListener("keydown", e => {
  keys.add(e.code);
  if (e.code === "Space" && !e.repeat && player.onGround) player.vy = -JUMP_SPEED;
});
addEventListener("keyup", e => keys.delete(e.code));

function update(dt) {
  player.vx = (keys.has("ArrowRight") - keys.has("ArrowLeft")) * RUN_SPEED;
  player.vy += GRAVITY * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.onGround = false;
  for (const p of platforms) {
    const overlapX = player.x + player.w > p.x && player.x < p.x + p.w;
    const wasAbove = player.y + player.h - player.vy * dt <= p.y;
    if (overlapX && player.vy >= 0 && wasAbove && player.y + player.h >= p.y) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  }
  if (player.y > canvas.height) Object.assign(player, { x: 40, y: 190, vy: 0 });
  camera.x += (player.x - 200 - camera.x) * 0.1;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(-camera.x, 0);
  ctx.fillStyle = "#4a5a6a";
  for (const p of platforms) ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(player.x, player.y, player.w, player.h);
  ctx.restore();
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
