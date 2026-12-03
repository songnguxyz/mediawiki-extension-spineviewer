# Implementation Plan: Generalize SpineViewer for other wikis

**Branch**: `003-generalize-wikis` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-generalize-wikis/spec.md`

## Summary

This feature makes SpineViewer usable outside Cookie Run Wiki in three steps:

1. **Run on MediaWiki 1.43 LTS.** It needs a class alias, a MIME fix for stashed files, a fallback for one Codex icon name and a docblock change. CI gains `REL1_43`.
2. **Let single-game wikis drop the game prefix.** The prefix map gets a default entry `"*"`, and names are built with an empty game. Wikis with several games are blocked from leaving the game out of the name pattern.
3. **Drop the `dataminer` group.** The upload right goes to `sysop` by default. The extension ships messages for an optional `spine-uploader` group, which Cookie Run Wiki enables with three `LocalSettings.php` lines. Its existing members are moved with core's `migrateUserGroup`.

Shipped examples become neutral. Cookie Run Wiki's pages, file names and templates keep working with no edits.

## Technical Context

**Language/Version**: PHP 8.1+ and JavaScript ES2017, unchanged. MediaWiki 1.43 to 1.47 (research G1); wikitext; Python 3 for the bot.

**Primary Dependencies**: MediaWiki core only, as in 002. On 1.43 the extension uses Codex 1.14.0 styles and icons (research G4).

**Storage**: Unchanged. The prefix map page gains one optional key, `"*"`.

**Testing**: PHPUnit, parser tests, QUnit and lint as in 002, with the CI matrix `[REL1_43, REL1_45, REL1_47]`. New unit cases cover `"*"` matching and validation, space collapsing in names, single-game uploads, the pattern guard and the default right. The bot runs `--self-check`.

**Target Platform**: Any MediaWiki 1.43+ wiki with a Spine license holder; Cookie Run Wiki stays the reference deployment. Current browsers with WebGL; on 1.43, browsers need ES2017 (research G5).

**Project Type**: MediaWiki extension, plus example on-wiki pages and a bot script.

**Performance Goals**: Unchanged from 002.

**Constraints**:
- Constitution II: Cookie Run Wiki's wikitext interface and file names do not change.
- Constitution I: runtime handling is unchanged.
- No build step.
- The compatibility code is marked with `ponytail:` comments so it can be removed when 1.43 is dropped.

**Scale/Scope**: About 15 source files touched, no new modules, one alias, no new configuration variables.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Checked against constitution v2.1.1.

| Principle | Status |
| --- | --- |
| I. Spine License Boundary | Pass. Runtime pages, the registry and the license notices are not touched. |
| II. Frozen Wikitext Interface | Pass. `<spine>` and `{{Spine}}` keep every parameter and default. `game=` becomes optional only on single-game maps, which is an added behavior, not a changed one. Cookie Run Wiki's template keeps `game={{{game\|Crk}}}` (moved to `wiki/examples/cookierun/`). |
| III. Pinned Runtimes | Pass. No runtime changes. |
| IV. Readers First | Pass. Lazy loading, the cap, reduced motion and keyboard use are unchanged. On 1.43 a missing icon falls back to a text label instead of breaking the control bar (research G4). |
| V. Simplest Thing On-Wiki | Pass. No build step, no dependency, no new configuration variable. `"*"` reuses the map page. |
| VI. MediaWiki Best Practices | Pass, and improved: it removes wiki-specific values ("no hardcoded … wiki-specific values"). It removes a group rather than adding one. The 1.43 support uses core APIs (`MimeAnalyzer::improveTypeFromExtension`, `class_alias`). |
| Content & Asset Rules | Pass for Cookie Run Wiki, whose naming is unchanged. See research G12: a PATCH amendment is recommended to scope the naming rule to Cookie Run Wiki. It is not blocking. |
| Development Workflow | Pass. Dev wikis on 1.43, 1.45 and 1.47 before the live wiki. Cookie Run Wiki needs the three `LocalSettings.php` lines and the `migrateUserGroup` run (contracts/rights.md) at deploy time, through a host ticket. |

Post-design re-check (after research.md, data-model.md, contracts/ and quickstart.md): passes. There are no deviations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-generalize-wikis/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── compatibility.md   # supported releases and documented 1.43 differences
│   ├── prefix-map.md      # "*" entry, validation, matching (delta to 002)
│   ├── naming.md          # name building with an empty game, pattern guard
│   └── rights.md          # default right, Cookie Run Wiki migration lines
└── tasks.md               # /speckit-tasks
```

### Source Code (repository root)

```text
extension.json                     # requires >= 1.43.0; sysop right; no dataminer group; icons.json both spellings
src/ServiceWiring.php              # RepoGroup alias (G2); MimeAnalyzer injected into SpineUploader
src/SpineUploader.php              # improveTypeFromExtension (G3); "*" lookup; pattern guard (G8)
src/PrefixMap.php                  # "*" validation and fallback; isSingleGame()
src/SpineNames.php                 # empty $1, collapse spaces
src/Hooks/ParserHooks.php          # game optional on single-game maps
src/Hooks/FilePageHooks.php        # docblock (G6)
src/Api/ApiSpineUpload.php         # game optional on single-game maps; neutral example
src/Special/SpecialUploadSpine.php # hide game field; skip "*"; show the pattern guard
resources/ext.spineViewer.player/controls.js   # icon fallback (G4)
resources/ext.spineViewer.upload/{names,upload}.js
bot/upload_spine.py                # --game optional; same collapsing; neutral help
i18n/en.json, i18n/qqq.json        # new reason and bad-key text; drop group-dataminer*; add group-spine-uploader*
wiki/Template/Spine.wikitext, Spine_file.wikitext, Spine/doc.wikitext, wiki/MediaWiki/Spine-libraries.json  # neutral
wiki/examples/cookierun/           # Cookie Run Wiki's map and templates, moved here
.github/workflows/ci.yml           # REL1_43 added to the matrix
README.md, docs/mediawiki.org/*, runtime/README.md   # supported range, single-game setup, rights, 1.43 differences
tests/phpunit/**, tests/qunit/**   # new cases; test group instead of dataminer
```

**Structure Decision**: Same single-extension layout as 002. Nothing new at the top level except `wiki/examples/cookierun/`.

## Complexity Tracking

No constitution violations.
