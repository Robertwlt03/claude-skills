import { stickArea } from "./controls.js";
import { layout } from "./hud.js";

const canvas = document.getElementById("game");
const pen = canvas.getContext("2d");
const state = { bossFight: false, coins: 1234567890, quest: "Defeat 10 slimes in the cave" };
let stick = { x: 0, y: 0 };

function draw() {
  const { innerWidth: width, innerHeight: height } = window;
  const sharp = window.devicePixelRatio || 1;
  canvas.width = width * sharp;
  canvas.height = height * sharp;
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.fillStyle = "#6fae5a";
  pen.fillRect(0, 0, width, height);
  for (const item of layout(width, height, state)) {
    pen.fillStyle = item.kind === "button" ? "#20242f" : "#ffffff";
    if (item.kind === "button") pen.fillRect(item.x, item.y, item.w, item.h);
    else {
      pen.font = `${item.size}px sans-serif`;
      pen.fillText(item.text, item.x, item.y + item.size, item.w);
    }
  }
  requestAnimationFrame(draw);
}

canvas.addEventListener("pointerdown", ({ clientX: x, clientY: y }) => {
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const pressed = layout(window.innerWidth, window.innerHeight, state).find(
    (item) => item.kind === "button" && inside(item),
  );
  if (pressed) console.log(`pressed ${pressed.name}`);
  else if (inside(stickArea(window.innerHeight))) stick = { x, y };
});

draw();
