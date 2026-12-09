# Contract: export dialog (006)

Fields, in order. All have visible labels and work from the keyboard.

| Field | Control | Shown when |
|---|---|---|
| Format | select | Save loop |
| Frame rate | select (12, 24, 30, 50 fps) | Save loop |
| Scale | number input, %, step 5, 10–200, with the resulting pixel size beside it | always |
| Crop to the image | checkbox | always |
| Anti-aliasing | select (8x, 4x, 2x, Off) | always |
| Colour dither | number 0–100 | format GIF |
| Alpha threshold | number 0–255 | format GIF; disabled with a solid background |
| Alpha dither | number 0–100 | format GIF; disabled with a solid background |
| Background | select + colour; defaults to transparent, not taken from the player | always |
| Reset to defaults | button | always |

Rules:

- Opening the dialog starts from the saved settings, or the standard settings when none are saved
  (data-model.md); "Reset to defaults" also forgets the saved settings.
- No text in the dialog refers to wiki rules, guidelines or galleries (FR-010).
- If fewer anti-aliasing samples were used than chosen, the result line says how many (e.g.
  "Anti-aliasing: 4x used"), without an error.
