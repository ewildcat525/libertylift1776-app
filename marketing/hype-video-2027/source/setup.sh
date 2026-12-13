#!/usr/bin/env bash
# Builds the working assets render.py / teaser.py expect, inside this source/ folder.
# Needs: ffmpeg, curl, python3 with numpy, pillow, scipy, fonttools, brotli.
#   pip install numpy pillow scipy fonttools brotli
set -euo pipefail
cd "$(dirname "$0")"
PUB=../../../public

# Fonts (Google Fonts, SIL Open Font License)
mkdir -p fonts
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
for spec in "Bebas+Neue:BebasNeue" "Anton:Anton" "JetBrains+Mono:wght@500:JetBrainsMono"; do
  fam="${spec%:*}"; name="${spec##*:}"
  url=$(curl -s -A "$UA" "https://fonts.googleapis.com/css2?family=$fam" | grep -oE 'https://fonts.gstatic.com[^)]+' | tail -1)
  curl -s -o "fonts/$name.woff2" "$url"
done
python3 -c "
from fontTools.ttLib import TTFont
for n in ['BebasNeue','Anton','JetBrainsMono']:
    f=TTFont(f'fonts/{n}.woff2'); f.flavor=None; f.save(f'fonts/{n}.ttf')"

# Stills and loop from the site's own public/ folder
mkdir -p assets loop
cp "$PUB/og-2027.png" "$PUB/liberty-lift-pushup-loop.mp4" assets/
ffmpeg -v error -y -i "$PUB/liberty-lift-hero-vintage.webp" assets/hero.png
ffmpeg -v error -y -i assets/liberty-lift-pushup-loop.mp4 -vf fps=30 -q:v 2 loop/%04d.jpg

# Mixkit stock clips (Stock Video Free License, see ../footage-credits.md).
# Not committed to git: Mixkit's terms don't allow redistributing the raw clips.
# Format: id:crop-x-position(0..1):start-seconds
mkdir -p stock
for spec in 731:0.5:2 5048:0.5:0.5 50761:0.5:3 2253:0.55:1 5351:0.55:5 40784:0.62:2 44420:0.5:0.3; do
  IFS=: read -r id fx ss <<< "$spec"
  [ -f "stock/$id.mp4" ] || curl -s -A "Mozilla/5.0" -o "stock/$id.mp4" "https://assets.mixkit.co/videos/$id/$id-1080.mp4"
  mkdir -p "clips/$id"
  ffmpeg -v error -y -ss "$ss" -t 6 -i "stock/$id.mp4" \
    -vf "crop=ih*9/16:ih:(iw-ih*9/16)*$fx:0,scale=1080:1920:flags=lanczos,eq=contrast=1.22:saturation=0.35:brightness=-0.02,fps=30" \
    -q:v 3 "clips/$id/%04d.jpg"
done
echo "setup done"
