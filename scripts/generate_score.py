"""Original procedural score stems for Awakening; no external or private samples.
All loops are phase-periodic at 48 kHz, with a shared 8-second duration.
Run directly or import generate() from the Unreal editor script.
"""
import math
import pathlib
import struct
import sys
import wave

RATE = 48000
SECONDS = 8
N = RATE * SECONDS
TAU = 2 * math.pi


def oscillator(cycles, position):
    return math.sin(TAU * cycles * position)


def score(stem, t):
    # t is the normalized loop position. Integral cycles avoid a phase reset at the seam.
    drone = (oscillator(293, t) + .34 * oscillator(586, t) + .13 * oscillator(879, t)) / 1.47
    chord = (.55 * oscillator(440, t) + .27 * oscillator(698, t) + .18 * oscillator(880, t))
    breath = .65 + .35 * oscillator(1, t)
    if stem == 'Explore':
        return .16 * drone * breath + .10 * chord * (.65 + .35 * oscillator(2, t))
    if stem == 'Combat':
        pulse = (.5 + .5 * oscillator(16, t)) ** 5
        undertone = .65 * oscillator(293, t) + .35 * oscillator(294, t)
        return .21 * undertone * pulse + .08 * oscillator(1172, t) * pulse * breath
    if stem == 'Ritual':
        # Three repeating swells suggest the Waltz without a strict timing requirement.
        sway = (.5 + .5 * oscillator(3, t)) ** 2
        return .14 * chord * sway + .06 * oscillator(1173, t) * (.5 + .5 * oscillator(6, t))
    raise ValueError(stem)


def generate(folder):
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for stem in ('Explore', 'Combat', 'Ritual'):
        pcm = bytearray()
        for i in range(N):
            t = i / N
            # Same pitch material across stems; quiet stereo motion with bounded gain.
            value = score(stem, t)
            pan = .15 * oscillator(1, t)
            left = round(32767 * value * (.85 + pan))
            right = round(32767 * value * (.85 - pan))
            pcm.extend(struct.pack('<hh', left, right))
        with wave.open(str(folder / (stem + '.wav')), 'wb') as out:
            out.setnchannels(2)
            out.setsampwidth(2)
            out.setframerate(RATE)
            out.writeframes(pcm)
    return folder


if __name__ == '__main__':
    print(generate(sys.argv[1] if len(sys.argv) > 1 else 'build/score'))
