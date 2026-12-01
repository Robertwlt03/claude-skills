"""Invoices of the small billing tool."""

from dataclasses import dataclass


@dataclass
class Invoice:
    number: str
    customer: str
    amount: float
