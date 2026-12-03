# Acceptance results: dev wiki (local equivalent)

**Run on a throwaway local MediaWiki 1.45.8 (SQLite, `php -S`, headless Chromium via Playwright, software WebGL) on 2026-12-02. This is not the host's dev wiki and not Cookie Run Wiki.** Extensions/skins: Gadgets, ParserFunctions (for `#ifexist`), MobileFrontend (REL1_45), Vector, Timeless (`$wgDefaultMobileSkin = 'timeless'`). Runtime: spine-runtimes `3.8` @ `8b4844b`, built privately per `runtime/README.md`, not committed. Sets: the three `cookie0679` sets (`cookie0679`, `cookie0679_portrait`, `cookie0679_acquire_05`). Admin = sysop + interface-admin with `gadget-spine=1`; `Tester`/`Tester2` = plain users.

Not verified here: the licence holder creating the runtime page (created by a local `Admin`), real host upload rules, CDN CORS (R3), real phones/GPU. Screenshots (scale 1) are in the run's scratchpad: `/tmp/claude-0/-home-user-mediawiki-extension-spineviewer/739c7890-c673-476d-b29c-4df4a0814b46/scratchpad/localwiki/shots/`.

## Bugs found and fixed during this run

| # | File | Problem | Fix |
| --- | --- | --- | --- |
| 1 | `wiki/MediaWiki/Gadgets-definition.txt` | `spine-runtime-38` listed only `.js`, so `MediaWiki:Gadget-spine-runtime-38.css` (README step 4) was never loaded; the runtime's DOM was unstyled (stray grey buttons, no sizing). | Added `\|spine-runtime-38.css`. **`contracts/gadget-definition.md` still shows the old line and needs the same change** (not edited, per the rules). |
| 2 | `wiki/MediaWiki/Gadget-spine.css` | With `showControls: false` the runtime still builds its own control bar (six 32×32 buttons, opacity 0). They stayed in the tab order ahead of our controls, so keyboard users hit six unlabeled buttons (FR-010). | Added `.spine-player-placeholder .spine-player-controls { display: none; }`. Tab order is now Play/Pause, Animation, Skin, Speed, Open files. |
| 3 | `bot/upload_crk.py` | `pywikibot.Site()` is anonymous; `site.upload` died with `User "None" does not have required user right "upload"`. | `site.login()` after `Site()`. |
| 4 | `bot/upload_crk.py` | New names with `ignore_warnings=False` abort on upload warnings (`was-deleted` seen when T025 re-uploads deleted files; `exists-normalized` appeared on hand uploads of `.skel`/`.atlas` next to the `.png`). | `ignore_warnings=True`. The sha1 skip is what protects against duplicates. |

## Setup (T003, T004, T007, T018 prerequisites)

