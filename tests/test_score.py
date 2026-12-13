import array
import math
import pathlib
import sys
import tempfile
import unittest
import wave
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'scripts'))
from generate_score import generate, N, RATE

class Score(unittest.TestCase):
    def test_original_stems(self):
        with tempfile.TemporaryDirectory() as d:
            folder = generate(d)
            layers=[]
            for name in ('Explore','Combat','Ritual'):
                with wave.open(str(folder/(name+'.wav')), 'rb') as f:
                    self.assertEqual((f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getnframes()),(2,2,RATE,N))
                    data=array.array('h',f.readframes(N))
                    if sys.byteorder!='little': data.byteswap()
                self.assertLess(max(abs(x) for x in data), 12000)
                self.assertGreater(math.sqrt(sum(x*x for x in data)/len(data)), 300)
                self.assertLess(abs(data[0]-data[-2]), 1000)
                self.assertLess(abs(data[1]-data[-1]), 1000)
                layers.append(data)
            self.assertLess(max(abs(sum(v)) for v in zip(*layers)),32767)
            self.assertNotEqual(layers[0],layers[1]);self.assertNotEqual(layers[1],layers[2])
if __name__=='__main__': unittest.main(verbosity=2)
