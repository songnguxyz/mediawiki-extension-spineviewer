# Tasks: Spine viewer gadget with externally hosted assets

**Input**: Design documents from `/specs/004-external-assets/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Constitution V requires a test for every non-trivial pure function: JavaScript ones in
`tests/spine.check.js`, Lua ones in `tests/spine.check.lua`; each prints `ok`. Browser behaviour is
validated with quickstart.md on the dev wikis.

**Organization**: Tasks are grouped by user story. Wiki pages are mirrored as files under `wiki/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1–US4 from spec.md

---

## Phase 1: Setup

- [X] T001 Rename `wiki/MediaWiki/Gadget-spine.js` → `wiki/MediaWiki/Gadget-spine-core.js`, `Gadget-spine.css` → `Gadget-spine-core.css` and `Gadget-spine` → `Gadget-spine-core` (git mv) and point `tests/spine.check.js` at the new path
- [X] T002 [P] Delete `bot/upload_crk.py`, `bot/README.md` and `wiki/Template/Spine_file.wikitext` (wiki-file mode removed, research E9)
- [X] T003 [P] Add example store list `wiki/MediaWiki/Gadget-spine-sources.json` per contracts/sources.md (placeholder hosts only; no owners, contacts or credentials)

---

## Phase 2: Foundational (blocks all stories)

Pure functions in `wiki/MediaWiki/Gadget-spine-core.js`, exported through `spineHelpers` like today.

- [X] T004 Implement `parseSources(text)` returning `{ default, games, hosts }` or `{ error }`, enforcing data-model.md Store list.default, Store list.games and Game entry.base (drop invalid entries; broken JSON → error) in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T005 Implement `hostAllowed(url, hosts)` per data-model.md Game entry "Allowed hosts" (HTTPS only, exact case-insensitive host, port 443 only) in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T006 Implement `checkName(value, optional)`, `checkGame(code)` and `setUrls(base, { name, set, type })` per data-model.md Set address (Name form: folder name rule, `set` default `default`, `[type/]name/set/` folder, `.skel` then `.json`, percent-encoding) in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T007 Implement `textureUrl(atlasUrl, page)` and `atlasPma(text)` per data-model.md Texture pages (research E5a) in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T008 Implement `skeletonVersion(bytes, isJson)` and `branchFor(version)` per research.md E3 and data-model.md Runtime branch in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T009 Implement `labelFor(dataset)` (`<name> – <set>`, or skeleton file name for the URL form, research E10) in `wiki/MediaWiki/Gadget-spine-core.js`
- [X] T010 Add assert cases for T004–T009 to `tests/spine.check.js`: every row of the case tables in contracts/template.md, synthetic 3.8 / 4.x binary headers and JSON `skeleton.spine`, atlases with and without `pma: true`; remove cases for `filesFor`, `textureCandidates`, `characterFrom`; `node tests/spine.check.js` prints `ok`
- [X] T011 Implement `fetchFile(url, hosts)` in `wiki/MediaWiki/Gadget-spine-core.js`: `hostAllowed` before the request, `fetch` with `redirect: 'manual'` (an `opaqueredirect` response → "Store redirected"; nothing is followed), `credentials: 'omit'`, 20 s `AbortController`, promise cache by URL, errors mapped to contracts/messages.md; resolves to a Blob
- [X] T012 Implement `loadSources()` in `wiki/MediaWiki/Gadget-spine-core.js`: read `MediaWiki:Gadget-spine-sources.json` from the home API with `origin=*&maxage=300&smaxage=300` (contracts/sources.md), once per page view, through `parseSources`
- [X] T013 Implement `loadRuntime(branch)` in `wiki/MediaWiki/Gadget-spine-core.js`: create `mw.spine.runtimes`, then on every wiki `mw.loader.getScript(<home raw URL of MediaWiki:Spine-runtime-<branch>.js>&maxage=3600)`; resolve to `mw.spine.runtimes[branch]` (contracts/runtime.md); one load per branch; on failure "Spine viewer is unavailable right now." (research E4, E6)
- [X] T014 Write the loader `wiki/MediaWiki/Gadget-spine.js` (new content): `HOME = 'cookierun.wiki'`, home when `location.hostname === HOME`, any other host loads from home (research E12); return early when there is no `.spine-player-placeholder`; at home `mw.loader.using('ext.gadget.spine-core')`; elsewhere first `mw.loader.using(['mediawiki.util','codex-styles'])`, then `mw.loader.getScript` of the raw core JS and `mw.loader.load(…, 'text/css')` of the raw core CSS; on failure put "Spine viewer is unavailable right now." in each placeholder (FR-014b)
- [X] T015 Update `wiki/MediaWiki/Gadgets-definition.txt`: `spine[ResourceLoader|default|dependencies=mediawiki.util]|spine.js` on every wiki; at home also `spine-core[ResourceLoader|hidden|dependencies=mediawiki.util,codex-styles]|spine-core.js|spine-core.css` and no runtime gadgets (contracts/runtime.md); drop `rights=delete`; a plain-text line above the home-only entries says language wikis keep only the `spine` line

