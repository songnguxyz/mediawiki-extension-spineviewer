# Data model: Standard-quality exports

## Export settings (dialog state, not stored)

| Field | Values | Default | Applies to |
|---|---|---|---|
| format | gif, apng, webp, webm (loop); png (still) | gif / png | – |
| fps | 12, 24, 30, 50 | 50 | loops |
| scale | 10–200 %, step 5 | 100 | all |
| crop | on / off | on | all |
| samples | 8, 4, 2, off | 8 | all |
| colourDither | 0–100, integer | 50 | GIF |
| alphaThreshold | 0–255, integer | 10 | GIF, transparent background |
| alphaDither | 0–100, integer | 40 | GIF, transparent background |
| background | transparent or CSS colour | transparent | all; not taken from the player |

Validation: out-of-range numbers clamp to the range; non-numbers fall back to the default.

## Saved settings

`localStorage['spine-export-settings']`: JSON of every field above except `background` (which
always opens transparent); `format` is saved for "Save loop" only, since "Save PNG" is always PNG.
Read through `settings.clamp`, ignored if unreadable; removed by "Reset to defaults".

## Standard settings

The Default column above; "Reset to defaults" applies it (FR-009).

## Derived values

- **Pixel size**: ceil(box × scale/100), long edge capped (research R2).
- **Crop box**: union of pixel boxes over all frames at alpha ≥ cut, plus 2 px (research R3).
- **Used samples**: min(samples, `MAX_SAMPLES`) on WebGL 2; on WebGL 1, 4 (2× supersampling) for any
  choice other than Off.
