import unittest

from shipping import shipping


class Shipping(unittest.TestCase):
    def test_small_order_pays(self):
        self.assertEqual(490, shipping(1000))


if __name__ == "__main__":
    unittest.main()
