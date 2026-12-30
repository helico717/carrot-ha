"""Folder explorer for the parking recording save location: lists, reads and creates folders only."""
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location('parking_storage', 'custom_components/carrot_ha/parking_storage.py')
ps = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ps)

MOUNTS = """/dev/sda8 /media ext4 rw 0 0
systemd-1 /media/Synology autofs rw 0 0
192.168.0.187:/volume1/surveillance /media/Synology nfs rw 0 0
//192.168.0.42/rec\\040cam /share/Cam cifs rw 0 0
192.168.0.187:/volume1/x /mnt/other nfs rw 0 0
"""


class MountTests(unittest.TestCase):
    def test_lists_network_shares_under_media_and_share_only(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d, 'mounts'); f.write_text(MOUNTS, encoding='utf-8')
            got = ps.network_mounts(str(f))
        self.assertEqual(got, [
            {'name': 'Synology', 'path': '/media/Synology', 'server': '192.168.0.187', 'share': '/volume1/surveillance'},
            {'name': 'Cam', 'path': '/share/Cam', 'server': '192.168.0.42', 'share': '/rec cam'},
        ])

    def test_folder_names(self):
        for bad in ('', '.hidden', 'a/b', 'a\\b', 'x:y', 'a' * 65):
            self.assertFalse(ps.FOLDER_NAME_RE.match(bad), bad)
        for good in ('parking', '주차 녹화', 'rec-2026'):
            self.assertTrue(ps.FOLDER_NAME_RE.match(good), good)

    def test_source_has_no_delete_or_mount(self):
        src = Path('custom_components/carrot_ha/parking_storage.py').read_text(encoding='utf-8')
        for word in ('rmdir(', 'unlink(', 'rmtree', '.remove(', '.rename(', '.replace(', 'subprocess', 'os.system'):
            self.assertNotIn(word, src)


@unittest.skipIf(os.name == 'nt', 'POSIX paths')
class BrowseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        (root / 'media' / 'carrot_ha').mkdir(parents=True)
        (root / 'media' / '.hidden').mkdir()
        (root / 'media' / 'nas').mkdir()
        (root / 'media' / 'nas' / 'rec').mkdir()
        os.symlink(root / 'media' / 'carrot_ha', root / 'media' / 'link')
        self.media = str(root / 'media')
        self.mounts = root / 'mounts'
        self.mounts.write_text(f'host:/v {self.media}/nas nfs rw 0 0\n', encoding='utf-8')
        self.old = ps.LOCAL_ROOTS
        ps.LOCAL_ROOTS = (('미디어', self.media),)

    def tearDown(self):
        ps.LOCAL_ROOTS = self.old
        self.tmp.cleanup()

    def test_local_browse_hides_hidden_links_and_network_mounts(self):
        r = ps.browse('local', self.media, str(self.mounts))
        self.assertEqual([d['name'] for d in r['dirs']], ['carrot_ha'])
        self.assertEqual(r['crumbs'], [{'name': '미디어', 'path': self.media}])
        with self.assertRaises(ValueError):
            ps.browse('local', self.media + '/nas', str(self.mounts))
        for bad in (self.media + '/../etc', self.media + '/.hidden', self.media + '/link', '/etc'):
            with self.assertRaises(ValueError):
                ps.browse('local', bad, str(self.mounts))

    def test_nas_browse_and_mkdir(self):
        r = ps.browse('nas', self.media + '/nas', str(self.mounts))
        self.assertEqual([d['name'] for d in r['dirs']], ['rec'])
        made = ps.mkdir('nas', self.media + '/nas/rec', '주차', str(self.mounts))
        self.assertTrue(Path(made['path']).is_dir())
        with self.assertRaises(ValueError):
            ps.mkdir('nas', self.media + '/nas/rec', '주차', str(self.mounts))
        with self.assertRaises(ValueError):
            ps.mkdir('nas', self.media + '/carrot_ha', 'x', str(self.mounts))


if __name__ == '__main__':
    unittest.main()
