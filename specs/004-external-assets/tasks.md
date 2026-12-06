# Tasks: Spine viewer gadget with externally hosted assets

**Input**: Design documents from `/specs/004-external-assets/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Constitution V requires a test for every non-trivial pure function: they go in
`tests/spine.check.js` (one runnable `node` check printing `ok`). Browser behaviour is validated
with quickstart.md on the dev wikis.

**Organization**: Tasks are grouped by user story. Wiki pages are mirrored as files under `wiki/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1–US4 from spec.md

---

## Phase 1: Setup

- [ ] T001 Rename `wiki/MediaWiki/Gadget-spine.js` → `wiki/MediaWiki/Gadget-spine-core.js`, `Gadget-spine.css` → `Gadget-spine-core.css` and `Gadget-spine` → `Gadget-spine-core` (git mv) and point `tests/spine.check.js` at the new path
- [ ] T002 [P] Delete `bot/upload_crk.py`, `bot/README.md` and `wiki/Template/Spine_file.wikitext` (wiki-file mode removed, research E9)
- [ ] T003 [P] Add example store list `wiki/MediaWiki/Gadget-spine-sources.json` per contracts/sources.md (placeholder hosts only, no credentials)

---

## Phase 2: Foundational (blocks all stories)

Pure functions in `wiki/MediaWiki/Gadget-spine-core.js`, exported through `spineHelpers` like today; each gets cases in `tests/spine.check.js`.

- [ ] T004 Implement `parseSources(text)` returning `{ default, stores, hosts }` or `{ error }`, enforcing data-model.md Store list.default, Store list.stores and Store.base, Store.owner, Store.contact (drop invalid stores; broken JSON → error) in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T005 Implement `hostAllowed(url, hosts)` (HTTPS only, exact case-insensitive host, port 443 only, per data-model.md Store list "Allowed hosts") in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T006 Implement `checkPath(path)` and `pathUrls(base, path)` per data-model.md Set address.Path (segment rule, 1–4 segments, `<leaf>` naming, `.skel` then `.json`, percent-encoding) in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T007 Implement `textureUrl(atlasUrl, page)` per data-model.md Texture pages (one segment, same folder) in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T008 Implement `skeletonVersion(bytes, isJson)` and `branchFor(version)` per research.md E3 and data-model.md Runtime branch in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T009 Implement `nameFor(path or skeleton URL)` (character – costume, research E10) in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T010 Add assert cases for T004–T009 to `tests/spine.check.js`, including every row of the table in contracts/template.md, synthetic 3.8 / 4.x binary headers and JSON `skeleton.spine`; remove cases for `filesFor`, `textureCandidates`, `characterFrom`; `node tests/spine.check.js` prints `ok`
- [ ] T011 Implement `fetchFile(url, hosts)` in `wiki/MediaWiki/Gadget-spine-core.js`: `hostAllowed` before the request, `fetch` with `redirect: 'error'`, `credentials: 'omit'`, 20 s `AbortController`, promise cache by URL, errors mapped to contracts/messages.md; resolves to a Blob
- [ ] T012 Implement `loadSources()` in `wiki/MediaWiki/Gadget-spine-core.js`: read `MediaWiki:Gadget-spine-sources.json` from the home API with `origin=*&maxage=300&smaxage=300` (contracts/sources.md), once per page view, through `parseSources`
- [ ] T013 Implement `loadRuntime(branch)` in `wiki/MediaWiki/Gadget-spine-core.js`: at home `mw.loader.using('ext.gadget.spine-runtime-NN')`, elsewhere `mw.loader.getScript(HOME raw URL &maxage=3600)`; resolve to `window.spineRuntimes[branch]`; one load per branch (research E4, E6)
- [ ] T014 Write the loader `wiki/MediaWiki/Gadget-spine.js` (new content): `HOME` constant, return early when no `.spine-player-placeholder`; at home `mw.loader.using('ext.gadget.spine-core')`, elsewhere `getScript` of the raw core JS and `mw.loader.load` of the raw core CSS; on failure put "Spine viewer is unavailable right now." in each placeholder (FR-014b)
- [ ] T015 Update `wiki/MediaWiki/Gadgets-definition.txt`: `spine[ResourceLoader|default|dependencies=mediawiki.util]|spine.js` on every wiki; at home also `spine-core[ResourceLoader|hidden|dependencies=mediawiki.util,codex-styles]|spine-core.js|spine-core.css` and runtimes per contracts/runtime.md; drop `rights=delete`; a plain-text line above the home-only entries says language wikis keep only the `spine` line

**Checkpoint**: `node tests/spine.check.js` prints `ok`.

---

## Phase 3: US1 – Readers watch an animation stored outside the wiki (P1) 🎯 MVP

**Goal**: `{{Spine|<path>}}` plays for logged-out readers from the default store, with the 3.8 runtime.

**Independent test**: quickstart steps 1, 2, 6, 7 with a 3.8 set.