| Check | Result | Evidence |
| --- | --- | --- |
| MediaWiki 1.45.8 + Gadgets, MobileFrontend, Vector, Timeless, `$wgFileExtensions` + `skel`/`atlas`/`json` | Pass | Installed with `maintenance/run.php install --dbtype sqlite`. Differences from the README "Dev wiki" section: add **ParserFunctions** (the template uses `#ifexist`; Gadgets, Vector, Timeless and ParserFunctions are bundled in the tarball, MobileFrontend is not, take it from REL1_45), set **`$wgDefaultMobileSkin = 'timeless'`** (the variable is `DefaultMobileSkin`, default `minerva`), and raise the PHP upload limit (the 2 MB default refused the 3 MB texture). |
| `.skel` accepted | Pass | Uploaded (`unknown/unknown`) with `skel` in `$wgFileExtensions` only. |
| `.atlas` accepted | **Fail until configured** | Verbatim API error: `verification-error`: `File extension ".atlas" does not match the detected MIME type of the file (text/plain).` (details `filetype-mime-mismatch`, `atlas`, `text/plain`). Fixed locally with a `MimeMagicInit` hook: `$mime->addExtraTypes( 'text/plain atlas' );`. **Record in research R4: the host needs the same MIME mapping for `.atlas`, not only the whitelist; `.skel` needed nothing.** (There is no `--prefix` option in 1.45's `importImages`, so the hand upload used `action=upload`.) |
| Gadgets definition parsed | Pass | `list=gadgets`: `spine` (rights `delete`, deps `mediawiki.api, mediawiki.util, codex-styles`, `.js` + `.css`), `spine-runtime-38` (`hidden`, `.js` + `.css` after fix 1). |
| Pages imported | Pass | Gadgets-definition, Gadget-spine.js/.css, Gadget-spine, Gadget-spine-runtime-38 (+ `.js`/`.css` from the build), Spine-runtimes-license-3.8-8b4844b, Template:Spine, Template:Spine/doc, Template:Spine file. Added a stub `Template:Tl` (the gadget description uses `{{tl|Spine}}`). |

## Runtime build (T006 stays open)

Built per README. `mw.loader.using('ext.gadget.spine-runtime-38')` gives `window.spine.SpinePlayer` (`getState` = `ready`). The runtime page starts with the content-licence disclaimer, then the Spine Runtimes License header, `var SPINE_LICENSE_NOTICE = "…";`, the unchanged `build/spine-player.js`, and ends with `window.spine = spine;`. The page's creator is the local `Admin`, so the licence-holder requirement cannot be checked here.

## 1. Pure helpers

`node tests/spine.check.js` printed `ok`.

## 2. Player (US1), desktop Vector, admin with gadget

| Row | Result | Evidence |
| --- | --- | --- |
| Player 1 plays `idle` (not `axe`) within 3 s | Pass | First canvas + animation 1.7–2.1 s after navigation; current clip `idle`; canvas frames differ 400 ms apart (SC-003 held on localhost). |
| Play/pause, clip, skin, speed, no reload | Pass | Pause froze 4 identical frames and the label became "Play"; resume animates. 55 clips offered; changed to `walk`, skin to `cookie0679`. |
| 0.5× plays at half speed and stays across clip change | Pass | Track time advanced 0.50 s per second at 0.5× (before and after changing clip), 1.02 at 1×; 2× and 0.25× set. |
| Player 2: only `idle, walk, skill1`; `tr03` skin | Pass | Picker options `["idle","walk","skill1"]`; skin `cookie0679tr03`; `shots/desktop-p2-tr03.png`. |
| Players 3 and 4 (portrait, acquire) play `idle` | Pass | Both `idle`, running (also after the bot re-upload). |
| Scroll away / hidden tab pauses, resumes; hand pause kept | Pass | Player 1 `paused` after scrolling it out; faked `document.hidden` paused then resumed; a hand-paused player stayed paused after scroll away and back. |
| Reduced motion | Pass | Players 1 and 2 paused at track time 0 with "Play", identical frames 500 ms apart; Play starts it (`shots/desktop-reduced-motion.png`). |
| Keyboard + accessible name | Pass (after fix 2) | Tab order Play/Pause → Animation → Skin → Speed → Open files; Space toggles. Name "Bouchéael Cookie – idle" (`role=region`); with `character=` removed from the file page it was "cookie0679 – idle"; for `cookie0679_portrait` (no `character=`) "cookie0679_portrait – idle". Screen-reader speech not tested. |
| Missing file box | Pass | Box text `File not found: Crk_missing.skel, Crk_missing.atlas` (`role=alert`, `cdx-message--error`); page in `Category:Pages with broken Spine players`, read through the API logged out. |
| `skin=nope` | Pass | `Error: skin 'nope' does not exist in skeleton.` |
| `animation=nope` | Pass | `Error: animation 'nope' does not exist in skeleton.` |
| `{{Spine\|skeleton=Crob_x.skel\|atlas=Crob_x.atlas}}` | Pass | `Spine files must be named Crk_…: Crob_x.skel, Crob_x.atlas`; zero requests matching `Crob`. |
| `{{Spine\|skeleton=Crk_x.skel}}` | Pass | Template error `{{Spine}}: give a file ID or both skeleton= and atlas=`; no placeholder. |
| DevTools console | Pass | No errors or warnings from the gadget on any page; only Chromium "GPU stall … ReadPixels" driver notes (software GL) and, in mobile view, core's `moment` deprecation. |
| 10 players | Pass | Scroll stops at five positions: running players never exceeded players in view (2/2, 4/4, 3/3, 2/2, 2/2; 10 total) (SC-004). |
| Premultiplied-alpha fringe on dark skin | Pass | Page background set to `#111`: no dark fringe around the white wings (`shots/desktop-p1-darkbg-fringe.png`). |

Layout observation (not a failure): each `cdx-select` takes its own row, so the control bar is tall (five rows) and eats into the 400×400 box. Consider `display: inline-flex; width: auto` for `.spine-controls .cdx-select`.

## 2b. Mobile view (MobileFrontend + Timeless, 375×812, touch UA)

| Row | Result | Evidence |
| --- | --- | --- |
| Mobile view active | Pass | `wgMFMode=stable`, skin `timeless` (with `useformat=mobile`). |
| "Load animation" on every player; nothing downloaded before a tap (FR-019) | Pass | 5 players, one button each; the only matching request was the gadget wrapper module; no `spine-runtime-38`, `.skel`, `.atlas` or texture request. |
| Tap loads only that player | Pass | `spine-started` = `[true,false,false,false,false]`; after tapping player 2, `[true,true,false,false,false]`. |
| Rows 1–4 of §2 | Pass | `idle` plays, frames differ, pause, clip/skin/speed pickers, scrolled away → paused, player 2 list `idle,walk,skill1` and `tr03`. |
| Narrow screen | Pass | Box 361×361 in a 375 px viewport, `scrollWidth` 375 (no horizontal scroll). |
| Reduced motion + Load animation | Pass | Plays after the tap (FR-019). |

## 3. Non-testers (US2)

| Row | Result | Evidence |
| --- | --- | --- |
| Logged out, desktop and mobile | Pass | Notice visible; no `spine-runtime-38` or `ext.gadget.spine` request (SC-005). `shots/loggedout-notice.png`. |
| Logged-in non-admin | Pass | Notice, no gadget or runtime request even after forcing `gadget-spine=1` through the options API (accepted by the API, ignored by Gadgets since the user lacks `delete`). A clean second plain user's Preferences has no gadget inputs (FR-001); the admin's Preferences lists it. |

Template output also checked: `{{Spine\|cookie0679}}` renders the contract's `<div>` with the 400px/`aspect-ratio` style; `Template:Spine/doc` renders.

## 4. Bot (US3, T025)

Venv with pywikibot 11.10.0, a family file for `localhost:8080`, a bot password (grants: basic, highvolume, editpage, createeditmovepage, uploadfile, uploadeditmovefile). The three hand-uploaded sets were deleted first (`deleteBatch`).

| Step | Result | Evidence |
| --- | --- | --- |
| `--self-check` | Pass | `ok` |
| Dry run | Pass | 9 × `uploaded`, nothing written |
| `--apply` | Pass after fixes 3 and 4 | 9 files uploaded; page text `{{Spine file\|game=Cookie Run: Kingdom\|character=Bouchéael Cookie\|source=datamine}}`; all 9 files in `Category:Spine files`. |
| `--apply` again | Pass | 9 × `skipped`, 0 uploads (SC-007). |
| Uploaded sets play (SC-002) | Pass | §2 rerun against the bot-uploaded files: players 1–4 play with no errors. |

## 5. Licence (US4)

| Row | Result | Evidence |
| --- | --- | --- |
| Opens with disclaimer + Spine header | Pass | First line is the content-licence disclaimer, then the Spine Runtimes License header, then `var SPINE_LICENSE_NOTICE`. |
| Gadget description links the notice page | Pass | Admin's Preferences contains the link to `MediaWiki:Spine-runtimes-license-3.8-8b4844b` and "needs WebGL". |
| Runtime page created by the licence holder | **Not verifiable** | Creator here is the local `Admin`. |

## US5 (spec scenarios 1–4, T043)

| Scenario | Result | Evidence |
| --- | --- | --- |
| 1. Empty `{{Spine}}` | Pass | 400×400, only "Open files from computer", no error box, runtime module still `registered` (not loaded); also in mobile view (no "Load animation"). `shots/desktop-empty-spine.png`. |
| 2. Pick skeleton + atlas + texture | Pass | All three sets play (`idle`, frames differ); names "cookie0679 – idle", "cookie0679_portrait – idle", "cookie0679_acquire_05 – idle"; clip, speed and pause work. |
| SC-008 | Pass | During the three local plays, the only wiki request was the one-time runtime module; zero `.skel`, `.atlas`, `.png`, `Crk_` or `api.php` requests. |
| Missing parts (FR-021) | Pass | Skeleton only: `Cannot open these files, missing: atlas (.atlas)`; no texture: `… missing: texture cookie0679.png`; texture only: `… missing: skeleton (.skel or .json), atlas (.atlas)`. The previous player kept its state (paused, 0.5×). |
| 3. Uploaded player → local files | Pass | Player 2 of `User:Admin/Spine local` switched to the portrait set (label "cookie0679_portrait – idle"), no Spine file requests; the empty player 1 unchanged; reload restored "Bouchéael Cookie – idle". |
| 4. Logged-out empty `{{Spine}}` | Pass | Same text notice, no runtime request. |

## Spec questions

- The notice (`.spine-notice`) stays visible next to the "Load animation" button, and on desktop until the player starts, for administrators who have the gadget. FR-017 and T017 only say it is hidden "once a player starts"; confirm this is intended.
- `contracts/gadget-definition.md` needs the `|spine-runtime-38.css` change (fix 1) and R4 needs the `.atlas` MIME note.

## FR-023 licence notice (T044)

Local MediaWiki 1.45, runtime page last line `window.spine = spine; spine.LICENSE_NOTICE = SPINE_LICENSE_NOTICE;`. Desktop and mobile (390 px), page with 10 players:

- [X] Console prints the full licence (1469 chars) exactly once per page.
- [X] "Spine Runtimes License" link on every player with a loaded runtime (~9.8px vs 16px body); empty `{{Spine}}` has none until local files are opened, then gets one.
- [X] Click or Enter opens one shared `<dialog class="cdx-dialog">` with the full text in a scrollable `<pre>`; Esc and the close button close it; focus returns to the link.
- [X] With `LICENSE_NOTICE` stubbed out, the link goes to `MediaWiki:Spine-runtimes-license-3.8-8b4844b`.
