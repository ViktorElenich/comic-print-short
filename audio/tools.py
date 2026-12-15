"""ffmpeg and ffprobe on macOS, Windows and Linux (env vars FFMPEG and FFPROBE win)."""
import os, shutil


def find(name):
    for p in (os.environ.get(name.upper()), f'/opt/homebrew/bin/{name}', f'/usr/local/bin/{name}', shutil.which(name)):
        if p and os.path.exists(p): return p
    return name


FF, FP = find('ffmpeg'), find('ffprobe')
