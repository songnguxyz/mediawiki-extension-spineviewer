# Research: Spine viewer extension

Builds on `specs/001-spine-gadget-mvp/research.md` (R1–R12). Items here are new or changed for the extension. **Verify** marks a check that needs the dev wiki or real 4.x files.

## E1. MediaWiki target — Resolved

- **Decision**: Target MediaWiki 1.45 (live wiki today), with `requires: >= 1.45` in `extension.json`; must also work on 1.47 stable (CI matrix, E16; 001 R1).
- **Rationale**: Every API used below (tag hook, `UploadVerifyUpload`, `MimeMagicInit`, media handlers, upload stash and chunked API upload, `EditFilterMergedContent`, tracking categories, `RL\WikiModule`) exists in 1.45 and is stable in 1.47.
- **Language**: PHP 8.1+ (1.45 minimum); JavaScript ES2017 in modules, no build step.
- **Conventions** (constitution VI): PSR-4 classes in `src/` under `MediaWiki\Extension\SpineViewer`, services wired in `src/ServiceWiring.php`, hook handlers as `HookHandlers` with injected services, a `SpineViewer` log channel, messages prefixed `spineviewer-`, config keys prefixed `SpineViewer`, module names `ext.spineViewer.*` (E15).

## E2. Runtime pages as ResourceLoader modules — Resolved

- **Decision**: One `RL\WikiModule` per branch, declared in `extension.json`:
  `ext.spineViewer.runtime.38` → `MediaWiki:Spine-runtime-3.8.js`, `ext.spineViewer.runtime.41` → `MediaWiki:Spine-runtime-4.1.js`, `ext.spineViewer.runtime.42` → `MediaWiki:Spine-runtime-4.2.js`. The license holder creates those pages (clarification Q1, FR-009, FR-033).
- **Rationale**: Same model as the 001 runtime gadget, which already proved on 1.45 that ResourceLoader wraps a wiki script page in a function, so the build's top-level `var spine` stays local to the module (001 `runtime/README.md`). Upgrading a branch is a page edit; no extension release and no host ticket.
- **Isolation**: All three builds start with `var spine = …` (3.8: namespace IIFE; 4.1.55 and 4.2.120: `var spine = (() => {…})()`, checked in the npm `dist/iife/spine-player.js`). Inside the module wrapper each `spine` is a separate local, so three branches never overwrite one another. The source spec's build-time wrapping is therefore not needed. The iframe fallback stays documented but unbuilt.
- **Registry**: Each runtime page ends with
  `mw.spine.runtimes[ '<branch>' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '<pin>' };`
  (contract: `contracts/runtime-page.md`). The wrapper reaches runtimes only through this registry (constitution I).
- **Who may save**: `.js` pages in the MediaWiki namespace need `editsitejs` (interface-admin), and constitution I lets only the license holder save runtime pages. → The license holder needs interface-admin on the dev and the live wiki; nobody pastes on their behalf.
- **Syntax** (verified 2026-12-02 on a local 1.45 wiki): the 4.x builds use ES2022 class fields. Saving them as JS pages works, but ResourceLoader validates wiki JS (`$wgResourceLoaderValidateJS`, Peast ES2017 on 1.45, ES2019 on 1.47) and served `Parse error` instead. `RuntimeModule` therefore skips that validation for the runtime pages only, and each runtime module has its own load group so a broken page cannot break modules batched with it. The pages are interface-admin only, like site JS. No host setting needed.
- **CSS**: No runtime CSS is loaded. The wrapper draws its own controls (`showControls: false`, 001 R8), so `spine-player.css` of each branch (same class names, different rules) is never mixed on one page.

## E3. Pinned releases for 4.1 and 4.2 — Proposed, Verify

| Branch | Pin | Source | License text in that release |
| --- | --- | --- | --- |
| 3.8 | git `3.8` @ `8b4844b` (001 R2) | `spine-ts/build/spine-player.js` | "Last updated January 1, 2020" |
| 4.1 | npm `@esotericsoftware/spine-player@4.1.55` (`v4.1-latest`) | `dist/iife/spine-player.js` | "Last updated May 1, 2019" (package `LICENSE`) |
| 4.2 | npm `@esotericsoftware/spine-player@4.2.120` (`v4.2-latest`) | `dist/iife/spine-player.js` | "Last updated April 5, 2025" (package `LICENSE`) |

