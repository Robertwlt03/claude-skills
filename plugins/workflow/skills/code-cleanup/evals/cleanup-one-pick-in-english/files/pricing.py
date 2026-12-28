"""Prices for the shop."""


def shipping(total, country):
    if country == "DE":
        if total >= 50:
            return 0
        return 4.9
    return round(12.5 + total * 0.01, 2)
