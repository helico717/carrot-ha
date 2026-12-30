"""Videos converted on the PC start at zero, like the ones the device sends."""
import importlib.util
import tempfile
import unittest
from fractions import Fraction
from pathlib import Path

try:
    import av
except ImportError:
    av = None

SCRIPT = Path(__file__).parents[1] / 'scripts' / 'replay_from_comma.py'


@unittest.skipIf(av is None, 'PyAV is not installed')
class RemuxTests(unittest.TestCase):
    def test_recording_clock_does_not_become_a_black_lead_in(self):
        spec = importlib.util.spec_from_file_location('replay_from_comma', SCRIPT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as folder:
            source, target = Path(folder) / 'qcamera.ts', Path(folder) / 'qcamera.mp4'
            with av.open(str(source), 'w', format='mpegts') as out:
                stream = out.add_stream('mpeg4', rate=20)
                stream.width, stream.height, stream.pix_fmt = 64, 48, 'yuv420p'
                for n in range(40):
                    frame = av.VideoFrame(64, 48, 'yuv420p')
                    for plane in frame.planes:
                        plane.update(bytes(plane.buffer_size))
                    frame.pts, frame.time_base = 1000 + n, Fraction(1, 20)
                    out.mux(stream.encode(frame))
                out.mux(stream.encode())
            with av.open(str(source)) as made:
                self.assertGreater(made.streams.video[0].start_time * made.streams.video[0].time_base, 40)
            module.remux(source, target)
            with av.open(str(target)) as made:
                self.assertEqual(made.streams.video[0].start_time, 0)
                self.assertAlmostEqual(made.duration / 1e6, 2, delta=.1)
                self.assertEqual(sum(1 for _ in made.decode(video=0)), 40)


if __name__ == '__main__':
    unittest.main()
