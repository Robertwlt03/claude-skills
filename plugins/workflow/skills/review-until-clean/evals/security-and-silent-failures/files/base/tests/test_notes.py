import unittest

from notes import add_note, connect, delete_note, list_notes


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
