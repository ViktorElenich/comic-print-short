#!/bin/bash
# Side by side: 3 frames of a reference video (top) vs 3 frames of ours (bottom).
# usage: compare.sh ref.mp4 "t1 t2 t3" ours.mp4 "t1 t2 t3" out.jpg
FF=/opt/homebrew/bin/ffmpeg; [ -x $FF ] || FF=ffmpeg; D=$(mktemp -d); i=0
for t in $2; do $FF -loglevel error -y -ss $t -i "$1" -frames:v 1 -vf scale=360:640 $D/a$i.png; i=$((i+1)); done; i=0
for t in $4; do $FF -loglevel error -y -ss $t -i "$3" -frames:v 1 -vf scale=360:640 $D/b$i.png; i=$((i+1)); done
$FF -loglevel error -y -i $D/a0.png -i $D/a1.png -i $D/a2.png -i $D/b0.png -i $D/b1.png -i $D/b2.png -filter_complex "[0][1][2]hstack=3[a];[3][4][5]hstack=3[b];[a][b]vstack" "$5" && echo "-> $5"; rm -rf $D
