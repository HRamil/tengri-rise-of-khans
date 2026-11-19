#!/usr/bin/env python3
"""
Battle sound effects for Tengri, synthesised from scratch (no samples, no licences to track).
  python3 scripts/make-sounds.py      -> assets/sounds/*.mp3
Needs numpy, scipy and ffmpeg. Each sound is built from simple physics-ish parts:
  sword    two sabres meeting: a noise "scrape" into ringing inharmonic metal partials
  arrow    a bow-string twang, a whoosh passing by, a dull thud in wood
  horse    a gallop: three-beat hoof thumps on earth, with a snort at the start
  catapult wood creaks as the arm is wound, the thwack of release, a long whoosh, a distant crash
"""
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')


def t(sec):
    return np.arange(int(sec * SR)) / SR


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)


def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, btype='low', fs=SR, output='sos'), x)


def highpass(x, f, order=2):
    return sosfilt(butter(order, f, btype='high', fs=SR, output='sos'), x)


def place(buf, x, at):
    i = int(at * SR)
    end = min(len(buf), i + len(x))
    buf[i:end] += x[: end - i]


def reverb(x, room=0.25, decay=1.2):
    """cheap room: a few feedback-free echoes with darkening"""
    out = x.copy()
    for k, d in enumerate([0.029, 0.041, 0.057, 0.073, 0.097, 0.131]):
        e = np.zeros_like(x)
        n = int(d * SR)
        e[n:] = x[:-n] * room * (0.8 ** k)
        out += lowpass(e, 4000 / (1 + k * 0.4))
    tail = rng.standard_normal(int(decay * SR)) * np.exp(-t(decay) * 5 / decay)
    out = np.convolve(out, np.concatenate([[1.0], lowpass(tail, 3000) * room * 0.02]))[: len(x) + int(decay * SR)]
    return out


def metal_ring(dur, f0, decay=1.0, bright=1.0):
    """struck steel bar: inharmonic partials, the high ones die first"""
    tt = t(dur)
    ratios = [1.0, 2.76, 5.40, 8.93, 13.34]
    sig = np.zeros_like(tt)
    for k, r in enumerate(ratios):
        f = f0 * r * (1 + rng.uniform(-0.004, 0.004))
        if f > SR / 2.2:
            continue
        a = (0.9 ** k) * (bright if k else 1)
        beat = 1 + 0.15 * np.sin(2 * np.pi * rng.uniform(3, 9) * tt)  # two blades: slight beating
        sig += a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) * np.exp(-tt * (3 + k * 4.5) / decay) * beat
    return sig


def sword(variant=0):
    dur = 1.1
    buf = np.zeros(int(dur * SR))
    # scrape: steel sliding on steel just before the hit
    sc = rng.standard_normal(int(0.07 * SR))
    sc = bandpass(sc, 2500, 9000) * np.linspace(0.1, 1, len(sc)) ** 2 * 0.5
    place(buf, sc, 0.0)
    # the clash
    f0 = [1480, 1720][variant % 2]
    hit = metal_ring(1.0, f0, decay=0.9, bright=1.1)
    click = bandpass(rng.standard_normal(int(0.012 * SR)), 3000, 12000) * 1.6
    place(buf, hit * 0.9, 0.06)
    place(buf, click, 0.06)
    # a second, lighter parry
    hit2 = metal_ring(0.7, f0 * 1.19, decay=0.6, bright=0.9)
    place(buf, hit2 * 0.55, 0.2 + 0.03 * variant)
    place(buf, click * 0.6, 0.2 + 0.03 * variant)
    return reverb(buf, room=0.22, decay=0.6)


