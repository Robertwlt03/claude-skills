import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from shipping import shipping_cost


class ShippingTest(unittest.TestCase):
    def test_small_parcel(self):
        self.assertEqual(shipping_cost(1000, 500), 490)

    def test_heavy_parcel(self):
        self.assertEqual(shipping_cost(1000, 9000), 890)

    def test_large_order_is_free(self):
        self.assertEqual(shipping_cost(20000, 500), 0)


if __name__ == "__main__":
    unittest.main()