- **Rationale**: The npm IIFE build is a single file with no build step; the latest patch of a branch reads every export of that branch (`4.1.24` and `4.2.43` data).
- **Verified (T046, 2026-12-02)**: real exports read with `SpineFile`: Crk `cookie0679` (base, portrait, acquire 05) → `3.8.99`; Crwc `ani_g_cookie0042`, `ani_o_cookie0035` → `4.1.24`; Crob `raidboss0204`, `my_cookie` → `4.2.43`. All one-page atlases with no `pma` field; every texture has pixels with RGB > A (6–27 % of visible pixels), so all use straight alpha: `premultipliedAlpha` stays `false` for every prefix. One Crob atlas indents its page header lines with a tab; `SpineFile::atlasPages` now reads that layout (test added). One Crob set's atlas has a different base name than its skeleton (`my_cookie.skel` + `my_cookiex2.atlas`); uploads rename both, so it does not matter.
- **License texts differ per release** (FR-032): notice pages are `MediaWiki:Spine-runtimes-license-3.8-8b4844b`, `…-4.1.55`, `…-4.2.120`, each holding its own `LICENSE`. The npm builds carry no header comment, so the license holder pastes the package `LICENSE` text as the header and as `SPINE_LICENSE_NOTICE` (same as 001 R2).
- **Verify before pinning** (spec assumption): read the version string from one real `Crwc_` and one `Crob_` skeleton (E5 parser) and play them in the pinned build on the dev wiki.

## E4. One adapter for all three players — Resolved

Checked against the pinned sources (constitution III): 3.8 `Player.ts` @ `8b4844b` (001 R2/R8), and `dist/Player.d.ts` + `validateConfig` of 4.1.55 and 4.2.120.

| Config / member | 3.8 | 4.1.55 | 4.2.120 |
| --- | --- | --- | --- |
| `skelUrl` / `jsonUrl` | yes | `skelUrl` → `binaryUrl`, `jsonUrl` | `skelUrl` → `skeleton`, `jsonUrl` → `skeleton` |
| `atlasUrl` | yes | yes | yes (→ `atlas`) |
| `rawDataURIs`, `alpha`, `backgroundColor`, `premultipliedAlpha`, `showControls`, `animation`, `skin`, `success`, `error` | yes | yes | yes |
| `setAnimation(name, loop)`, `play()`, `pause()`, `speed`, `skeleton` | yes | yes | yes |
| `dispose()` | no (`stopRendering()`) | yes | yes |

- **Decision**: One config builder in the wrapper, using only the common names (`skelUrl`/`jsonUrl`, `atlasUrl`, …). Disposal calls `dispose()` when present, else `stopRendering()`. No per-branch adapter file; the source spec's "one adapter per branch" collapses to one, because the fields match.
- **Premultiplied alpha**: `Crk_` textures are straight alpha (001 R11); other games are unknown. Added to the prefix map as an optional `"premultipliedAlpha"` per prefix, default `false` (contract `prefix-map.md`). **Verify** with real `Crob_`/`Crwc_` textures.

## E5. Reading the Spine version from a skeleton — Resolved

- **JSON**: `skeleton.spine` (all branches).
- **Binary `.skel`**:
  - 3.8: `string hash`, then `string version`.
  - 4.x: `int32 lowHash`, `int32 highHash` (8 bytes), then `string version` (checked in 4.1.55 and 4.2.120 `SkeletonBinary`).
  - `string` = varint byte count (0 → null, 1 → empty, else n−1 UTF-8 bytes), the same in every branch.
- **Decision**: `SpineFile::version( $bytes )` tries the 4.x layout first, then 3.8, and accepts only a result matching `/^\d+\.\d+\.\d+$/`. This uses only the first ~64 bytes. One pure PHP function, covered by PHPUnit unit tests (E14).
- **Atlas parse** (FR-006): page names are the first non-blank line and each non-blank line after a blank line (001 `atlasPages`); valid when at least one page exists and every page has a `size:` line. 4.x atlases use the same page/region layout (`pma:` and `scale:` keys are added; ignored).

## E6. Upload checks and version metadata — Resolved

