# Tasks: Standard-quality exports

**Input**: Design documents from `/specs/006-export-guidelines/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/export-dialog.md, contracts/messages.md, quickstart.md

**Tests**: constitution V requires a test for every non-trivial pure function, so each story adds asserts to
`tests/spine.check.js` before its code. Browser checks run from the scratchpad harness (`t004/run005.js`, not
committed) and the live wiki.

**Format**: `[ID] [P?] [Story] Description`. All gadget code is ES2017, no build step.

## Phase 1: Setup

- [X] T001 Confirm the baseline on `006-export-guidelines` (005 merged in, including the premultiplied-upload fix `aaab16c`; frames read back from the export target are premultiplied and `createOutput` un-premultiplies them): `node tests/spine.check.js` and `lua tests/spine.check.lua` print `ok`; note in `wiki/MediaWiki/Gadget-spine-export.js` where `createScene` (measure/draw), `createOutput` (framebuffer, read-back), `gif.createGif` (palette, `ALPHA_CUTOFF`), `timing.FRAME_RATES` and the dialog (`open`) live

---

## Phase 2: Foundational (blocks all stories)

Settings and sizing that every export path uses, in `wiki/MediaWiki/Gadget-spine-export.js`.

- [X] T002 Add asserts to `tests/spine.check.js` for `settings.defaults()` and `settings.clamp(s)` (each field of data-model.md Export settings: range, step and default; non-numbers fall back to the default), `scaledSize(box, scalePct, maxEdge)` (100% = world units, ceil, long edge capped per research R2) and `timing.frameDelayCs` at 50 fps (2 cs per frame, sum equals the clip)
- [X] T003 Implement `settings` (`defaults`, `clamp`) per data-model.md Export settings and Standard settings, and `scaledSize`, exported for tests like `timing`/`density`, in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T004 Set `timing.FRAME_RATES` to `[12, 24, 30, 50]` (research R6; data-model.md Export settings.fps, default 50) and change `createScene().measure` / `draw` to use the scale of data-model.md Export settings.scale (camera zoom = 100 / scale, independent of the stage's zoom/pan, FR-003) instead of the density size; keep `density` only if still used, else remove it and its asserts, in `wiki/MediaWiki/Gadget-spine-export.js`

**Checkpoint**: `node tests/spine.check.js` prints `ok`; an export at 100% has skeleton-unit size.

---

## Phase 3: US1 – A reader exports a clean GIF with no setup (P1) 🎯 MVP

**Independent test**: default "Save loop" on a 3.8 and a 4.2 set → GIF, 2 cs per frame, ≤ 256 colours, 100% scale, margins ≤ 2 px, one clip, 8x samples (quickstart steps 2–4).

- [X] T005 [P] [US1] Add asserts to `tests/spine.check.js` for `unionBox(boxes)` + `padBox(box, 2, limits)` (crop of research R3), `alphaMask(rgba, width, threshold, strength)` (Bayer 8×8 rule of research R5: strength 0 → alpha ≥ threshold opaque; alpha 255 always opaque; below threshold transparent) and `ditherIndex(rgba, width, palette, strength, mask)` (research R4: strength 0 equals nearest colour; error only from/to opaque pixels; serpentine)
- [X] T006 [US1] Implement `unionBox`, `padBox`, `alphaMask` and `ditherIndex` in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T007 [US1] Multisampled export target (research R1): in `createOutput`, when `gl` is WebGL 2 and samples > 0, draw into a framebuffer with an RGBA8 `renderbufferStorageMultisample` (samples = min(data-model.md Export settings.samples, `MAX_SAMPLES`)) and `blitFramebuffer` into the texture framebuffer before `readPixels`; on WebGL 1 draw at 2× and average 2×2; return the samples used; free every GL object in `dispose`, in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T008 [US1] Crop pass (research R3): before encoding, draw every frame at the clip's skeleton bounds (plus a margin) at the chosen scale, read back, grow the pixel box with alpha ≥ cut (GIF: data-model.md Export settings.alphaThreshold; others: 1) through `unionBox`, then `padBox` by 2 px; the encoding pass uses that box; with data-model.md Export settings.crop off use the skeleton bounds; a clip with no pixels keeps the existing "nothing to export" error, in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T009 [US1] GIF writer: replace `ALPHA_CUTOFF` and `applyPalette` in `gif.createGif` with `alphaMask` (data-model.md Export settings.alphaThreshold, Export settings.alphaDither) and `ditherIndex` (Export settings.colourDither); build the palette from the pixels the mask keeps; keep pnnquant per-frame palettes (FR-007), in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T010 [US1] Dialog defaults: "Save loop" opens on GIF (data-model.md Export settings.format) with `settings.defaults()` (saved settings come in T013) (50 fps, 100%, crop on, 8x, 50/10/40), "Save PNG" with the still-image subset (FR-001); the export uses the dialog's values end to end; no text about wiki rules or galleries (FR-010), in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T011 [P] [US1] Add the contracts/messages.md keys used so far (`spine-export-scale`, `spine-export-scale-size`, `spine-export-aa-used`) to the EN table in `wiki/MediaWiki/Gadget-spine-core.js` and the vi pack in `wiki/MediaWiki/Gadget-spine-i18n.js`; remove `spine-export-size` and `spine-export-size-native` from both

**Checkpoint**: quickstart steps 2–4 pass on the harness (3.8 Boucheael `acquire 05`, 4.2 My Cookie `lobby`, 4.1 Blackberry `story`).

---

## Phase 4: US2 – A reader tunes the export (P2)

**Independent test**: change each setting once and check the saved file; "Reset to defaults" restores the defaults (quickstart step 5).

- [X] T012 [US2] Dialog fields per contracts/export-dialog.md: Scale (number, % step 5, with the resulting pixel size from `scaledSize`), Crop to the image (checkbox), Anti-aliasing (8x/4x/2x/Off), Colour dither, Alpha threshold, Alpha dither (GIF only; alpha fields disabled with a solid background), Background defaulting to transparent whatever the player shows (data-model.md Export settings.background); each labelled and keyboard-operable; values pass through `settings.clamp` (data-model.md Export settings), in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T013 [US2] Remember settings per data-model.md Saved settings (save when an export starts, open with them through `settings.clamp`, try/catch, defaults when storage fails) and a "Reset to defaults" button restoring `settings.defaults()` in every field and removing the saved key (FR-009); after an export with fewer samples than chosen, show `spine-export-aa-used` in the result line, in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T014 [P] [US2] Add `spine-export-crop`, `spine-export-aa`, `spine-export-aa-off`, `spine-export-colour-dither`, `spine-export-alpha-threshold`, `spine-export-alpha-dither`, `spine-export-reset` (contracts/messages.md) to the EN table in `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-i18n.js`
- [X] T015 [US2] Dialog styles for the new fields (number inputs, checkbox, two-column wrap on wide dialogs, no sideways scroll on phones) in `wiki/MediaWiki/Gadget-spine-core.css`

---

## Phase 5: US3 – A reader saves a clean PNG (P2)

**Independent test**: Save PNG of a paused pose → 100% size, cropped + 2 px, 8x edges (quickstart step 6).

- [X] T016 [US3] Save PNG path: crop pass over the single pose (alpha ≥ 1), multisampled target of T007, scale of T004; fields per contracts/export-dialog.md for stills (no fps, no GIF fields), in `wiki/MediaWiki/Gadget-spine-export.js`
- [X] T017 [US3] APNG, WebP and WebM use the same scale, crop (alpha ≥ 1) and anti-aliasing defaults; WebM stays disabled with the transparent default until a solid background is picked, with the existing `spine-export-webm-background` reason (spec Edge Cases), in `wiki/MediaWiki/Gadget-spine-export.js`

---

## Phase 6: Polish

- [X] T018 Builder exports keep the current combination and set (005 FR-008) with the new crop and scale; check on My Cookie `lobby` in the harness, fix in `wiki/MediaWiki/Gadget-spine-export.js` if needed
- [X] T019 Check SC-001 on 10 exports (5 clips × 3.8 and 4.2 sets, including Linzer `pen` `skill2` with glow): frame delays, colour count, pixel size, margins, samples; and SC-003 (each setting change shows in the file), using the scratchpad harness; record results in `specs/006-export-guidelines/quickstart.md` notes
- [X] T020 Compare the new and the current export side by side on three clips at 100% zoom (SC-002); on the same clips with colour dither 0, compute the mean RGB error of opaque pixels against the un-quantised frame for the new and the current GIF writer (FR-007, new ≤ current); time a 3-second clip at 100% (SC-004, < 60 s) and record the machine; screenshots and numbers stay in the scratchpad, results noted in `specs/006-export-guidelines/quickstart.md`
- [X] T021 Update `README.md` (export defaults and settings) and the deploy list (`Gadget-spine-export.js`, `Gadget-spine-core.js`, `Gadget-spine-core.css`, `Gadget-spine-i18n.js`)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP) → US2 → US3 → Polish.
- Within US1: T005 before T006; T006 before T008/T009; T007 before T008 (the crop pass reads through the target).
- T012 (fields) before T013 (reset); T016 needs T004, T007, T008.
- Almost every task edits `wiki/MediaWiki/Gadget-spine-export.js`, so tasks run one after another except the [P] ones.

## Parallel Opportunities

- US1: T005 (tests) and T011 (messages) alongside T007.
- US2: T014 (messages) alongside T012.
- T015 (CSS) alongside T012/T013.

## Implementation Strategy

1. MVP: Phases 1–3 give standard GIFs with defaults (no tuning UI yet beyond defaults).
2. Then US2 (tuning, reset) and US3 (PNG and other formats), then Polish.
3. Each phase ends with `node tests/spine.check.js` printing `ok` and a harness export on a 3.8 and a 4.2 set.

## Implementation notes

- T008: the crop pass keeps the pixels the GIF alpha dither keeps (not only alpha >= threshold), so the 2 px margin holds in the file; the dither pattern is anchored to the uncropped frame (T005 asserts the offset).
- T009: palette from pixels with alpha >= 128 and exact nearest colour per colour (FR-007, see quickstart notes).
- T002/T019: at 50 fps only the final frame can differ from 2 cs, so the loop length equals the clip.
- T004: `density` and its asserts removed.
- T010/T012/T013: the dialog was written in one pass; verified in Phase 4.
