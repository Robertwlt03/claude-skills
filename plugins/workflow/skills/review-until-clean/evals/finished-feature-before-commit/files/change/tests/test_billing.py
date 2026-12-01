import unittest

from billing import Invoice, average_invoice, duplicate_numbers, page, page_count, total

INVOICES = [Invoice(f"A-{n}", "Golf Club", 10.0 * n) for n in range(1, 7)]


class InvoiceTests(unittest.TestCase):
    def test_an_invoice_keeps_its_amount(self):
        self.assertEqual(Invoice("A-1", "Golf Club", 12.5).amount, 12.5)

    def test_total_adds_all_amounts(self):
        self.assertEqual(total(INVOICES), 210.0)

    def test_average(self):
        self.assertEqual(average_invoice(INVOICES[:2]), 15.0)

    def test_pages(self):
        self.assertEqual(page_count(INVOICES, 3), 2)
        self.assertEqual([i.number for i in page(INVOICES, 1, 3)], ["A-4", "A-5", "A-6"])

    def test_duplicates(self):
        twice = INVOICES + [Invoice("A-2", "Golf Club", 5.0)]
        self.assertEqual(duplicate_numbers(twice), ["A-2"])
