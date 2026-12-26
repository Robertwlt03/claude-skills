from pricing import shipping


class PriceCalculatorBase:
    def calculate(self, cart):
        raise NotImplementedError


class PriceCalculator(PriceCalculatorBase):
    def calculate(self, cart):
        # calculate the sum of all items
        result = 0
        for item in cart["items"]:
            result = result + item["price"] * item["qty"]
        return result


class PriceCalculatorFactory:
    @staticmethod
    def create(kind="default"):
        if kind == "default":
            return PriceCalculator()
        raise ValueError(kind)


def checkout(cart, country):
    if not cart["items"]:
        raise ValueError("cart is empty")
    total = PriceCalculatorFactory.create().calculate(cart)
    return {"total": total, "shipping": shipping(total, country)}
