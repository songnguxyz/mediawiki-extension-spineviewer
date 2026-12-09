# Research: Standard-quality exports

## R1. 8x multisample anti-aliasing

- **Decision**: When `player.context.gl` is WebGL 2, draw each frame into a framebuffer with a
  multisampled RGBA8 renderbuffer (`renderbufferStorageMultisample`, samples =
  min(requested, `MAX_SAMPLES`)), then `blitFramebuffer` into the existing texture framebuffer and
  read back as today. On WebGL 1 (no multisample renderbuffers), draw at 2× size and average 2×2
  blocks (4 samples per pixel) for any choice other than Off, including 2x; report "used samples"
  to the dialog as 4. "Off" draws straight
  into the texture framebuffer.
- **Rationale**: All three runtimes ask for `webgl2` first and fall back to `webgl`; most desktop
  browsers give WebGL 2 with `MAX_SAMPLES` 8 or more. The blit keeps one read-back path.
- **Alternatives**: Always supersample (4× memory, 16 samples need 4×4 at full cost); use the
  canvas's own `antialias` (fixed at context creation, usually 4x, cannot be changed per export).

## R2. 100% scale

- **Decision**: 100% = one skeleton world unit per pixel (`camera.zoom = 1 / scale`), with the
  skeleton as the runtime loaded it (scale 1). Size = ceil(bounds × scale). The long edge is capped
  at min(4096, `MAX_TEXTURE_SIZE`, `MAX_RENDERBUFFER_SIZE`); when capped the dialog shows the
  resulting pixel size, so the reader sees it.
- **Rationale**: Matches the Spine editor's default export and the community standard; independent
  of player zoom, pan and box (FR-003).
- **Alternatives**: Keep texel-density "native" size (spec 004): differs from skeleton scale on
  rigs whose regions are scaled.

## R3. Crop to pixels

- **Decision**: Two passes. Measuring pass: draw every frame at the clip's skeleton bounds (plus a
  small safety margin) at the chosen scale, read back, and grow a box of pixels with alpha ≥ the
  cut (GIF: alpha threshold; others: alpha ≥ 1). Encoding pass: draw with the camera shifted to that
  box plus 2 px padding. Cropping off: use the skeleton bounds as today.
- **Rationale**: Skeleton bounds include invisible attachments and bounding boxes; the pixel box is
  what the reader sees. Measuring costs one extra draw + read per frame, much cheaper than
  quantising.
- **Alternatives**: Keep all frames and crop at the end (memory); crop per frame (GIF frames must
  share one size).

## R4. GIF colour dithering

- **Decision**: Keep pnnquant per-frame palettes (quality unchanged, FR-007). Replace
  `applyPalette` with serpentine Floyd–Steinberg mapping whose diffused error is multiplied by
  strength/100 (0 = nearest colour, as today). Only opaque output pixels take or spread error.
- **Rationale**: Error diffusion with a strength factor is what "colour dither 0–100" means in the
  Spine editor; serpentine order reduces directional streaks.
- **Alternatives**: Ordered (Bayer) colour dither: stable across frames but visibly patterned.

## R5. GIF alpha threshold and alpha dither

- **Decision**: Pixel transparent if alpha < threshold; opaque if alpha = 255; in between, opaque
  when alpha ≥ threshold + (255 − threshold) × B(x, y) × strength/100, where B is the 8×8 Bayer
  matrix value in [0, 1). Strength 0 → every pixel at or above the threshold is opaque. Opaque
  pixels keep their un-premultiplied colour.
- **Rationale**: Ordered dither on alpha is stable between frames (no shimmering edges) and gives
  glows a soft, stippled falloff; threshold 10 keeps faint glows.
- **Alternatives**: Error diffusion on alpha: edges shimmer from frame to frame.

## R6. 50 fps

- **Decision**: `FRAME_RATES = [12, 24, 30, 50]`, default 50; GIF delays use the existing
  centisecond scheme (2 cs per frame at 50 fps). APNG/WebP use ms delays (20 ms).
- **Rationale**: GIF delays are in 1/100 s, so 50 fps is exact while 60 fps is not.

## R7. Settings scope

- **Decision**: The dialog saves its settings to `localStorage` (`spine-export-settings`, JSON,
  try/catch) when an export starts and opens with them next time, after `settings.clamp`; "Reset to
  defaults" restores the standard values and removes the key. GIF-only fields (colour dither, alpha threshold, alpha dither) hide for other formats;
  alpha fields disable with a solid background.
- **Rationale**: Clarified 2026-12-09: readers who tune for glows export many clips the same way.
