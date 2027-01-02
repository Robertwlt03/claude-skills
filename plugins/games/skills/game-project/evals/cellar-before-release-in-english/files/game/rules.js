// Cellar: find the keys of a room, then reach the door before the lamp is empty.
const ROOMS = [
  ["#########", "#P..k...#", "#..##...#", "#......D#", "#########"],
  ["#########", "#P.#..k.#", "#..#.##.#", "#k.....D#", "#########"],
  ["#########", "#P..#...#", "#.k.#.###", "#...#.#k#", "#k....###", "#......D#", "#########"],
];
const LAMP = 60;
const SAVE_VERSION = 2;

function createGame(saved) {
  let drain = 1;
  const game = { state: null };

  function enter(room) {
    const keys = [];
    let player, door;
    ROOMS[room].forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === "P") player = { x, y };
      if (cell === "D") door = { x, y };
      if (cell === "k") keys.push({ x, y });
    }));
    const coins = game.state ? game.state.coins : 0;
    game.state = { phase: "play", room, player, door, keys, coins, lamp: LAMP };
  }

  game.move = (dx, dy) => {
    const s = game.state;
    if (s.phase !== "play") return;
    const x = s.player.x + dx, y = s.player.y + dy;
    if (ROOMS[s.room][y][x] === "#") return;
    s.player = { x, y };
    s.lamp -= drain;
    const found = s.keys.findIndex(k => k.x === x && k.y === y);
    if (found >= 0) { s.keys.splice(found, 1); s.coins += 5; }
    if (x === s.door.x && y === s.door.y && s.keys.length === 0) {
      if (s.room === ROOMS.length - 1) { s.phase = "won"; return; }
      drain += 1;
      enter(s.room + 1);
      return;
    }
    if (s.lamp <= 0) s.phase = "lost";
  };

  game.restart = () => { game.state = null; enter(0); };
  game.save = () => JSON.stringify({
    version: SAVE_VERSION, room: game.state.room, coins: game.state.coins,
  });

  enter(0);
  if (saved) {
    const data = JSON.parse(saved);
    if (data.version === SAVE_VERSION) {
      drain = data.room + 1;
      enter(data.room);
      game.state.coins = data.coins;
    }
  }
  return game;
}

if (typeof module !== "undefined") module.exports = { createGame, ROOMS, LAMP, SAVE_VERSION };
