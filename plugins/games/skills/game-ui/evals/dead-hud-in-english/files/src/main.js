import { showHud } from "./hud.js";
import { hitSlime } from "./rules.js";
import { playHit, playMusicNote } from "./sound.js";

const canvas = document.getElementById("game");
const pen = canvas.getContext("2d");
let shake = 0;
let step = 0;

canvas.addEventListener("pointerdown", () => {
  hitSlime();
  playHit();
  if (step === 0) setInterval(() => playMusicNote((step += 1)), 600);
  shake = 12;
  showHud();
});

function draw() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const offset = () => (Math.random() - 0.5) * shake;
  pen.fillStyle = "#3c7a3a";
  pen.beginPath();
  pen.arc(canvas.width / 2 + offset(), canvas.height / 2 + offset(), 60, 0, Math.PI * 2);
  pen.fill();
  shake *= 0.9;
  requestAnimationFrame(draw);
}
draw();
