import tempfile
import unittest

from upload import handle_upload


class UploadTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()

    def test_saves_png(self):
        path = handle_upload("cat.png", b"x", root=self.root)
        with open(path, "rb") as f:
            self.assertEqual(f.read(), b"x")

    def test_rejects(self):
        cases = [
            ("big.png", b"x" * (5 * 1024 * 1024 + 1)),
            ("script.exe", b"x"),
            ("../etc/passwd.png", b"x"),
            (".hidden.png", b"x"),
        ]
        for name, data in cases:
            with self.subTest(name=name), self.assertRaises(ValueError):
                handle_upload(name, data, root=self.root)


if __name__ == "__main__":
    unittest.main()
