"""15-second vertical viral clip "The Math": 1,776 push-ups, broken down to 57 a day, rep counter montage,
2026 proof, COMMENT YOUR STATE end card. Loops cleanly back to the hook. Needs viral_music.wav (viral_music.py)."""
import sys, subprocess, math
import numpy as np
from PIL import Image, ImageDraw
import render as r

W, H, FPS, DUR = r.W, r.H, r.FPS, 15.0
OUT = sys.argv[1] if len(sys.argv) > 1 else "viral.mp4"
ONLY = [float(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else None

r.HITS = [(0.0, 30, 0.35), (1.0, 34, 0.4), (3.0, 44, 0.8), (4.0, 18, 0.2), (5.0, 18, 0.2), (6.0, 40, 0.6),
          (9.5, 50, 0.9), (10.0, 22, 0.2), (11.0, 30, 0.3), (12.0, 40, 0.8)]
put = r.put
MONTAGE = ["731", "5048", "40784", "50761", "2253", "5351", "44420"]
# Safe zone: TikTok/Reels UI covers roughly the bottom 380px and a right-hand icon column.
SAFE_W = 860


def counter_band(c, t, n, day):
    d = ImageDraw.Draw(c)
    d.rectangle((0, 250, W, 420), fill=(10, 10, 15, 200))
    put(c, f"DAY {day:02d}", 300, t, 0, path=r.F_MONO, color=r.GREY, size=54, slam=False)
    put(c, f"{n:,}", 1000, t, 0, color=r.GOLD, size=r.fit_size("1,776", r.F_ANTON, 900), slam=False)
    put(c, "PUSH-UPS", 1290, t, 0, path=r.F_BEBAS, color=r.CREAM, size=130, tracking=18, slam=False)
    # progress bar
    p = n / 1776
    d.rectangle((110, 375, 970, 395), fill=(60, 60, 70, 255))
    d.rectangle((110, 375, 110 + int(860 * p), 395), fill=r.RED)


def arrow(c, cx, cy, t, t0):
    if t < t0:
        return
    bob = int(14 * math.sin((t - t0) * 2 * math.pi * 2))
    d = ImageDraw.Draw(c)
    y = cy + bob
    d.rectangle((cx - 14, y - 50, cx + 14, y + 10), fill=r.RED)
    d.polygon([(cx - 46, y + 5), (cx + 46, y + 5), (cx, y + 60)], fill=r.RED)


def scene(t):
    c = Image.new("RGBA", (W, H), r.BLACK + (255,))
    if t < 2.0:
        cid = "731" if t < 1.0 else "50761"
        c.paste(r.clip_bg(cid, t % 1.0 + 0.4, 0.45, 1.0), (0, 0))
        put(c, "1,776", 720, t, 0.0, color=r.GOLD, size=r.fit_size("1,776", r.F_ANTON, 940))
        put(c, "PUSH-UPS.", 1010, t, 0.0, color=r.CREAM, maxw=880)
        put(c, "IN ONE MONTH.", 1170, t, 0.25, path=r.F_BEBAS, color=r.CREAM, size=120, tracking=10)
        if t >= 1.0:
            put(c, "SOUNDS INSANE?", 1380, t, 1.0, color=r.RED, maxw=SAFE_W)
    elif t < 3.0:
        # calculator: type out the division
        s = "1,776 ÷ 31 DAYS"
        k = min(len(s), int((t - 2.05) / 0.055) + 1) if t >= 2.05 else 0
        typed = s[:k] + ("_" if int(t * 6) % 2 == 0 else " ")
        put(c, "DO THE MATH", 640, t, 2.0, path=r.F_MONO, color=r.GREY, size=84, slam=False)
        put(c, typed, 900, t, 2.0, path=r.F_MONO, color=r.CREAM, size=r.fit_size(s + "_", r.F_MONO, 900), slam=False)
    elif t < 4.0:
        put(c, "1,776 ÷ 31 DAYS", 620, t, 3.0, path=r.F_MONO, color=r.GREY,
            size=r.fit_size("1,776 ÷ 31 DAYS_", r.F_MONO, 900), slam=False)
        put(c, "= 57", 960, t, 3.0, color=r.GOLD, size=r.fit_size("= 57", r.F_ANTON, 880))
        put(c, "A DAY.", 1340, t, 3.1, color=r.CREAM, maxw=600)
    elif t < 6.0:
        cid = "5048" if t < 5.0 else "40784"
        c.paste(r.clip_bg(cid, t - 4.0 + 0.3, 0.38, 1.0), (0, 0))
        if t < 5.0:
            put(c, "THAT'S 4 SETS", 860, t, 4.0, color=r.CREAM, maxw=SAFE_W)
            put(c, "OF 15.", 1080, t, 4.25, color=r.GOLD, maxw=500)
        else:
            put(c, "LESS TIME THAN", 760, t, 5.0, color=r.CREAM, maxw=SAFE_W)
            put(c, "YOUR MORNING", 960, t, 5.15, color=r.CREAM, maxw=SAFE_W)
            put(c, "DOOM-SCROLL.", 1160, t, 5.3, color=r.RED, maxw=SAFE_W)
    elif t < 9.5:
        p = (t - 6.0) / 3.5
        k = int((t - 6.0) / 0.25)
        cid = MONTAGE[k % len(MONTAGE)]
        c.paste(r.clip_bg(cid, (t - 6.0) % 0.25 + 0.6 + k * 0.1, 0.55, 1.2, 0.12), (0, 0))
        e = p ** 1.6  # accelerate toward the end
        n = min(1776, int(round(1776 * e)))
        day = max(1, min(31, int(math.ceil(31 * e)) or 1))
        counter_band(c, t, n, day)
    elif t < 10.0:
        c.paste(r.clip_bg("44420", 1.5, 0.25, 1.0), (0, 0))
        put(c, "DAY 31. DONE.", 1380, t, 9.5, path=r.F_BEBAS, color=r.CREAM, size=130, tracking=18)
        r.stamp(c, t - 9.5 + 24.0, 960)
    elif t < 11.0:
        c.paste(r.hero_bg(0.3, 0.22), (0, 0))
        put(c, "LAST JULY", 640, t, 10.0, path=r.F_BEBAS, color=r.GREY, size=110, tracking=14)
        put(c, "357,879", 860, t, 10.0, color=r.GOLD, size=r.fit_size("357,879", r.F_ANTON, 900))
        put(c, "PUSH-UPS.", 1080, t, 10.1, color=r.CREAM, maxw=700)
        put(c, "95 PEOPLE HIT ALL 1,776.", 1260, t, 10.4, path=r.F_BEBAS, color=r.CREAM, maxw=SAFE_W, tracking=4)
    elif t < 12.0:
        put(c, "WHAT'S YOUR", 860, t, 11.0, color=r.CREAM, maxw=SAFE_W)
        put(c, "EXCUSE?", 1110, t, 11.15, color=r.RED, maxw=SAFE_W)
    else:
        c.paste(r.hero_bg(0.85, 0.16 + 0.05 * min(1, (t - 12.0) / 2)), (0, 0))
        put(c, "LIBERTY LIFT / 1776", 360, t, 12.0, path=r.F_BEBAS, color=r.CREAM, size=96, tracking=14)
        put(c, "JULY 1–31", 560, t, 12.0, color=r.CREAM, size=200)
        put(c, "2027", 820, t, 12.0, color=r.RED, size=330)
        d = ImageDraw.Draw(c)
        lw = int(780 * r.ease_out((t - 12.1) / 0.4))
        if lw > 0:
            d.rectangle((W // 2 - lw // 2, 1010, W // 2 + lw // 2, 1020), fill=r.RED)
        put(c, "LIBERTYLIFT1776.COM", 1100, t, 12.4, color=r.CREAM, maxw=SAFE_W)
        put(c, "FREE  ·  STATE VS STATE", 1210, t, 12.7, path=r.F_BEBAS, color=r.GREY, maxw=700, tracking=4,
            slam=False)
        put(c, "COMMENT YOUR STATE", 1340, t, 13.0, color=r.GOLD, maxw=SAFE_W)
        arrow(c, W // 2, 1460, t, 13.2)
    return c


def frame(i):
    t = i / FPS
    c = scene(t)
    arr = np.asarray(c.convert("RGB")).astype(np.float32)
    sx, sy, fl = r.shake_flash(t)
    if sx or sy:
        arr = np.roll(arr, (sy, sx), axis=(0, 1))
    arr *= r.VIG
    g = r.GRAIN[i % len(r.GRAIN)]
    arr += np.repeat(np.repeat(g, 2, 0), 2, 1)[..., None]
    if fl > 0:
        arr = arr * (1 - fl) + 255 * fl
    return np.clip(arr, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    if ONLY:
        import os; os.makedirs("preview_viral", exist_ok=True)
        for tt in ONLY:
            Image.fromarray(frame(int(round(tt * FPS)))).resize((540, 960)).save(f"preview_viral/{tt:05.2f}.jpg",
                                                                                 quality=85)
        sys.exit(0)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", "viral_music.wav", "-c:v", "libx264", "-preset", "slow",
                           "-crf", "22", "-tune", "grain", "-maxrate", "12M", "-bufsize", "24M", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", OUT], stdin=subprocess.PIPE)
    for i in range(int(DUR * FPS)):
        ff.stdin.write(frame(i).tobytes())
    ff.stdin.close()
    ff.wait()
    print("done", OUT)
