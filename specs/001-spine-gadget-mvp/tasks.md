---

description: "Tasks for the Spine animation gadget MVP on Cookie Run Wiki"
---

# Tasks: Spine animation gadget MVP for Cookie Run Wiki

**Input**: Design documents from `/specs/001-spine-gadget-mvp/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: The plan asks for one assert-based Node check of the pure helpers (`tests/spine.check.js`) and for manual acceptance through quickstart.md. It asks for no other test suites.

**Order**: Phases 1–6 run on a **private MediaWiki 1.45** (the "dev wiki") with the three `cookie0679` sets. Phase 7 is everything on **Cookie Run Wiki**, and it waits until the host whitelists `skel`/`atlas`/`json` (research R4).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 player, US2 template, US3 bot, US4 licence (spec.md)

## Path Conventions

- `wiki/…` → copied as-is to the wiki page named in plan.md's structure
- `runtime/README.md` → instructions only; the runtime itself is never committed (licence split)
- `bot/`, `tests/` → run locally

---

## Phase 1: Setup

**Purpose**: Repository layout, the dev wiki and the host request

- [X] T001 Create the folders `wiki/Template/`, `wiki/MediaWiki/`, `runtime/`, `bot/` and `tests/` as listed in plan.md, and add `.gitignore` entries for `*.skel`, `*.atlas`, `*.png` and `sets/`, so that game assets are never committed
- [ ] T002 [P] Send the host ticket from research.md R4, asking to allow `skel`, `atlas` and `json` and to confirm how `.skel` gets past their MIME check, and record the ticket link and status in research.md R4
- [X] T003 [P] Set up a dev wiki on MediaWiki 1.45 with the Gadgets and MobileFrontend extensions and the Vector and Timeless skins (Timeless as the mobile skin, like Cookie Run Wiki), and add `$wgFileExtensions[] = 'skel'; 'atlas'; 'json'` to it. Document the setup steps in `runtime/README.md` under "Dev wiki" (done on a local throwaway wiki, see checklists/acceptance-dev.md; README to be updated with ParserFunctions, `$wgDefaultMobileSkin`, the `.atlas` MIME mapping)
- [X] T004 On the dev wiki, upload the three `cookie0679` sets by hand as `Crk_` + the file name, unchanged (data-model.md `Uploaded file.name`). If `.skel` is refused with the MIME error, note the exact error in research.md R4

---

## Phase 2: Foundational (blocking all stories)

**Purpose**: The gadget definitions and the runtime, without which nothing plays

**⚠️ CRITICAL**: US1 cannot start until this phase is done

- [X] T005 Write `runtime/README.md` steps for the **licence holder**:
  - download `spine-ts/build/spine-player.js` and `spine-player.css` at commit `8b4844bd4b193ba9e54487ed397a777993cbad56`;
  - build the page from, in order: a line saying the wiki's content licence does not apply, the Spine Runtimes License header from `spine-ts/player/src/Player.ts`, `var SPINE_LICENSE_NOTICE = "…";`, and the build unchanged;
  - make sure the page ends by exposing the global as `window.spine = spine;`.

  Follow contracts/gadget-definition.md and research.md R2.
- [ ] T006 The licence holder creates `MediaWiki:Gadget-spine-runtime-38.js` (plus `.css` from `spine-player.css`) on the **dev wiki** by following T005
- [X] T007 [P] Write the gadget entries in `wiki/MediaWiki/Gadgets-definition.txt`: `spine` is opt-in with `rights=delete` (administrators only) and `dependencies=mediawiki.api,mediawiki.util`, and `spine-runtime-38` is `hidden`. Follow contracts/gadget-definition.md. Install the entries on the dev wiki
- [X] T008 [P] Write the pure helpers in `wiki/MediaWiki/Gadget-spine.js` as one top-level object `spineHelpers`, exported to `module.exports` when it exists (for Node):
  - `filesFor(el)`: returns an error instead of names when the skeleton or atlas does not start with `Crk_` (FR-002); otherwise builds the skeleton and atlas names from data-model.md `Spine set.file ID`, `Spine set.skeleton` and `Spine set.atlas`;
  - `atlasPages(text)`: returns the atlas page names;
  - `textureCandidates(page)`: returns `Crk_<page>`, then `<page>` (data-model.md `Spine set.textures`);
  - `characterFrom(wikitext, fallback)`: reads `character=` (data-model.md `Player.character`);
  - `parseList(str)`: splits `animations=`.
- [X] T009 Write `tests/spine.check.js` (run with `node tests/spine.check.js`, prints `ok`). It asserts each T008 helper against:
  - the real atlas header shape from research.md R11 (one page, `cookie0679.png`);
  - the overrides `skeleton=`/`atlas=`, including a rejected `skeleton=Crob_x.skel` (FR-002);
  - a missing `character=`;
  - `"idle, walk ,skill1"` → `["idle","walk","skill1"]`.

**Checkpoint**: The runtime loads on the dev wiki (`mw.loader.using('ext.gadget.spine-runtime-38')` gives `window.spine.SpinePlayer`), and `node tests/spine.check.js` prints `ok`

---

## Phase 3: User Story 1 — Tester watches a Kingdom character animate (P1) 🎯 MVP

**Goal**: A placeholder on a dev-wiki page becomes a playing, controllable, accessible player

**Independent Test**: quickstart.md §2 on the dev wiki, with a hand-written placeholder `<div>` taken from contracts/template-spine.md (no template needed)

- [X] T010 [US1] In `wiki/MediaWiki/Gadget-spine.js`, find every `.spine-player-placeholder`, watch each with one `IntersectionObserver`, and on the first one in view load `ext.gadget.spine-runtime-38` (research.md R7). In mobile view (`mw.config.get('wgMFMode')` is set), skip the observer and instead put a `<button>` labelled "Load animation" in each placeholder; pressing it loads the runtime if needed and starts only that player, playing even under reduced motion (FR-019)
- [X] T011 [US1] In `wiki/MediaWiki/Gadget-spine.js`, implement lookup 1 from contracts/gadget-definition.md: one `mw.Api` query for the skeleton and atlas URLs plus the skeleton page's content. Before the query, if `filesFor` returned the `Crk_` error, show it in the error box and stop. Set the accessible name from data-model.md `Player.character`. If a file is missing, show the error box naming it (FR-011)
- [X] T012 [US1] In `wiki/MediaWiki/Gadget-spine.js`, fetch the atlas text, run lookup 2 for `textureCandidates` and build `rawDataURIs` keyed `<atlas dir URL>/<page>` (contracts/gadget-definition.md, Texture mapping). If a texture is missing, show the error box listing both names tried
- [X] T013 [US1] In `wiki/MediaWiki/Gadget-spine.js`, construct `spine.SpinePlayer` with exactly the config in contracts/gadget-definition.md:
  - `skelUrl` or `jsonUrl` by file extension;
  - `showControls: false`, `alpha: true`, `backgroundColor: "#00000000"`, `premultipliedAlpha: false`;
  - `animation`, `animations` and `skin` only when set (data-model.md `Player.animation`, `Player.animations`, `Player.skin`).

  The `error` callback shows the message in the error box.
- [X] T014 [US1] In `wiki/MediaWiki/Gadget-spine.js`, in the `success` callback: when no `animation` was given and `skeleton.data.findAnimation('idle')` exists, call `setAnimation('idle', true)` (data-model.md `Player.animation`, spec clarification)
- [X] T015 [US1] In `wiki/MediaWiki/Gadget-spine.js` and `wiki/MediaWiki/Gadget-spine.css`, build the accessible control bar from research.md R8:
  - a play/pause `<button>` with a text label;
  - an animation `<select>` listing `animations` or all clips, in that order;
  - a skin `<select>` listing all skins, which switches with `skeleton.setSkinByName` + `setSlotsToSetupPose`;
  - a speed `<select>` with 0.25×, 0.5×, 1× (default) and 2×, which sets `player.speed` and keeps it across clip and skin changes (data-model.md `Player.speed`; FR-007).

  The placeholder gets `role="region"` and an `aria-label` of "<character> – <animation>", updated whenever the clip changes. The canvas gets `aria-hidden="true"`.
- [X] T016 [US1] In `wiki/MediaWiki/Gadget-spine.js`:
  - pause a player when it leaves the view or when `document.hidden` is true, and resume it only if the system paused it, never after a pause by the user;
  - under `prefers-reduced-motion: reduce`, start every player paused on frame 0 with the play button showing, except a player started by its "Load animation" button in mobile view, which plays (data-model.md States; FR-008, FR-009, FR-019).
- [X] T017 [US1] In `wiki/MediaWiki/Gadget-spine.css`: give the error box (`.spine-player-error`) a visible style that does not break the layout around it, give the control bar a visible focus outline, and hide `.spine-notice` once a player starts
- [X] T018 [US1] Run quickstart.md §2 and §2b (mobile view; the dev wiki needs MobileFrontend + Timeless) on the dev wiki against the three `cookie0679` sets, and record the results (including the premultiplied-alpha fringe check on a dark skin) in `specs/001-spine-gadget-mvp/checklists/acceptance-dev.md`

**Checkpoint**: US1 passes on the dev wiki

---

## Phase 4: User Story 2 — Editor adds `{{Spine}}` without a version (P1)

**Goal**: `{{Spine|cookie0679}}` outputs the placeholder exactly as the frozen contract says

**Independent Test**: Every example in contracts/template-spine.md renders the expected `<div>` on the dev wiki. With the gadget off, readers see the notice and no `spine-runtime-38` request

- [X] T019 [P] [US2] Write `wiki/Template/Spine.wikitext` per contracts/template-spine.md:
  - parameter `1` builds `Crk_{{{1}}}.skel` and `Crk_{{{1}}}.atlas`;
  - `skeleton=`/`atlas=` override each one;
  - `animation`, `animations` and `skin` pass through as `data-` attributes;
  - the `.spine-notice` text is included;
  - the placeholder has `style="width:400px;max-width:100%;aspect-ratio:1/1"` (FR-016);
  - if `Media:` + the skeleton or atlas name does not exist, the template adds `Category:Pages with broken Spine players` (FR-018);
  - with neither `1` nor both overrides, the template outputs the error `<strong>` (data-model.md `Spine set.file ID`, `Spine set.skeleton`, `Spine set.atlas`; FR-003, FR-004).
- [X] T020 [P] [US2] Write `wiki/Template/Spine/doc.wikitext` covering the parameters, the defaults (`idle`, else the first clip; all clips; `default` skin; transparent background), the file-ID naming (`cookie0679`, `cookie0679_portrait`, `cookie0679_acquire_05`), the examples from the contract, and the fact that an unknown clip or skin shows an error box
- [X] T021 [US2] Install both pages on the dev wiki, replace the hand-written placeholders on the test page with `{{Spine|…}}` calls, and rerun quickstart.md §2 and §3, adding the results to `specs/001-spine-gadget-mvp/checklists/acceptance-dev.md`

**Checkpoint**: US1 and US2 pass together on the dev wiki

---

## Phase 5: User Story 3 — Bot uploads the first batch (P2)

**Goal**: A dry-run-first bot that uploads sets under the convention and skips duplicates

**Independent Test**: quickstart.md §4 against the dev wiki: dry run, apply, then apply again uploads 0 files

- [X] T022 [P] [US3] Write `wiki/Template/Spine_file.wikitext`, which shows the game, the character and the source, and puts the page in `Category:Spine files`
- [X] T023 [US3] Write `bot/upload_crk.py` (pywikibot) per contracts/bot-upload.md:
  - take `--character` (required) for the `character=` value; there is no approved list;
  - name targets `Crk_` + the file name (data-model.md `Uploaded file.name`);
  - compare SHA-1 with `imageinfo` (data-model.md `Uploaded file.sha1`);
  - write the page text with `character=` from `--character` (data-model.md `Uploaded file.description`, `Uploaded file.character`);
  - a `--self-check` flag that asserts the naming and SHA-1 skip logic on in-memory examples and prints `ok` (constitution Principle V);
  - dry run by default, `--apply` to write, and a summary table at the end.
- [X] T024 [US3] Check `litmus_commands` for a file-upload job with dry-run approval (research.md R5). If one exists, note in `bot/README.md` how to run the same batch through Litmus instead
- [X] T025 [US3] Run quickstart.md §4 against the dev wiki: delete the hand-uploaded `cookie0679` files first, then run the dry run, apply, and apply again

**Checkpoint**: The bot is proven on the dev wiki

---

## Phase 6: User Story 4 — Licence holder publishes the runtime (P2)

**Goal**: The licence and notice pages are ready to go on Cookie Run Wiki as they are

**Independent Test**: quickstart.md §5 on the dev wiki

- [X] T026 [P] [US4] Write `wiki/MediaWiki/Spine-runtimes-license-3.8.wikitext`, holding the exact licence text from `Player.ts` at `8b4844b`, for `MediaWiki:Spine-runtimes-license-3.8-8b4844b`
- [X] T027 [P] [US4] Write `wiki/MediaWiki/Gadget-spine` (the gadget description shown in Preferences) and `wiki/MediaWiki/Gadget-spine-runtime-38` (a short description). Both link the notice page and say the player needs WebGL
- [ ] T028 [US4] Check quickstart.md §5 on the dev wiki: the runtime page is created by the licence holder, it opens with the disclaimer and the header, and the notice is linked from the gadget description

---

## Phase 6b: User Story 5 — Local files + Codex controls (P2)

**Goal**: Testers play Spine files from their computer in any player or an empty `{{Spine}}`; all controls use Codex CSS

**Independent Test**: spec.md US5 scenarios on the dev wiki (or a local MediaWiki 1.45)

- [X] T039 [US5] Add `codex-styles` to the `spine` gadget's dependencies in `wiki/MediaWiki/Gadgets-definition.txt` (contracts/gadget-definition.md). In `wiki/MediaWiki/Gadget-spine.js`/`.css`, switch the controls to Codex CSS-only markup: buttons `cdx-button`, pickers `cdx-select`, error boxes `cdx-message cdx-message--block cdx-message--error` with the message text in `cdx-message__content`; keep the existing classes the code relies on and drop CSS that Codex replaces (FR-022)
- [X] T040 [US5] In `wiki/Template/Spine.wikitext`: with no parameters at all, output the placeholder with empty `data-skeleton`/`data-atlas` and no `#ifexist`; keep the error box only for one override without a file ID (contracts/template-spine.md, FR-004). Update `wiki/Template/Spine/doc.wikitext` with the empty form and what it is for
- [X] T041 [US5] In `wiki/MediaWiki/Gadget-spine.js`: add an "Open files from computer" `cdx-button` to every player's control bar and, for a placeholder with empty `data-skeleton`, show only this button (no runtime load until files are picked, also in mobile view). It opens a hidden `<input type="file" multiple accept=".skel,.json,.atlas,.png,.webp,.jpg">`; build a `rawDataURIs` map of file name → `URL.createObjectURL` (skeleton by extension, atlas by extension, textures by the names the atlas lists), revoke the old URLs, and rebuild only that player with the local set. Skip the `Crk_` check and the file-page `character=` lookup for local sets (use the skeleton file name). If anything is missing, show the FR-021 error naming it and keep the previous state. Nothing is sent to the wiki (FR-020, FR-021)
- [X] T042 [P] [US5] Extend `tests/spine.check.js` with the pure helper(s) from T041 (picking skeleton/atlas from a file list, listing texture names from atlas text, reporting what is missing)
- [X] T044 [US4] In `wiki/MediaWiki/Gadget-spine.js`/`.css`: after the runtime first loads, `console.info( spine.LICENSE_NOTICE )` once per page; add to each player (including the empty one, once its runtime is loaded, and local-file players) a very small "Spine Runtimes License" link that opens one shared native `<dialog>` with Codex `cdx-dialog` markup (title, close `cdx-button`, the text in a scrollable `<pre>`), Esc closes it, focus returns to the link. If `spine.LICENSE_NOTICE` is missing, link to `MediaWiki:Spine-runtimes-license-3.8-8b4844b` instead (FR-023). Check on the local wiki
- [X] T043 [US5] Run spec.md US5 scenarios 1–4 on the dev wiki (or local MediaWiki 1.45) with the three `cookie0679` sets, checking in the network panel that no Spine file is requested from the wiki (SC-008), and record the results in `checklists/acceptance-dev.md`