**Checkpoint**: `node tests/spine.check.js` prints `ok`.

---

## Phase 3: US1 – Readers watch an animation stored outside the wiki (P1) 🎯 MVP

**Goal**: `{{Spine|<name>|<set>|type=…}}` plays for logged-out readers from the default game's folder, with the 3.8 runtime.

**Independent test**: quickstart steps 1, 2, 6, 7 with a 3.8 set.

- [X] T016 [P] [US1] Write `wiki/Module/Spine.lua`: pure `p._check(args)` (data-model.md Set address Name form: folder name rule for `1`, `2`, `type`; game code shape) and `p.main(frame)` emitting the placeholder of contracts/template.md with the fallback image or notice inside; inline error + `[[Category:Pages with broken Spine players]]` on a check failure
- [X] T017 [P] [US1] Write `tests/spine.check.lua`: load `wiki/Module/Spine.lua` with a stub `mw` table, run the name and game case tables of contracts/template.md through `p._check`, print `ok` (research E8)
- [X] T018 [P] [US1] Replace `wiki/Template/Spine.wikitext` with `{{#invoke:Spine|main}}` (+ `<noinclude>{{Spine/doc}}</noinclude>`)
- [X] T019 [US1] Rewrite `start(el)` in `wiki/MediaWiki/Gadget-spine-core.js`, still started only when the IntersectionObserver sees the placeholder near the viewport (FR-003): check WebGL first and keep the placeholder content (fallback) if missing (FR-004); show "Loading…"; `loadSources` → game lookup (`Unknown game`, `No default game is set.`) → `checkName`/`setUrls` → `fetchFile` skeleton (`.skel`, then `.json` on 404) → `skeletonVersion`/`branchFor` → `loadRuntime` → `fetchFile` atlas → `atlasPages`/`textureUrl` → `fetchFile` textures → `play()` with `premultipliedAlpha` from `atlasPma` and `blob:` URLs in `rawDataURIs` keyed by the remote URLs; delete `lookup`, `norm`, `filesFor`, `textureCandidates`, `characterFrom`
- [X] T020 [US1] Add the per-branch adapter table (research E5) and use it in `play()` and in "Open files from computer" (`openLocal`, which now also detects the version) in `wiki/MediaWiki/Gadget-spine-core.js`; 3.8 row first
- [X] T021 [US1] Make the license link use `MediaWiki:Spine-runtimes-license-<release>` of the runtime the player uses in `wiki/MediaWiki/Gadget-spine-core.js` (FR-018)
- [X] T022 [P] [US1] Update `runtime/README.md`: document the existing pages, registry line and notice pages of contracts/runtime.md; no `.css` page needed
- [X] T023 [P] [US1] Update description pages `wiki/MediaWiki/Gadget-spine` (loader, all readers), and `wiki/MediaWiki/Gadget-spine-core`; delete `wiki/MediaWiki/Gadget-spine-runtime-38` (no runtime gadget)
- [ ] T024 [US1] Run quickstart steps 1, 2 (including the SC-001 timing), 6, 7 on the dev wikis with a 3.8 set and record results in `specs/004-external-assets/checklists/quickstart.md`

**Checkpoint**: MVP: name-addressed 3.8 sets play for every reader on home and language wikis.

---

## Phase 4: US2 – Editors point at any allowlisted URL (P2)

**Goal**: `skeleton=`/`atlas=` URLs play when the host is listed and are refused otherwise.

**Independent test**: quickstart steps 4, 5, 8.