- **MIME**: The extension registers types itself in `MimeMagicInit` (`application/x-spine-skel skel`, `text/plain atlas`, keeps `application/json json`), so the host only adds `skel`, `atlas`, `json` to `$wgFileExtensions` (the 1.45 local test needed `text/plain atlas`, 001 R4).
- **Content check**: `UploadVerifyFile` runs `SpineFile` on every `.skel`/`.atlas`/`.json` upload. A `.json` without a `skeleton` object is left to the normal rules (FR-006).
- **Who may upload** (FR-005a): `UploadVerifyUpload` refuses `.skel`, `.atlas` and Spine `.json` unless the upload comes from `Special:UploadSpine`'s API module or from the API by a user with `spine-upload`. The plain `Special:Upload` form is refused for everyone with a message linking `Special:UploadSpine`.
- **Version metadata** (FR-007): A `MediaHandler` for `application/x-spine-skel` and Spine JSON returns `[ 'spineVersion' => '3.8.99' ]` from `getSizeAndMetadata()`; MediaWiki stores it per file revision in `img_metadata`/`oi_metadata`. `getLongDesc()` shows "Spine 3.8.99". Files uploaded before the extension get the metadata on first use (`File::upgradeRow()` path) or with `refreshImageMetadata.php`.
- **File-page player** (FR-008): `ImageOpenShowImageInlineBefore` adds a player for skeleton pages, using the atlas with the same base name.

## E7. Server-side resolution in the tag — Resolved

- **Decision**: The `<spine>` tag resolves everything at parse time and writes it into the placeholder's `data-spine` JSON: file URLs (skeleton, atlas, every texture), the branch, hidden-clip patterns, premultiplied alpha, the character name (from `{{Spine file|character=}}`, 001 R8) and the same for each `sets=` entry. The client makes **no API queries**.
- **Rationale**: The server already needs the atlas pages, the stored version and the map to set the tracking category (FR-020) and the preview warning (FR-012). Sending the result saves the client one or two round trips per player (SC-009) and keeps the map out of the client.
- **Freshness**: The tag registers every skeleton, atlas and texture with `ParserOutput::addImage()`, so uploads and deletions re-render the page through normal links updates. Map edits do not; they apply as pages re-render (parser cache expiry or purge). Accepted: the map changes rarely; a note on the map page tells admins to purge pages they care about.
- **Preview-only warning**: `ParserOptions::getIsPreview()` gates the map/header mismatch warning (FR-012).
- **Tracking**: `ParserOutput::addTrackingCategory( 'spineviewer-broken-category' )` with the message holding `Pages with broken Spine players`, the name 001's template already uses.
- **Cost**: One atlas read (≤ a few KB) and one description-page read per set; both from local file storage and the revision store, cached by the parser cache.

## E8. Choosing the branch — Resolved

- Order (FR-011): `version=` → header version when the map entry is `null`, no prefix matches, or the header disagrees → map. Prefix match on the DB key (`Crk_Pure_Vanilla_default_spine.skel` matches `Crk_`), longest wins.
- Branch from version: `major.minor` (`3.8.99` → `3.8`). Supported branches are those listed in `$wgSpineViewerRuntimeBranches` (default `[ '3.8', '4.1', '4.2' ]`) whose runtime page exists. Anything else is the "no runtime" error (FR-013, FR-033).

## E9. Prefix map page — Resolved

- `MediaWiki:Spine-libraries.json` gets the core JSON content model automatically (`.json` suffix in the MediaWiki namespace). Editing needs `editsitejson` (interface admins), as the spec asks.
- `EditFilterMergedContent` validates the structure (contract `prefix-map.md`) and refuses unknown branches (FR-015). If the page is missing or broken at parse time, the header version decides and previews warn (edge case).

## E10. Special:UploadSpine — Resolved

- **Flow**: The special page is a small JS app on top of core pieces:
  1. Files go to the upload stash with `mw.Api().chunkedUploadToStash()` (core, chunked, bounded by `$wgMaxUploadSize`; clarification on stash).
  2. `action=spineupload&step=check` (extension API module) reads the stashed files, checks the set (FR-024), and returns the planned names, overwrite list and preview URLs.
  3. The page plays the preview from the stash URLs with the normal player.
  4. `step=save` publishes each stashed file under its planned name with `UploadFromStash`, page text from the message `spineviewer-upload-pagetext` (default `{{Spine file|game=$1|character=$2|source=datamine}}` then the license tag; E15), and reports per-file results (FR-025).