def arrow(variant=0):
    dur = 1.0
    buf = np.zeros(int(dur * SR))
    # bow-string twang
    tt = t(0.25)
    twang = (np.sin(2 * np.pi * 110 * tt) + 0.5 * np.sin(2 * np.pi * 220 * tt + 1)) * np.exp(-tt * 22)
    place(buf, twang * 0.6, 0.0)
    place(buf, bandpass(rng.standard_normal(int(0.02 * SR)), 800, 4000) * 0.5, 0.0)
    # whoosh: noise through a band that rises then falls (passing by)
    n = int(0.42 * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    blocks = 24
    for b in range(blocks):
        s, e = b * n // blocks, (b + 1) * n // blocks
        ph = b / (blocks - 1)
        fc = 900 + 2600 * np.sin(np.pi * ph) ** 2
        out[s:e] = bandpass(noise[max(0, s - 512):e], fc * 0.6, fc * 1.4)[-(e - s):]
    env = np.sin(np.pi * np.linspace(0, 1, n)) ** 1.6
    place(buf, out * env * 0.7, 0.05)
    # thud in wood / shield
    tt = t(0.3)
    thud = np.sin(2 * np.pi * (150 - 60 * tt) * tt) * np.exp(-tt * 28)
    knock = bandpass(rng.standard_normal(len(tt)), 400, 2500) * np.exp(-tt * 60) * 0.7
    vib = np.sin(2 * np.pi * (38 + 6 * variant) * tt) * np.exp(-tt * 14) * 0.25  # the shaft quivers
    place(buf, (thud + knock) * 0.9 + vib * bandpass(rng.standard_normal(len(tt)), 200, 900), 0.47 + 0.03 * variant)
    return reverb(buf, room=0.18, decay=0.5)


def hoof(strength=1.0):
    tt = t(0.16)
    body = np.sin(2 * np.pi * (120 - 70 * tt / 0.16) * tt) * np.exp(-tt * 35)
    dirt = lowpass(rng.standard_normal(len(tt)), 1800) * np.exp(-tt * 45) * 0.8
    clack = bandpass(rng.standard_normal(len(tt)), 1500, 4000) * np.exp(-tt * 120) * 0.35
    return (body + dirt + clack) * strength


def horse():
    dur = 1.7
    buf = np.zeros(int(dur * SR))
    # a short snort to start
    n = int(0.22 * SR)
    sn = bandpass(rng.standard_normal(n), 300, 1600) * np.exp(-t(0.22) * 9) * np.sin(np.pi * np.linspace(0, 1, n)) ** 0.5
    place(buf, sn * 0.5, 0.0)
    # gallop: groups of three beats, getting closer (louder)
    start = 0.18
    for g in range(5):
        base = start + g * 0.27
        loud = 0.55 + 0.1 * g
        for k, off in enumerate([0.0, 0.07, 0.13]):
            place(buf, hoof(loud * (1.0 if k == 2 else 0.8)) * rng.uniform(0.9, 1.1), base + off + rng.uniform(-0.006, 0.006))
    # dust rumble under it
    rum = lowpass(rng.standard_normal(len(buf)), 220) * 0.15 * np.linspace(0.3, 1, len(buf))
    buf += rum
    return reverb(buf, room=0.15, decay=0.4)


def creak(dur, f=95):
    """wood under strain: a buzzy source with a wandering pitch, chopped into grains"""
    tt = t(dur)
    pitch = f * (1 + 0.25 * np.sin(2 * np.pi * 1.7 * tt) + 0.05 * rng.standard_normal(len(tt)).cumsum() / np.sqrt(len(tt)))
    phase = 2 * np.pi * np.cumsum(pitch) / SR
    saw = (phase / (2 * np.pi)) % 1.0 * 2 - 1
    grains = (np.sin(2 * np.pi * 7 * tt) > 0.2).astype(float)
    grains = lowpass(grains, 60)
    return bandpass(saw, 300, 2400) * grains * np.sin(np.pi * np.linspace(0, 1, len(tt)))


def catapult():
    dur = 2.6
    buf = np.zeros(int(dur * SR))
    place(buf, creak(0.55) * 0.45, 0.0)
    place(buf, creak(0.35, 120) * 0.35, 0.45)
    # release: a heavy wooden thwack
    tt = t(0.4)
    thw = np.sin(2 * np.pi * (90 - 40 * tt) * tt) * np.exp(-tt * 14)
    thw += bandpass(rng.standard_normal(len(tt)), 300, 2000) * np.exp(-tt * 40) * 0.8
    place(buf, thw * 0.9, 0.85)
    # the stone flies: a long low whoosh
    n = int(0.8 * SR)
    wh = bandpass(rng.standard_normal(n), 200, 900) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    place(buf, wh * 0.45, 0.9)
    # distant crash: low boom, rubble
    tt = t(1.0)
    boom = np.sin(2 * np.pi * (55 - 20 * tt) * tt) * np.exp(-tt * 5)
    rubble = lowpass(rng.standard_normal(len(tt)), 2500) * np.exp(-tt * 6) * 0.6
    grit = sum(bandpass(rng.standard_normal(len(tt)), 900, 4000) * np.exp(-(tt - d) ** 2 / 0.0004) * 0.4 for d in rng.uniform(0.05, 0.5, 10))
    place(buf, (boom + rubble + grit) * 0.9, 1.6)
    return reverb(buf, room=0.3, decay=0.9)


def save(name, x):
    os.makedirs(OUT, exist_ok=True)
    x = x - np.mean(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89
    fade = int(0.02 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        wavfile.write(f.name, SR, (x * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '44100', '-b:a', '96k', os.path.join(OUT, name + '.mp3')], check=True)
        os.unlink(f.name)
    print(name, f'{len(x) / SR:.2f}s')


if __name__ == '__main__':
    save('sword1', sword(0))
    save('sword2', sword(1))
    save('arrow1', arrow(0))
    save('arrow2', arrow(1))
    save('horse', horse())
    save('catapult', catapult())
