# Tasks: My Cookie builder

**Input**: Design documents from `/specs/005-mycookie-builder/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/template.md, contracts/messages.md, quickstart.md

**Tests**: constitution V requires a test for every non-trivial pure function, so each story adds asserts to
`tests/spine.check.js` / `tests/spine.check.lua` before its code. Browser checks run from the scratchpad
(Playwright, not committed) and the live quickstart.

**Format**: `[ID] [P?] [Story] Description`. All gadget code is ES2017, no build step.

## Phase 1: Setup

- [X] T001 Confirm the 004 baseline on this branch: `node tests/spine.check.js` and `lua tests/spine.check.lua` print `ok`; note the current exports of `spineHelpers` in `wiki/MediaWiki/Gadget-spine-core.js` (`groupSkins`, `skinCombo`, `parseList`, `checkName`) that 005 reuses

---

## Phase 2: Foundational (blocks all stories)

Pure helpers shared by several stories, in `spineHelpers` of `wiki/MediaWiki/Gadget-spine-core.js`.

- [X] T002 Add asserts to `tests/spine.check.js` for `parseParts(text, skinNames, groups)` → `{ picks, dropped }` (unknown dropped, last of a group wins, `default` ignored) and `serialiseParts(groups, picks)` (group order, empty groups omitted), per data-model.md Combination.picks and Combination serialised form
- [X] T003 Implement `parseParts` and `serialiseParts` in `wiki/MediaWiki/Gadget-spine-core.js` per data-model.md Combination (≤ 32 entries, Part.name folder rule on each `/` piece via `checkName`)
- [X] T004 [P] Add the `parts`, `layout`, `sets`, `width`, `height` cases of contracts/template.md to `tests/spine.check.lua` (and the shared parts cases to `tests/spine.check.js`)
- [X] T005 Extend `p._check` and `p.main` in `wiki/Module/Spine.lua`: validate `parts` (data-model.md Part.name, ≤ 32), `layout` (only `builder`), `sets` (folder rule each), `width` (`<n>px`/`<n>%`), `height` (`<n>px`); emit `data-parts`, `data-layout`, `data-sets`; broken-players category on failure (FR-022)

**Checkpoint**: both test files print `ok`.

---

## Phase 3: US5 – Players use the page width (P2, done first: one Lua change every later story builds on)

**Independent test**: a page with `{{Spine|…}}` spans the content column 16:9 before and after loading; `width=400px` gives the old size.

- [X] T006 [US5] In `wiki/Module/Spine.lua` write `style="width:<width or 100%>;max-width:100%;"` plus `height:<height>` or `aspect-ratio:16/9` (research R8, FR-017)
- [X] T007 [US5] Check the stage fits any box size (no 1:1 assumption) and full screen still works, in `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-core.css`
- [X] T008 [P] [US5] Document `width` and `height` in `wiki/Template/Spine/doc.wikitext`

---

## Phase 4: US1 – Readers dress My Cookie on a builder page (P1) 🎯 MVP

**Independent test**: on a sandbox with `layout=builder`, load, pick parts in three groups by clicking pictures and by keyboard; phone width stacks with no sideways scroll.

- [X] T009 [US1] Start players with `data-parts` (after `skin=`) through `parseParts`, warning on dropped entries (FR-009, FR-013), in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T010 [US1] Load `MediaWiki:Gadget-spine-builder.js` by `action=raw` from cookierun.wiki once, after "Load SpineViewer", only for `data-layout="builder"`, with 20 s timeout and `spine-builder-unavailable` + Retry on failure (research R1), in `wiki/MediaWiki/Gadget-spine-core.js`; expose to it the player state and `setSkin`/`skinCombo` through `mw.spine`
- [X] T011 [US1] Add `snapshot(ctx, skinNames, size)` to `wiki/MediaWiki/Gadget-spine-export.js`: a second `Skeleton` from the same data wearing `default` + the part, setup pose, camera fitted to the bounds of the part's own attachments, drawn off-screen and returned as a canvas; `null` when the part draws nothing (research R2, FR-002)
- [X] T012 [US1] Create `wiki/MediaWiki/Gadget-spine-builder.js`: builder layout (stage left, groups right; stacked below the plan's breakpoint), one section per group with a tile grid (`role="radiogroup"`, tiles `role="radio"`, `aria-label` = part name, "None" tile, "Other" group), picking sets `s.picks` and calls the core's skin update (FR-001, FR-003, FR-006, FR-007)
- [X] T013 [US1] Keyboard: Tab between groups, arrow keys within a grid (roving tabindex), Enter/Space to pick, selection announced (FR-004, SC-006), in `wiki/MediaWiki/Gadget-spine-builder.js`
- [X] T014 [US1] Draw tiles lazily: IntersectionObserver on group sections, a few `snapshot` calls per animation frame, name text for parts that draw nothing (FR-005, SC-003), in `wiki/MediaWiki/Gadget-spine-builder.js`
- [X] T015 [P] [US1] Builder and tile styles (selected mark, focus ring, wrap, no sideways scroll) in `wiki/MediaWiki/Gadget-spine-core.css`
- [X] T016 [P] [US1] Add `spine-builder-groups`, `spine-builder-none`, `spine-builder-unavailable` (contracts/messages.md) to the EN table in `wiki/MediaWiki/Gadget-spine-core.js` and the vi pack `wiki/MediaWiki/Gadget-spine-i18n.js`
- [X] T017 [US1] Remember the last combination per page, player and set in `localStorage` (try/catch), applied on load when no link matches, per data-model.md Remembered combination (FR-016), in `wiki/MediaWiki/Gadget-spine-builder.js`

**Checkpoint**: MVP builder works on the sandbox (quickstart step 3).

---

## Phase 5: US2 – Readers share a combination (P2)

**Independent test**: copy link → private window → same parts; copy wikitext → preview → same parts in a normal player.

- [X] T018 [P] [US2] Add asserts to `tests/spine.check.js` for `parseLink(hash)` → `[{ n, set, parts }]` and `linkFor(n, set, partsText)` round-trip, per data-model.md Builder link
- [X] T019 [US2] Implement `parseLink` and `linkFor` in `spineHelpers` of `wiki/MediaWiki/Gadget-spine-core.js`; on start of player `n` apply a matching fragment over everything else (precedence of FR-016), open the linked set when it is in the set list (main + `sets=`), else warn and ignore (research R3)
- [X] T020 [US2] "Copy link" and "Copy wikitext" buttons (contracts/template.md Copied wikitext; FR-010, FR-011, FR-020) with `navigator.clipboard.writeText`, fallback read-only selected textarea (FR-012, research R6), confirmation `spine-builder-copied`, in `wiki/MediaWiki/Gadget-spine-builder.js`
- [X] T021 [P] [US2] Add `spine-builder-copy-link`, `spine-builder-copy-wikitext`, `spine-builder-copied`, `spine-builder-copy-manual` to the EN table and `wiki/MediaWiki/Gadget-spine-i18n.js`
- [X] T022 [P] [US2] Document `parts` and `layout` (with an example builder call) in `wiki/Template/Spine/doc.wikitext`

---

## Phase 6: US4 – One player for all of a character's sets (P2)

**Independent test**: `sets=portrait, acquire 05` → Set menu; each set plays; network shows a set downloaded only when picked.

- [X] T023 [US4] Set menu in the top row when `data-sets` is non-empty (main set first, duplicates dropped; FR-018), in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T024 [US4] Switching set: stop the old player with its adapter, rebuild the stage through the 004 `start()` path for the picked set, keep speed, loop, zoom and background, reset animation/skin/parts to the set's start, ignore stale loads with a per-placeholder counter; errors keep the Set menu usable (FR-019, research R7, US4 scenarios 2–4), in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T025 [US4] On the builder, rebuild the part grids for the new set and use the set in links, remembered combinations and copied wikitext (FR-020), in `wiki/MediaWiki/Gadget-spine-builder.js`
- [X] T026 [P] [US4] Document `sets` and the costume folder convention (`<name>/<costume set>/`) in `wiki/Template/Spine/doc.wikitext`

---

## Phase 7: US3 – Readers try random outfits and start over (P3)

**Independent test**: Random ×5 always gives a full outfit that draws something; Reset returns to the page's start.

- [X] T027 [P] [US3] Add asserts to `tests/spine.check.js` for `randomPicks(groups, rand)` with a seeded `rand`: one part per group, never "None", never `default` (FR-014)
- [X] T028 [US3] Implement `randomPicks` in `spineHelpers` of `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T029 [US3] "Random" (retry up to 10 times when the result draws nothing, research R4) and "Reset" (page start: `parts=` else `default`, FR-015) buttons in `wiki/MediaWiki/Gadget-spine-builder.js`
- [X] T030 [P] [US3] Add `spine-builder-random`, `spine-builder-reset` to the EN table and `wiki/MediaWiki/Gadget-spine-i18n.js`

