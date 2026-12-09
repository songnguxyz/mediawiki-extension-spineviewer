# Quickstart: Standard-quality exports

Prerequisites: branch `006-export-guidelines`; scratchpad harness `t004/run005.js` with the test
store (3.8: Boucheael `acquire 05`, Linzer; 4.2: My Cookie `lobby`; 4.1: Blackberry `story`).

1. `node tests/spine.check.js` prints `ok`.
2. Set the player's background to a solid colour, then open "Save loop" on a 3.8 player: GIF,
   50 fps, 100%, crop on, 8x, 50 / 10 / 40, background transparent. No text about
   rules or galleries.
3. Save. Check the file: every frame delay 2 cs; ≤ 256 colours; width/height = pixel box + 4;
   transparent margin ≤ 2 px on each side; one clip.
4. Repeat on 4.1 and 4.2 sets (SC-001: 10 exports in total, one with glow, e.g. Linzer `pen`
   `skill2`).
5. Change each setting (fps 24, scale 50%, crop off, AA off, colour dither 0, alpha threshold 128,
   alpha dither 0) and check each in the file (SC-003); "Reset to defaults" restores step 2.
6. Save PNG of a paused pose: 100% size, cropped, smooth edges compared with the current export
   (SC-002).
7. Time a 3-second clip at 100% on a laptop (SC-004, < 60 s).
8. With a solid background: alpha fields disabled; file has no transparency.
9. With the transparent default, WebM is disabled with its reason; picking a solid background
   enables it.

## Notes: harness results (2026-12-09)

Machine: the session's headless Chromium in a cloud container (software GL, SwiftShader; 4 vCPU Xeon
2.3 GHz, 16 GB). Software GL reports `MAX_SAMPLES` 4, so every export used 4x and the dialog showed
"Anti-aliasing: 4x used" (FR-005 fallback, as designed); 8x was not exercised. Timing is not
representative of a laptop with integrated graphics: JS quantising dominates and the GPU side is
slow here. Harness scripts and files live in the scratchpad, not the repo.

**T019 / SC-001** (default settings, GIF, 11 exports; 3.8: Linzer `idle`, Linzer `pen` `skill2` with
glow, Creme Brulee `skill2`, Milky Way `idle` and `battle_idle`; 4.2: My Cookie `bend`, `crash`,
`crash end`, Buge `idle`, `cloak`; 4.1: Blackberry `story`). All: loop forever, one clip, <= 256
colours, transparent margin exactly 2 px on every side (union over frames), width/height = pixel
box + 4, delay 2 cs on every frame. Exception: when the clip is not a multiple of 20 ms, only the
last frame is shortened or lengthened (1 or 3 cs: `pen` `skill2`, Creme Brulee `skill2`, Buge
`cloak`), so the loop length equals the clip (the existing timing scheme of T002). Margins hold
because the crop pass keeps the pixels that survive the alpha dither (alphaKeep) and the dither
pattern is anchored to the uncropped frame; with alpha >= threshold only, a dithered-away edge pixel
gave a 3 px margin on one export.

**SC-003** (Linzer `idle`; each setting changed on its own after "Reset to defaults"): fps 24 gives
48 frames, delays 4/5 cs; scale 50 gives 85 x 124 (from 167 x 244); crop off gives the bounds size
169 x 248 with larger margins; AA off changes the edge pixels (2137 partial-alpha pixels against
2158) in a paused PNG; colour dither 0, alpha threshold 128 and alpha dither 0 each give a different
file; solid background gives no transparency and disables both alpha fields; "Reset to defaults"
restores the defaults and removes the saved key; a changed set (scale 60, 12 fps, dither 10, 77, 5,
crop off, 4x) reopens as saved; storage failure falls back to defaults (code path try/catch, not
forced here). APNG, WebP and WebM (light background) export at the cropped 168 x 244 size, APNG and
WebP with 20 ms frames. Phone width 360 px: no sideways scroll in the dialog.

**FR-007** (colour dither 0, same lossless frames fed to the old and the new GIF writer; mean
absolute RGB error of pixels opaque in both): pen skill2 old 1.768, new 1.145; Creme Brulee skill2
old 2.223, new 1.723; Milky Way idle old 1.608, new 1.371. On each writer's own opaque pixels the new
writer is lower on two clips (2.309 -> 1.809, 1.608 -> 1.383) and higher on the glow clip (1.768 ->
1.977) because it keeps faint pixels (alpha 10 to 127) that the old one dropped. The palette is built
from pixels with alpha >= 128 (all of them for a frame without any), and nearest colours are exact
per colour: a 565-bucket cache raised the error on some frames from 1.6 to 4.

**SC-002**: side-by-side GIF frames (old export at its defaults, new export) for `pen` `skill2`,
Creme Brulee `skill2` and Milky Way `idle` are in the scratchpad (`t006/out/cmp_*.png`). The new
files keep soft glow and edge pixels where the old ones are hard-edged; this is the author's look,
not an independent reviewer's.

**SC-004**: Linzer `lose` (exactly 3 s, 150 frames, 198 x 246 px): 7.0 to 8.2 s from Save to
download on this machine. A very large rig is slower: Blackberry `story` (745 x 829 px) took 43 s for
2 s (100 frames), about 65 s for 3 s, above 60 s here. Boucheael `acquire 05` (1171 x 873 px, bounds
1533 x 1290) stops at 96 MB with "too large" at 83%; readers lower the scale or fps (spec Edge Cases).

**T018**: My Cookie `lobby` in the builder with a random combination: Save PNG and Save loop use the
combination shown and the new crop and scale (PNG 132 x 151, GIF 127 x 134, margins 2 px).
