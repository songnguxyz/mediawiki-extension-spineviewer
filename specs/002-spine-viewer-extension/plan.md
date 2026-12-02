# Implementation Plan: Spine viewer extension for Cookie Run Wiki

**Branch**: `002-spine-viewer-extension` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-spine-viewer-extension/spec.md`

## Summary

Replace the 001 gadget with a MediaWiki extension, `SpineViewer`. A `<spine>` tag (wrapped by `{{Spine|<name>|<set>}}`) resolves everything on the server at parse time: file URLs for the skeleton, atlas and the textures named in the atlas, the runtime branch from `MediaWiki:Spine-libraries.json` and the version stored with the skeleton, hidden clips, the character name, and errors. Errors also put the page in `Category:Pages with broken Spine players`. The client gets one JSON blob per player and makes no API calls. It loads only the runtime branches its players need, as ResourceLoader wiki modules built from on-wiki runtime pages that only the license holder creates. ResourceLoader's per-module closure keeps the three `spine` globals apart, and one config builder fits all three players, because 3.8, 4.1.55 and 4.2.120 share the fields we use.

Uploads go only through `Special:UploadSpine` (and the bot through the API). Files are stashed in chunks, a zip is unpacked on the server, the set is checked and previewed, and then saved under `<game> <name> <set> spine.<ext>` (textures numbered by atlas page order). Each upload is content-checked, and the Spine version is stored as file metadata. Milestone 6 adds client-side PNG, APNG, WebP and WebM export modelled on SKeyDB (off-screen framebuffer readback, native size, 12/24/30 fps; muxers adapted under MIT), and a reviewed Litmus job that replaces GIFs.

## Technical Context

**Language/Version**: PHP 8.1+ and JavaScript ES2017 (MediaWiki 1.45 and 1.47 stable, both tested in CI; research E1); wikitext for templates; Python 3 for the bot.

**Primary Dependencies**: MediaWiki core only at runtime (parser tag, upload hooks, media handler, upload stash, `RL\WikiModule`, `HTMLForm` license field, `codex-styles`). Dev-only: `mediawiki-codesniffer`, `mediawiki-phan-config`, `minus-x` (composer); `eslint-config-wikimedia`, `stylelint-config-wikimedia`, `grunt-banana-checker` (npm) (research E15). Runtime builds are on-wiki pages, not dependencies of the code: 3.8 @ `8b4844b`, npm `@esotericsoftware/spine-player` 4.1.55 and 4.2.120 (research E3). PHP `zip` for zip uploads (E10).

**Storage**: Wiki files and per-revision file metadata (`spineVersion`), one JSON page (prefix map). No new tables.

**Testing**: PHPUnit (`tests/phpunit/unit`, `tests/phpunit/integration`), parser tests (`tests/parser/spineViewer.txt`), QUnit (`tests/qunit`), lint (`composer test`, `npm test`), all in GitHub Actions against MediaWiki REL1_45 (research E14, E16); `python3 bot/upload_spine.py --self-check`; quickstart.md on the dev wiki.

**Target Platform**: Cookie Run Wiki (host-managed MediaWiki); current Chrome, Firefox and Safari with WebGL, desktop (Vector) and mobile view (MobileFrontend + Timeless).

**Project Type**: MediaWiki extension, plus on-wiki templates and a bot script.

**Performance Goals**: First frame ≤ 3 s at 25 Mbps, cache disabled, per branch (SC-009); at most `$wgSpineViewerMaxPlaying` (4) animating at once (SC-005); no runtime bytes on pages without players (SC-003).

**Constraints**: No runtime source in the repo or the extension (constitution I, FR-033); runtimes served by the wiki, no CDN; frozen wikitext interface after the first live release; site settings only through host tickets; uploads of Spine types only through `Special:UploadSpine` or the API with `spine-upload`.

**Scale/Scope**: 3 games and 3 branches; ~200+ cookies × ~3 sets, about 6 MB per cookie (001 R12); pages with up to ~10–20 players; a handful of dataminers.

**Open verifications** (do not block the plan): 4.1/4.2 headers of real `Crwc_`/`Crob_` files and their alpha mode (E3, E4); the host has PHP `zip` (E10); export hooks into all three players and WebM alpha (E12); Litmus can run a list-based replacement (E13); QUnit invocation in CI (E16).

**Maintainers** (SHOULD, constitution VI): Pisces and `EchoManiac267` (Spine license holder), research E15.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against constitution v2.1.0.

| Principle | Status |
| --- | --- |
| I. Spine License Boundary | Pass. Runtime pages `MediaWiki:Spine-runtime-<branch>.js` are created only by the license holder (given interface-admin), with the header, the notice string and a notice page per pin. The wrapper reaches them only through `mw.spine.runtimes['<branch>']`. No runtime code in the repo or the extension. All readers allowed (v1.2.0). The README states the code split, the license need and that forks are not covered (FR-032). |
| II. Frozen Wikitext Interface | Pass with the recorded one-time exception (v1.3.0/1.4.0/1.6.0): `{{Spine|<name>|<set>}}` builds the new names; no live page exists yet. `contracts/tag-and-template.md` freezes the interface from the first live release; `sets=` is an added parameter. Editors never state a version (`version=` stays an edge-case override). |
| III. Pinned Runtimes, No Cross-Branch Fallback | Pass. Pins: `8b4844b`, 4.1.55, 4.2.120. Every field and method the wrapper uses was checked against those builds (E4). Unknown or unavailable branch → error, no fallback (E8). Pin changes go through the dev-wiki quickstart. |
| IV. Readers First | Pass. Modules are added only on pages with a tag; runtimes load per branch on start. IntersectionObserver/visibility pause; cap of 4; reduced motion starts paused; mobile tap-to-load; keyboard controls with native `<select>`/`<optgroup>`; accessible name; error boxes rendered by the server; transparent default and per-game alpha mode. |
| V. Simplest Thing On-Wiki | Pass. Spine files remain ordinary wiki files; runtimes come from wiki pages; no build step and no runtime dependencies; one adapter instead of three; MediaWiki's standard dev tooling is allowed by V and not counted as a dependency. The deviations are listed in Complexity Tracking. |
| VI. MediaWiki Extension Best Practices | Pass with two approved SHOULD deviations (muxers; no community discussion of the new right/group — Complexity Tracking); two maintainers named (Pisces, `EchoManiac267`). Conformance table in research E15: standard layout (`src/` PSR-4, `tests/{phpunit,parser,qunit}`), DI services, `SpineViewer` log channel, API and UI share one backend, no Cookie Run values in code (map `dropSuffix`, messages), `spineviewer-` messages with `qqq.json`, CSRF, no shelling out, parser cache on, `Extension:`/`Help:Extension:` pages on mediawiki.org. Exceptions used: GitHub issues/PRs, no translatewiki. |
| Content & Asset Rules | Pass. `<game> <name> <set> spine.<ext>` naming (v1.6.0); no approved list; the bot dry-runs and skips equal SHA-1s; the Litmus GIF job is reviewed before writing; game assets stay out of the repo (test fixtures are built in code). |
| Development Workflow | Pass. Dev wiki first, one live switch after M1–M5 (M6 later), results recorded under `checklists/`. |

Post-design re-check (after research E14–E16, contracts and quickstart updated for v2.1.0): passes; deviations as listed below.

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
extension.json                 # SpineViewer: AutoloadNamespaces, HookHandlers, ServiceWiringFiles, tag,
                               # special page, API, rights/group defaults, modules, QUnitTestModule, config
SpineViewer.alias.php          # special page aliases
README.md                      # install, license split, Spine license needed, forks not covered (FR-032),
                               # SKeyDB MIT notice for the export muxers
COPYING                        # GPL-2.0-or-later (wrapper only)
composer.json, package.json    # dev-only lint/test tooling (research E15)
.phpcs.xml, .phan/config.php, .eslintrc.json, .stylelintrc.json, Gruntfile.js
.github/workflows/ci.yml       # lint + MediaWiki REL1_45 PHPUnit/parser/QUnit (research E16)
i18n/en.json, i18n/qqq.json    # spineviewer-* messages (incl. upload-basename, upload-pagetext, broken-category)
src/                           # namespace MediaWiki\Extension\SpineViewer
├── ServiceWiring.php          # SpineViewer.PrefixMap, SpineViewer.SetResolver, SpineViewer.Uploader
├── SpineFile.php              # pure: version from .skel/.json bytes, atlas pages
├── SpineNames.php             # pure: base name, texture names, suffix drop
├── PrefixMap.php              # map page: validate, longest match, branch choice
├── SetResolver.php            # resolve a set: files, URLs, branch, errors (used by tag and file page)
├── SpineUploader.php          # check / save from stash, zip unpack (used by API and special page)
├── SpineHandler.php           # MediaHandler: spineVersion metadata, file-page description
├── Hooks/                     # ParserHooks (<spine>), UploadHooks, MimeHooks, MapEditHooks, FilePageHooks
├── Api/ApiSpineUpload.php     # action=spineupload
└── Special/SpecialUploadSpine.php
resources/
├── ext.spineViewer.registry.js   # mw.spine.runtimes = {}
├── ext.spineViewer.player/       # helpers.js, player.js, player.css
├── ext.spineViewer.upload/       # Special:UploadSpine client: stash, check, preview, save
└── ext.spineViewer.export/       # M6: export.js, density.js, apng.js, webp.js (SKeyDB MIT notice)
tests/
├── phpunit/unit/              # SpineFile, SpineNames, PrefixMap, zip limits
├── phpunit/integration/       # hooks, handler, SetResolver, ApiSpineUpload, map edit filter
├── parser/spineViewer.txt
└── qunit/                     # helpers, muxers
docs/mediawiki.org/            # drafts of Extension:SpineViewer and Help:Extension:SpineViewer
wiki/                          # on-wiki pages (not part of the extension)
├── Template/Spine.wikitext, Template/Spine/doc.wikitext, Template/Spine_file.wikitext
├── MediaWiki/Spine-libraries.json
└── MediaWiki/Spine-runtimes-license-3.8.wikitext
runtime/README.md              # license holder steps for the runtime pages (no runtime code)
bot/upload_spine.py            # replaces upload_crk.py; --game/--character/--set/--license, --self-check
```

