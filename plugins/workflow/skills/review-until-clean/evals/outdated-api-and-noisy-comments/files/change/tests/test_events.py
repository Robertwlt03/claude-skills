import unittest

from events import new_event, recent, stamp


class NewEventTest(unittest.TestCase):
    def test_an_event_has_its_name(self):
        self.assertEqual(new_event("deploy"), {"name": "deploy"})


class StampTest(unittest.TestCase):
    def test_a_stamped_event_is_recent(self):
        event = stamp(new_event("deploy"))
        self.assertEqual(recent([event]), [event])


if __name__ == "__main__":
    unittest.main()