- **License dropdown**: Core `Licenses` form field (the one `Special:Upload` uses, built from `MediaWiki:Licenses`), rendered by the special page's `HTMLForm`.
- **Rights**: `spine-upload` to group `dataminer` (`$wgGroupPermissions`), group added/removed by bureaucrats (`$wgAddGroups`/`$wgRemoveGroups`), all in `extension.json` so a host can override them. Overwrites also need core `reupload` (FR-025). No community discussion is held first: approved SHOULD deviation (plan Complexity Tracking).
- **Shared backend**: the special page and the API module both call one `SpineUploader` service (check, save); neither duplicates logic (best practice: same functionality in API and UI).
- **No zip**: decided 2026-12-02; the wiki will not allow the zip extension (security). Dataminers select the loose `.skel`/`.json`, `.atlas` and `.png` files together in one file picker.
- **Bot**: unchanged path (API `action=upload`), allowed by `spine-upload` on the bot account; `bot/upload_crk.py` is renamed and updated to the new names and `--license` (contract `upload.md`).

## E11. Player cap, loop, picker, sets, full screen, background — Resolved

- **Cap** (FR-018): A page-level list of running players; starting one beyond `$wgSpineViewerMaxPlaying` (default 4, exported through `mw.config`) pauses the least recently started one. Waiting players show their first frame (reduced motion path of 001).
- **Loop toggle**: `setAnimation( name, loop )`; with loop off, pause on the track's `complete` listener and keep the last frame.
- **Grouped picker** (FR-004b): native `<select>` with `<optgroup>` per prefix before the first `/`; keyboard support is native.
- **Sets** (FR-001a): the set picker swaps the stage: dispose the current player (E4), build a new one from that set's resolved data, loading its runtime branch on demand.
- **Full screen**: `element.requestFullscreen()` on the player box; hidden when `document.fullscreenEnabled` is false (iPhone Safari).
- **Background picker**: sets the canvas container's CSS background (the canvas stays transparent), so changing it needs no player rebuild; export uses the same colour.

## E12. Export (Milestone 6) — Resolved, modelled on SKeyDB

