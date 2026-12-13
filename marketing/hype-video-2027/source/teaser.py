"""10-second vertical teaser: ONE NATION. ONE MONTH. ONE GOAL. 1,776 PUSH-UPS. THAT'S IT. -> JULY 2027 lockup."""
import sys, subprocess
import numpy as np
from PIL import Image, ImageDraw
import render as r

W, H, FPS, DUR = r.W, r.H, r.FPS, 10.0
OUT = sys.argv[1] if len(sys.argv) > 1 else "teaser.mp4"
ONLY = [float(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else None

r.HITS = [(0.0, 26, 0.0), (1.0, 26, 0.35), (2.0, 30, 0.4), (3.0, 44, 1.0), (4.75, 30, 0.0), (5.75, 40, 0.9)]
put = r.put


def scene(t):
    c = Image.new("RGBA", (W, H), r.BLACK + (255,))
    if t < 3.0:
        cid = ["50761", "5351", "2253"][min(2, int(t))]
        c.paste(r.clip_bg(cid, t % 1.0 + 0.5, 0.42, 0.9), (0, 0))
        lines = ["ONE NATION.", "ONE MONTH.", "ONE GOAL."]
        for i, s in enumerate(lines):
            col = r.RED if int(t) == i else r.CREAM
            put(c, s, 640 + i * 250, t, float(i), color=col, size=r.fit_size("ONE NATION.", r.F_ANTON, 900))
    elif t < 4.5:
        seq = ["731", "5048", "40784", "50761", "2253", "5351"]
        k = min(5, int((t - 3.0) / 0.25))
        c.paste(r.clip_bg(seq[k], t - 3.0 + 0.5, 0.7, 1.0, 0.12), (0, 0))
        put(c, "1,776", 860, t, 3.0, color=r.GOLD, size=r.fit_size("1,776", r.F_ANTON, 960))
        put(c, "PUSH-UPS.", 1180, t, 3.0, color=r.CREAM, maxw=940)
    elif t < 5.75:
        put(c, "THAT'S IT.", 960, t, 4.75, color=r.CREAM, maxw=880)
    else:
        c.paste(r.hero_bg(0.85, 0.16 + 0.05 * min(1, (t - 5.75) / 3)), (0, 0))
        put(c, "LIBERTY LIFT / 1776", 540, t, 5.75, path=r.F_BEBAS, color=r.CREAM, size=100, tracking=14)
        put(c, "RETURNS", 700, t, 5.75, path=r.F_BEBAS, color=r.GOLD, size=110, tracking=20)
        put(c, "JULY", 880, t, 5.75, color=r.CREAM, size=240)
        put(c, "2027", 1160, t, 5.75, color=r.RED, size=400)
        d = ImageDraw.Draw(c)
        lw = int(820 * r.ease_out((t - 5.85) / 0.4))
        if lw > 0:
            d.rectangle((W // 2 - lw // 2, 1385, W // 2 + lw // 2, 1395), fill=r.RED)
        put(c, "LIBERTYLIFT1776.COM", 1500, t, 6.3, color=r.CREAM, maxw=880)
        put(c, "FREE  ·  STATE VS STATE  ·  31 DAYS", 1640, t, 6.8, path=r.F_BEBAS, color=r.GREY, maxw=820,
            tracking=4, slam=False)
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
        import os; os.makedirs("preview", exist_ok=True)
        for tt in ONLY:
            Image.fromarray(frame(int(round(tt * FPS)))).resize((540, 960)).save(f"preview/{tt:05.2f}.jpg", quality=85)
        sys.exit(0)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-i", "teaser_music.wav", "-c:v", "libx264", "-preset", "slow",
                           "-crf", "22", "-tune", "grain", "-maxrate", "12M", "-bufsize", "24M", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", OUT], stdin=subprocess.PIPE)
    for i in range(int(DUR * FPS)):
        ff.stdin.write(frame(i).tobytes())
    ff.stdin.close()
    ff.wait()
    print("done", OUT)
