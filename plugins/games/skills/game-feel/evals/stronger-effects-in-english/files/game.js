const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Hit the anvil with Space while the marker is over it. The middle of the bar is a perfect blow.
const MARKER_SPEED = 1.1; // bar lengths per second
const HIT_ZONE = 0.16; // distance from the middle that still counts as a hit
const PERFECT_ZONE = 0.04;
const POINTS = { miss: 0, hit: 1, perfect: 3 };

const game = { marker: 0, direction: 1, score: 0, shake: 0, flash: 0 };

addEventListener("keydown", e => {
  if (e.code === "Space" && !e.repeat) strike();
});

function judge(marker) {
  const distance = Math.abs(marker - 0.5);
  if (distance <= PERFECT_ZONE) return "perfect";
  return distance <= HIT_ZONE ? "hit" : "miss";
}

function strike() {
  const result = judge(game.marker);
  game.score += POINTS[result];
  playImpact();
}

function playImpact() {
  game.shake = 3;
  game.flash = 0.08;
}

function update(dt) {
  game.marker += game.direction * MARKER_SPEED * dt;
  if (game.marker > 1 || game.marker < 0) {
    game.marker = Math.min(1, Math.max(0, game.marker));
    game.direction *= -1;
  }
  game.shake = Math.max(0, game.shake - 20 * dt);
  game.flash = Math.max(0, game.flash - dt);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  ctx.fillStyle = "#4a5a6a";
  ctx.fillRect(200, 130, 80, 40);
  ctx.fillRect(90, 210, 300, 10);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(90 + game.marker * 300 - 3, 202, 6, 26);
  ctx.fillText(String(game.score), 236, 60);
  ctx.restore();
  if (game.flash > 0) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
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
