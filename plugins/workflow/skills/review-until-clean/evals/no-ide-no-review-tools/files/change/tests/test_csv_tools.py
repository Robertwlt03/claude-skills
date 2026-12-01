import os
import tempfile
import unittest

from csv_tools import largest_file, read_rows, summarize, to_report


def written(text):
    path = os.path.join(tempfile.mkdtemp(), "export.csv")
    with open(path, "w") as file:
        file.write(text)
    return path


class CsvTests(unittest.TestCase):
    def test_rows(self):
        self.assertEqual(read_rows(written("a,1\n")), [["a", "1"]])

    def test_summarize(self):
        header, totals = summarize(written("item,price\nball,2\nball,3\ntee,1\n"))
        self.assertEqual(header, ["item", "price"])
        self.assertEqual(totals, {"ball": 5.0, "tee": 1.0})

    def test_report(self):
        self.assertEqual(to_report({"tee": 1.0, "ball": 5.0}), "ball: 5.0\ntee: 1.0\n")

    def test_largest(self):
        small, big = written("a\n"), written("a\nb\nc\n")
        self.assertEqual(largest_file([small, big]), big)
