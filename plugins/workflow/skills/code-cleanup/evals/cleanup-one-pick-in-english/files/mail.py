from invoice import invoice_lines


def order_mail(cart, country):
    lines = invoice_lines(cart, country)
    return "\n".join(f"{name}: {value:.2f} EUR" for name, value in lines)


def old_order_mail(cart):
    return "Thank you for your order"
