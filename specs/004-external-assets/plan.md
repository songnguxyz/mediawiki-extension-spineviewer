# Implementation Plan: Spine viewer gadget with externally hosted assets

**Branch**: `004-external-assets` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-external-assets/spec.md`

## Summary

Turn the 001 gadget into a viewer for every reader that plays Spine sets from an allowlisted
external store (R2/S3) instead of wiki files. The gadget fetches each file itself after an
allowlist check, detects the Spine version from the skeleton, loads only the matching runtime
(3.8, 4.1 or 4.2, served by `cookierun.wiki`) and hands the player `blob:` URLs. On
`cookierun.wiki` the `spine` gadget is the viewer itself; language wikis keep a small loader and
the template; code, runtimes and the store list live on `cookierun.wiki`. The player takes over
spec 002's SKeyDB-style controls (`resources/ext.spineViewer.player/` on `main`), ported into the
gadget; exports (PNG and loops) sit in `Gadget-spine-export.js`, loaded on demand.

## Technical Context

**Language/Version**: JavaScript (ES2017, the MediaWiki 1.45 baseline; no build step) for gadget
pages; Lua 5.1 (Scribunto) for `Module:Spine`; wikitext.

**Primary Dependencies**: MediaWiki 1.45 core modules (`mediawiki.util`, `codex-styles`), Gadgets,
Scribunto, Spine player runtimes 3.8/4.1/4.2 (on-wiki only, license holder).

**Storage**: external object store (R2/S3) for exports; one JSON page for the store list.

**Testing**: `node tests/spine.check.js` and `lua tests/spine.check.lua` (pure functions, print
`ok`); dev-wiki quickstart for everything that needs a browser.

**Target Platform**: browsers supported by MediaWiki 1.45 Grade A, desktop and MobileFrontend.

**Project Type**: on-wiki gadget + template + Lua module, kept as files in `wiki/`.

**Performance Goals**: first frame ≤ 3 s after scrolling to a player (SC-001); 0 bytes of runtime
and 0 store requests on pages without a player (SC-002).

**Constraints**: no runtime source in the repo; no external CDN; every store request passes the
allowlist; no redirects; 20 s timeout per file.

**Scale/Scope**: one home wiki, a few language wikis, a handful of players per page.

## Constitution Check

*Gate before Phase 0 and after Phase 1. Constitution v2.4.0.*

| Principle | Check | Result |
|---|---|---|
| I. License boundary | Runtime pages only by the license holder, registered in `mw.spine.runtimes` (contracts/runtime.md); gadget reaches runtimes only there; nothing committed; language wikis load runtimes only after the written confirmation on the notice page | Pass |
| II. Frozen wikitext | Same parameters and meanings as spec 002's template (`1` name, `2` set, `game`), plus optional `type`; no version parameter; moving between gadget and extension needs no page edit (research E11) | Pass |
| III. Pinned runtimes | Each branch pinned to one commit in `runtime/README.md` and its notice page; unsupported version → error, no fallback to another branch; config keys/stop call verified on the dev wiki (research E5, quickstart 3) | Pass |
| IV. Readers first | Loader does nothing without a placeholder; IntersectionObserver gates fetches; reduced motion, keyboard, accessible name, visible error messages kept | Pass |
| V. Simplest on-wiki | Store allowlisted and HTTPS/CORS; code from the home wiki only (v2.3.0); no new dependency or build step; pure functions tested | Pass |
| VI. Extension practices | Not an extension change | N/A |
| Content & Asset Rules | Folder layout `<game>/<type>/<name>/<set>/` (v2.3.1); owners/contacts on `Template:Spine/doc`; no assets or credentials in the repo or on the wiki | Pass |

Re-check after Phase 1: Pass. One decision to watch: `Module:Spine` is new on-wiki code; it
replaces a nested-`#if` template and is the only way to check names on save (research E8).

## Project Structure

### Documentation (this feature)

```text
specs/004-external-assets/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── sources.md
│   ├── template.md
│   ├── runtime.md
│   └── messages.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
wiki/
├── MediaWiki/
│   ├── Gadgets-definition.txt        # home: spine = core; language wikis: spine = loader + i18n
│   ├── Gadget-spine.js               # loader, language wikis only
│   ├── Gadget-spine-export.js        # Save PNG / Save loop, loaded on demand (MIT parts noted)
│   ├── Gadget-spine-core.js          # was Gadget-spine.js: viewer, now store-based
│   ├── Gadget-spine-core.css         # was Gadget-spine.css
│   ├── Gadget-spine-sources.json     # example store list (no real hosts, owners or credentials)
│   ├── Gadget-spine-i18n.js          # message pack, one per language wiki (vi example; research E13)
│   └── Spine-runtimes-license-*.wikitext
├── Module/
│   └── Spine.lua                     # NEW: name/URL checks, placeholder, category
└── Template/
    └── Spine.wikitext                # {{#invoke:Spine|main}}
tests/
├── spine.check.js                    # pure functions: parseSources, checkName, setUrls, hostAllowed,
│                                     # skeletonVersion, atlasPages, textureUrl, parseList, localCheck
└── spine.check.lua                   # Module:Spine checks, same case tables
runtime/README.md                     # how to build and wrap the 3 runtime pages (no source)
bot/                                  # removed (uploads to the wiki, no longer used)
```

**Structure Decision**: keep the 001 layout (`wiki/` mirrors on-wiki pages, `tests/` holds the one
runnable check). Split the gadget into a tiny loader and the core so pages without players load
almost nothing and language wikis share one copy of the core.

## Complexity Tracking

| Item | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| `Module:Spine` (Lua) | Save-time name checks (FR-022) need pattern matching | ParserFunctions has no regex; string functions are off by default |
| Loader on language wikis | Language wikis load the core from home; pages without players skip the core | One copy of the core per language wiki drifts out of date |
| Core on every home page | One gadget, no loader at home (FR-014e); the core returns at once without a placeholder | A loader at home duplicated the language-wiki path for ~1 KB saved per page |
