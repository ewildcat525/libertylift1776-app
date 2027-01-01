"""Original synthesized score for the 15s viral clip "The Math" (viral.py).
120 BPM (beat = 0.5 s). Everything is generated from scratch here, no samples."""
import numpy as np
from scipy.io import wavfile

SR = 44100
DUR = 15.0
N = int(SR * DUR)
rng = np.random.default_rng(1776)
L = np.zeros(N)
R = np.zeros(N)
BEAT = 0.5


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    l = gain * np.sqrt(0.5 * (1 - pan))
    r = gain * np.sqrt(0.5 * (1 + pan))
    L[i : i + len(sig)] += sig * l
    R[i : i + len(sig)] += sig * r


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    ai = int(a * SR)
    if ai > 0:
        e[:ai] *= np.linspace(0, 1, ai)
    return e


def lp(x, a):
    # one-pole lowpass, a in (0,1): smaller = darker
    from scipy.signal import lfilter
    return lfilter([a], [1, a - 1], x)


def kick(big=False):
    n = int(SR * (0.9 if big else 0.45))
    t = np.arange(n) / SR
    f = 45 + 140 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * env(n, 0.001, 0.32 if big else 0.18)
    click = rng.standard_normal(n) * env(n, 0.0, 0.004) * 0.6
    return np.tanh((s + click) * 2.2) * 0.9


def snare():
    n = int(SR * 0.35)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 190 * t) * env(n, 0.001, 0.05)
    nz = rng.standard_normal(n)
    nz = nz - lp(nz, 0.08)  # highpass-ish
    s = tone * 0.6 + nz * env(n, 0.001, 0.12) * 0.8
    return np.tanh(s * 1.6) * 0.7


def clap():
    n = int(SR * 0.3)
    nz = rng.standard_normal(n)
    nz = nz - lp(nz, 0.15)
    e = np.zeros(n)
    for o in (0, 0.011, 0.022):
        i = int(o * SR)
        e[i:] += env(n - i, 0.0005, 0.01 if o < 0.02 else 0.13)
    return nz * e * 0.5


def hat(open_=False):
    n = int(SR * (0.25 if open_ else 0.05))
    nz = rng.standard_normal(n)
    nz = nz - lp(nz, 0.5)
    return nz * env(n, 0.0005, 0.08 if open_ else 0.012) * 0.25


def saw(freq, n):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for det in (-0.12, 0.0, 0.11):
        f = freq * (2 ** (det / 12))
        out += 2 * ((t * f) % 1.0) - 1
    return out / 3


def bass_note(freq, dur, drive=3.0):
    n = int(SR * dur)
    s = saw(freq, n) + 0.6 * np.sin(2 * np.pi * freq / 2 * np.arange(n) / SR)
    s = np.tanh(s * drive)
    s = lp(s, 0.06)
    e = env(n, 0.003, dur * 0.9)
    e[-200:] *= np.linspace(1, 0, 200)
    return s * e * 0.55


def braam(freq=55, dur=2.5):
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for mult, g in ((1, 1), (2, 0.6), (3, 0.3), (1.5, 0.4)):
        s += g * saw(freq * mult, n)
    s = np.tanh(s * 2.5)
    s = lp(s, 0.05)
    e = np.minimum(1, t / 0.02) * np.exp(-t / (dur * 0.45))
    return s * e * 0.55


def impact():
    n = int(SR * 2.0)
    t = np.arange(n) / SR
    f = 30 + 90 * np.exp(-t / 0.08)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.6)
    nz = lp(rng.standard_normal(n), 0.03) * np.exp(-t / 0.4) * 3
    return np.tanh((boom + nz) * 1.8) * 0.9


def riser(dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    nz = rng.standard_normal(n)
    out = np.zeros(n)
    # sweep a highpassed noise + rising tone
    a = np.linspace(0.02, 0.6, n)
    s = 0.0
    lo = np.empty(n)
    for i in range(n):
        s += a[i] * (nz[i] - s)
        lo[i] = s
    out = lo * 0.5
    f = 200 * 2 ** (t / dur * 3)
    out += 0.15 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    return out * (t / dur) ** 2


def tick():
    n = int(SR * 0.03)
    nz = rng.standard_normal(n)
    nz = nz - lp(nz, 0.4)
    return nz * env(n, 0.0, 0.004) * 0.35


def drone(f, dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)
    s *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.5 * t)  # slow pulse
    e = np.minimum(1, t / 1.0) * np.minimum(1, (dur - t) / 0.3)
    return s * e * 0.25


