"""Shipping costs in cents."""

FREE_FROM = 5000
COSTS = 490


def shipping(total):
    """Costs for an order; free from 50 euros on."""
    return 0 if total > FREE_FROM else COSTS
