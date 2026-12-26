import unittest

from checkout import checkout
from mail import order_mail

CART = {"items": [{"price": 10.0, "qty": 2}]}


class ShopTest(unittest.TestCase):
    def test_checkout(self):
        self.assertEqual(checkout(CART, "DE"), {"total": 20.0, "shipping": 4.9})

    def test_empty_cart(self):
        with self.assertRaises(ValueError):
            checkout({"items": []}, "DE")

    def test_mail(self):
        self.assertIn("Sum: 24.90 EUR", order_mail(CART, "DE"))


if __name__ == "__main__":
    unittest.main()
