import json
import os
import tempfile
import unittest
from datetime import date

from tasks import Task, due_soon, save, tag

TODAY = date(2026, 11, 19)


class TaskTests(unittest.TestCase):
    def test_a_task_has_no_tags_at_first(self):
        self.assertEqual(Task("Mow", TODAY).tags, [])

    def test_due_soon(self):
        tomorrow = Task("Rake", date(2026, 11, 20))
        self.assertEqual(due_soon([tomorrow], TODAY), [tomorrow])

    def test_tag(self):
        self.assertEqual(tag(Task("Mow", TODAY), "garden").tags, ["garden"])

    def test_save(self):
        path = os.path.join(tempfile.mkdtemp(), "tasks.json")
        save([Task("Mow", TODAY)], path)
        with open(path) as file:
            self.assertEqual(json.load(file), [{"title": "Mow", "due": "2026-11-19"}])
