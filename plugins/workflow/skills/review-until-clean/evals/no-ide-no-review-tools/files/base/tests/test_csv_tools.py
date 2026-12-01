import os
import tempfile
import unittest

from csv_tools import read_rows


def written(text):
    path = os.path.join(tempfile.mkdtemp(), "export.csv")
    with open(path, "w") as file:
        file.write(text)
    return path


class CsvTests(unittest.TestCase):
    def test_rows(self):
        self.assertEqual(read_rows(written("a,1\n")), [["a", "1"]])
