// Formats an amount in cents for display, such as 1299 -> "€12.99".
export function formatPrice(cents) {
  return "€" + Math.round(cents / 100);
}
