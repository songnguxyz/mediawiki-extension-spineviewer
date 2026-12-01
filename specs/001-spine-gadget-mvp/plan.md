# Implementation Plan: Spine animation gadget MVP for Cookie Run Wiki

**Branch**: `001-spine-gadget-mvp` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-spine-gadget-mvp/spec.md`

## Summary

Play Cookie Run: Kingdom (`Crk_`, Spine 3.8) animations on Cookie Run Wiki for administrators (sysop and above) who turn on a gadget. `{{Spine}}` outputs a placeholder `<div>` holding its parameters as `data-` attributes plus a short text notice. An opt-in gadget (`spine`) finds those placeholders, loads a hidden runtime gadget (`spine-runtime-38`, the pinned spine-ts 3.8 player build, created by the Spine licence holder) when the first one scrolls into view (in mobile view, only when its "Load animation" button is pressed), resolves skeleton, atlas and texture file URLs through the MediaWiki API, and starts a spine-player in each placeholder. Each player sits in a 400×400 square box that shrinks on narrow screens and has its own keyboard-operable controls (play/pause, animation, skin, speed). The template also adds `Category:Pages with broken Spine players` when the skeleton or atlas file is missing. No extension code, no server changes beyond allowing the `.skel`/`.atlas` (or `.json`) uploads. A bot uploads the first batch of sets under the naming convention.

## Technical Context

**Language/Version**: JavaScript ES2017 (Cookie Run Wiki is on MediaWiki 1.45; 1.47 LTS next year, R1); wikitext for the template; Python 3 (pywikibot) or a Litmus job for the bot.

**Primary Dependencies**: MediaWiki Gadgets extension; spine-ts `spine-player.js` build pinned at `3.8` branch commit `8b4844b`, the runtime for 3.8.99 data (R2); core modules `mediawiki.api`, `mediawiki.util`.

**Storage**: Ordinary wiki files (File: namespace); no database or extension tables.

**Testing**: Manual acceptance on a test page with real `Crk_` sets (quickstart.md); one assert-based Node check for the pure functions (parameter parsing, file-name building, texture-name candidates).

**Target Platform**: Current desktop and mobile browsers with WebGL, on Cookie Run Wiki.

**Project Type**: MediaWiki on-wiki gadget + template + bot job.

**Performance Goals**: First frame of an in-view player ≤ 3 s on broadband (SC-003); zero runtime bytes for readers without the gadget (SC-005).

**Blockers (host)**: `.skel`/`.atlas`/`.json` uploads not whitelisted yet (R4). CORS on `cdn.wikimg.net` is already `*` (R3).

**Constraints**: Runtime served from the wiki (no CDN); WebGL textures must be CORS-clean (R3); only the licence holder edits the runtime page; `{{Spine}}` interface frozen for the later extension (FR-005).

**Scale/Scope**: One game, one runtime branch, a first batch of released Kingdom characters, a handful of testers.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against constitution v1.1.0 (`.specify/memory/constitution.md`).

| Principle | Status |
| --- | --- |
| I. Spine Licence Boundary | Pass: the licence holder creates `MediaWiki:Gadget-spine-runtime-38.*` on the dev and live wikis. `Gadget-spine.js` reaches the runtime only through `window.spine`. The header, the JS notice string and `MediaWiki:Spine-runtimes-license-3.8-8b4844b` are kept. The runtime is not in the repo. Opt-in is limited to administrators (`rights=delete`). |
| II. Frozen Wikitext Interface | Pass: no version parameter; `contracts/template-spine.md` freezes `1`, `skeleton`, `atlas`, `animation`, `animations` and `skin`, and the move to `<spine>` needs no page edits. |
| III. Pinned Runtimes, No Cross-Branch Fallback | Pass: pinned to commit `8b4844b`; config fields and methods were checked against `Player.ts` at that commit (research R2, R8, R9); only `Crk_` files are played, with no fallback. |
| IV. Readers First | Pass: zero runtime bytes without the gadget; in mobile view nothing loads until \"Load animation\" is pressed (FR-019); IntersectionObserver plus `visibilitychange`; own keyboard-operable controls; accessible name from `{{Spine file|character=}}`; paused start under reduced motion; error box; transparent background with `premultipliedAlpha: false` (R11). |
| V. Simplest Thing On-Wiki | Pass: ordinary wiki files (R12: external storage considered, not adopted); runtime served as a gadget, no CDN; no build step; one check, `tests/spine.check.js`. |
| Content & Asset Rules | Pass (v1.1.0): uploads are by trusted dataminers only, with no approved list; the bot keeps `Crk_` + the game file name unchanged, dry-runs first and skips matching SHA-1s; `.gitignore` keeps assets out (T001). |
| Development Workflow | Pass: phases 1–6 run on a private MediaWiki 1.45 wiki; live rollout (phase 7) follows the quickstart. |

Post-design re-check: passes, no deviations, so Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-spine-gadget-mvp/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── template-spine.md      # {{Spine}} parameters and placeholder HTML
│   ├── gadget-definition.md   # gadget entries and on-wiki pages
│   └── bot-upload.md          # file names, description template, skip rules
└── tasks.md                   # /speckit-tasks output
```

### Source Code (repository root)

Kept in this repo, then copied to the wiki pages named next to each file.

```text
wiki/
├── Template/Spine.wikitext                        → Template:Spine
├── Template/Spine/doc.wikitext                    → Template:Spine/doc
├── Template/Spine_file.wikitext                   → Template:Spine file
├── MediaWiki/Gadget-spine.js                      → MediaWiki:Gadget-spine.js
├── MediaWiki/Gadget-spine.css                     → MediaWiki:Gadget-spine.css
├── MediaWiki/Gadget-spine                         → MediaWiki:Gadget-spine (description)
└── MediaWiki/Spine-runtimes-license-3.8.wikitext  → MediaWiki:Spine-runtimes-license-<pinned>
runtime/
└── README.md       # how the licence holder builds and pastes Gadget-spine-runtime-38.js; no runtime code in this repo
bot/
└── upload_crk.py   # pywikibot upload script (or Litmus job definition, R5)
tests/
└── spine.check.js  # node tests/spine.check.js — asserts on pure helpers
```

**Structure Decision**: One flat repo mirroring wiki pages. The runtime source stays out of the repo so the GPL/content-licensed wrapper and the Spine-licensed runtime never mix (licensing section of the source spec).

## Complexity Tracking

No violations.
