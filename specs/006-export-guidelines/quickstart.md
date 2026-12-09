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
