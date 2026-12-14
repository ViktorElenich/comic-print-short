#!/bin/bash
# Contact sheet of a rendered video: 2 frames/s, 10 per row. usage: sheet.sh video.mp4 out.jpg [fps]
FF=/opt/homebrew/bin/ffmpeg; [ -x $FF ] || FF=ffmpeg
$FF -loglevel error -y -i "$1" -vf "fps=${3:-2},scale=180:320,tile=10x2" -frames:v 1 "$2" && echo "-> $2"