- [X] T025 [P] [US2] Extend `p._check` in `wiki/Module/Spine.lua` and its cases in `tests/spine.check.lua` with data-model.md Set address URL form (both or neither, `https://` prefix, never with `1`)
- [X] T026 [US2] Accept `data-skeleton`/`data-atlas` in `start(el)` in `wiki/MediaWiki/Gadget-spine-core.js` per data-model.md Set address URL form: `hostAllowed` on both before any request, `.json` suffix picks the JSON loader, `labelFor` from the URL
- [X] T027 [US2] Check every message in contracts/messages.md is reachable and shown via `showError` in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T028 [US2] Run quickstart steps 4, 5, 8 and record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 5: US3 – Sets exported with 3.8, 4.1 or 4.2 all play (P2)

**Goal**: each set uses its own runtime; mixed pages work; only needed runtimes load.

**Independent test**: quickstart step 3.

- [X] T029 [P] [US3] Add 4.1 and 4.2 sections to `runtime/README.md` (build path, wrapper, notice page, pin the commit when added) per contracts/runtime.md
- [X] T030 [P] [US3] Rename the notice template to `wiki/MediaWiki/Spine-runtimes-license-3.8-8b4844b.wikitext` and add `-4.1.55.wikitext`, `-4.2.120.wikitext`
- [X] T031 [US3] Add the 4.1 and 4.2 rows to the adapter table in `wiki/MediaWiki/Gadget-spine-core.js` and show "Unsupported Spine version" for any other branch (constitution III: no fallback)
- [ ] T032 [US3] Run quickstart step 3, correct the adapter rows and research.md E5 if a key or method differs, record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 6: US4 – Interface admins manage the store list (P3)

**Goal**: one page controls game folders; broken or incomplete entries fail safe.

**Independent test**: quickstart steps 1 (protection), 8 (broken list), 9.

- [X] T033 [US4] Make every player show "Spine viewer: the store list is broken." and send no store request when `loadSources` errors, in `wiki/MediaWiki/Gadget-spine-core.js` (FR-012)
- [X] T034 [P] [US4] Rewrite `wiki/Template/Spine/doc.wikitext`: parameters of contracts/template.md, folder layout (constitution v2.3.1), where the store list lives, a "Stores" section with each game's store owner and contact, and what store owners must set (contracts/sources.md)
- [ ] T035 [US4] Run quickstart steps 1 and 9 and record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 7: Polish

- [X] T036 [P] Update `README.md` (repository overview: external store, home wiki, loader/core split, no uploads, both checks)
- [ ] T037 Run quickstart steps 0 and 10 (CSP logged in, mobile, reduced motion, no JS, keyboard, license link) and record in `specs/004-external-assets/checklists/quickstart.md`
- [X] T038 Final `node tests/spine.check.js` and `lua tests/spine.check.lua`, and a check that no runtime source, game asset or credential is in the diff (`git grep -n -i "access.key\|secret\|Spine Runtimes License" -- ':!specs' ':!.specify'` returns only the notice templates)

---

## Phase 8: Clarifications 2026-12-08 (click to load, retry, message packs)

**Goal**: players load only on click unless `preload=` is yes; temporary failures offer Retry;
buttons and messages follow the wiki's language.

**Independent test**: quickstart steps 2 (click), 4 (preload), 8 (retry), 11 (vi messages).

