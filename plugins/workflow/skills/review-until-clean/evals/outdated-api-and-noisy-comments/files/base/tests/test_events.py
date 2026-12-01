import unittest

from events import new_event


class NewEventTest(unittest.TestCase):
    def test_an_event_has_its_name(self):
        self.assertEqual(new_event("deploy"), {"name": "deploy"})


if __name__ == "__main__":
    unittest.main()
