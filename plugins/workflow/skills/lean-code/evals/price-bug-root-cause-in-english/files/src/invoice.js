import { formatPrice } from "./format.js";

export function invoiceFooter(totalCents, taxCents) {
  return `Net ${formatPrice(totalCents - taxCents)}, tax ${formatPrice(taxCents)}`;
}