def thud():
    n = int(SR * 0.5)
    t = np.arange(n) / SR
    f = 60 + 60 * np.exp(-t / 0.02)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    nz = lp(rng.standard_normal(n), 0.2) * np.exp(-t / 0.03)
    return np.tanh((s + nz) * 3) * 0.9


def powerdown():
    n = int(SR * 0.45)
    t = np.arange(n) / SR
    f = 900 * np.exp(-t / 0.12) + 40
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.25)
    return s * 0.35


# ---------- viral clip arrangement ("The Math") ----------
E1, G1, A1, D2 = 41.2, 49.0, 55.0, 73.4
riff = [E1, E1, 0, E1, G1, 0, A1, G1]


def groove(t0, beats, full=True, gain=1.0):
    for b in range(beats):
        t = t0 + b * BEAT
        add(kick(), t, 0.95 * gain if (b % 2 == 0 or full) else 0.0)
        if b % 2 == 1:
            add(snare(), t, 0.8 * gain)
            add(clap(), t, 0.6 * gain)
        for h in range(4 if full else 2):
            add(hat(open_=(full and h == 2)), t + h * (0.125 if full else 0.25), (0.5 if h % 2 else 0.75) * gain, 0.3)
        for e8 in range(2):
            f = riff[(2 * b + e8) % 8]
            if f:
                add(bass_note(f, 0.22, 3.5 if full else 2.5), t + e8 * 0.25, (0.75 if full else 0.5) * gain)


# 0.0 hook: 1,776 PUSH-UPS / 1.0 SOUNDS INSANE?
add(kick(True), 0.0, 1.0); add(impact(), 0.0, 0.9); add(braam(E1, 1.0), 0.0, 0.7)
add(kick(True), 1.0, 0.9); add(impact(), 1.0, 0.7); add(braam(G1, 0.9), 1.0, 0.6)
for k in range(8):
    add(snare(), 1.5 + k * 0.0625, 0.2 + k * 0.06)
# 2.0-3.0 calculator typing over a low drone
add(drone(E1 * 2, 1.0), 2.0, 0.7)
for k in range(15):
    add(tick(), 2.05 + k * 0.055, 1.4)
# 3.0 = 57 A DAY
add(kick(True), 3.0, 1.0); add(impact(), 3.0, 1.0); add(thud(), 3.0, 0.6)
# 4.0-6.0 half-time groove under 4 SETS / MORNING SCROLL
groove(4.0, 4, full=False, gain=0.85)
add(impact(), 4.0, 0.6); add(impact(), 5.0, 0.6)
add(riser(1.0), 5.0, 0.6)
# 6.0-9.5 full drop, counter montage
add(impact(), 6.0, 1.0); add(braam(E1, 1.5), 6.0, 0.8)
groove(6.0, 6, full=True)
for k in range(8):
    add(snare(), 9.0 + k * 0.0625, 0.3 + k * 0.08)
# 9.5 stamp
add(kick(True), 9.5, 1.0); add(impact(), 9.5, 1.0); add(thud(), 9.5, 0.7)
# 10.0 / 11.0 facts, sparse hits, gap before EXCUSE
add(kick(True), 10.0, 0.8); add(braam(E1, 0.7), 10.0, 0.5)
add(kick(True), 11.0, 0.9); add(thud(), 11.0, 0.7)
# 12.0 lockup
add(kick(True), 12.0, 1.0); add(impact(), 12.0, 1.0)
add(braam(E1, 3.0), 12.0, 0.9); add(drone(E1 * 2, 3.0), 12.0, 0.6); add(snare(), 12.0, 0.6)
groove(12.5, 4, full=False, gain=0.5)

# ---------- master ----------
mix = np.stack([L, R], axis=1)
mix = np.tanh(mix * 1.4) / np.tanh(1.4)
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.89
fade = int(0.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
wavfile.write("viral_music.wav", SR, (mix * 32767).astype(np.int16))
print("ok")
