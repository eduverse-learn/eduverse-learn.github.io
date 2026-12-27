#!/bin/sh
# Brings boss films to one loudness. Only the sound is re-encoded; the picture is copied.
# A film is left alone when it is within 2 LU of the target and does not clip.
# Usage (from the repository root): sh tools/film/loudness.sh [files...]   (default: all films)
TARGET=-13.5
[ $# -gt 0 ] || set -- assets/cutscenes/*.mp4
tmp=$(mktemp -d)
for f in "$@"; do
  r=$(ffmpeg -hide_banner -nostats -i "$f" -vn -af ebur128=peak=true -f null - 2>&1 |
    awk '/Summary:/{s=1} s&&/ I:/{i=$2} s&&/Peak:/{p=$2} END{print i, p}')
  gain=$(echo "$r" | awk -v t=$TARGET '{d=t-$1; if (d>2||d<-2||$2>-0.1) printf "%.2f", d}')
  [ -n "$gain" ] || continue
  ffmpeg -hide_banner -loglevel error -y -i "$f" -c:v copy \
    -af "volume=${gain}dB,alimiter=limit=0.8:level=false" -c:a aac -b:a 160k -ar 48000 \
    -movflags +faststart "$tmp/out.mp4" && mv "$tmp/out.mp4" "$f" && echo "$f: ${gain} dB (was $r)"
done
rm -rf "$tmp"
