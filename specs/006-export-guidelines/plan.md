# Implementation Plan: Standard-quality exports

**Branch**: `006-export-guidelines` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-export-guidelines/spec.md`

## Summary

Change the export page (`Gadget-spine-export.js`) so "Save loop" and "Save PNG" default to the
standard settings: GIF at 50 fps, 100% skeleton scale, cropped to the pixels, 8x multisampling,
256 colours with colour dither 50, alpha threshold 10 and alpha dither 40. Frames are drawn into a
multisampled renderbuffer (WebGL 2) and resolved before read-back; the crop comes from a measuring
pass over all frames; the GIF writer gets error-diffusion colour dithering and ordered alpha
dithering. The dialog gets the new settings, remembers them in the reader's browser and offers "Reset to
defaults", with no mention of wiki rules.

## Technical Context

**Language/Version**: JavaScript ES2017 (MediaWiki 1.45 baseline, no build step).

**Primary Dependencies**: the player's own WebGL context and scene renderer (runtimes 3.8, 4.1, 4.2
on-wiki); vendored gifenc (pnnquant, LZW) already in the export page.

**Storage**: the reader's own `localStorage` for saved export settings (research R7).

**Testing**: `node tests/spine.check.js` (pure functions: scale size, crop union, frame delays,
alpha mask, dither mapping); scratchpad Playwright harness (not committed); live check on the wiki.

**Target Platform**: Grade A desktop and mobile browsers with WebGL; 8x needs WebGL 2 with
`MAX_SAMPLES` ≥ 8 (research R1).

**Project Type**: on-wiki gadget page, kept in `wiki/`.

**Performance Goals**: 3-second clip at 100% in < 60 s on a mid-range laptop (SC-004); the page
stays responsive (yield between frames, as today).

**Constraints**: no runtime source copied; only members the three runtimes share; frames never
leave the browser; ES2017.

**Scale/Scope**: one page (`Gadget-spine-export.js`), its messages, tests.

## Constitution Check

*Gate before Phase 0 and after Phase 1. Constitution v2.4.0.*

| Principle | Check | Result |
|---|---|---|
| I. License boundary | Drawing still goes through the runtime's own renderer; no runtime code copied | Pass |
| II. Frozen wikitext | No wikitext change | Pass |
| III. Pinned runtimes | No runtime change; WebGL 2 is used only when the runtime's context already is WebGL 2 | Pass |
| IV. Readers first | Export page loads only when the dialog opens; dialog fields keyboard-operable with labels; errors shown in the dialog | Pass |
| V. Simplest on-wiki | Changes inside one existing page; pure parts tested | Pass |
| VI. Extension practices | Not an extension change | N/A |
| Content & Asset Rules | No assets added | Pass |

Re-check after Phase 1: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/006-export-guidelines/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── export-dialog.md
│   └── messages.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
wiki/MediaWiki/
├── Gadget-spine-export.js   # settings, multisampled target, crop pass, GIF dithering, dialog
├── Gadget-spine-core.js     # + EN messages for the new dialog fields
└── Gadget-spine-i18n.js     # + vi messages
tests/
└── spine.check.js           # + scaledSize, unionBox/pad, frameDelayCs at 50 fps, alphaMask, ditherIndex
README.md                    # export defaults
```

**Structure Decision**: all logic stays in the on-demand export page; the core only gains
messages.

## Complexity Tracking

| Item | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Measuring pass before encoding | Crop to the union of all frames' pixels (FR-004) | Keeping every frame in memory to crop afterwards costs width × height × 4 × frames bytes (hundreds of MB at 100%) |
