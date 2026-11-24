#!/usr/bin/env python3
"""
Sounds and music for the Godot client, synthesised from scratch like scripts/make-sounds.py
(no samples, no licences to track).
  python3 scripts/make-godot-sounds.py      -> godot/audio/*.mp3
The battle sounds of the app (assets/sounds) are copied as they are; the new ones:
  click     a wooden tick for buttons
  step      two soft footfalls on earth (a unit walks)
  build     three hammer knocks on wood
  levelup   a plucked rising run and a bell: a city grew
  research  a soft bell chime
  capture   a horn call: a town taken
  turn      two war-drum beats: the round is played
  victory   horn fanfare over a drum roll
  defeat    a low, falling horn
  music     (.ogg) a 48 s seamless loop: a steppe drone with an overtone, a plucked two-string
            (dombra-like) tune in A minor pentatonic and a soft frame drum
Needs numpy, scipy and ffmpeg.
"""
import importlib.util
import os
import shutil
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(__file__)
spec = importlib.util.spec_from_file_location('base', os.path.join(HERE, 'make-sounds.py'))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
SR, t, bandpass, lowpass, highpass, place, reverb, metal_ring = base.SR, base.t, base.bandpass, base.lowpass, base.highpass, base.place, base.reverb, base.metal_ring
rng = np.random.default_rng(11)
OUT = os.path.join(HERE, '..', 'godot', 'audio')


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def env(sec, attack=0.005, decay=10.0):
    x = t(sec)
    return np.minimum(1.0, x / attack) * np.exp(-x * decay)


def pluck(f, sec, bright=0.5, damp=0.996):
    """Karplus-Strong string"""
    n = int(SR / f)
    buf = lowpass(rng.uniform(-1, 1, n), 1000 + 6000 * bright)
    out = np.zeros(int(sec * SR))
    for i in range(len(out)):
        out[i] = buf[i % n]
        buf[i % n] = damp * 0.5 * (buf[i % n] + buf[(i + 1) % n])
    return out


def horn(f, sec, glide=0.0, bright=1.0):
    """A brass-like horn: odd and even harmonics, a breathy attack, a slow swell"""
    x = t(sec)
    freq = f * (1 + glide * np.minimum(1.0, x / 0.15))
    ph = 2 * np.pi * np.cumsum(freq) / SR
    s = sum((0.8 ** k) * np.sin(ph * (k + 1)) for k in range(int(6 + 4 * bright)))
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * x) * np.minimum(1, x / 0.3)
    s = s * vib
    a = np.minimum(1.0, x / 0.06) * np.minimum(1.0, (sec - x) / 0.12)
    breath = bandpass(noise(sec), 800, 3000) * np.exp(-x * 20) * 0.15
    return lowpass(s, 2500 + 2000 * bright) * a + breath


def drum(f=70, sec=0.6, strength=1.0):
    x = t(sec)
    freq = f * (1 + 1.5 * np.exp(-x * 30))
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 7)
    skin = lowpass(noise(sec), 900) * np.exp(-x * 40) * 0.5
    return (body + skin) * strength


def bell(f, sec=1.6):
    return metal_ring(sec, f, decay=1.6, bright=0.6)


# ---------- effects ----------

def click():
    tick = bandpass(noise(0.03), 1800, 4200) * env(0.03, 0.001, 140)
    tone = np.sin(2 * np.pi * 1250 * t(0.03)) * env(0.03, 0.001, 90) * 0.4
    return tick + tone


def step():
    buf = np.zeros(int(0.42 * SR))
    for at, g in [(0.0, 1.0), (0.22, 0.8)]:
        thud = lowpass(noise(0.09), 420) * env(0.09, 0.004, 45) * g
        grit = bandpass(noise(0.05), 1500, 4000) * env(0.05, 0.002, 70) * 0.12 * g
        place(buf, thud, at)
        place(buf, grit, at)
    return buf


def build():
    buf = np.zeros(int(0.9 * SR))
    for k, at in enumerate([0.0, 0.26, 0.5]):
        knock = bandpass(noise(0.12), 700, 2600) * env(0.12, 0.001, 45)
        wood = np.sin(2 * np.pi * (310 - 20 * k) * t(0.12)) * env(0.12, 0.001, 35) * 0.6
        place(buf, knock + wood, at)
    return reverb(buf, room=0.15, decay=0.4)


A_MINOR_PENTA = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99]


def levelup():
    buf = np.zeros(int(1.9 * SR))
    for k, n in enumerate([0, 2, 3, 5]):
        place(buf, pluck(A_MINOR_PENTA[n] * 2, 0.8, bright=0.7) * 0.7, k * 0.09)
    place(buf, bell(1318.5, 1.5) * 0.35, 0.36)
    return reverb(buf, room=0.3, decay=1.0)


def research():
    buf = np.zeros(int(2.0 * SR))
    place(buf, bell(987.8, 1.8) * 0.6, 0.0)
    place(buf, bell(1318.5, 1.4) * 0.35, 0.12)
    return reverb(buf, room=0.35, decay=1.2)


def capture():
    buf = np.zeros(int(1.8 * SR))
    place(buf, horn(220, 0.42, glide=0.02), 0.0)
    place(buf, horn(330, 0.9, glide=0.01), 0.38)
    return reverb(buf, room=0.4, decay=1.2)


def turn():
    buf = np.zeros(int(1.2 * SR))
    place(buf, drum(68, 0.7, 1.0), 0.0)
    place(buf, drum(62, 0.8, 0.85), 0.32)
    return reverb(buf, room=0.3, decay=0.8)


