"""Parking memo: note and photos stored in HA, removed once the car is beyond 300 m."""
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('parking_memo', 'custom_components/carrot_ha/parking_memo.py')
pm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pm)

JPEG = b'\xff\xd8\xff\xe0' + b'0' * 64
HERE = (37.566535, 126.977969)


class ParkingMemoTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / 'memo'
        self.memo = pm.ParkingMemo(self.root)

    def tearDown(self):
        self.tmp.cleanup()

    def test_text_is_kept_across_restarts_without_exposing_coordinates(self):
        out = self.memo.set_text('  B2   C-14 기둥 \n 엘리베이터 옆 ', *HERE)
        self.assertEqual(out['text'], 'B2 C-14 기둥\n엘리베이터 옆')
        self.assertTrue(out['has_location'])
        self.assertNotIn('latitude', out)
        again = pm.ParkingMemo(self.root)
        self.assertEqual(again.public()['text'], 'B2 C-14 기둥\n엘리베이터 옆')

    def test_one_photo_is_kept_and_a_new_one_replaces_it(self):
        first = self.memo.add_photo(JPEG, *HERE)['photos'][0]
        second_jpeg = JPEG + b'1'
        out = self.memo.add_photo(second_jpeg, *HERE)
        self.assertEqual(len(out['photos']), 1)
        self.assertNotEqual(out['photos'][0], first)
        self.assertEqual(self.memo.load_photo(out['photos'][0]), (second_jpeg, 'image/jpeg'))
        self.assertEqual(sorted(p.suffix for p in self.root.iterdir()), ['.jpg', '.json'])
        with self.assertRaisesRegex(ValueError, 'photo_type'):
            pm.ParkingMemo(Path(self.tmp.name) / 'other').add_photo(b'<html>', *HERE)
        self.memo.clear()
        self.assertIsNone(self.memo.public())
        self.assertEqual(list(self.root.iterdir()), [])

    def test_empty_text_without_photos_removes_the_memo(self):
        self.memo.set_text('B2', *HERE)
        self.assertIsNone(self.memo.set_text('   ', *HERE))
        self.assertFalse(self.memo.active)

    def test_last_photo_removed_without_text_removes_the_memo(self):
        photo = self.memo.add_photo(JPEG, *HERE)['photos'][0]
        self.assertIsNone(self.memo.delete_photo(photo))
        self.assertFalse(self.memo.active)

    def test_clears_only_beyond_the_distance_limit(self):
        self.memo.set_text('B2', *HERE)
        self.assertFalse(self.memo.should_clear(*HERE))
        self.assertFalse(self.memo.should_clear(HERE[0] + 0.0018, HERE[1]))   # about 200 m
        self.assertTrue(self.memo.should_clear(HERE[0] + 0.0036, HERE[1]))    # about 400 m
        self.assertFalse(self.memo.should_clear(None, None))
        self.assertFalse(self.memo.should_clear(0, 0))

    def test_memo_without_position_takes_the_first_known_one(self):
        self.memo.set_text('B2', None, None)
        self.assertFalse(self.memo.public()['has_location'])
        self.assertFalse(self.memo.should_clear(HERE[0] + 1, HERE[1]))
        self.memo.add_photo(JPEG, *HERE)
        self.assertTrue(self.memo.public()['has_location'])
        self.assertTrue(self.memo.should_clear(HERE[0] + 0.01, HERE[1]))


if __name__ == '__main__':
    unittest.main()
