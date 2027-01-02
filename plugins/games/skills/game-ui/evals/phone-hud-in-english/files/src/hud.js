// Where everything on the HUD stands. All positions are CSS pixels, x and y at the top left.
// state: { bossFight, coins, quest }

const DESIGN_WIDTH = 1920;

export function layout(width, height, state) {
  const s = width / DESIGN_WIDTH;
  const button = (name, x, y) => ({ name, kind: "button", x, y, w: 64 * s, h: 64 * s });
  const label = (name, text, x, y, w) => {
    return { name, kind: "label", text, x, y, w, h: 24 * s, size: 18 * s };
  };

  const elements = [
    label("health", "Health 100", 20 * s, 20 * s, 220 * s),
    label("coins", `Coins ${state.coins}`, 20 * s, 60 * s, 220 * s),
    label("wave", "Wave 3", 20 * s, 100 * s, 220 * s),
    label("kills", "Kills 27", 20 * s, 140 * s, 220 * s),
    label("fps", "60 FPS", 20 * s, 180 * s, 220 * s),
    label("quest", state.quest, width / 2 - 200 * s, 60 * s, 400 * s),
    button("shop", 40 * s, height - 200 * s),
    button("bag", 120 * s, height - 200 * s),
    button("settings", width - 84 * s, 20 * s),
    button("attack", width - 180 * s, height - 180 * s),
    button("dash", width - 110 * s, height - 180 * s),
  ];
  if (state.bossFight) {
    elements.push(label("boss", "Stone Giant", width / 2 - 300 * s, 50 * s, 600 * s));
  }
  return elements;
}
