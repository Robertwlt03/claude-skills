import io
import json
import unittest
from unittest import mock

import weather


def fake_response(*_args, **_kwargs):
    body = {"days": [{"date": "2027-01-10", "max": 4}]}
    return io.BytesIO(json.dumps(body).encode())


class SummaryTest(unittest.TestCase):
    def test_summary(self):
        with mock.patch("urllib.request.urlopen", fake_response):
            self.assertEqual(weather.summary("Leipzig"), "2027-01-10: 4°C")


if __name__ == "__main__":
    unittest.main()