- [X] T039 [P] Add `preload` to `p.main` in `wiki/Module/Spine.lua` per data-model.md Set address (`preload` yes values → `data-preload="1"`), with cases in `tests/spine.check.lua` (`yes`, `Y`, ` true `, `1`, `on` → yes; `no`, `0`, `false`, empty, `maybe` → no)
- [X] T040 Add `msg(key, …)` in `wiki/MediaWiki/Gadget-spine-core.js`: English table of contracts/messages.md, `mw.messages.get(key)` first, `$1`/`$2` substitution; route every player string through it (research E13); pure `fillMsg(text, args)` exported with asserts in `tests/spine.check.js`
- [X] T041 Replace the mobile-only "Load animation" button with a "Load SpineViewer" button on every placeholder in `wiki/MediaWiki/Gadget-spine-core.js`; the IntersectionObserver starts a player only when `data-preload="1"` (research E14, FR-003); reduced-motion and pausing off-screen unchanged
- [X] T042 Add Retry in `wiki/MediaWiki/Gadget-spine-core.js` per FR-014c and contracts/messages.md Retry column: errors carry `retry`; `showError` adds the "Retry" button; a click drops the failed URLs from the fetch cache (and a failed store-list or runtime promise) and calls `start` again
- [X] T043 [P] Add the Vietnamese message pack `wiki/MediaWiki/Gadget-spine-i18n.js` (every key of contracts/messages.md) and change the `spine` line of `wiki/MediaWiki/Gadgets-definition.txt` on language wikis to `…|spine.js|spine-i18n.js` (home wiki keeps `spine.js` only)
- [X] T044 [P] Document `preload=`, click to load, Retry and the message pack in `wiki/Template/Spine/doc.wikitext`, `wiki/MediaWiki/Gadget-spine` and `README.md`; add quickstart step 11 (vi messages) and click/preload checks to steps 2 and 4 in `specs/004-external-assets/quickstart.md`
- [ ] T045 Run quickstart steps 2, 4, 8, 11 on the live wikis and record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP) → US2, US3, US4 in any order (all edit `Gadget-spine-core.js`, so run them one after another) → Polish.
- Runtime pages 3.8/4.1/4.2 already exist on the home wiki (contracts/runtime.md). Manual, outside the repo: a test bucket with CORS (needed for T024+). Quickstart steps run on the live wikis.
- Constitution I gate (done before this spec): the license holder's written confirmation that the license covers the language wikis is on the runtime notice pages. Re-check it exists before T024 on a language wiki.

## Parallel Opportunities

- Phase 1: T002, T003 alongside T001.
- Phase 2: T004–T009 touch the same file; write them in sequence, but T010 can be written alongside.
- US1: T016, T017, T018, T022, T023 in parallel with T019–T021.
- US2: T025 with T026. US3: T029, T030 with T031. US4: T034 with T033.
- Phase 8: T039, T043, T044 in parallel with T040 → T041 → T042 (same file).

## Implementation Strategy

1. Phases 1–2, then US1 with a 3.8 set → stop and validate (MVP: every reader, no uploads).
2. US3 (4.1/4.2) once the license holder has added those runtimes.
3. US2 and US4 harden addressing and the store list.
4. Polish and the live-wiki quickstart (constitution: a milestone is done only when it passes on
   the live wiki).

---

## Phase 9: Convergence

- [X] T046 CRITICAL: resolved by amending Constitution IV (v2.4.0): a player the reader loads with an explicit click (Load SpineViewer, Retry) may play under `prefers-reduced-motion`; `preload=yes` players still start paused. Code already does this (`wiki/MediaWiki/Gadget-spine-core.js`) (contradicts)
- [X] T047 Key texture blobs in `rawDataURIs` under both the encoded URL and `<atlas folder>` + raw page name, so page names with spaces never make the player fetch on its own, in `wiki/MediaWiki/Gadget-spine-core.js` per research E2 / FR-009 (contradicts)
- [X] T048 Hide the no-JS notice once the gadget runs: `Module:Spine` wraps it in `<span class="spine-notice">`, the core hides it when it adds the Load button (fallback image stays until the player starts), in `wiki/Module/Spine.lua` and `wiki/MediaWiki/Gadget-spine-core.js` per FR-004 (partial)
- [X] T049 When the core cannot be loaded, the loader shows `spine-unavailable` with a "Retry" button that loads the core again, in `wiki/MediaWiki/Gadget-spine.js` per FR-014b / FR-014c (missing)
- [X] T050 Add the 20 s timeout to the store-list fetch and the runtime load (`spine-unavailable` with Retry) in `wiki/MediaWiki/Gadget-spine-core.js` per plan: Constraints / FR-014c (partial)
- [X] T051 When both `<set>.skel` and `<set>.json` return 404, name `<set>.skel` in "File not found" in `wiki/MediaWiki/Gadget-spine-core.js` per spec Edge Cases (renamed sets) (partial)
- [X] T052 Link `MediaWiki:Spine-runtimes-license-<release>` from the license dialog even when the notice text is shown, in `wiki/MediaWiki/Gadget-spine-core.js` per FR-018 / Constitution I (partial)
- [X] T053 Start `preload=yes` players slightly before they enter the viewport (`rootMargin`) and keep a player paused if it finishes loading off-screen or in a hidden tab, in `wiki/MediaWiki/Gadget-spine-core.js` per FR-003 / Constitution IV (partial)
- [ ] T054 Fill the real store owners and contacts for every game (including `Crwc`) in `wiki/Template/Spine/doc.wikitext` per FR-011 / Content & Asset Rules (partial)

