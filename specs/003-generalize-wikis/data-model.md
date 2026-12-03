# Data Model: Generalize SpineViewer for other wikis

This file lists only what changes from `specs/002-spine-viewer-extension/data-model.md`.

## Prefix map (`MediaWiki:Spine-libraries.json`)

A JSON object whose keys are prefixed keys or the default key.

| Key | Rule |
|---|---|
| Prefixed key | Matches `^\p{Lu}\S*_$`, for example `Abc_`. Unchanged. |
| `"*"` (new) | At most one, because JSON cannot hold duplicate keys. It is used for a file name that matches no prefixed key. |
| anything else | Refused when the page is saved (`spineviewer-map-bad-key`). The message names both valid forms. |

The fields of an entry are unchanged for both kinds of key: `game` (required, non-empty), `spine`, `dropSuffix`, `hide` and `premultipliedAlpha`.

Derived states of the map:

| State | Condition | Effect |
|---|---|---|
| single-game | the only key is `"*"` | the game is empty everywhere, the game field is hidden, and `game=` is optional |
| multi-game | at least one prefixed key, with or without `"*"` | the game is required on upload; `"*"` is only the match fallback |
| missing/invalid | no page, or a validation error | unchanged from 002 (`spineviewer-uploadspine-nogames`, or the broken-map handling) |

Matching: the longest prefixed key that the DB key starts with wins. If none matches, `"*"` is used if present, and otherwise there is no match, as before.

## File-name pattern (`MediaWiki:Spineviewer-upload-basename`)

- `$1` is the game, `$2` the name and `$3` the set. The default `$1 $2 $3 spine` is unchanged.
- When building a name, the game is empty in single-game mode. After substitution, runs of spaces become one space and the ends are trimmed. Every builder does the same: PHP `SpineNames::baseName`, JS `names.js` and the bot's `fill()`.
- Guard (clarification Q1): if the pattern has no `$1` and the map is multi-game, uploads are refused (`spineviewer-reason-pattern-game`).

## Upload right

| Item | 002 | 003 |
|---|---|---|
| Right `spine-upload` | `dataminer` | `sysop`, plus `spine-uploader` where a wiki enables it |
| Group `dataminer` | defined by the extension, managed by bureaucrats | removed everywhere; Cookie Run Wiki moves its members to `spine-uploader` |
| Group `spine-uploader` | none | messages shipped (`group-spine-uploader`, `-member`, `grouppage-`); enabled per wiki in `LocalSettings.php`, as Cookie Run Wiki does |
| Messages `group-dataminer*` | in `i18n/` | removed |
