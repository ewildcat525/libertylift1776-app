"""Renders the LibertyLift 1776 2027 hype video (1080x1920, 30fps) as raw frames piped to ffmpeg."""
import math, subprocess, sys, functools
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

W, H, FPS = 1080, 1920, 30
DUR = 36.0
OUT = sys.argv[1] if len(sys.argv) > 1 else "hype.mp4"
ONLY = [float(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else None

BLACK = (10, 10, 15)
RED = (196, 32, 48)
CREAM = (235, 231, 220)
NAVY = (74, 80, 150)
GOLD = (214, 172, 48)
GREY = (150, 150, 160)

F_ANTON = "fonts/Anton.ttf"
F_BEBAS = "fonts/BebasNeue.ttf"
F_MONO = "fonts/JetBrainsMono.ttf"

rng = np.random.default_rng(7)


@functools.lru_cache(maxsize=256)
def font(path, size):
    return ImageFont.truetype(path, size)


@functools.lru_cache(maxsize=512)
def text_layer(s, path, size, color, tracking=0):
    f = font(path, size)
    if tracking:
        widths = [f.getlength(c) for c in s]
        tw = int(sum(widths) + tracking * (len(s) - 1)) + 10
        asc, desc = f.getmetrics()
        img = Image.new("RGBA", (tw, asc + desc + 10), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        x = 5
        for c, w in zip(s, widths):
            d.text((x, 5), c, font=f, fill=color)
            x += w + tracking
    else:
        l, t, r, b = f.getbbox(s)
        img = Image.new("RGBA", (r - l + 20, b - t + 20), (0, 0, 0, 0))
        ImageDraw.Draw(img).text((10 - l, 10 - t), s, font=f, fill=color)
    bb = img.getbbox()
    return img.crop(bb) if bb else img


@functools.lru_cache(maxsize=512)
def fit_size(s, path, maxw, maxh=10000, tracking=0):
    lo, hi = 10, 900
    while lo < hi:
        m = (lo + hi + 1) // 2
        im = text_layer(s, path, m, (255, 255, 255), tracking)
        if im.width <= maxw and im.height <= maxh:
            lo = m
        else:
            hi = m - 1
    return lo


def ease_out(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3


def put(canvas, s, cy, t, t0, path=F_ANTON, color=CREAM, size=None, maxw=920, maxh=10000,
        cx=W // 2, slam=True, tracking=0, anchor="c", rot=0):
    """Draw text appearing at t0 with a slam-in (scale down + fade)."""
    if t < t0:
        return
    if size is None:
        size = fit_size(s, path, maxw, maxh, tracking)
    layer = text_layer(s, path, size, color, tracking)
    p = (t - t0) / 0.12
    if slam and p < 1:
        sc = 1 + 0.45 * (1 - ease_out(p))
        a = min(1, (t - t0) / 0.05)
        layer = layer.resize((max(1, int(layer.width * sc)), max(1, int(layer.height * sc))), Image.BILINEAR)
        if a < 1:
            al = layer.getchannel("A").point(lambda v: int(v * a))
            layer = layer.copy()
            layer.putalpha(al)
    if rot:
        layer = layer.rotate(rot, resample=Image.BICUBIC, expand=True)
    x = cx - layer.width // 2 if anchor == "c" else cx
    canvas.alpha_composite(layer, (int(x), int(cy - layer.height // 2)))


# ---------- assets ----------
def cover(img, w=W, h=H, fx=0.5, fy=0.5, zoom=1.0):
    s = max(w / img.width, h / img.height) * zoom
    im = img.resize((int(img.width * s) + 1, int(img.height * s) + 1), Image.BICUBIC)
    x = int((im.width - w) * fx)
    y = int((im.height - h) * fy)
    return im.crop((x, y, x + w, y + h))


HERO = Image.open("assets/hero.png").convert("RGB")
OG = Image.open("assets/og-2027.png").convert("RGB").crop((610, 40, 1200, 630))
LOOP_N = 303


@functools.lru_cache(maxsize=8)
def loop_frame(i):
    return Image.open(f"loop/{(i % LOOP_N) + 1:04d}.jpg").convert("RGB")


CLIP_N = {"731": 180, "5048": 180, "50761": 180, "2253": 180, "40784": 180, "44420": 180, "5351": 157}


@functools.lru_cache(maxsize=16)
def clip_frame(cid, i):
    i = max(0, min(CLIP_N[cid] - 1, i))
    return Image.open(f"clips/{cid}/{i + 1:04d}.jpg").convert("RGB")


def clip_bg(cid, tl, bright=0.3, speed=1.0, red=0.15):
    fr = clip_frame(cid, int(tl * 30 * speed))
    return tint(darken(fr, bright), (60, 0, 8), red)


def darken(img, f):
    return ImageEnhance.Brightness(img).enhance(f)


def tint(img, color, a):
    return Image.blend(img, Image.new("RGB", img.size, color), a)


@functools.lru_cache(maxsize=4)
def og_bg():
    return tint(darken(cover(OG), 0.32), (40, 0, 0), 0.15)


def hero_bg(p, bright=0.3):
    # pan across the hero still; p in 0..1
    img = cover(HERO, zoom=1.0, fx=0.25 + 0.55 * p)
    return tint(darken(img, bright), (30, 0, 5), 0.18)


def footage_band(fi, band_y=656, bright_bg=0.28):
    fr = loop_frame(fi)
    bg = cover(fr).filter(ImageFilter.GaussianBlur(28))
    bg = darken(bg, bright_bg)
    band = fr.resize((W, int(W * fr.height / fr.width)), Image.BICUBIC)
    bg.paste(band, (0, band_y))
    d = ImageDraw.Draw(bg)
    d.rectangle((0, band_y - 8, W, band_y - 1), fill=RED)
    d.rectangle((0, band_y + band.height, W, band_y + band.height + 7), fill=RED)
    return bg


# ---------- effects ----------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
VIG = 1 - 0.55 * np.clip(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2, 0, 1)
VIG = VIG[..., None]
GRAIN = [rng.normal(0, 9, (H // 2, W // 2)).astype(np.float32) for _ in range(6)]


def glitch(arr, amt, seed):
    if amt <= 0:
        return arr
    r = np.random.default_rng(seed)
    out = arr.copy()
    dx = int(18 * amt)
    out[..., 0] = np.roll(arr[..., 0], dx, axis=1)
    out[..., 2] = np.roll(arr[..., 2], -dx, axis=1)
    for _ in range(int(3 + 10 * amt)):
        y0 = r.integers(0, H - 40)
        h = r.integers(8, int(30 + 140 * amt))
        out[y0:y0 + h] = np.roll(out[y0:y0 + h], int(r.integers(-120, 120) * amt), axis=1)
    return out


def crt_off(arr, p):
    """p 0..1: squeeze vertically to a line then to a dot."""
    img = Image.fromarray(arr)
    out = Image.new("RGB", (W, H), BLACK)
    if p < 0.55:
        q = p / 0.55
        h = max(4, int(H * (1 - q) ** 3))
        sq = img.resize((W, h), Image.BILINEAR)
        sq = ImageEnhance.Brightness(sq).enhance(1 + 2 * q)
        out.paste(sq, (0, H // 2 - h // 2))
    else:
        q = (p - 0.55) / 0.45
        w = max(2, int(W * (1 - q) ** 2))
        d = ImageDraw.Draw(out)
        d.rectangle((W // 2 - w // 2, H // 2 - 3, W // 2 + w // 2, H // 2 + 3), fill=(255, 255, 255))
    return np.asarray(out)


# hits: (time, shake strength, flash strength)
HITS = [(1.5, 30, 0.5), (2.25, 34, 0.5), (3.0, 14, 0.15), (3.5, 8, 0), (4.0, 22, 0.25), (5.0, 8, 0), (5.5, 10, 0),
        (7.0, 16, 0.15), (7.5, 10, 0), (8.5, 26, 0.0), (9.0, 16, 0.15), (9.5, 12, 0),
        (12.0, 50, 0.35), (13.0, 40, 1.0), (16.0, 14, 0.3), (16.25, 8, 0), (17.5, 10, 0), (19.0, 18, 0.2),
        (22.0, 34, 0.6), (22.5, 10, 0), (24.0, 48, 0.4), (26.0, 16, 0.4), (28.0, 10, 0), (28.5, 16, 0), (28.9, 28, 0.2),
        (30.0, 24, 0.4), (30.5, 24, 0.4), (31.0, 30, 0.5), (32.0, 36, 0.9)]


def shake_flash(t):
    sx = sy = 0.0
    fl = 0.0
    for ht, s, f in HITS:
        dt = t - ht
        if 0 <= dt < 0.4:
            k = math.exp(-dt / 0.07)
            sx += s * k * math.sin(dt * 90 + ht)
            sy += s * k * math.cos(dt * 77 + ht * 3)
        if 0 <= dt < 0.25:
            fl = max(fl, f * math.exp(-dt / 0.06))
    return int(sx), int(sy), fl


# ---------- scenes ----------
def chat_window(c, t, typed, bot_typing, dim=1.0):
    d = ImageDraw.Draw(c)
    x0, y0, x1, y1 = 90, 640, 990, 1280
    d.rounded_rectangle((x0, y0, x1, y1), 28, fill=(22, 22, 28), outline=(60, 60, 72), width=3)
    d.ellipse((x0 + 40, y0 + 40, x0 + 64, y0 + 64), fill=(80, 200, 120))
    d.text((x0 + 84, y0 + 34), "AI ASSISTANT", font=font(F_MONO, 32), fill=(170, 170, 180))
    d.line((x0, y0 + 100, x1, y0 + 100), fill=(50, 50, 60), width=2)
    if bot_typing:
        d.rounded_rectangle((x0 + 40, y0 + 150, x1 - 160, y0 + 290), 24, fill=(40, 40, 50))
        d.text((x0 + 70, y0 + 175), bot_typing, font=font(F_MONO, 34), fill=(200, 200, 210))
    d.rounded_rectangle((x0 + 30, y1 - 140, x1 - 30, y1 - 40), 50, fill=(36, 36, 44))
    cur = "|" if int(t * 3) % 2 == 0 else " "
    d.text((x0 + 70, y1 - 112), (typed or "") + cur, font=font(F_MONO, 50), fill=(230, 230, 235) if typed else GREY)


def scene(t):
    c = Image.new("RGBA", (W, H), BLACK + (255,))
    post = {}

    if t < 3.0:  # S1 chat + HEY. YOU.
        q = "how do I get in shape?"
        n = int(np.clip((t - 0.2) / 1.0 * len(q), 0, len(q)))
        bot = None
        if t > 1.25:
            b = "Great question! Here's a 47-step plan"
            bot = b[: int(np.clip((t - 1.25) / 0.25 * 20, 0, 18))]
        chat_window(c, t, q[:n], bot)
        if t >= 1.5:
            ov = Image.new("RGBA", (W, H), (0, 0, 0, 175))
            c.alpha_composite(ov)
        put(c, "HEY.", 720, t, 1.5, size=430)
        put(c, "YOU.", 1180, t, 2.25, color=RED, size=430)

    elif t < 7.0:  # S2 STOP ASKING A CHATBOT...
        chat_window(c, t, "how do I get in shape?", "Great question! Here's a 47-st")
        c.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, 205)))
        put(c, "STOP", 470, t, 3.0, color=RED, size=300)
        put(c, "ASKING A", 730, t, 3.5, maxw=900)
        put(c, "CHATBOT", 970, t, 4.0, color=RED, maxw=960)
        put(c, "HOW TO GET", 1220, t, 5.0, maxw=900)
        put(c, "IN SHAPE.", 1440, t, 5.5, maxw=900)
        g = 0
        if 4.0 <= t < 4.35:
            g = 1.0 - (t - 4.0) / 0.35
        if t >= 6.2:
            g = (t - 6.2) / 0.8 * 1.4
        post["glitch"] = g

    elif t < 9.0:  # S3 PUT AWAY YOUR PHONE + doom-scroll phone slammed face-down
        put(c, "PUT AWAY YOUR", 420, t, 7.0, maxw=900)
        put(c, "PHONE.", 640, t, 7.5, color=RED, size=300)
        phone(c, t)
        if t >= 8.5:
            put(c, "*FACE DOWN*", 1700, t, 8.5, path=F_BEBAS, color=GREY, size=90, tracking=6)

    elif t < 11.0:  # S4 TURN OFF YOUR AI BOTS + power button + CRT off
        put(c, "TURN OFF", 430, t, 9.0, maxw=760)
        put(c, "YOUR AI BOTS.", 650, t, 9.5, color=RED, maxw=960)
        d = ImageDraw.Draw(c)
        cx, cy, r = W // 2, 1200, 190
        on = t < 10.05
        col = CREAM if on else RED
        if not on:
            for k in range(6, 0, -1):
                d.ellipse((cx - r - k * 14, cy - r - k * 14, cx + r + k * 14, cy + r + k * 14),
                          outline=(RED[0], RED[1], RED[2]), width=2)
        d.arc((cx - r, cy - r, cx + r, cy + r), -60, 240, fill=col, width=34)
        d.rounded_rectangle((cx - 17, cy - r - 30, cx + 17, cy + 10), 17, fill=col)
        if t >= 10.6:
            post["crt"] = (t - 10.6) / 0.4

    elif t < 13.0:  # S5 AND DO SOME F*CKING
        if 11.25 <= t < 12.0:
            fade = min(1, (t - 11.25) / 0.25)
            c.paste(clip_bg("44420", t - 11.25, 0.45 * fade, 0.8), (0, 0))
        put(c, "AND DO SOME", 760, t, 11.4, path=F_BEBAS, color=CREAM, size=170, slam=False, tracking=8)
        put(c, "F*CKING", 1040, t, 12.0, color=RED, maxw=1000)

    elif t < 16.0:  # S6 PUSH-UPS. footage + rep odometer
        seq = ["731", "5048", "50761", "2253", "5351", "40784"]
        k = min(5, int((t - 13.0) / 0.5))
        c.paste(clip_bg(seq[k], t - 13.0, 0.85, 1.0, 0.1), (0, 0))
        put(c, "PUSH-UPS.", 380, t, 13.0, maxw=980)
        p = min(1, (t - 13.0) / 2.6)
        reps = int(1776 * (p ** 1.6))
        put(c, f"{reps:,}", 1480, t, 13.0, path=F_ANTON, color=GOLD, size=230, slam=False)
        put(c, "OF THEM. IN ONE MONTH.", 1660, t, 13.3, path=F_BEBAS, color=CREAM, size=80, slam=False, tracking=4)

    elif t < 22.0:  # S7 LAST JULY stats
        cid = "5048" if t < 19.0 else "50761"
        c.paste(clip_bg(cid, (t - 16.0) if t < 19 else (t - 19.0), 0.24, 0.7), (0, 0))
        put(c, "LAST JULY:", 330, t, 16.0, path=F_BEBAS, color=GOLD, size=120, tracking=6)
        n1 = int(219 * ease_out((t - 16.25) / 0.7))
        put(c, f"{n1}", 580, t, 16.25, size=280, slam=False)
        put(c, "PEOPLE", 770, t, 16.25, path=F_BEBAS, color=CREAM, size=90, tracking=10, slam=False)
        if t >= 17.5:
            n2 = int(24 * ease_out((t - 17.5) / 0.6))
            put(c, f"{n2}", 950, t, 17.5, size=200, slam=False)
            d = ImageDraw.Draw(c)
            shown = int(np.clip((t - 17.5) / 0.8 * 24, 0, 24))
            for i in range(shown):
                col_, row = i % 12, i // 12
                sx, sy = 140 + col_ * 73, 1075 + row * 58
                star(d, sx, sy, 24, CREAM if (i + row) % 2 == 0 else RED)
            put(c, "STATES", 1245, t, 17.5, path=F_BEBAS, color=CREAM, size=90, tracking=10, slam=False)
        if t >= 19.0:
            n3 = int(357879 * ease_out((t - 19.0) / 1.5))
            put(c, f"{n3:,}", 1440, t, 19.0, color=RED, size=fit_size("357,879", F_ANTON, 980), slam=False)
            put(c, "PUSH-UPS", 1640, t, 19.0, path=F_BEBAS, color=CREAM, size=110, tracking=12, slam=False)

    elif t < 26.0:  # S8 95 FINISHED ALL 1,776
        c.paste(clip_bg("731", 1.0 + (t - 22.0), 0.36, 0.8), (0, 0))
        put(c, "95", 640, t, 22.0, size=560)
        put(c, "FINISHED.", 1000, t, 22.5, path=F_ANTON, color=CREAM, maxw=880)
        put(c, "ALL", 1160, t, 23.5, path=F_BEBAS, color=GOLD, size=110, tracking=12)
        if t >= 24.0:
            stamp(c, t, 1450)

    elif t < 30.0:  # S9 STATE VS STATE leaderboard
        c.paste(og_bg(), (0, 0))
        put(c, "STATE VS STATE", 300, t, 26.0, maxw=940)
        put(c, "2026 FINAL STANDINGS", 430, t, 26.0, path=F_BEBAS, color=GOLD, size=70, tracking=6, slam=False)
        rows = [("GEORGIA", 91939, RED), ("NORTH CAROLINA", 79537, CREAM), ("MARYLAND", 55482, NAVY)]
        d = ImageDraw.Draw(c)
        for i, (name, v, col) in enumerate(rows):
            t0 = 26.3 + i * 0.25
            if t < t0:
                continue
            y = 560 + i * 190
            p = ease_out((t - t0) / 0.8)
            put(c, f"{i + 1}. {name}", y, t, t0, path=F_BEBAS, color=CREAM, size=72, cx=80, anchor="l", slam=False)
            bw = int(920 * v / 91939 * p)
            d.rectangle((80, y + 50, 80 + max(bw, 4), y + 120), fill=col)
            put(c, f"{int(v * p):,}", y + 85, t, t0, path=F_ANTON, color=BLACK if col != NAVY else CREAM,
                size=52, cx=96, anchor="l", slam=False)
        if t >= 28.0:
            y = 1150
            put(c, "?. YOUR STATE", y, t, 28.0, path=F_BEBAS, color=GOLD, size=72, cx=80, anchor="l", slam=False)
            flick = 6 + int(10 * abs(math.sin(t * 40)))
            d.rectangle((80, y + 50, 80 + flick, y + 120), fill=GOLD)
            put(c, "???", y + 85, t, 28.0, path=F_ANTON, color=GOLD, size=52, cx=80 + flick + 20, anchor="l", slam=False)
        put(c, "NEEDS", 1405, t, 28.5, size=190)
        put(c, "YOUR HELP.", 1650, t, 28.9, color=RED, maxw=940)

    elif t < 32.0:  # S10a JULY / FREE / 1,776
        cid = "2253" if t < 30.5 else ("40784" if t < 31.0 else "5351")
        c.paste(clip_bg(cid, t - 30.0, 0.45, 1.0), (0, 0))
        put(c, "JULY 1–31.", 640, t, 30.0, maxw=900)
        put(c, "FREE.", 920, t, 30.5, color=GOLD, size=300)
        put(c, "1,776 PUSH-UPS.", 1180, t, 31.0, color=RED, maxw=960)

    else:  # S10b lockup
        bg = hero_bg(0.85, 0.16 + 0.04 * min(1, (t - 32) / 4))
        c.paste(bg, (0, 0))
        put(c, "LIBERTY LIFT / 1776", 560, t, 32.0, path=F_BEBAS, color=CREAM, size=100, tracking=14)
        put(c, "2027", 850, t, 32.0, color=RED, size=470)
        d = ImageDraw.Draw(c)
        if t >= 32.0:
            lw = int(820 * ease_out((t - 32.1) / 0.4))
            d.rectangle((W // 2 - lw // 2, 1090, W // 2 + lw // 2, 1100), fill=RED)
        put(c, "JULY 1–31  ·  FREE  ·  STATE VS STATE", 1170, t, 32.4, path=F_BEBAS, color=CREAM, maxw=880,
            tracking=4, slam=False)
        put(c, "LIBERTYLIFT1776.COM", 1340, t, 32.8, color=CREAM, maxw=900)
        put(c, "SIGN UP. SHUT UP. PUSH UP.", 1500, t, 33.6, path=F_BEBAS, color=GOLD, size=86, tracking=6, slam=False)

    return c, post


def phone(c, t):
    """Phone showing a fast doom-scroll feed; at 8.2-8.5 it flips face-down."""
    pw, ph = 400, 800
    cx, cy = W // 2, 1200
    p = 0.0 if t < 8.2 else min(1.0, (t - 8.2) / 0.3)
    sx = abs(math.cos(math.pi * p))
    w = max(6, int(pw * sx))
    lay = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    d.rounded_rectangle((0, 0, pw - 1, ph - 1), 56, fill=(40, 40, 48))
    if p < 0.5:
        d.rounded_rectangle((14, 14, pw - 15, ph - 15), 44, fill=(16, 16, 22))
        off = int((t - 7.0) * 1500)
        card_h, gap = 230, 24
        palette = [(70, 90, 160), (150, 60, 80), (60, 130, 110), (160, 120, 50), (110, 70, 150)]
        k0 = off // (card_h + gap)
        for k in range(k0, k0 + 5):
            y = 70 + k * (card_h + gap) - off
            if y > ph - 30 or y + card_h < 40:
                continue
            col = palette[k % len(palette)]
            y0, y1 = max(40, y), min(ph - 30, y + card_h)
            d.rounded_rectangle((34, y0, pw - 35, y1), 18, fill=col)
            for j in range(2):
                ly = y + card_h - 60 + j * 26
                if 40 < ly < ph - 40:
                    d.rounded_rectangle((54, ly, pw - (120 if j else 60), ly + 14), 7, fill=(225, 225, 230))
        d.rounded_rectangle((pw // 2 - 60, 26, pw // 2 + 60, 52), 13, fill=(0, 0, 0))
        for n, (bx, by, txt) in enumerate([(pw - 70, 90, "99+"), (60, 300, "12"), (pw - 90, 520, "47")]):
            if (t * 4 + n) % 2 < 1.4:
                d.ellipse((bx - 34, by - 34, bx + 34, by + 34), fill=RED)
                f = font(F_ANTON, 30)
                tw = f.getlength(txt)
                d.text((bx - tw / 2, by - 22), txt, font=f, fill=(255, 255, 255))
    else:
        d.rounded_rectangle((14, 14, pw - 15, ph - 15), 44, fill=(28, 28, 34))
        d.rounded_rectangle((36, 36, 170, 200), 36, fill=(20, 20, 24))
        for (ex, ey) in ((70, 80), (136, 80), (70, 156)):
            d.ellipse((ex - 24, ey - 24, ex + 24, ey + 24), fill=(8, 8, 10), outline=(70, 70, 80), width=3)
    lay = lay.resize((w, ph), Image.BILINEAR)
    c.alpha_composite(lay, (cx - w // 2, cy - ph // 2))


def star(d, x, y, r, col):
    pts = []
    for k in range(10):
        ang = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.42
        pts.append((x + rr * math.cos(ang), y + rr * math.sin(ang)))
    d.polygon(pts, fill=col)


def stamp(c, t, cy):
    p = (t - 24.0) / 0.12
    sc = 1 + 1.2 * (1 - ease_out(p)) if p < 1 else 1.0
    s = "1,776"
    lay = text_layer(s, F_ANTON, 330, RED)
    pad = 40
    box = Image.new("RGBA", (lay.width + pad * 2, lay.height + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(box)
    d.rectangle((0, 0, box.width - 1, box.height - 1), outline=RED, width=18)
    box.alpha_composite(lay, (pad, pad))
    # distress: knock random holes out of the stamp
    a = np.asarray(box.getchannel("A")).copy()
    r = np.random.default_rng(42)
    holes = r.random(a.shape) > 0.93
    a[holes] = (a[holes] * 0.25).astype(np.uint8)
    box.putalpha(Image.fromarray(a))
    if sc != 1:
        box = box.resize((int(box.width * sc), int(box.height * sc)), Image.BILINEAR)
    box = box.rotate(-7, resample=Image.BICUBIC, expand=True)
    c.alpha_composite(box, (W // 2 - box.width // 2, cy - box.height // 2))


def frame(i):
    t = i / FPS
    c, post = scene(t)
    arr = np.asarray(c.convert("RGB")).astype(np.float32)
    sx, sy, fl = shake_flash(t)
    if sx or sy:
        arr = np.roll(arr, (sy, sx), axis=(0, 1))
    if post.get("glitch", 0) > 0:
        arr = glitch(arr.astype(np.uint8), post["glitch"], i).astype(np.float32)
    arr *= VIG
    g = GRAIN[i % len(GRAIN)]
    arr += np.repeat(np.repeat(g, 2, 0), 2, 1)[..., None]
    if fl > 0:
        arr = arr * (1 - fl) + 255 * fl
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    if "crt" in post:
        arr = crt_off(arr, min(1, post["crt"]))
    return arr


if __name__ == "__main__":
    if ONLY:
        import os; os.makedirs("preview", exist_ok=True)
        for tt in ONLY:
            Image.fromarray(frame(int(round(tt * FPS)))).resize((540, 960)).save(f"preview/{tt:05.2f}.jpg", quality=85)
        sys.exit(0)
    total = int(DUR * FPS)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", "music.wav", "-c:v", "libx264", "-preset", "medium",
                           "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart",
                           "-shortest", OUT], stdin=subprocess.PIPE)
    for i in range(total):
        ff.stdin.write(frame(i).tobytes())
        if i % 90 == 0:
            print(f"{i}/{total}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", OUT)