## Phase 10: Clarifications 2026-12-08 (one gadget at home, spec 002 player)

- [X] T055 Make the home `spine` gadget the core itself (`spine-core.js|spine-core.css`, dependencies `mediawiki.util,codex-styles`) and keep the loader for language wikis only, in `wiki/MediaWiki/Gadgets-definition.txt`, `wiki/MediaWiki/Gadget-spine.js`, `wiki/MediaWiki/Gadget-spine` per FR-014e
- [X] T056 [US1] Port spec 002's player layout from `origin/main:resources/ext.spineViewer.player/{controls.js,viewport.js,helpers.js,player.css}` into `wiki/MediaWiki/Gadget-spine-core.js` and `wiki/MediaWiki/Gadget-spine-core.css`: two rows, play/pause + speed, zoom −/%/+, wheel/drag/pinch/keys pan-zoom 0.5–8×, background picker, full screen, "⋯" menu (Loop, Open files from computer, license link), wrap on narrow screens, per FR-020a
- [X] T057 [US1] Add group skin pickers (`group/name`, "Other", merged over `default` with `Skin.addSkin`, empty-combination hint) and clip grouping by `/` prefix to the core, per FR-020a; pure grouping helpers exported via `spineHelpers` with asserts in `tests/spine.check.js`
- [X] T058 [US1] Add "Save PNG" (native size from atlas texel density, long edge ≤ 2048 px, off-screen framebuffer, view ignored) to the "⋯" menu, adapted from `origin/main:resources/ext.spineViewer.export/{export.js,density.js}`, per FR-020a
- [X] T059 Add new message keys (zoom, background, full screen, loop, more, Save PNG, Other, None, empty-skin hint) to the EN table, `specs/004-external-assets/contracts/messages.md` and `wiki/MediaWiki/Gadget-spine-i18n.js` per FR-014d
- [X] T060 Style `.spine-load-error` (loader failure box) in `wiki/MediaWiki/Gadget-spine-core.css`; note it is shown before the core CSS loads on language wikis, so keep it readable unstyled
- [X] T061 [US1] Add "Save loop" (APNG, WebP, GIF, WebM; Native size ≤ 2048 px, 12/24/30 fps, current speed, ≤ 30 s, ≤ 96 MB) next to "Save PNG" in the "⋯" menu: the export dialog and encoders of `origin/main:resources/ext.spineViewer.export/*` in one page `wiki/MediaWiki/Gadget-spine-export.js` (SKeyDB and gifenc attribution kept), loaded by the core with `mw.loader.getScript` of its raw URL on cookierun.wiki only when a reader opens Save PNG or Save loop; "Save PNG" uses its dialog (size, background) instead of a direct download per FR-020a
- [X] T062 Add the export dialog messages (`spine-save-loop`, `spine-export-*`) to the EN table, `specs/004-external-assets/contracts/messages.md` and `wiki/MediaWiki/Gadget-spine-i18n.js`

- [X] T063 Load runtime pages one at a time on a cleared `window.spine`: every page declares a global `var spine` and 3.8 extends an existing one, so a 3.8 set after a 4.x set on one page failed with "Couldn't load binary … status 400", in `wiki/MediaWiki/Gadget-spine-core.js` per FR-017
- [X] T064 Give the 4.1 runtime the skeleton and atlas as `data:` URIs (4.1 reads every `rawDataURIs` entry as one; textures stay `blob:`), in `wiki/MediaWiki/Gadget-spine-core.js` per FR-017 / research E5
- [X] T065 Blend alpha with (ONE, ONE_MINUS_SRC_ALPHA) in every blend mode (`gl.blendFunc` → `blendFuncSeparate` on the player's context): straight-alpha sets (no `pma: true`, e.g. Milky Way 3.8) left a² in the canvas and showed a light halo on every soft edge, in `wiki/MediaWiki/Gadget-spine-core.js` per Constitution IV (alpha mode) (contradicts)
