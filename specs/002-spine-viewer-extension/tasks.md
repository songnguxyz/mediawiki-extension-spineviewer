# Tasks: Spine viewer extension for Cookie Run Wiki

**Input**: Design documents from `/specs/002-spine-viewer-extension/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. Constitution V and VI (v2.1.1) require PHPUnit, parser tests and QUnit for the extension (research E14).

**Organization**: Tasks are grouped by user story. Phase order follows milestones: US1 (M1), US2 (M2), US3 (M3), US5 (M5), US4 (M4, rollout, needs M1–M5), US6 (M6).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US6 from spec.md
- Paths are relative to the repository root (the extension lives at the root, plan.md Structure Decision)
- "dev wiki" = the private MediaWiki 1.45 of quickstart.md §0; manual tasks name who does them

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Extension skeleton, tooling and CI per constitution VI and research E15/E16.

- [X] T001 Create `extension.json` (manifest_version 2): name `SpineViewer`, authors Pisces and EchoManiac267, GitHub URL, `license-name` `GPL-2.0-or-later`, `requires` MediaWiki `>= 1.45`, `AutoloadNamespaces` `MediaWiki\Extension\SpineViewer\` → `src/`, `MessagesDirs`, `ExtensionMessagesFiles` (alias file), `ServiceWiringFiles` → `src/ServiceWiring.php`, config `SpineViewerMaxPlaying` (4) and `SpineViewerRuntimeBranches` (`["3.8","4.1","4.2"]`) per contracts/config.md
- [X] T002 [P] Add `COPYING` (GPL-2.0 full text) and `README.md` (install, `LocalSettings` lines from contracts/config.md, license split, Spine license needed, forks not covered, maintainers Pisces and EchoManiac267, issues on GitHub) per FR-032
- [X] T003 [P] Add `composer.json` (dev: `mediawiki/mediawiki-codesniffer`, `mediawiki/mediawiki-phan-config`, `mediawiki/minus-x`, `php-parallel-lint/php-parallel-lint`; scripts `test`, `fix`, `phan`), `.phpcs.xml` and `.phan/config.php`
- [X] T004 [P] Add `package.json` (dev: `eslint-config-wikimedia`, `stylelint-config-wikimedia`, `grunt`, `grunt-eslint`, `grunt-stylelint`, `grunt-banana-checker`; script `test` → `grunt test`), `Gruntfile.js`, `.eslintrc.json` (ES2017, browser, `mw`/`$` globals), `.stylelintrc.json`, and `vendor/` + `node_modules/` in `.gitignore`
- [X] T005 [P] Add `i18n/en.json`, `i18n/qqq.json` (every key documented, prefix `spineviewer-`) with `spineviewer-desc`, and `SpineViewer.alias.php` with the `UploadSpine` alias
- [X] T006 Add `.github/workflows/ci.yml` per research E16: job 1 `composer test` + `npm test`; job 2 MediaWiki matrix `REL1_45` and `REL1_47` on SQLite with the extension loaded, then `composer phan`, PHPUnit `extensions/SpineViewer/tests/phpunit`, parser tests `tests/parser/spineViewer.txt`, QUnit filtered to SpineViewer

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Pure logic and services every story uses.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T007 [P] Write `tests/phpunit/unit/SpineFileTest.php`: version from 3.8 and 4.x `.skel` byte fixtures built in the test, from Spine `.json`, refusal of bytes without a `^\d+\.\d+\.\d+$` version; atlas page parsing (one page, several pages, missing `size:` → invalid) — research E5, data-model.md `Skeleton file revision metadata.spineVersion`
- [X] T008 [P] Write `tests/phpunit/unit/SpineNamesTest.php`: base name from pattern `$1 $2 $3 spine`, textures `<base>.png` and `<base> <k>.png` by page order, suffix drop (`Pure Vanilla Cookie` → `Pure Vanilla`, `GingerBrave` unchanged, empty suffix) — data-model.md `Spine set.textures`, `Prefix map.dropSuffix`
- [X] T009 [P] Write `tests/phpunit/unit/PrefixMapTest.php`: validation per contracts/prefix-map.md (bad key, missing `game`, unknown branch, bad regex, unknown field), longest-prefix match on DB keys, branch choice order of research E8 (`version=` → header when map `null`/no match/disagrees → map) — data-model.md `Prefix map.key`, `Prefix map.game`, `Prefix map.spine`, `Prefix map.hide`, `Prefix map.premultipliedAlpha`, `Prefix map.dropSuffix`
- [X] T010 [P] Implement `src/SpineFile.php` (pure, stateless): `version( string $bytes ): ?string` (4.x layout first, then 3.8; JSON `skeleton.spine`) and `atlasPages( string $text ): ?array` per research E5 — data-model.md `Skeleton file revision metadata.spineVersion`
- [X] T011 [P] Implement `src/SpineNames.php` (pure): `baseName( pattern, game, name, set )`, `textureNames( base, pageCount )`, `dropSuffix( character, suffix )` — data-model.md `Spine set.textures`, `Prefix map.dropSuffix`
- [X] T012 [P] Implement `src/PrefixMap.php`: load `MediaWiki:Spine-libraries.json` through injected `RevisionLookup`, `validate( array ): StatusValue`, `match( dbKey )`, `chooseBranch( versionParam, headerVersion, dbKey )`, available branches = `SpineViewerRuntimeBranches` whose `MediaWiki:Spine-runtime-<branch>.js` exists — contracts/prefix-map.md, data-model.md `Prefix map.key`, `Prefix map.spine`, `Runtime branch.branch`, `Runtime branch.runtime page`
- [X] T013 Implement `src/ServiceWiring.php` registering `SpineViewer.PrefixMap` (others added in later phases) and the `SpineViewer` logger channel via `LoggerFactory`
- [X] T014 Add to `extension.json` the module `ext.spineViewer.registry` (`resources/ext.spineViewer.registry.js`: `mw.spine = { runtimes: {} }`) and the three `RL\WikiModule` modules `ext.spineViewer.runtime.38/41/42` (script page `MediaWiki:Spine-runtime-<branch>.js`, dependency `ext.spineViewer.registry`, no styles) per contracts/runtime-page.md — data-model.md `Runtime branch.module`, `Runtime branch.runtime page`
- [X] T015 Rewrite `runtime/README.md` for the extension: license holder (EchoManiac267) creates `MediaWiki:Spine-runtime-<branch>.js` and `MediaWiki:Spine-runtimes-license-<pin>` from the packed bundle, page layout of contracts/runtime-page.md, pins `3.8-8b4844b`, `4.1.55`, `4.2.120`, check command `mw.loader.using( 'ext.spineViewer.runtime.42' )` — data-model.md `Runtime branch.pin`, `Runtime branch.notice page`

**Checkpoint**: `composer test`, `npm test` and the unit tests pass in CI.

---

## Phase 3: User Story 1 - Pages keep playing when the extension replaces the gadget (Priority: P1) · M1 🎯 MVP

**Goal**: `<spine>` and `{{Spine}}` play `Crk_` 3.8 sets through the extension with the 001 behaviours (FR-001–FR-005).

**Independent Test**: quickstart.md §2 on the dev wiki: every form plays, mobile waits for "Load animation", no `api.php` request from players, JS off shows the fallback.

### Tests for User Story 1

- [X] T016 [P] [US1] Write `tests/parser/spineViewer.txt`: missing `skeleton`/`atlas` → error box, missing files → error box and `spineviewer-broken-category`, `controls="no"`, `fallback=` image keeps its size, `width`/`height` defaults — contracts/tag-and-template.md
- [X] T017 [P] [US1] Write `tests/phpunit/integration/SetResolverTest.php`: upload a test set built in code (3.8 `.skel`, two-page atlas, two PNGs, file page with `{{Spine file|character=…}}`), resolve it, assert URLs, texture order, branch `3.8`, `character`, missing-texture error — data-model.md `Player.sets[i].skel`, `Player.sets[i].atlas`, `Player.sets[i].textures`, `Player.sets[i].character`, `Player.sets[i].error`
- [X] T018 [P] [US1] Write `tests/qunit/ext.spineViewer.player/helpers.test.js`: default clip (`idle` else first), clip grouping by first `/` with ungrouped first (FR-004b), `animations=` narrowing, set picker data from `sets` — data-model.md `Player.animation`, `Player.animations`, `Player.sets[]`

### Implementation for User Story 1

- [X] T019 [US1] Implement `src/SetResolver.php` (service `SpineViewer.SetResolver`, injected `RepoGroup`, `PrefixMap`, `RevisionLookup`): find skeleton and atlas (deleted files never resolved), read atlas pages, map pages to textures by order, read stored `spineVersion` or, for files uploaded before the extension, read it from the file and store it through the file's metadata upgrade (`File::upgradeRow()` path, research E6), choose branch via `PrefixMap`, read `character=` from the skeleton's description page, return the set structure — data-model.md `Spine set.skeleton`, `Spine set.atlas`, `Spine set.textures`, `Spine set.character`, `Player.sets[i].name`, `Player.sets[i].branch`, `Player.sets[i].pma`, `Player.sets[i].error`
- [X] T020 [US1] Implement `src/Hooks/ParserHooks.php` (`ParserFirstCallInit` HookHandler with injected `SetResolver`): `<spine>` attributes and defaults, `sets=`, placeholder `Html::element` with `data-spine` JSON, fallback image, `ParserOutput::addImage()` for every file, `addModules( ext.spineViewer.player )`, `addJsConfigVars( wgSpineViewerMaxPlaying )`, error boxes, tracking category — contracts/tag-and-template.md, research E7, data-model.md `Player.animation`, `Player.animations`, `Player.skin`, `Player.controls`, `Player.width`, `Player.height`, `Player.background`, `Player.sets[]`
- [X] T021 [P] [US1] Port the reusable 001 logic from `wiki/MediaWiki/Gadget-spine.js` into `resources/ext.spineViewer.player/helpers.js` (pure: clip grouping, defaults, set picker data, accessible name)
- [X] T022 [US1] Implement player lifecycle in `resources/ext.spineViewer.player/player.js`: read `data-spine`, start in view (IntersectionObserver) or on "Load animation" tap in mobile view, pause off screen and in hidden tabs, load `ext.spineViewer.runtime.<branch>` on start, build the config of contracts/runtime-page.md, `dispose()` else `stopRendering()`, error box on load failure, JS-off/WebGL-off fallback; two players of the same set use the same file URLs so the browser fetches each file once (HTTP cache; checked in quickstart §2)
- [X] T023 [US1] Add the control bar to `resources/ext.spineViewer.player/player.js` per FR-004a: play/pause, set picker (FR-001a, lazy per set), animation picker with `<optgroup>` (FR-004b), skin, speed (0.25/0.5/1/2), loop toggle, background picker, full-screen button (hidden when `document.fullscreenEnabled` is false), keyboard operation, accessible name, license link + `<dialog>` + console notice once per branch (FR-032) — data-model.md `Player` client-only state
- [X] T024 [P] [US1] Write `resources/ext.spineViewer.player/player.css`: square box with `aspect-ratio` and no layout shift, wrapping bar, Codex tokens, logical properties for right-to-left, container rules that replace `spine-player.css` (research E2)
- [X] T025 [US1] Register in `extension.json` the `HookHandlers` for `ParserHooks`, the module `ext.spineViewer.player` (scripts, styles, `codex-styles`, `ext.spineViewer.registry`, messages) and `QUnitTestModule`; add `SpineViewer.SetResolver` to `src/ServiceWiring.php`
- [X] T026 [P] [US1] Add player and error messages to `i18n/en.json` and `i18n/qqq.json` (`spineviewer-broken-category` = `Pages with broken Spine players`, error texts, control labels, license link)
- [X] T027 [US1] Rewrite `wiki/Template/Spine.wikitext` to `{{#tag:spine}}` per contracts/tag-and-template.md (name, set, `game=`, `sets=`, overrides, empty call → "no Spine file given" error) — data-model.md `Spine set.game`, `Spine set.name`, `Spine set.set`
- [X] T028 [P] [US1] Update `wiki/Template/Spine_file.wikitext` to take `game=`, `character=`, `source=` as used by contracts/upload.md
- [ ] T029 [US1] On the dev wiki (Pisces): install the extension, remove the gadget lines, EchoManiac267 creates the 3.8 runtime and notice pages; run quickstart.md §2 and record results in `specs/002-spine-viewer-extension/checklists/acceptance-dev.md`

**Checkpoint**: US1 works alone; the extension can replace the gadget for `Crk_` pages.

---

## Phase 4: User Story 2 - Dataminer uploads Spine files that the wiki checks (Priority: P1) · M2

**Goal**: Content-checked uploads, stored version, player on the skeleton's file page; bot on the new names (FR-005a–FR-008).

**Independent Test**: quickstart.md §1 steps 3, 4, 7, 8.

### Tests for User Story 2

- [X] T030 [P] [US2] Write `tests/phpunit/integration/UploadHooksTest.php`: `Special:Upload` path refused with a link to `Special:UploadSpine`, API upload without `spine-upload` refused, PNG renamed `.skel` and text renamed `.atlas` refused with reasons, real files accepted, non-Spine `.json` left to normal rules (SC-004)
- [X] T031 [P] [US2] Write `tests/phpunit/integration/SpineHandlerTest.php`: `spineVersion` stored per revision, follows a new revision, shown as "Spine 3.8.99" — data-model.md `Skeleton file revision metadata.spineVersion`

### Implementation for User Story 2

- [X] T032 [P] [US2] Implement `src/Hooks/MimeHooks.php` (`MimeMagicInit`): `application/x-spine-skel skel`, `text/plain atlas` (research E6)
- [X] T033 [US2] Implement `src/SpineHandler.php` (`MediaHandler`): `getSizeAndMetadata()` → `[ 'spineVersion' => … ]` via `SpineFile`, `getLongDesc()`, no thumbnails; for JSON only when a `skeleton` object exists — data-model.md `Skeleton file revision metadata.spineVersion`
- [X] T034 [US2] Implement `src/Hooks/UploadHooks.php`: `UploadVerifyFile` content check with `SpineFile`, `UploadVerifyUpload` path and right check (FR-005a), refusals logged on the `SpineViewer` channel
- [X] T035 [US2] Implement `src/Hooks/FilePageHooks.php` (`ImageOpenShowImageInlineBefore`): player for skeleton pages using the atlas with the same base name via `SetResolver`; nothing on atlas or texture pages (FR-008)
- [X] T036 [US2] Register in `extension.json`: `MediaHandlers`, `AvailableRights` `spine-upload`, the new `HookHandlers`; add upload error messages and `right-spine-upload`, `action-spine-upload` to `i18n/en.json` and `i18n/qqq.json`
- [X] T037 [US2] Write `bot/upload_spine.py` replacing `bot/upload_crk.py` per contracts/upload.md: `--game`, `--character`, `--set`, `--name`, `--license`, `--apply`; reads `dropSuffix` from the map page and `spineviewer-upload-basename`, `spineviewer-upload-pagetext`, summary messages via `meta=allmessages`; dry run default; skips equal SHA-1; `--self-check` — data-model.md `Upload set.game`, `Upload set.name`, `Upload set.set`, `Upload set.character`, `Upload set.license`, `Upload set.planned names`, `Upload set.per file`
- [X] T038 [US2] Delete `bot/upload_crk.py`, update `bot/README.md` for `upload_spine.py`
- [ ] T039 [US2] On the dev wiki: run quickstart.md §1 steps 3, 4, 7, 8 and record in `checklists/acceptance-dev.md`

**Checkpoint**: Spine files can only enter through checked paths, and file pages play.

---

## Phase 5: User Story 3 - Players from several games play side by side (Priority: P1) · M3

**Goal**: 3.8, 4.1 and 4.2 on one page; map lookup, hidden clips, preview warning, no fallback (FR-009–FR-016).

**Independent Test**: quickstart.md §3 in Chrome, Firefox and Safari.

### Tests for User Story 3

- [X] T040 [P] [US3] Write `tests/phpunit/integration/MapEditHooksTest.php`: saving the map with invalid JSON, an unknown branch or an unknown field is refused; a valid map saves (FR-015)
- [X] T041 [P] [US3] Extend `tests/phpunit/integration/SetResolverTest.php`: `version=` override, unsupported `version=` error, map `null` → header, longest prefix wins, header/map mismatch → header plus warning in preview only, missing runtime page → "no runtime" error, `hide` patterns passed through — data-model.md `Player.warning`, `Player.sets[i].hide`, `Prefix map.hide`

### Implementation for User Story 3

- [X] T042 [US3] Implement `src/Hooks/MapEditHooks.php` (`EditFilterMergedContent`) for `MediaWiki:Spine-libraries.json` using `PrefixMap::validate()`; register it in `extension.json`
- [X] T043 [US3] Extend `src/SetResolver.php` and `src/Hooks/ParserHooks.php`: per-set branch for `sets=`, preview-only warning (`ParserOptions::getIsPreview()`), `hide` patterns, `animation=` naming a hidden clip → "unknown clip" error, broken-map warning in preview with header fallback — data-model.md `Player.warning`, `Player.sets[i].hide`, `Player.sets[i].branch`
- [X] T044 [US3] Extend `resources/ext.spineViewer.player/player.js`: load only the branch modules the page's players start, apply `hide` and `pma` per set, license dialog follows the set's branch — data-model.md `Player.sets[i].hide`, `Player.sets[i].pma`
- [X] T045 [P] [US3] Write `wiki/MediaWiki/Spine-libraries.json` per contracts/prefix-map.md (with `dropSuffix`) and `wiki/MediaWiki/Editnotice-8-Spine-libraries.json.wikitext` (changes apply as pages re-render; purge to see them) — data-model.md `Prefix map.key`, `Prefix map.game`, `Prefix map.spine`, `Prefix map.hide`, `Prefix map.premultipliedAlpha`, `Prefix map.dropSuffix`
- [X] T046 [US3] Verify research E3 (Pisces): read the version of one real `Crwc_` and one `Crob_` skeleton with `SpineFile`, and their alpha mode; record in `research.md` E3 and set `premultipliedAlpha` in the map
- [ ] T047 [US3] On the dev wiki (EchoManiac267): create the 4.1 and 4.2 runtime and notice pages from the bundle; then run quickstart.md §3 in Chrome, Firefox and Safari and record in `checklists/acceptance-dev.md` (SC-002, SC-003)

**Checkpoint**: Multi-game pages work; adding a prefix needs no code change.

---

## Phase 6: User Story 5 - Dataminer uploads a whole set in one go (Priority: P1) · M5

**Goal**: `Special:UploadSpine` with stash, check, preview, save (FR-022–FR-026).

**Independent Test**: quickstart.md §1 steps 1, 2, 5, 6; saved names and texts equal the bot's (SC-007).

### Tests for User Story 5

- [X] T048 [P] [US5] Write `tests/phpunit/unit/SpineUploaderZipTest.php`: zip entry limits (≤ 50 entries, one folder level, unpacked total ≤ `$wgMaxUploadSize`, exactly one skeleton and one atlas, non-PNG texture refused) on entry lists built in the test (REMOVED 2026-12-02: no zip uploads; the non-PNG atlas refusal is tested by T083 in `tests/phpunit`) — data-model.md `Upload set.files`
- [X] T049 [P] [US5] Write `tests/phpunit/integration/ApiSpineUploadTest.php`: permission denied without `spine-upload`, CSRF token required, refusal reasons of contracts/upload.md (missing texture named, version vs map, overwrite without `reupload`), planned names, `same` skipped, page text and summaries from messages, per-file report — data-model.md `Upload set.planned names`, `Upload set.per file`
- [X] T050 [P] [US5] Write `tests/qunit/ext.spineViewer.upload.test.js`: name derived from character with the map's `dropSuffix`, editable override kept — data-model.md `Upload set.name`

### Implementation for User Story 5

- [X] T051 [US5] Implement `src/SpineUploader.php` (service `SpineViewer.Uploader`): `check()` and `save()` from stash keys per contracts/upload.md and research E10 — set check (FR-024), planned names via `SpineNames` and message `spineviewer-upload-basename`, `new`/`same`/`overwrite`, `UploadFromStash` with page text `spineviewer-upload-pagetext` and summary messages, per-file results, logging — data-model.md `Upload set.files`, `Upload set.game`, `Upload set.name`, `Upload set.set`, `Upload set.character`, `Upload set.license`, `Upload set.planned names`, `Upload set.per file`
- [X] T052 [US5] Implement `src/Api/ApiSpineUpload.php` (`action=spineupload`, `step=check|save`): `needsToken( 'csrf' )`, `mustBePosted`, `isWriteMode`, `spine-upload` check, calls `SpineUploader`
- [X] T053 [US5] Implement `src/Special/SpecialUploadSpine.php`: restricted to `spine-upload`, read-only check, `HTMLForm` with game select from the map, character, name, set (default `default`), core `Licenses` field; passes the map's `dropSuffix` per game to JS; loads `ext.spineViewer.upload`
- [X] T054 [US5] Implement `resources/ext.spineViewer.upload/upload.js`: `mw.Api().chunkedUploadToStash()` for each file, `step=check`, preview with the player module, overwrite list, `step=save`, per-file report; name derivation from character
- [X] T055 [US5] Register in `extension.json`: `SpecialPages`, `APIModules`, `GroupPermissions` `dataminer` → `spine-upload`, `AddGroups`/`RemoveGroups` for `bureaucrat`, module `ext.spineViewer.upload`; add `SpineViewer.Uploader` to `src/ServiceWiring.php`; add form, API and group messages (`spineupload`, `group-dataminer`, `group-dataminer-member`, `grouppage-dataminer`, `spineviewer-upload-basename`, `spineviewer-upload-pagetext`, summaries) to `i18n/en.json` and `i18n/qqq.json`
- [ ] T056 [US5] On the dev wiki: run quickstart.md §1 steps 1, 2, 5, 6, compare names and texts with a bot upload of the same set, record in `checklists/acceptance-dev.md`

**Checkpoint**: M1–M5 pass on the dev wiki; ready for the single live switch.

---

## Phase 7: User Story 4 - Every reader sees players, and broken ones are tracked (Priority: P2) · M4 (rollout)

**Goal**: Cap, reduced motion, tracking for every cause, documentation, live switch (FR-017–FR-021).

**Independent Test**: quickstart.md §4 on the dev wiki, then everything on Cookie Run Wiki.

### Tests for User Story 4

- [X] T057 [P] [US4] Extend `tests/qunit/ext.spineViewer.player/helpers.test.js`: cap queue (starting one beyond the cap pauses the least recently started), reduced-motion start state
- [X] T058 [P] [US4] Extend `tests/parser/spineViewer.txt`: a `sets=` entry with a missing file still tracks the page (FR-020)

### Implementation for User Story 4

- [X] T059 [US4] Add the page-level cap (`wgSpineViewerMaxPlaying`) and reduced-motion start to `resources/ext.spineViewer.player/player.js` (FR-018, FR-019)
- [X] T060 [US4] Make `src/Hooks/ParserHooks.php` track every server-detectable cause for every listed set (missing skeleton, atlas, texture, version without runtime) and show error boxes in preview (FR-020, SC-006)
- [X] T061 [P] [US4] Write `wiki/Template/Spine/doc.wikitext` documenting every parameter of contracts/tag-and-template.md, linked from the editor help page
- [X] T062 [P] [US4] Write `specs/002-spine-viewer-extension/checklists/host-request.md`: the request to the host with contracts/config.md lines and prerequisites (uploads on, interface-admin for EchoManiac267)
- [X] T063 [US4] Remove the 001 gadget from the repository: `wiki/MediaWiki/Gadget-spine.js`, `Gadget-spine.css`, `Gadget-spine`, `Gadget-spine-runtime-38`, `Gadgets-definition.txt`, `tests/spine.check.js`
- [ ] T064 [US4] Live switch on Cookie Run Wiki: host installs the extension; EchoManiac267 creates the three runtime and notice pages (moving the 3.8 gadget runtime); run `php maintenance/run.php refreshImageMetadata --mime=application/x-spine-skel` for skeletons uploaded before the extension; interface admin creates `MediaWiki:Spine-libraries.json` and the templates and removes the gadget from `MediaWiki:Gadgets-definition`; bureaucrats add dataminers (FR-021)
- [ ] T065 [US4] Run quickstart.md §1–§4 on Cookie Run Wiki including SC-005 (10 players) and SC-009 (first frame ≤ 3 s per branch); record in `specs/002-spine-viewer-extension/checklists/acceptance-live.md`

**Checkpoint**: The extension is live for every reader.

---

## Phase 8: User Story 6 - Reader saves an animation, and GIFs are phased out (Priority: P3) · M6

**Goal**: PNG/APNG/WebP/GIF/WebM export modelled on SKeyDB, and the reviewed GIF replacement (FR-027–FR-030).

**Independent Test**: quickstart.md §5 in Chrome, Firefox and Safari.

### Tests for User Story 6

- [X] T066 [P] [US6] Write `tests/qunit/ext.spineViewer.export.test.js`: two-frame APNG layout (`acTL`, `fcTL`, `fdAT` sequence numbers, CRC), two-frame WebP (`VP8X` animation and alpha flags, `ANMF` no-blend), frame delays ending exactly at the clip end, density estimate on a synthetic triangle (research E12)

### Implementation for User Story 6

- [X] T067 [P] [US6] Port the APNG muxer from SKeyDB `animated-image-export.ts` (`b632b05`) to ES2017 in `resources/ext.spineViewer.export/apng.js`, keeping SKeyDB's MIT copyright notice in the header
- [X] T068 [P] [US6] Port the animated WebP muxer to `resources/ext.spineViewer.export/webp.js`, same notice
- [X] T069 [P] [US6] Port `sprite-density.ts` to `resources/ext.spineViewer.export/density.js`, adapting `computeWorldVertices` calls to the 3.8 signature as well as 4.x (verify against the pins, research E4)
- [X] T070 [US6] Implement `resources/ext.spineViewer.export/export.js` per research E12: off-screen framebuffer on the player's GL context (verify `context.gl`, `sceneRenderer`, `skeleton`, `animationState` in all three pins), `readPixels`, row flip, un-premultiply, background matte, PNG, APNG, WebP (support probe), WebM via `MediaRecorder` (start timeout, warm restart, stop on hidden tab), 30 s and 96 MB limits, progress and `AbortController`, hidden clips excluded
- [X] T071 [US6] Add "Save PNG" and "Save loop" to the control bar in `resources/ext.spineViewer.player/player.js`: dialog with format, size (Native or smaller long edge ≤ 2048; also for PNG), fps (12/24/30, loops only), background; load `ext.spineViewer.export` on first click; unsupported formats with a reason (FR-027–FR-029)
- [X] T072 [US6] Register module `ext.spineViewer.export` in `extension.json`, add export messages to `i18n/en.json` and `i18n/qqq.json`, add the SKeyDB MIT notice to `README.md`
- [X] T081 [P] [US6] Add animated GIF as a loop export format (FR-027): vendor the MIT `gifenc` 1.0.3 trimmed to ES2017 in `resources/ext.spineViewer.export/gifenc.js` (notice kept), `gif.js` (per-frame palette, 1-bit transparency at 50 % alpha), `timing.frameDelayCs`, "GIF" in the format select of `export.js`, QUnit tests (header, NETSCAPE loop, frame count, delays, transparent index, centisecond totals), module entries in `extension.json`
- [ ] T073 [US6] GIF phase-out (Pisces): build the reviewed mapping table (GIF → name, set, clip) in `specs/002-spine-viewer-extension/checklists/gif-mapping.md`; run the Litmus job as a dry run, review, approve; publish `Project:Spine/GIFs to delete` (FR-030, SC-010; research E13)
- [ ] T074 [US6] Run quickstart.md §5 in Chrome, Firefox and Safari on the dev wiki, then on Cookie Run Wiki after the update; record in the acceptance checklists (SC-008)

**Checkpoint**: All user stories are done.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T075 [P] Write `docs/mediawiki.org/Extension-SpineViewer.wikitext` per research E15 (categories, what it does, no hooks provided, no dependencies beyond core, every config setting and wiki message, compatibility policy "master", license split, Spine license needed, GitHub issues)
- [X] T076 [P] Write `docs/mediawiki.org/Help-Extension-SpineViewer.wikitext` for readers, editors and dataminers
- [ ] T077 Publish both pages on mediawiki.org (Pisces)
- [ ] T078 [P] Check `i18n/qqq.json` covers every key (banana) and run the right-to-left check of quickstart.md §2 (`?uselang=he`)
- [X] T079 Run quickstart.md §0 checks and confirm CI is green on both `REL1_45` and `REL1_47`
- [X] T080 Update `specs/002-spine-viewer-extension/spec.md` Status, and `research.md` items marked Verify with their results

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup; blocks all stories.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after Foundational; T035 (file-page player) needs US1's `SetResolver` and player module.
- **US3 (Phase 5)**: after US1 (extends `SetResolver`, `ParserHooks`, `player.js`).
- **US5 (Phase 6)**: after US2 (upload hooks, handler) and US1 (preview player).
- **US4 (Phase 7)**: after US1, US2, US3, US5 (single live switch after M1–M5).
- **US6 (Phase 8)**: after US1 (player); ships after the live switch as an update.
- **Polish (Phase 9)**: T075–T078 any time after Phase 1; T077 before the live switch; T079–T080 last.

### Within Each User Story

- Tests first, failing; then services → hooks/API → client → registration → manual acceptance.
- Manual tasks (dev wiki, live wiki, license holder) close each phase.

### Parallel Opportunities

- Phase 1: T002–T005 together.
- Phase 2: T007–T012 together (separate files), then T013–T015.
- US1: T016–T018 together; T021, T024, T026, T028 alongside T019–T020.
- US2: T030–T032 together. US3: T040, T041, T045 together. US5: T048–T050 together.
- US6: T066–T069 together.
- After US1, US2 and US6 can proceed in parallel by different people.

---

## Parallel Example: User Story 1

```text
Task: "T016 [US1] parser tests in tests/parser/spineViewer.txt"
Task: "T017 [US1] SetResolver integration test in tests/phpunit/integration/SetResolverTest.php"
Task: "T018 [US1] helpers QUnit test in tests/qunit/ext.spineViewer.player/helpers.test.js"

Task: "T021 [US1] helpers.js port"
Task: "T024 [US1] player.css"
Task: "T026 [US1] player messages in i18n/"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phases 1–2.
2. Phase 3 (US1): the extension plays every 001 page on the dev wiki.
3. Stop and validate with quickstart.md §2.

### Incremental Delivery

1. US1 → US2 → US3 → US5 on the dev wiki, each validated with its quickstart section.
2. US4: one live switch on Cookie Run Wiki after M1–M5.
3. US6 as a later extension update.

---

## Notes

- Runtime source never enters the repository; runtime pages are created only by EchoManiac267 (constitution I).
- Game assets never enter the repository; test fixtures are built in code.
- Commit after each task or logical group; open pull requests on GitHub.

## Phase 10: Convergence

- [X] T082 Document grouped-skin combining (skins named `group/name` give one picker per group, at most one skin per group, merged over `default`; an empty result shows a hint instead of an error) and what `skin=` means on such rigs, in spec.md FR-004a and Clarifications, data-model.md Player, contracts/tag-and-template.md `skin` row, `wiki/Template/Spine/doc.wikitext`, the mediawiki.org Help page and a quickstart.md step per FR-004a (missing)
- [X] T083 Refuse a set in `src/SpineUploader.php` `plan()` (and an atlas in `src/SpineFile.php` / `src/Hooks/UploadHooks.php`) when an atlas page name does not end in `.png`, with a message naming that page, and add a PHPUnit case per FR-005a and its edge case (partial)
- [X] T084 Pass the warnings of every set (not only `$sets[0]`) to the preview in `src/Hooks/ParserHooks.php` and show each in its set context per FR-012 with FR-001a (partial)
- [X] T085 [P] List the export formats (PNG, APNG, WebP, GIF with 1-bit transparency at 50 % alpha, WebM), size and fps options and the 30 s / 96 MB limits in `docs/mediawiki.org/Help-Extension-SpineViewer.wikitext` and `docs/mediawiki.org/Extension-SpineViewer.wikitext` per FR-027 and Constitution VI (partial)
- [X] T086 [P] Correct the task record: mark T048's zip test as removed (or point it at T083's test), set spec.md Status to its real state, and resolve the research.md E3 header and stale "Verify before pinning" bullet, E16 and the Litmus "Verify" item with their results per T080 (contradicts)
- [X] T087 [P] Record ParserFunctions (`{{#if:}}` in `wiki/Template/Spine.wikitext`) as a host prerequisite in plan.md and contracts/config.md, or rewrite the template without it, per plan: MediaWiki core only (unrequested) (done: tag builds names; template core-only)

## Phase 11: Convergence

- [X] T088 CRITICAL: Link the runtime's notice page `MediaWiki:Spine-runtimes-license-<release>` from the license dialog in `resources/ext.spineViewer.player/player.js` `showLicense()`/`licenseLink()` also when `runtime.notice` is present per Constitution I and FR-032 (partial)
- [X] T089 Build the skeleton and atlas names independently in `src/Hooks/ParserHooks.php`, so `{{Spine|<name>|skeleton=…}}` or `atlas=…` alone overrides one built name, add a parser test, and fix the "when both given" wording in `wiki/Template/Spine/doc.wikitext` per FR-001b and SC-001 (partial)
- [X] T090 Record the user's SKeyDB-layout decision (two control rows, loop / Save PNG / Save loop / license link in a "⋯" menu) in spec.md Clarifications and FR-004a, replacing the 2026-12-02 "No overflow (⋯) menu" answers, per FR-004a (contradicts)
- [X] T091 Add the Spine version or branch used to the load-error message `spineviewer-error-load` in `resources/ext.spineViewer.player/player.js` and `i18n/` per FR-020 (partial)
- [X] T092 Record zoom/pan (wheel, drag, pinch, keys, 0.5–8×, export ignores the view) and full screen as user decisions in spec.md FR-004a and data-model.md Player per FR-004a (unrequested)
- [X] T093 Reset a player evicted by the playing cap, or never started, to its first frame in `resources/ext.spineViewer.player/player.js` per US4/AC3 (partial)
- [X] T094 Relax the edge case "two players of the same set: fetched once" in spec.md to rely on the browser cache with versioned file URLs (T097), instead of a shared cache in the player, per Edge Cases (partial; decided 2026-12-03)
- [X] T095 [P] State in `spineviewer-desc` / extension metadata and `docs/mediawiki.org/Extension-SpineViewer.wikitext` that the runtimes need a Spine license and that a fork of the extension needs its own, per FR-032 (partial)

## Phase 12: Upload safety and follow-ups (requested 2026-12-03)

- [X] T096 Show a preview of the picked license template under the License field of `Special:UploadSpine` (API `action=parse` of `{{<template>}}`, hidden for empty or group entries), as `Special:Upload` does, in `resources/ext.spineViewer.upload/upload.js`
- [X] T097 Append the file timestamp to every file URL the player gets (skeleton, atlas, textures) in `src/SetResolver.php`, so a re-uploaded file is never served stale from browser or CDN caches
- [X] T098 When a set overwrites a skeleton whose stored Spine version differs, refuse to reuse existing textures in `src/SpineUploader.php`: every atlas page needs a newly picked PNG, with a message naming the missing pages
- [X] T099 After saving a set, list textures of the old set that the new atlas no longer uses (e.g. `… spine2.png`) in the upload result, for administrators to review; delete nothing
- [X] T100 Refuse a set whose skeleton is `.json` when `… spine.skel` exists, or `.skel` when `… spine.json` exists, with a message asking an administrator to delete or move the old file first
- [X] T101 Warn at the check step when `MediaWiki:Spine-runtime-<branch>.js` does not exist for the set's branch (warning, not refusal)
- [X] T102 Document in contracts/upload.md and the Help page that saving is file by file, and that after a partial failure the failed files are uploaded again
- [X] T103 Let users discard stashed files on `Special:UploadSpine`: a `step=discard` in `action=spineupload` that removes only the caller's own stash keys, a "clear" button in the form, and automatic discard of the previous keys when files are picked again and of unpublished keys after saving
- [ ] T104 Apply the amended FR-001 sizes (spec 005 FR-017): `size()` in `src/Hooks/ParserHooks.php` accepts `<n>px`/`<n>%` for `width` and `<n>px` for `height`, defaults `100%` and none; `src/PlayerHtml.php` writes `width:<w>;max-width:100%;` plus `height:<h>px` or `aspect-ratio:16/9`; the fallback image and `FilePageHooks` keep a pixel size; update the PHPUnit cases
