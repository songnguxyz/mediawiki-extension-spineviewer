# Implementation Plan: Spine viewer extension for Cookie Run Wiki

**Branch**: `002-spine-viewer-extension` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-spine-viewer-extension/spec.md`

## Summary

Replace the 001 gadget with a MediaWiki extension, `SpineViewer`. A `<spine>` tag (wrapped by `{{Spine|<name>|<set>}}`) resolves everything on the server at parse time: file URLs for the skeleton, atlas and the textures named in the atlas, the runtime branch from `MediaWiki:Spine-libraries.json` and the version stored with the skeleton, hidden clips, the character name, and errors. Errors also put the page in `Category:Pages with broken Spine players`. The client gets one JSON blob per player and makes no API calls. It loads only the runtime branches its players need, as ResourceLoader wiki modules built from on-wiki runtime pages that only the licence holder creates. ResourceLoader's per-module closure keeps the three `spine` globals apart, and one config builder fits all three players, because 3.8, 4.1.55 and 4.2.120 share the fields we use.

Uploads go only through `Special:UploadSpine` (and the bot through the API). Files are stashed in chunks, a zip is unpacked on the server, the set is checked and previewed, and then saved under `<game> <name> <set> spine.<ext>` (textures numbered by atlas page order). Each upload is content-checked, and the Spine version is stored as file metadata. Milestone 6 adds client-side PNG, APNG, WebP and WebM export modelled on SKeyDB (off-screen framebuffer readback, native size, 12/24/30 fps; muxers adapted under MIT), and a reviewed Litmus job that replaces GIFs.

## Technical Context

**Language/Version**: PHP 8.1+ and JavaScript ES2017 (MediaWiki 1.45 now, 1.47 LTS later; research E1); wikitext for templates; Python 3 for the bot.

**Primary Dependencies**: MediaWiki core only (parser tag, upload hooks, media handler, upload stash, `RL\WikiModule`, `HTMLForm` licence field, `codex-styles`). Runtime builds are on-wiki pages, not dependencies of the code: 3.8 @ `8b4844b`, npm `@esotericsoftware/spine-player` 4.1.55 and 4.2.120 (research E3). PHP `zip` for zip uploads (E10).

**Storage**: Wiki files and per-revision file metadata (`spineVersion`), one JSON page (prefix map). No new tables.

**Testing**: `node tests/spine.check.js`, `php tests/spine.check.php`, `python3 bot/upload_spine.py --self-check` (each prints `ok`), plus quickstart.md on the dev wiki (research E14).

**Target Platform**: Cookie Run Wiki (host-managed MediaWiki); current Chrome, Firefox and Safari with WebGL, desktop (Vector) and mobile view (MobileFrontend + Timeless).

**Project Type**: MediaWiki extension, plus on-wiki templates and a bot script.

**Performance Goals**: First frame ≤ 3 s at 25 Mbps, cache disabled, per branch (SC-009); at most `$wgSpineMaxPlaying` (4) animating at once (SC-005); no runtime bytes on pages without players (SC-003).

**Constraints**: No runtime source in the repo or the extension (constitution I, FR-033); runtimes served by the wiki, no CDN; frozen wikitext interface after the first live release; site settings only through host tickets; uploads of Spine types only through `Special:UploadSpine` or the API with `spine-upload`.

**Scale/Scope**: 3 games and 3 branches; ~200+ cookies × ~3 sets, about 6 MB per cookie (001 R12); pages with up to ~10–20 players; a handful of dataminers.

**Open verifications** (do not block the plan): 4.1/4.2 headers of real `Crwc_`/`Crob_` files and their alpha mode (E3, E4); the host has PHP `zip` (E10); Litmus can run a list-based replacement (E13).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against constitution v1.6.0.

| Principle | Status |
| --- | --- |
| I. Spine Licence Boundary | Pass. Runtime pages `MediaWiki:Spine-runtime-<branch>.js` are created only by the licence holder (given interface-admin), with the header, the notice string and a notice page per pin. The wrapper reaches them only through `mw.spine.runtimes['<branch>']`. No runtime code in the repo or the extension. All readers allowed (v1.2.0). The README states the code split, the licence need and that forks are not covered (FR-032). |
| II. Frozen Wikitext Interface | Pass with the recorded one-time exception (v1.3.0/1.4.0/1.6.0): `{{Spine|<name>|<set>}}` builds the new names; no live page exists yet. `contracts/tag-and-template.md` freezes the interface from the first live release; `sets=` is an added parameter. Editors never state a version (`version=` stays an edge-case override). |
| III. Pinned Runtimes, No Cross-Branch Fallback | Pass. Pins: `8b4844b`, 4.1.55, 4.2.120. Every field and method the wrapper uses was checked against those builds (E4). Unknown or unavailable branch → error, no fallback (E8). Pin changes go through the dev-wiki quickstart. |
| IV. Readers First | Pass. Modules are added only on pages with a tag; runtimes load per branch on start. IntersectionObserver/visibility pause; cap of 4; reduced motion starts paused; mobile tap-to-load; keyboard controls with native `<select>`/`<optgroup>`; accessible name; error boxes rendered by the server; transparent default and per-game alpha mode. |
| V. Simplest Thing On-Wiki | Pass. Spine files remain ordinary wiki files; runtimes come from wiki pages; no build step and no npm or composer dependencies; one adapter instead of three; APNG/WebP muxers are small in-house files instead of libraries; checks are plain `node`/`php` scripts. The deviations are listed in Complexity Tracking. |
| Content & Asset Rules | Pass. `<game> <name> <set> spine.<ext>` naming (v1.6.0); no approved list; the bot dry-runs and skips equal SHA-1s; the Litmus GIF job is reviewed before writing; game assets stay out of the repo (test fixtures are built in code). |
| Development Workflow | Pass. Dev wiki first, one live switch after M1–M5 (M6 later), results recorded under `checklists/`. |

Post-design re-check (after research, data model, contracts and quickstart): passes, and no new deviations.

## Project Structure

### Documentation (this feature)

```text
specs/002-spine-viewer-extension/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── tag-and-template.md   # <spine>, {{Spine}}, placeholder JSON, tracking
│   ├── runtime-page.md       # runtime pages, registry, pins, what the wrapper calls
│   ├── prefix-map.md         # MediaWiki:Spine-libraries.json schema and lookup
│   ├── upload.md             # who may upload, API action=spineupload, page text, bot
│   └── config.md             # LocalSettings lines for the host
└── tasks.md                  # /speckit-tasks
```

### Source Code (repository root)

```text
extension.json                 # SpineViewer: hooks, tag, special page, API, rights, modules, config
README.md                      # licence split, Spine licence needed, forks not covered (FR-032)
COPYING                        # GPL-2.0-or-later (wrapper only)
i18n/en.json, i18n/qqq.json    # messages incl. spine-broken-category
includes/
├── Hooks.php                  # ParserFirstCallInit, MimeMagicInit, UploadVerifyFile/Upload,
│                              # EditFilterMergedContent, ImageOpenShowImageInlineBefore
├── SpineFile.php              # pure: version from .skel/.json bytes, atlas pages, names
├── PrefixMap.php              # pure: validate, longest match, branch choice
├── SpineTag.php               # <spine>: resolve sets, data-spine, errors, tracking, preview warning
├── SpineHandler.php           # MediaHandler: spineVersion metadata, file-page description
├── SpecialUploadSpine.php     # form shell (HTMLForm + licence field), loads ext.spine.upload
└── ApiSpineUpload.php         # action=spineupload: check / save from stash, zip unpack
resources/
├── ext.spine.registry.js      # mw.spine.runtimes = {}
├── ext.spine/                 # player module: helpers.js, player.js, player.css
├── ext.spine.upload/          # Special:UploadSpine client: stash, check, preview, save
└── ext.spine.export/          # M6: export.js, density.js, apng.js, webp.js (MIT notice from SKeyDB; loaded on first Save click)
wiki/
├── Template/Spine.wikitext    # → {{#tag:spine}} with new names (contract)
├── Template/Spine/doc.wikitext
├── Template/Spine_file.wikitext
├── MediaWiki/Spine-libraries.json
└── MediaWiki/Spine-runtimes-license-3.8.wikitext   # kept; 4.1/4.2 notice texts come from the packages
runtime/README.md              # licence holder steps for the three runtime pages (no runtime code)
bot/upload_spine.py            # replaces upload_crk.py: new names, --game/--character/--set/--licence
tests/
├── spine.check.js             # node, prints ok
└── spine.check.php            # php, prints ok
```

The 001 gadget files (`wiki/MediaWiki/Gadget-spine*`, `Gadgets-definition.txt`) stay until the live switch and are deleted in the rollout task. Their reusable logic (IntersectionObserver, controls, licence dialog, atlas page parsing) moves into `resources/ext.spine/`.

**Structure Decision**: A standard single-repository MediaWiki extension at the root, so the repo can be cloned straight into `extensions/SpineViewer`. On-wiki pages stay under `wiki/` as in 001. Pure logic lives in `SpineFile.php`, `PrefixMap.php` and `helpers.js`, so the plain checks can cover it.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Server-side PHP extension instead of a gadget | Spec: tag, upload checks, version metadata, special page, API, rights | A gadget cannot validate uploads, store metadata or add tracking categories on save |
| PHP `zip` extension on the host | FR-023 zip uploads unpacked on the server | Browser-side unzip would need a JS library and contradicts "unpacked on the server"; loose files keep working without it |
| APNG and animated WebP muxers (~220 lines, adapted from SKeyDB, MIT, notice kept) | FR-027 formats browsers cannot encode natively | A library (UPNG.js, etc.) is a new dependency to vet and pin; SKeyDB's muxers are small, proven on Spine exports, and need no compression code |
