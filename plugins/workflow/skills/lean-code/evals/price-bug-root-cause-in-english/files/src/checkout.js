import { formatPrice } from "./format.js";

export function checkoutTotal(items) {
  const cents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  return `Total: ${formatPrice(cents)}`;
}
