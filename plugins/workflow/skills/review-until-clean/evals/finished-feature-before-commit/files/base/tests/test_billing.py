import unittest

from billing import Invoice


class InvoiceTests(unittest.TestCase):
    def test_an_invoice_keeps_its_amount(self):
        self.assertEqual(Invoice("A-1", "Golf Club", 12.5).amount, 12.5)
