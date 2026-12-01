import unittest
from datetime import date

from tasks import Task


class TaskTests(unittest.TestCase):
    def test_a_task_has_no_tags_at_first(self):
        self.assertEqual(Task("Mow", date(2026, 11, 19)).tags, [])
