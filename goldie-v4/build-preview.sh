#!/usr/bin/env bash
# App Preview kurgusu (886x1920, 30 fps, H.264 High 4.0, AAC stereo 256k 48 kHz).
#   goldie-v4/build-preview.sh <tr|en-US> <kayıt öneki: tr|en>
# Kesimler rec/<önek>-cuts.txt: "<seg> <başla> <bitir> <sona-dondur>" (saniye). Ham kayıtlar rec/<önek>-<seg>.mp4 (simctl recordVideo).
set -euo pipefail
cd "$(dirname "$0")"
L=$1; P=$2; A=preview/$L; T=$(mktemp -d /private/tmp/claude-501/s/pv.XXXX)
ROOT=$(cd .. && pwd); OUT=$ROOT/goldie/out/v4-gece/app-preview/$L; mkdir -p "$OUT"
# Düzen: 886x1920 gece zemini; üstte 300 px opak başlık bandı; uygulama kaydı 742x1613, (72,303), yuvarlak köşe.
app="fps=30,scale=742:1613:flags=lanczos"
list=""
while read -r seg in out pad; do
  [[ -z "$seg" || "$seg" == \#* ]] && continue
  dur=$(echo "$out - $in + $pad" | bc -l)
  fin="fade=in:st=0:d=0.35:alpha=1,"; [[ $seg == a ]] && fin=""   # ilk karede başlık hazır olsun
  ffmpeg -nostdin -v error -y -i rec/$P-$seg.mp4 -loop 1 -t "$dur" -i $A/cap-$seg.png -loop 1 -t "$dur" -i preview/mask.png \
    -f lavfi -t "$dur" -i "color=c=0x0E0B16:s=886x1920:r=30" -filter_complex \
    "[0:v]$app,trim=$in:$out,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=$pad,format=rgba[a0];[2:v]format=gray[m];[a0][m]alphamerge[a1];[3:v][a1]overlay=72:303:shortest=1[v0];[1:v]format=rgba,${fin}fade=out:st=$(echo "$dur-0.3"|bc -l):d=0.3:alpha=1[c];[v0][c]overlay=0:0[v1]" \
    -map "[v1]" -t "$dur" -r 30 -c:v libx264 -crf 10 -preset fast -pix_fmt yuv420p $T/$seg.mp4
  list="$list $T/$seg.mp4"
done < rec/$P-cuts.txt
# Kapanış: düz gece zemini (uygulama kalıntısı yok), çiçek + bluma + slogan (3 sn).
ffmpeg -nostdin -v error -y -loop 1 -t 3 -i preview/end-bg.png -loop 1 -t 3 -i $A/end.png -filter_complex \
  "[0:v]fps=30,format=rgba[b];[1:v]format=rgba,fade=in:st=0.15:d=0.5:alpha=1[t];[b][t]overlay=0:0,fade=out:st=2.5:d=0.5:color=0x0E0B16,format=yuv420p[v]" \
  -map "[v]" -t 3 -r 30 -c:v libx264 -crf 10 -preset fast -pix_fmt yuv420p $T/end.mp4
list="$list $T/end.mp4"
n=0; inputs=""; fc=""; for f in $list; do inputs="$inputs -i $f"; fc="$fc[$n:v]"; n=$((n+1)); done
ffmpeg -nostdin -v error -y $inputs -filter_complex "${fc}concat=n=$n:v=1:a=0[v]" -map "[v]" -c:v libx264 -crf 8 -preset fast -pix_fmt yuv420p $T/video.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $T/video.mp4)
ffmpeg -nostdin -v error -y -i $T/video.mp4 -i ../assets/sounds/wrapped-2026-bg.m4a -filter_complex \
  "[1:a]atrim=0:$D,asetpts=PTS-STARTPTS,volume=0.55,afade=t=in:st=0:d=0.6,afade=t=out:st=$(echo "$D-1.8"|bc -l):d=1.8,aresample=48000,aformat=channel_layouts=stereo[a]" \
  -map 0:v -map "[a]" -c:v libx264 -profile:v high -level:v 4.0 -pix_fmt yuv420p -r 30 -b:v 11M -minrate 10M -maxrate 11M -bufsize 11M -x264-params nal-hrd=cbr \
  -c:a aac_at -b:a 256k -ar 48000 -ac 2 -movflags +faststart -t "$D" "$OUT/bluma-preview-$L-886x1920.mp4"
rm -r "$T"
echo "$OUT/bluma-preview-$L-886x1920.mp4"