Source studied: [dansa/SKeyDB](https://github.com/dansa/SKeyDB) `b632b05`, `src/features/database/sprite/runtime/{sprite-export,animated-image-export,sprite-density}.ts` (MIT). SKeyDB drives `spine-webgl` 4.1 directly; we keep spine-player and reach the same objects through it.

- **Frames**: Pause the player. For each frame *i* of `count = max(1, round(duration × fps))`, pose the skeleton at clip time `i / fps × speed` (`animationState` track time → `apply` → `updateWorldTransform`), draw into an off-screen framebuffer (texture attachment of the export size) on the player's own GL context, `readPixels`, flip rows, un-premultiply RGB by alpha, `putImageData` on a 2D canvas, then `toBlob`. No `preserveDrawingBuffer` and no player rebuild. Background: clear the 2D canvas, fill the picked colour, draw the frame on top; transparent keeps alpha. **Verify** that the 3.8, 4.1.55 and 4.2.120 players all expose `context.gl`, `sceneRenderer`, `skeleton` and `animationState` (E4 list).
- **Size**: "Native" = framed bounds × texel density of the visible attachments (SKeyDB `sprite-density.ts`: per-triangle stretch from atlas pixels to world units, area-weighted, 20th percentile), long edge capped at 2048; reader may pick a smaller long edge.
- **Timing**: frame delay in ms = `round(end × 1000) − round(start × 1000)`, the last frame ending exactly at the clip end, so loops do not drift. Frame rate 12/24/30, default 30. Speed = player's current speed (FR-028).
- **PNG**: `toBlob('image/png')` of the current pose through the same path, so it uses the same size choice (default Native; FR-027).
- **APNG**: per-frame PNGs from `toBlob`; first frame's `IDAT` kept, later frames' `IDAT` → `fdAT` with sequence numbers, `acTL`/`fcTL`, CRC32 table; colour chunks (`sRGB`, `gAMA`, …) copied from the first frame; layouts must match.
- **Animated WebP**: `toBlob('image/webp')` per frame where supported (checked once with a 1×1 canvas); `VP8X` with the animation flag and alpha flag set when any frame has `ALPH` or alpha `VP8L`; one `ANMF` per frame with "no blend".
- **WebM**: `MediaRecorder` on `canvas.captureStream(fps)`, first supported of `video/webm;codecs=vp8`, `vp9`, `video/webm`; 5 Mbps; real-time playback with frames sampled at `fps`; start timeout 8 s; if the recorder starts only after a short clip ended, record again with the warm encoder; stop and cancel when the tab is hidden. **Verify** whether transparent WebM keeps alpha in each browser; if not, WebM uses the picked background (transparent → shown as unsupported for WebM).
- **Animated GIF**: raw pixels from `getImageData` (no `toBlob`); vendored trimmed `gifenc` 1.0.3 (mattdesl, MIT; LZW from GIFCOMPR.C, PNN quantizer from PnnQuant.js, notices kept in `gifenc.js`); one palette per frame (RGB565 PNN quantizer, 256 colours) so colours do not shift between poses; delays in 1/100 s from `frameDelayCs` (rounded cumulative times, 30 fps gives 3/4/3 and the total stays exact); NETSCAPE2.0 loop forever; with a transparent background one palette slot is reserved as the transparent index and pixels with alpha below 50 % use it (GIF has 1-bit transparency); with a solid background there is none.
- **Limits**: clip ≤ 30 s; total encoded bytes ≤ 96 MB, checked while capturing; two `toBlob` calls in flight when two frames fit in 16 MB of pixels, else one.
- **Code**: the muxers (≈220 lines TS) are ported to ES2017 in `resources/ext.spineViewer.export/` keeping SKeyDB's MIT notice in the file header and in README; logic is pure and covered by QUnit tests (byte layout of a two-frame APNG/WebP).
- **Unsupported formats** show a short reason (FR-028); progress via `<progress>` and an `AbortController` (FR-029).
- **License (b)**: export writes images/video only, never skeleton or atlas data.

## E13. GIF phase-out (Milestone 6) — Resolved in outline

- A Litmus job replaces `[[File:<gif>]]` uses with `{{Spine|…}}` from a reviewed mapping table (GIF name → name, set, clip), dry run first, then human approval (FR-030, constitution). **Verify** with `litmus_commands` that a "replace text from a list" job exists; otherwise a pywikibot `replace.py` run with the same table.
- Replaced GIFs are listed on `Project:Spine/GIFs to delete` (generated from the same table).

## E14. Tests — Resolved (replaces the plain check scripts)

- **Decision**: MediaWiki's standard test layout (constitution V, VI):
  - `tests/phpunit/unit/` (`MediaWikiUnitTestCase`): `SpineFile` version reading and atlas parsing on byte fixtures built in the test (no game assets in the repo), `PrefixMap` validation, longest match and branch choice, name building and suffix dropping.
  - `tests/phpunit/integration/` (`MediaWikiIntegrationTestCase`): upload verification hooks (fake `.skel`, wrong path refused), media handler metadata, `<spine>` resolution with uploaded test files, `action=spineupload` check/save from stash, prefix-map edit filter.
  - `tests/parser/spineViewer.txt`: `<spine>` and attribute handling, error boxes, tracking category (missing files, unknown branch).
  - `tests/qunit/`: player helpers (clip grouping, set picker data, cap queue), APNG/WebP muxers on two tiny frames, registered with `QUnitTestModule` in `extension.json`.
- **Bot**: `python3 bot/upload_spine.py --self-check` stays (outside the extension).
- **Browser tests**: not added (OPTIONAL in the best practices); the quickstart on the dev wiki covers end-to-end, including one right-to-left check (`?uselang=he`).
- **Alternatives**: the plain `node`/`php` scripts of the first plan; replaced because PHPUnit, QUnit and parser tests are SHOULD items (mandatory under VI).

## E15. Best practices for extensions — conformance (constitution VI) — Resolved

Checked against [Best practices for extensions](https://www.mediawiki.org/wiki/Best_practices_for_extensions) oldid=8551441. Exceptions: GitHub hosting, issues and pull-request review; no translatewiki.net. WMF-only items do not apply.

| Area | Decision |
| --- | --- |
| Suitable for any wiki | No Cookie Run value in code. File-name base from message `spineviewer-upload-basename` (default `$1 $2 $3 spine`: game, name, set); textures follow the atlas base name (`<base>.png`, `<base> <k>.png`), so the tag needs no pattern. The suffix dropped from character names is the prefix-map field `dropSuffix` (`" Cookie"` for `Crk_`/`Crob_`/`Crwc_`). File page text from message `spineviewer-upload-pagetext`. Tracking category from message. |
| API and UI | Upload: special page and `action=spineupload` share `SpineUploader`. Player data: the tag; also reachable through `action=parse`. |
| Services, DI, no global state | `ServiceWiring.php`: `SpineViewer.PrefixMap`, `SpineViewer.SetResolver`, `SpineViewer.Uploader`; hooks as `HookHandlers` with services; pure helpers stateless. |
| Logging (MUST) | `LoggerFactory::getInstance( 'SpineViewer' )`: refused uploads (info), broken map (warning). |
| New wikitext syntax | `<spine>` is new public syntax; needed by the spec (FR-001), frozen by constitution II. |
| Layout (MUST) | `src/`, `resources/`, `i18n/` (+ `SpineViewer.alias.php` at the root), `tests/{phpunit,parser,qunit}`, `COPYING`, `README.md`. No `sql/`, no `maintenance/` (metadata refresh uses core `refreshImageMetadata.php`). |
| Foreign resources | None shipped. Spine runtimes live on wiki pages (constitution I). The SKeyDB muxers are adapted code (MIT notice kept), not a vendored library. |
| Database | No tables; metadata through core file metadata. |
| Conventions | `mediawiki/mediawiki-codesniffer`, `mediawiki/mediawiki-phan-config`, `mediawiki/minus-x` (composer dev); `eslint-config-wikimedia`, `stylelint-config-wikimedia`, `grunt-banana-checker` (npm dev). Dev-only; nothing ships to readers. |
| Language (MUST) | All strings in `i18n/en.json` with `qqq.json`; prefix `spineviewer-` (plus core-mandated keys `right-spine-upload`, `action-spine-upload`, `group-dataminer`, `group-dataminer-member`, `grouppage-dataminer`, `spineupload` special page). Parameters escaped at output. No translatewiki (exception). |
| Security (MUST) | No shelling out. Writes only through API with `csrf` token (`needsToken`) or HTMLForm. `Html`/`Sanitizer` for output, no regex on sanitized HTML. Deleted/suppressed files are never resolved (`RepoGroup::findFile` default). Read-only mode respected (`ApiBase::isWriteMode`, special page check). |
| Don't reinvent (MUST) | `WebRequest`, hooks, parser cache kept on, no Composer libraries needed. Stable libraries preferred: the muxers are a recorded SHOULD deviation (plan Complexity Tracking). |
| Paths | Never assume `extensions/`: `extension.json` `localBasePath`/`remoteExtPath` only. |
| Docs (MUST) | `Extension:SpineViewer` (categories, what it does, no hooks provided, dependencies: none beyond core; all config settings; compatibility policy "master"; license split and Spine license needed) and `Help:Extension:SpineViewer` (readers, editors, dataminers) on mediawiki.org. Drafts kept in `docs/mediawiki.org/`. |
| Rights and groups | `spine-upload` and `dataminer` added without a prior community discussion: approved SHOULD deviation (plan Complexity Tracking). |
| Workflow | GitHub issues and PRs (exception). Co-maintainers (SHOULD, two minimum): Pisces and `EchoManiac267` (the Spine license holder), listed in `README.md` and on `Extension:SpineViewer`. |

## E16. Continuous integration — Resolved, Verify

- **Decision**: GitHub Actions on pull requests and `main`:
  1. `composer test` (parallel-lint, minus-x, phpcs) and `npm test` (eslint, stylelint, banana) in the repo alone.
  2. A job that checks out MediaWiki core, installs it on SQLite (`maintenance/install.php`), loads the extension, then runs `composer phan`, PHPUnit (`composer phpunit:entrypoint -- extensions/SpineViewer/tests/phpunit`), parser tests (`php tests/parser/parserTests.php --file=extensions/SpineViewer/tests/parser/spineViewer.txt`) and QUnit (core `npx grunt qunit --qunit-component=SpineViewer` against the built-in server). A matrix runs both `REL1_45` and `REL1_47` (stable); both must pass.
- **Rationale**: Same tools as Wikimedia CI, which the best practices name; runs where the repo lives.
- **Verify**: the exact QUnit invocation for an extension on REL1_45 (Karma + headless Chrome); fall back to `Special:JavaScriptTest` in the quickstart if the CI run is unreliable, recorded as a deviation.
