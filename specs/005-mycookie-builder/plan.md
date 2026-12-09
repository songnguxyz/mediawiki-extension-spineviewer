# Implementation Plan: My Cookie builder

**Branch**: `005-mycookie-builder` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-mycookie-builder/spec.md`

## Summary

Build on the 004 gadget. The core learns `parts=`, a per-player link fragment and the starting
combination; a new on-demand page `Gadget-spine-builder.js` adds the builder layout
(`layout=builder`), part picture grids, Random, Reset, Copy link and Copy wikitext. Pictures are
drawn in the browser with the player's own WebGL context through a `snapshot` entry added to the
export page. Players fill the content column (16:9) unless `width=`/`height=` say otherwise, and
`sets=` adds a Set menu that rebuilds the stage in place. `Module:Spine` checks the new parameters
on save.

## Technical Context

**Language/Version**: JavaScript ES2017 (MediaWiki 1.45 baseline, no build step) for gadget
pages; Lua 5.1 (Scribunto) for `Module:Spine`; wikitext.

**Primary Dependencies**: 004 gadget (core, export page, runtimes 3.8/4.1/4.2 on-wiki),
`mediawiki.util`, `codex-styles`.

**Storage**: none new. Combinations live in wikitext (`parts=`) or the URL fragment.

**Testing**: `node tests/spine.check.js`, `lua tests/spine.check.lua` (pure functions: parts and
link parsing, serialising, save-time checks); Playwright smoke test in the scratchpad (not
committed) as in 004; quickstart on the live wiki.

**Target Platform**: MediaWiki 1.45 Grade A browsers, desktop and mobile, with WebGL.

**Project Type**: on-wiki gadget pages + template/module, kept in `wiki/`.

**Performance Goals**: pick → stage < 1 s (SC-002); first pictures < 3 s after load (SC-003);
picture drawing yields every frame so the stage keeps animating.

**Constraints**: no assets, thumbnails or runtime code in the repo or the store for this feature;
no request before the reader loads; ES2017 only.

**Scale/Scope**: one rig (My Cookie, ~13 groups, up to a few hundred parts), one builder page,
any number of article players with `parts=`.

## Constitution Check

*Gate before Phase 0 and after Phase 1. Constitution v2.4.0.*

| Principle | Check | Result |
|---|---|---|
| I. License boundary | Pictures drawn by the on-wiki runtime the player already uses; nothing from the runtime copied or committed | Pass |
| II. Frozen wikitext | Only new optional parameters (`parts`, `layout`); 004 meanings unchanged; no version parameter | Pass |
| III. Pinned runtimes | No runtime change; snapshot uses the same per-branch code paths as export | Pass |
| IV. Readers first | Builder code and pictures load only after "Load SpineViewer"; keyboard grids with accessible names; reduced motion as 004; visible error with Retry if the builder page fails | Pass |
| V. Simplest on-wiki | Reuses export's off-screen drawing and the raw-page loading path; no new gadget line, no storage; pure functions tested | Pass |
| VI. Extension practices | Not an extension change | N/A |
| Content & Asset Rules | No new assets; test sets stay in the scratchpad | Pass |

Re-check after Phase 1: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/005-mycookie-builder/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── template.md
│   └── messages.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
wiki/
├── MediaWiki/
│   ├── Gadget-spine-core.js       # parts=, sets= menu, link fragment, starting combination, load builder page
│   ├── Gadget-spine-core.css      # builder layout and grid styles
│   ├── Gadget-spine-builder.js    # NEW: layout, part grids, Random/Reset/Copy (loaded on demand)
│   ├── Gadget-spine-export.js     # + snapshot(ctx, skinNames, size) for part pictures
│   └── Gadget-spine-i18n.js       # + spine-builder-* (vi)
├── Module/Spine.lua               # + parts, layout, sets, width, height checks; 100%/16:9 box
└── Template/Spine/doc.wikitext    # + parts, layout
tests/
├── spine.check.js                 # + parseParts, serialiseParts, parseLink, randomPicks (seeded)
└── spine.check.lua                # + parts/layout cases (contracts/template.md)
```

**Breakpoint**: the builder stacks (stage first, groups below) when its own box is narrower than
720 px, measured on the placeholder (ResizeObserver, set up by the core from page load, not the
window), so it also works in narrow columns. Stacked, the placeholder keeps a fixed 10:16 box before
and after Load (square stage on top, groups scroll inside), so Load causes no layout shift.

**Structure Decision**: keep 004's layout. The builder is a separate raw page like the export page,
so ordinary pages and players do not load it.

## Complexity Tracking

| Item | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Second skeleton instance for snapshots | Pictures must not disturb the playing stage's skin and pose | Swapping the stage skeleton's skin per picture flickers and fights the animation loop |
