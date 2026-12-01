import { formatPrice } from "./format.js";

export function cartLine(item) {
  return `${item.quantity} × ${item.name}: ${formatPrice(item.priceCents * item.quantity)}`;
}
