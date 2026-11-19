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


def whoosh(dur, lo=300, hi=2500, peak=0.5):
    """air pushed by a swing: noise through a band that sweeps up and back"""
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    blocks = 20
    for b in range(blocks):
        s0, e0 = b * n // blocks, (b + 1) * n // blocks
        ph = b / (blocks - 1)
        fc = lo + (hi - lo) * np.exp(-((ph - peak) ** 2) / 0.08)
        out[s0:e0] = bandpass(noise[max(0, s0 - 512):e0], fc * 0.6, min(SR / 2.2, fc * 1.5))[-(e0 - s0):]
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5


def clang(dur, base, decay=1.0):
    """two blades meeting: many inharmonic partials, the bright ones die fast"""
    tt = t(dur)
    sig = np.zeros_like(tt)
    for k in range(10):
        f = base * (1 + k * 0.73 + rng.uniform(-0.08, 0.08)) * (1.0 if k < 3 else rng.uniform(1.2, 1.9))
        if f > SR / 2.3:
            continue
        a = rng.uniform(0.4, 1.0) / (1 + k * 0.35)
        sig += a * np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) * np.exp(-tt * (9 + k * 7) / decay)
    hit = bandpass(rng.standard_normal(len(tt)), 2500, 11000) * np.exp(-tt * 140) * 2.2
    return sig + hit


def sword(variant=0):
    dur = 0.9
    buf = np.zeros(int(dur * SR))
    place(buf, whoosh(0.18, 500, 3500, 0.7) * 0.45, 0.0)
    base = [1650, 1900][variant % 2]
    place(buf, clang(0.6, base, 0.9) * 0.8, 0.15)
    place(buf, clang(0.45, base * 1.13, 0.7) * 0.5, 0.31 + 0.02 * variant)
    return reverb(buf, room=0.2, decay=0.5)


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


def harmonic(f, dur, n=24, tilt=1.0):
    """a buzzy voice: sum of harmonics following a pitch curve f (array)"""
    phase = 2 * np.pi * np.cumsum(f) / SR
    sig = np.zeros(len(f))
    for k in range(1, n + 1):
        mask = (f * k) < SR / 2.3
        sig += mask * np.sin(k * phase) / (k ** tilt)
    return sig


def formants(x, peaks):
    return sum(bandpass(x, fc / bw, fc * bw) * g for fc, bw, g in peaks)


def neigh():
    """a whinny: a high voice that shakes and falls, through the horse's long nose"""
    dur = 1.15
    tt = t(dur)
    contour = np.interp(tt, [0, 0.12, 0.35, 0.8, 1.15], [520, 980, 900, 620, 420])
    shake = 1 + 0.07 * np.sin(2 * np.pi * 13 * tt) * np.clip(tt / 0.25, 0, 1)
    jitter = 1 + 0.01 * lowpass(rng.standard_normal(len(tt)), 40) * 8
    voice = harmonic(contour * shake * jitter, dur, 18, 1.1)
    voice = formants(voice, [(950, 1.25, 1.0), (2300, 1.2, 0.6), (3600, 1.15, 0.25)])
    breath = bandpass(rng.standard_normal(len(tt)), 900, 5000) * 0.25
    env = np.clip(tt / 0.05, 0, 1) * np.exp(-np.clip(tt - 0.7, 0, None) * 6) * (1 + 0.3 * np.sin(2 * np.pi * 13 * tt))
    return (voice + breath) * env


def horse():
    dur = 1.9
    buf = np.zeros(int(dur * SR))
    for g in range(4):
        base = 0.0 + g * 0.27
        for k, off in enumerate([0.0, 0.07, 0.13]):
            place(buf, hoof(0.5 + 0.12 * g) * rng.uniform(0.9, 1.1), base + off)
    place(buf, neigh() * 0.75, 0.42)
    # a snort to finish
    n = int(0.25 * SR)
    sn = bandpass(rng.standard_normal(n), 250, 1400) * np.exp(-t(0.25) * 10)
    place(buf, sn * 0.5, 1.55)
    return reverb(buf, room=0.15, decay=0.4)