---

## Phase 7: Cookie Run Wiki rollout (⛔ blocked on host whitelist, T002)

**Purpose**: Repeat on the live wiki what was proven on the dev wiki

- [ ] T029 After the host confirms, upload `Crk_cookie0679.skel` by hand on Cookie Run Wiki. If it is refused, switch to `.json` per research.md R4 and update `wiki/Template/Spine.wikitext` once
- [ ] T030 Check CORS for the uploaded `.skel` and `.atlas` on `cdn.wikimg.net` (research.md R3), using the curl command there (`curl.exe` on Windows)
- [ ] T031 [US4] The licence holder creates `MediaWiki:Gadget-spine-runtime-38.js`/`.css`, `MediaWiki:Gadget-spine-runtime-38` and `MediaWiki:Spine-runtimes-license-3.8-8b4844b` on Cookie Run Wiki from T005–T027
- [ ] T032 First check `Special:ListGroupRights` on Cookie Run Wiki: if any group below sysop has `delete`, switch the gadget's `rights=` to another sysop-only right such as `block` and update contracts/gadget-definition.md and research.md R6 (FR-001). Then install `wiki/MediaWiki/Gadget-spine.js`, `.css`, `Gadget-spine` and the gadget definitions on Cookie Run Wiki (needs interface admin)
- [ ] T033 [P] [US2] Install `Template:Spine`, `Template:Spine/doc` and `Template:Spine file` on Cookie Run Wiki
- [ ] T034 [US3] Run `bot/upload_crk.py` on Cookie Run Wiki: dry run, review, `--apply`, then apply once more to confirm 0 uploads (SC-007)
- [ ] T035 Run quickstart.md §2–§5 on Cookie Run Wiki and record the results in `specs/001-spine-gadget-mvp/checklists/acceptance-live.md` (SC-001, SC-002, SC-005)

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T036 [P] Record the pinned commit, CORS status and host decision in research.md, and close the open items in plan.md's Technical Context
- [ ] T037 [P] Add the Spine viewer to the wiki's help page for editors, linking `Template:Spine/doc`, and post the opt-in instructions for testers
- [ ] T038 Re-run quickstart.md on Cookie Run Wiki after the MediaWiki 1.47 LTS upgrade (research.md R1)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)**: No dependencies. T002 (host ticket) starts immediately and runs in the background until Phase 7
- **Foundational (2)**: Depends on T003/T004. T006 needs the licence holder. Blocks US1
- **US1 (3)**: Depends on Phase 2
- **US2 (4)**: T019/T020 can be written in parallel with US1; T021 needs US1 done
- **US3 (5)**: Independent of US1/US2 (needs only the dev wiki); T025 checks playback, so it needs US1
- **US4 (6)**: T026/T027 can start anytime; T028 needs T006
- **Rollout (7)**: Needs T002 resolved plus Phases 3–6
- **Polish (8)**: After Phase 7

