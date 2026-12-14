#!/usr/bin/env bash
# Turns a licensed clip into a Kurd Tik video gift: public/gifts/video/<name>.mp4 + <name>.jpg
#
#   scripts/gift-video.sh <source> <name> [options]
#     --alpha            source has transparency (ProRes 4444 / PNG MOV / WebM alpha):
#                        writes a side-by-side colour|alpha MP4 the app draws with WebGL
#     --start S          start second in the source (default 0)
#     --duration S       clip length in seconds (default 7)
#     --sound FILE       audio file to use instead of the clip's own sound
#     --sound-start S    start second inside --sound (default 0)
#     --crop X           for plain clips: horizontal centre of the portrait crop, 0..1 (default 0.5)
#     --poster-at S      second of the clip used for the gift-panel picture (default 2)
#
# Output is H.264 (hardware decoded on every phone) + AAC, loudness-normalised, faststart.
set -euo pipefail
src=${1:?source file}; name=${2:?name, e.g. big-lion}; shift 2
alpha=0; start=0; dur=7; sound=""; sstart=0; crop=0.5; poster=2
while [ $# -gt 0 ]; do
  case $1 in
    --alpha) alpha=1 ;;
    --start) start=$2; shift ;;
    --duration) dur=$2; shift ;;
    --sound) sound=$2; shift ;;
    --sound-start) sstart=$2; shift ;;
    --crop) crop=$2; shift ;;
    --poster-at) poster=$2; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
  shift
done
out="$(dirname "$0")/../public/gifts/video"
mkdir -p "$out"
fade_out=$(awk "BEGIN{print $dur-0.6}")
if [ "$alpha" = 1 ]; then
  # 540x960 colour on the left, its alpha as grey on the right (1080x960 total).
  vf="[0:v]trim=start=$start:duration=$dur,setpts=PTS-STARTPTS,fps=30,scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2:color=black@0,format=rgba,split[c][a];[c]format=rgb24[rgb];[a]alphaextract,format=rgb24[mask];[rgb][mask]hstack=inputs=2,format=yuv420p[v]"
else
  # Portrait 540x960 crop around --crop, fading in and out.
  vf="[0:v]trim=start=$start:duration=$dur,setpts=PTS-STARTPTS,fps=30,scale=-2:960:flags=lanczos,crop=540:960:'max(0,min(iw-540,iw*$crop-270))':0,fade=in:st=0:d=0.35,fade=out:st=$fade_out:d=0.6,format=yuv420p[v]"
fi
if [ -n "$sound" ]; then
  audio=(-ss "$sstart" -t "$dur" -i "$sound"); amap="1:a"
else
  audio=(); amap="0:a?"
fi
af="atrim=duration=$dur,afade=in:st=0:d=0.05,afade=out:st=$fade_out:d=0.6,loudnorm=I=-14:TP=-1.5:LRA=11"
ffmpeg -v error -y -i "$src" "${audio[@]}" -filter_complex "$vf" -map "[v]" -map "$amap" \
  -af "$af" -c:v libx264 -profile:v main -preset veryslow -crf 28 -maxrate 1100k -bufsize 2200k -g 60 -movflags +faststart \
  -c:a aac -b:a 64k -ar 44100 -ac 2 -shortest "$out/$name.mp4"
# Gift-panel picture: a square from the colour half (or the portrait frame).
pf="crop=min(iw\,ih):min(iw\,ih)"
[ "$alpha" = 1 ] && pf="crop=iw/2:ih:0:0,crop=min(iw\,ih):min(iw\,ih)"
ffmpeg -v error -y -ss "$poster" -i "$out/$name.mp4" -frames:v 1 -vf "$pf,scale=256:256" -q:v 3 "$out/$name.jpg"
ls -lh "$out/$name.mp4" "$out/$name.jpg"
echo "alpha: $([ "$alpha" = 1 ] && echo true || echo false) — set it in src/lib/video-gifts.ts"
