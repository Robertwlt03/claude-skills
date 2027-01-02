// Shows the state of the game on the page.
import { state } from "./rules.js";

const coins = document.getElementById("coin-count");

export function showHud() {
  if (coins) coins.textContent = state.coins;
}
