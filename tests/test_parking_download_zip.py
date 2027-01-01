"""The recording download must be a valid ZIP that is produced piece by piece."""
import ast
import io
from pathlib import Path
import tempfile
import unittest
import zipfile

SOURCE = Path(__file__).parents[1] / "custom_components" / "carrot_ha" / "parking_recorder_http.py"


def _load():
    tree = ast.parse(SOURCE.read_text(encoding="utf-8"))
    body = [n for n in tree.body if getattr(n, "name", "") in ("_ZipSink", "_zip_chunks")]
    scope = {"zipfile": zipfile, "Path": Path}
    exec(compile(ast.Module(body, []), str(SOURCE), "exec"), scope)
    return scope["_zip_chunks"]


class DownloadZip(unittest.TestCase):
    def test_pieces_make_the_same_files(self):
        with tempfile.TemporaryDirectory() as folder:
            files = []
            for i in range(3):
                path = Path(folder) / f"wide_{i}.mp4"
                path.write_bytes(bytes([i]) * (250_000 + i))
                files.append(path)
            pieces = list(_load()(files, 100_000))
            self.assertLess(max(map(len, pieces)), 101_000)
            self.assertTrue(all(pieces))
            with zipfile.ZipFile(io.BytesIO(b"".join(pieces))) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual([p.name for p in files], archive.namelist())
                for path in files:
                    self.assertEqual(path.read_bytes(), archive.read(path.name))


if __name__ == "__main__":
    unittest.main()
