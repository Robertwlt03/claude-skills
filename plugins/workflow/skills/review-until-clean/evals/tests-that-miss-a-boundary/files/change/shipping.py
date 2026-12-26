"""Shipping prices of the shop."""

FREE_FROM_CENTS = 5000
LIGHT_UP_TO_GRAMS = 2000


def shipping_cost(order_cents: int, grams: int) -> int:
    if order_cents >= FREE_FROM_CENTS:
        return 0
    if grams <= LIGHT_UP_TO_GRAMS:
        return 490
    return 890
