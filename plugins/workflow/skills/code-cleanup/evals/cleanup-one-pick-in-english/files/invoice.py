def invoice_lines(cart, country):
    total = sum(i["price"] * i["qty"] for i in cart["items"])
    # shipping
    if country == "DE":
        ship = 0 if total > 50 else 4.9
    else:
        ship = round(12.5 + total * 0.01, 2)
    return [("Goods", total), ("Shipping", ship), ("Sum", round(total + ship, 2))]
