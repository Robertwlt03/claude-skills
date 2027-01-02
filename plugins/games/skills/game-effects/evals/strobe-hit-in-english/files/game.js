// Click to hit the boss. Clicks come in at up to ten a second.
const canvas = document.getElementById("view");
const context = canvas.getContext("2d");
const hero = { x: 330, y: 380, width: 40, height: 100 };
const boss = { x: 560, y: 260, width: 180, height: 220, life: 500 };
const DAMAGE = 5;

export function hit() {
  boss.life = Math.max(0, boss.life - DAMAGE);
}

canvas.addEventListener("pointerdown", hit);

function frame() {
  context.fillStyle = "#26303a";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#8fb7d9";
  context.fillRect(hero.x, hero.y, hero.width, hero.height);
  context.fillStyle = "#8a4b5c";
  context.fillRect(boss.x, boss.y, boss.width, boss.height);
  context.fillStyle = "#fff";
  context.fillText(`Boss ${boss.life}`, boss.x, boss.y - 12);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