- [ ] T016 [P] [US1] Write `wiki/Module/Spine.lua`: `p._check(args)` (path rule = data-model.md Set address.Path, same cases as contracts/template.md) and `p.main(frame)` emitting the placeholder per contracts/template.md with fallback image or notice inside; inline error + `[[Category:Pages with broken Spine players]]` on a check failure
- [ ] T017 [P] [US1] Replace `wiki/Template/Spine.wikitext` with `{{#invoke:Spine|main}}` (+ `<noinclude>{{Spine/doc}}</noinclude>`)
- [ ] T018 [US1] Rewrite `start(el)` in `wiki/MediaWiki/Gadget-spine-core.js`: `loadSources` → `checkPath`/`pathUrls` → `fetchFile` skeleton (`.skel`, then `.json` on 404) → `skeletonVersion`/`branchFor` → `loadRuntime` → `fetchFile` atlas → `atlasPages`/`textureUrl` → `fetchFile` textures → `play()` with `blob:` URLs in `rawDataURIs` keyed by the remote URLs; delete `lookup`, `norm`, `filesFor`, `textureCandidates`, `characterFrom`
- [ ] T019 [US1] Add the per-branch adapter table (research E5) and use it in `play()` and in the "Open files from computer" path (`openLocal`, which now also detects the version) in `wiki/MediaWiki/Gadget-spine-core.js`; 3.8 row first
- [ ] T020 [US1] Make the license link use the notice page of the branch the player uses (`licenseLink(bar, branch)`) in `wiki/MediaWiki/Gadget-spine-core.js` (FR-018)
- [ ] T021 [P] [US1] Update `runtime/README.md`: 3.8 page now wrapped in a function and ends with the registry line (contracts/runtime.md); no `.css` page needed
- [ ] T022 [P] [US1] Update description pages `wiki/MediaWiki/Gadget-spine` (loader, all readers), `wiki/MediaWiki/Gadget-spine-core` and `wiki/MediaWiki/Gadget-spine-runtime-38` (registry, notice link)
- [ ] T023 [US1] Run quickstart steps 1, 2, 6, 7 on the dev wikis with a 3.8 set and record results in `specs/004-external-assets/checklists/quickstart.md`

**Checkpoint**: MVP: path-addressed 3.8 sets play for every reader on home and language wikis.

---

## Phase 4: US2 – Editors point at any allowlisted URL (P2)

**Goal**: `skeleton=`/`atlas=` URLs play when the host is listed and are refused otherwise.

**Independent test**: quickstart steps 4, 5, 8.

- [ ] T024 [P] [US2] Extend `p._check` in `wiki/Module/Spine.lua` with the URL rules (both or neither, `https://` prefix, not combined with `1`) per contracts/template.md
- [ ] T025 [US2] Accept `data-skeleton`/`data-atlas` in `start(el)` in `wiki/MediaWiki/Gadget-spine-core.js`: `hostAllowed` on both before any request, `.json` suffix picks the JSON loader, `nameFor` from the URL
- [ ] T026 [US2] Check every message in contracts/messages.md is reachable and shown via `showError` in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T027 [US2] Run quickstart steps 4, 5, 8 and record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 5: US3 – Sets exported with 3.8, 4.1 or 4.2 all play (P2)

**Goal**: each set uses its own runtime; mixed pages work; only needed runtimes load.

**Independent test**: quickstart step 3.

- [ ] T028 [P] [US3] Add 4.1 and 4.2 sections to `runtime/README.md` (build path, wrapper, notice page, pin the commit when added) per contracts/runtime.md
- [ ] T029 [P] [US3] Add `wiki/MediaWiki/Gadget-spine-runtime-41` and `wiki/MediaWiki/Gadget-spine-runtime-42` description pages and notice templates `wiki/MediaWiki/Spine-runtimes-license-4.1.wikitext`, `wiki/MediaWiki/Spine-runtimes-license-4.2.wikitext`
- [ ] T030 [US3] Add the 4.1 and 4.2 rows to the adapter table in `wiki/MediaWiki/Gadget-spine-core.js` and show "Unsupported Spine version" for any other branch (constitution III: no fallback)
- [ ] T031 [US3] Run quickstart step 3, correct the adapter rows and research.md E5 if a key or method differs, record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 6: US4 – Interface admins manage the store allowlist (P3)

**Goal**: one page controls stores; broken or incomplete entries fail safe.

**Independent test**: quickstart steps 1 (protection), 8 (broken list), 9.

- [ ] T032 [US4] Make every player show "Spine viewer: the store list is broken." and send no store request when `loadSources` errors, and "No default Spine store is set." for paths when `default` is unusable, in `wiki/MediaWiki/Gadget-spine-core.js`
- [ ] T033 [P] [US4] Add an editor/admin section to `wiki/Template/Spine/doc.wikitext`: path form, URL form, folder layout (constitution v2.3.0), where the store list lives and what store owners must set (contracts/sources.md)
- [ ] T034 [US4] Run quickstart steps 1 and 9 and record results in `specs/004-external-assets/checklists/quickstart.md`

---

## Phase 7: Polish

- [ ] T035 [P] Update `README.md` (repository overview: external store, home wiki, loader/core split, no uploads)
- [ ] T036 Run quickstart steps 0 and 10 (CSP logged in, mobile, reduced motion, no JS, keyboard, license link) and record in `specs/004-external-assets/checklists/quickstart.md`
- [ ] T037 Final `node tests/spine.check.js` and a check that no runtime source, game asset or credential is in the diff (`git grep -n -i "access.key\|secret\|Spine Runtimes License" -- ':!specs' ':!.specify'` returns only the notice templates)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 (MVP) → US2, US3, US4 in any order (all edit `Gadget-spine-core.js`, so run them one after another) → Polish.
- Manual, outside the repo: the license holder installs/updates runtime pages (needed for T023, T031); a test bucket with CORS (needed for T023+).

## Parallel Opportunities

- Phase 1: T002, T003 alongside T001.
- Phase 2: T004–T009 touch the same file; write them in sequence, but T010 tests can be written alongside.
- US1: T016, T017, T021, T022 in parallel with T018–T020.
- US2: T024 with T025. US3: T028, T029 with T030. US4: T033 with T032.

## Implementation Strategy

1. Phases 1–2, then US1 with a 3.8 set → stop and validate (MVP: every reader, no uploads).
2. US3 (4.1/4.2) once the license holder has added those runtimes.
3. US2 and US4 harden addressing and the store list.
4. Polish and the live-wiki quickstart (constitution: a milestone is done only when it passes on
   the live wiki).