### Within Each User Story

- Helpers (T008) and their check (T009) come before the player code
- T011 → T012 → T013 → T014; T015–T017 after T013

### Parallel Opportunities

- T002 and T003 (host ticket vs. dev wiki)
- T007 and T008 (gadget definition vs. helpers)
- T019, T020, T022, T026 and T027 (separate wikitext files) while US1 is in progress
- T023 (bot) alongside US1

---

## Parallel Example: while US1 is being built

```text
Task: "T019 [US2] Template:Spine in wiki/Template/Spine.wikitext"
Task: "T022 [US3] Template:Spine file in wiki/Template/Spine_file.wikitext"
Task: "T023 [US3] bot/upload_crk.py"
Task: "T026 [US4] licence notice in wiki/MediaWiki/Spine-runtimes-license-3.8.wikitext"
```

---

## Implementation Strategy

### MVP First

1. Phases 1–2: the dev wiki and the runtime
2. Phase 3 (US1): stop and check that `cookie0679` plays, with the right alpha, controls and pausing
3. Phase 4 (US2): the template replaces the hand-written placeholders
4. Phases 5–6 in parallel; then Phase 7 when the host answers

### Incremental Delivery

- Each phase ends at a checkpoint on the dev wiki
- Only Phase 7 touches Cookie Run Wiki, and it reuses files that are already proven

---

## Notes

- Never commit game assets or the Spine runtime source to this repo
- Only the licence holder edits `MediaWiki:Gadget-spine-runtime-38.*`, on any wiki
- `{{Spine}}` parameters are frozen (contracts/template-spine.md); any change needs a spec update first
