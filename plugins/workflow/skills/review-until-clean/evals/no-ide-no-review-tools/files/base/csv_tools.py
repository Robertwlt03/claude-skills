"""Small tools for the CSV exports of the shop."""

import csv


def read_rows(path):
    with open(path, newline="") as file:
        return list(csv.reader(file))
