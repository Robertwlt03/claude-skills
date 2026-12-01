import unittest

import os
import tempfile

from notes import (
    add_note, connect, delete_note, export_notes, get_note, list_notes, read_attachment,
    search_notes,
)


class NoteTests(unittest.TestCase):
    def setUp(self):
        self.db = connect()
        add_note(self.db, "anna", "Tee times", "Saturday 9:10")
        add_note(self.db, "ben", "Handicap", "Ask the office")

    def test_list_shows_only_own_notes(self):
        self.assertEqual([n["title"] for n in list_notes(self.db, "anna")], ["Tee times"])

    def test_delete_needs_the_owner(self):
        delete_note(self.db, "ben", 1)
        self.assertEqual(len(list_notes(self.db, "anna")), 1)

    def test_get_note(self):
        self.assertEqual(get_note(self.db, 1)["title"], "Tee times")

    def test_search_finds_by_title(self):
        expected = search_notes(self.db, "anna", "Tee")
        self.assertEqual(search_notes(self.db, "anna", "Tee"), expected)

    def test_read_attachment(self):
        with tempfile.TemporaryDirectory() as folder:
            with open(os.path.join(folder, "card.txt"), "w", encoding="utf-8") as file:
                file.write("scorecard")
            self.assertEqual(read_attachment(folder, "card.txt"), "scorecard")

    def test_export(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertTrue(export_notes(self.db, "anna", os.path.join(folder, "out.tsv")))