The 001 gadget files (`wiki/MediaWiki/Gadget-spine*`, `Gadgets-definition.txt`) and `tests/spine.check.js` stay until the live switch and are deleted in the rollout task. Their reusable logic (IntersectionObserver, controls, license dialog, atlas page parsing) moves into `resources/ext.spineViewer.player/`.

**Structure Decision**: A standard single-repository MediaWiki extension at the root, so the repo can be cloned straight into `extensions/SpineViewer`. On-wiki pages stay under `wiki/` as in 001. The layout is the one the best practices require (constitution VI); pure logic lives in `SpineFile.php`, `SpineNames.php`, `PrefixMap.php`, `helpers.js` and the muxers, so unit tests and QUnit cover it without a wiki.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| Server-side PHP extension instead of a gadget | Spec: tag, upload checks, version metadata, special page, API, rights | A gadget cannot validate uploads, store metadata or add tracking categories on save |
| PHP `zip` extension on the host | FR-023 zip uploads unpacked on the server | Browser-side unzip would need a JS library and contradicts "unpacked on the server"; loose files keep working without it |
| APNG and animated WebP muxers (~220 lines, adapted from SKeyDB, MIT, notice kept) — SHOULD deviation from "prefer stable libraries" (constitution VI), **approved by Pisces 2026-12-02** | FR-027 formats browsers cannot encode natively | Available libraries (UPNG.js, etc.) re-encode pixels and would be a new pinned dependency; SKeyDB's code only muxes frames the browser already encoded and is proven on Spine exports |
| `dataminer` group created by the extension | FR-022 | Granting `spine-upload` to an existing group (sysop) would mix datamining with administration; the group is an overridable `extension.json` default |
| No community discussion before adding `spine-upload` and `dataminer` — SHOULD deviation (constitution VI), **approved by Pisces 2026-12-02** | Uploads are limited to a handful of trusted dataminers named by the admins; bureaucrats control membership | A community discussion was judged unnecessary by the maintainer for a right that only gates who may upload Spine files |