def victory():
    buf = np.zeros(int(3.4 * SR))
    for k in range(10):
        place(buf, drum(110, 0.25, 0.35 + 0.05 * k), k * 0.07)
    for at, f, d in [(0.7, 220, 0.3), (1.0, 277.18, 0.3), (1.3, 329.63, 0.3), (1.6, 440, 1.3)]:
        place(buf, horn(f, d, bright=1.2) * 0.8, at)
        place(buf, horn(f * 1.5, d, bright=0.8) * 0.3, at)
    place(buf, drum(60, 1.0, 1.0), 1.6)
    return reverb(buf, room=0.5, decay=1.5)


def defeat():
    buf = np.zeros(int(3.0 * SR))
    for at, f, d in [(0.0, 220, 0.7), (0.65, 196, 0.7), (1.3, 164.81, 1.4)]:
        place(buf, horn(f, d, glide=-0.02, bright=0.5) * 0.8, at)
    place(buf, drum(55, 1.2, 0.8), 1.3)
    return reverb(buf, room=0.5, decay=1.6)


# ---------- music ----------

def music():
    """48 s at 80 bpm = 64 beats. Rendered twice and the second copy kept, so the ringing tails
    and the reverb wrap round and the loop has no seam."""
    bpm = 80
    beat = 60 / bpm
    L = 64 * beat  # 48 s
    n = int(L * SR)
    two = np.zeros(2 * n)
    x = np.arange(2 * n) / SR
    # the drone: A2 and E3 (whole cycles in 48 s), a slow swell, and a throat-singing overtone
    swell = 0.75 + 0.25 * np.sin(2 * np.pi * x / (L / 2))
    drone = (np.sin(2 * np.pi * 110 * x) + 0.6 * np.sin(2 * np.pi * 165 * x) + 0.25 * np.sin(2 * np.pi * 220 * x)) * swell
    over = np.sin(2 * np.pi * 880 * x + 0.3 * np.sin(2 * np.pi * 0.25 * x)) * (0.5 + 0.5 * np.sin(2 * np.pi * x / (L / 4))) * 0.06
    two += lowpass(drone, 600) * 0.22 + over
    # the tune: four phrases of 16 beats; [beat, scale step, length in beats]
    phrases = [
        [(0, 5, 1), (1, 4, 1), (2, 3, 2), (4, 2, 1), (5, 3, 1), (6, 4, 2), (8, 5, 1), (9, 7, 1), (10, 6, 2), (12, 5, 2), (14, 4, 2)],
        [(0, 3, 1), (1, 4, 1), (2, 5, 2), (4, 4, 1), (5, 3, 1), (6, 2, 2), (8, 3, 1), (9, 2, 1), (10, 0, 2), (12, 2, 2), (14, 0, 2)],
        [(0, 5, 1), (1, 7, 1), (2, 8, 2), (4, 7, 1), (5, 6, 1), (6, 5, 2), (8, 6, 1), (9, 5, 1), (10, 4, 2), (12, 3, 2), (14, 5, 2)],
        [(0, 4, 1), (1, 3, 1), (2, 2, 2), (4, 3, 1), (5, 2, 1), (6, 0, 2), (8, 2, 1), (9, 3, 1), (10, 2, 1), (11, 1, 1), (12, 0, 4)],
    ]
    for rep in range(2):
        for p, ph in enumerate(phrases):
            for b, step_, ln in ph:
                at = rep * L + (p * 16 + b) * beat
                f = A_MINOR_PENTA[step_]
                note = pluck(f, min(2.5, ln * beat + 1.2), bright=0.55, damp=0.9975) * 0.32
                place(two, note, at)
                # the second string: the drone note under the strong beats
                if b % 4 == 0:
                    place(two, pluck(110, 1.6, bright=0.3, damp=0.997) * 0.18, at)
            # frame drum: a heartbeat pattern (beat 1 strong, the "and" of 2 soft)
            for k in range(16):
                at = rep * L + (p * 16 + k) * beat
                if k % 4 == 0:
                    place(two, drum(90, 0.4, 0.22), at)
                elif k % 4 == 2:
                    place(two, drum(120, 0.25, 0.1), at + beat * 0.5)
    two = reverb(two, room=0.45, decay=1.8)[: 2 * n]
    return two[n: 2 * n]


def save(name, x, loop=False):
    os.makedirs(OUT, exist_ok=True)
    x = x - np.mean(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * (0.6 if loop else 0.89)
    if not loop:
        fade = int(0.02 * SR)
        x[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        wavfile.write(f.name, SR, (x * 32767).astype(np.int16))
        # the music loop is Ogg Vorbis: mp3 adds encoder padding, which would click at the seam
        if loop:
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', os.path.join(OUT, name + '.ogg')], check=True)
        else:
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '44100', '-b:a', '96k', os.path.join(OUT, name + '.mp3')], check=True)
        os.unlink(f.name)
    print(name, f'{len(x) / SR:.2f}s')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(HERE, '..', 'assets', 'sounds')
    for f in sorted(os.listdir(src)):
        if f.endswith('.mp3'):
            shutil.copy(os.path.join(src, f), os.path.join(OUT, f))
            print('copied', f)
    save('click', click())
    save('step', step())
    save('build', build())
    save('levelup', levelup())
    save('research', research())
    save('capture', capture())
    save('turn', turn())
    save('victory', victory())
    save('defeat', defeat())
    save('music', music(), loop=True)