---

## Phase 8: Polish

- [X] T031 Update contracts/messages.md coverage: every `spine-builder-*` key reachable; Vietnamese pack complete, in `wiki/MediaWiki/Gadget-spine-i18n.js`
- [X] T032 Check pages without players and unloaded builders make no store, runtime or builder-page request (SC-005), and that the builder keeps 004 behaviour: reduced motion starts paused unless loaded by a click, pausing off screen / hidden tab, Retry on a failed builder page (FR-021, constitution IV), using the scratchpad Playwright harness
- [X] T033 Exports from the builder render the current combination and set (FR-008), in `wiki/MediaWiki/Gadget-spine-export.js` if needed
- [X] T034 Update `README.md` (new pages: `Gadget-spine-builder.js`; new parameters) and the deploy steps
- [ ] T035 Run quickstart.md on the dev/live wiki (steps 1–9) and record results, including the time from a part pick to the stage update on a mid-range laptop and a phone (SC-002, < 1 s)
- [X] T036 Amend spec 002 FR-001 and its tag/template contract on `main` (`specs/002-spine-viewer-extension/`): `width`/`height` take the 005 defaults and forms (100% of the column, 16:9; `width` px or %, `height` px), per FR-017 and constitution II (done on branch `002-size-defaults`, commit 5ea0aac; code follow-up is 002 T104)
- [X] T037 Narrow builder keeps a fixed 10:16 box from page load: the core observes `layout=builder` placeholders and sets `data-stacked` before Load (observer removed from `Gadget-spine-builder.js`); CSS gives the stacked placeholder `aspect-ratio: 10 / 16`, a square stage and a scrolling group panel inside (FR-007)
- [X] T038 Cap the default box at 70% of the window height: `wiki/Module/Spine.lua` adds `max-height:70vh` to the inline style when `height=` is empty (FR-017); the stacked builder CSS lifts the cap (`max-height:none`) in `wiki/MediaWiki/Gadget-spine-core.css`; add the Lua test case to `tests/spine.check.lua`
- [X] T039 Centre "Load SpineViewer" in the reserved box under the character's name, over the fallback image when present (FR-023), in `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-core.css`
- [X] T040 Position slider and time text in the bottom row (FR-024): `input type=range` over the clip length, scrubbing poses the current clip on all three runtimes, pause while dragging, keyboard, accessible name/value, own row on narrow players; messages `spine-position` ("Position") and `spine-position-value` ("$1 / $2 s") in the EN table and `wiki/MediaWiki/Gadget-spine-i18n.js`, in `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-core.css`; test the time formatter in `tests/spine.check.js`
- [X] T041 Rename the zoom % button to "Reset view" (`spine-zoom-reset` text "Reset view", vi pack too) and make sure it resets zoom and pan (FR-025), in `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-i18n.js`
- [X] T042 Remove edge fringes (light halos along line art, seams) when magnified: straight-alpha atlases (no `pma: true`) are premultiplied at texture upload (`gl.pixelStorei(UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)` right after the player is constructed, before its async texture loads) and drawn premultiplied (`premultipliedAlpha: true`, so `s.pma` and the export/snapshot ctx say what is drawn); `pma: true` atlases are not premultiplied again; the blendFuncSeparate override stays; in `wiki/MediaWiki/Gadget-spine-core.js`

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US5 → US1 (MVP) → US2, US4 (either order; both touch `Gadget-spine-core.js` and `Gadget-spine-builder.js`, so run one after another) → US3 → Polish.
- Within a story: tests (asserts) before helpers, helpers before UI.
- T011 (export `snapshot`) blocks T014; T010 blocks T012–T017.

## Parallel Opportunities

- Phase 2: T004 alongside T002/T003 (Lua vs JS files).
- US5: T008 alongside T006/T007.
- US1: T015, T016 alongside T012–T014.
- US2: T018, T021, T022 together; US4: T026 alongside T023–T025; US3: T027, T030 together.

## Implementation Strategy

1. MVP: Phases 1–4 (sizes + builder with grids and remembered combination); deploy and get feedback.
2. Then US2 (sharing) and US4 (sets), then US3 (Random/Reset), then Polish.
3. Each phase ends with both test files printing `ok` and a scratchpad browser check on My Cookie `lobby` (4.2) and one 3.8 set.
