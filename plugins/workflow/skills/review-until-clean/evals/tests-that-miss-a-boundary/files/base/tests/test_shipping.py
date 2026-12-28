import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from shipping import shipping_cost


class ShippingTest(unittest.TestCase):
    def test_small_parcel(self):
        self.assertEqual(shipping_cost(1000, 500), 490)


if __name__ == "__main__":
    unittest.main()
