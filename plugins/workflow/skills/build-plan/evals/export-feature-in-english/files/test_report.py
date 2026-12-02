import unittest

from report import summarize


class SummarizeTest(unittest.TestCase):
    def test_sums_per_project(self):
        entries = [
            {"project": "a", "date": "2027-01-04", "hours": 2.0},
            {"project": "a", "date": "2027-01-05", "hours": 1.5},
            {"project": "b", "date": "2027-01-05", "hours": 3.0},
        ]
        self.assertEqual(summarize(entries), {"a": 3.5, "b": 3.0})


if __name__ == "__main__":
    unittest.main()