def elephant():
    """a trumpet: a rough brassy blast that rises and falls, with heavy steps"""
    dur = 1.7
    buf = np.zeros(int(dur * SR))
    for i, at in enumerate([0.0, 0.32]):
        tt = t(0.3)
        step = np.sin(2 * np.pi * (48 - 20 * tt) * tt) * np.exp(-tt * 12) + lowpass(rng.standard_normal(len(tt)), 300) * np.exp(-tt * 20) * 0.5
        place(buf, step * 0.8, at)
    tdur = 1.1
    tt = t(tdur)
    contour = np.interp(tt, [0, 0.08, 0.4, 0.85, 1.1], [300, 470, 540, 500, 380])
    growl = 1 + 0.03 * np.sin(2 * np.pi * 34 * tt) + 0.01 * lowpass(rng.standard_normal(len(tt)), 80) * 10
    blast = harmonic(contour * growl, tdur, 30, 0.75)
    blast = formants(blast, [(700, 1.3, 0.8), (1300, 1.25, 1.0), (2600, 1.2, 0.7), (4200, 1.15, 0.3)])
    rough = 1 + 0.45 * np.sin(2 * np.pi * 34 * tt)  # the rasp of the trunk
    env = np.clip(tt / 0.04, 0, 1) * np.exp(-np.clip(tt - 0.75, 0, None) * 7)
    place(buf, blast * rough * env * 0.9 + bandpass(rng.standard_normal(len(tt)), 1500, 6000) * env * 0.12, 0.45)
    return reverb(buf, room=0.25, decay=0.8)


def waves(dur):
    tt = t(dur)
    sea = lowpass(rng.standard_normal(len(tt)), 900)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.7 * tt - 1.2) ** 2
    hiss = highpass(rng.standard_normal(len(tt)), 2500) * 0.15 * swell ** 3
    return (sea * swell + hiss) * np.clip(tt / 0.2, 0, 1) * np.clip((dur - tt) / 0.4, 0, 1)


def cannon():
    tt = t(1.4)
    boom = np.sin(2 * np.pi * (60 - 25 * np.clip(tt, 0, 0.6)) * tt) * np.exp(-tt * 4.5)
    blast = lowpass(rng.standard_normal(len(tt)), 1200) * np.exp(-tt * 9) * 1.4
    crack = bandpass(rng.standard_normal(len(tt)), 1800, 9000) * np.exp(-tt * 60) * 1.6
    rumble = lowpass(rng.standard_normal(len(tt)), 160) * np.exp(-tt * 2.5) * 0.9
    return boom + blast + crack + rumble


def naval():
    dur = 2.4
    buf = np.zeros(int(dur * SR))
    place(buf, waves(dur) * 0.35, 0.0)
    place(buf, cannon() * 0.9, 0.35)
    # distant splash of the shot
    n = int(0.5 * SR)
    sp = highpass(rng.standard_normal(n), 900) * np.exp(-t(0.5) * 9) * 0.35
    place(buf, sp, 1.25)
    return reverb(buf, room=0.35, decay=1.0)


def anchor():
    """the anchor goes down: a rattling chain, then a heavy splash and bubbles"""
    dur = 2.0
    buf = np.zeros(int(dur * SR))
    times = np.cumsum(np.linspace(0.075, 0.03, 22))
    for i, at in enumerate(times):
        link = clang(0.09, rng.uniform(2200, 3200), 0.25) * 0.35
        place(buf, link, at)
        place(buf, bandpass(rng.standard_normal(int(0.015 * SR)), 1500, 7000) * 0.35, at)
    splash_at = times[-1] + 0.08
    n = int(0.9 * SR)
    tt = t(0.9)
    splash = highpass(rng.standard_normal(n), 400) * np.exp(-tt * 6) * 0.9 + lowpass(rng.standard_normal(n), 400) * np.exp(-tt * 8) * 0.8
    place(buf, splash, splash_at)
    for b in rng.uniform(0.15, 0.7, 9):  # bubbles: short rising blips
        m = int(0.05 * SR)
        bt = t(0.05)
        f = rng.uniform(500, 900) * (1 + 3 * bt)
        place(buf, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-bt * 60) * 0.25, splash_at + b)
    place(buf, waves(dur) * 0.15, 0.0)
    return reverb(buf, room=0.25, decay=0.7)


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
    save('elephant', elephant())
    save('naval', naval())
    save('anchor', anchor())
