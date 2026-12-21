# LibertyLift 1776: 2027 hype videos

Both videos are vertical (1080x1920, 30 fps) and generated entirely from code: Python and Pillow for the frames, numpy for the music, ffmpeg for the encode.

| File | Length | What it is |
|---|---|---|
| `renders/libertylift-2027-hype-v4.mp4` | 36 s | Main hype video ("Close the Laptop" script, phone version) |
| `renders/libertylift-2027-teaser-10s.mp4` | 10 s | Teaser for the first post: ONE NATION / ONE MONTH / ONE GOAL / 1,776 PUSH-UPS / THAT'S IT / RETURNS JULY 2027 |

## Files
- `script-options.md`: the three original script options. Option A was picked and later edited: the computer became a phone, and the state line became "YOUR STATE NEEDS YOUR HELP".
- `footage-credits.md`: the Mixkit stock clips used and their license.
- `source/render.py`: the 36 s video. All scene timing is in `scene(t)`, and screen shakes and flashes are in `HITS`.
- `source/music.py`: original 120 BPM score for the 36 s video, writes `music.wav`. It uses no samples.
- `source/teaser.py` and `source/teaser_music.py`: the 10 s teaser. These reuse helpers from `render.py`.
- `source/setup.sh`: fetches the fonts and stock clips and prepares the working frames.

## Re-render
```bash
cd marketing/hype-video-2027/source
pip install numpy pillow scipy fonttools brotli   # ffmpeg must be installed too
./setup.sh
python3 music.py && python3 render.py out.mp4                  # 36 s video
python3 teaser_music.py && python3 teaser.py teaser.mp4        # 10 s teaser
python3 render.py x 4.5,13.2,29.5                              # preview stills at given seconds -> preview/
```
The raw render is large. To shrink it for social, re-encode it:
`ffmpeg -i out.mp4 -c:v libx264 -preset slow -crf 24 -tune grain -maxrate 12M -bufsize 24M -c:a copy -movflags +faststart small.mp4`

## Brand
- Fonts: Anton for headlines, Bebas Neue for labels.
- Colors: red `(196,32,48)`, cream `(235,231,220)`, gold `(214,172,48)`, navy `(74,80,150)`, near-black `(10,10,15)`.
- Profanity is censored on screen ("F*CKING").
- There is no voiceover on purpose: the edit is too fast for one, and most people watch social with the sound off.
