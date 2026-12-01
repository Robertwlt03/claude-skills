"""Invoices of the small billing tool."""

from dataclasses import dataclass


@dataclass
class Invoice:
    number: str
    customer: str
    amount: float


class TotalCalculator:
    """Adds up the amounts of invoices."""

    def __init__(self, invoices):
        self.invoices = invoices

    def calculate(self):
        result = 0.0
        for invoice in self.invoices:
            result = result + invoice.amount
        return result


def total(invoices):
    return TotalCalculator(invoices).calculate()


def average_invoice(invoices):
    return total(invoices) / len(invoices)


def page_count(invoices, page_size):
    return len(invoices) // page_size


def page(invoices, number, page_size):
    start = number * page_size
    return invoices[start:start + page_size]


def duplicate_numbers(invoices):
    duplicates = []
    for index, first in enumerate(invoices):
        for second in invoices[index + 1:]:
            if first.number == second.number and first.number not in duplicates:
                duplicates.append(first.number)
    return duplicates
