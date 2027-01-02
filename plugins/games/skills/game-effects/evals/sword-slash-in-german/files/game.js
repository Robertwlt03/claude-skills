// Pfeiltasten laufen, Leertaste schlägt in Blickrichtung.
const canvas = document.getElementById("view");
const context = canvas.getContext("2d");
const hero = { x: 200, y: 260, facing: 1 };
const REACH = 90; // Pixel vor dem Helden, in denen der Hieb trifft
const COOLDOWN = 0.35; // Sekunden
const keys = new Set();
let gameTime = 0;
let lastSwing = -1;
let before = performance.now();

addEventListener("keydown", ({ code }) => keys.add(code));
addEventListener("keyup", ({ code }) => keys.delete(code));

function swing() {
  if (gameTime - lastSwing < COOLDOWN) return;
  lastSwing = gameTime;
}

function update(dt) {
  gameTime += dt;
  const way = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
  hero.x += way * 220 * dt;
  if (way !== 0) hero.facing = way;
  if (keys.has("Space")) swing();
}

function draw() {
  context.fillStyle = "#eef4f8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#3b4a63";
  context.fillRect(hero.x - 15, hero.y, 30, 80);
}

function frame(now) {
  update(Math.min(0.05, (now - before) / 1000));
  before = now;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
