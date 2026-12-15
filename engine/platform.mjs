// Where things live on macOS, Windows and Linux: Chrome, ffmpeg, the font, GPU flags. Env vars win: CHROME, FFMPEG.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
export const ENGINE = path.dirname(fileURLToPath(import.meta.url));
export const NM = process.env.COMIC_NODE_MODULES || path.join(ENGINE, 'node_modules');
const P = process.platform;
const first = (list) => list.filter(Boolean).find(p => fs.existsSync(p)) || null;
export const which = (cmd) => { try { return execFileSync(P === 'win32' ? 'where' : 'which', [cmd], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/)[0].trim() || null; } catch { return null; } };

export function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const H = os.homedir();
  if (P === 'darwin') return first(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', H + '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']);
  if (P === 'win32') { const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    return first(roots.flatMap(r => ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe', 'Chromium\\Application\\chrome.exe'].map(x => path.join(r, x)))); }
  for (const c of ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) { const p = which(c); if (p) return p; }
  return null;
}
export const ffmpeg = () => process.env.FFMPEG || first(['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg']) || which('ffmpeg');
// macOS draws the comic text with its system font; everywhere else (or with COMIC_FONT) the bundled Inter (OFL)
export const font = () => first([process.env.COMIC_FONT, '/System/Library/Fonts/SFNS.ttf', path.join(ENGINE, 'fonts/Inter.ttf')]);
/** GPU flags. Linux without a graphics card falls back to SwiftShader: it works, only slowly. */
export const chromeArgs = () => ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-color-profile=srgb',
  ...(P === 'darwin' ? ['--use-angle=metal'] : P === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=' + (process.env.COMIC_ANGLE || 'gl-egl'), '--no-sandbox', '--disable-dev-shm-usage'])];
