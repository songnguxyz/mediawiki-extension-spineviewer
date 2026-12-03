# Contract: Spine uploads

## Who may upload what (FR-005a)

| Path | `.skel` / `.atlas` / Spine `.json` | `.png` textures |
| --- | --- | --- |
| `Special:Upload` | refused for everyone, message links `Special:UploadSpine` | normal rules |
| `Special:UploadSpine` | needs `spine-upload`; overwrite also needs `reupload` | same |
| API `action=upload` | needs `spine-upload` (the bot account) | normal rules |

Every accepted skeleton/atlas passes the content check (FR-006); every texture must be PNG.

## Rights and groups (extension.json defaults; host may override)

```php
$wgGroupPermissions['dataminer']['spine-upload'] = true;
$wgAddGroups['bureaucrat'][] = 'dataminer';
$wgRemoveGroups['bureaucrat'][] = 'dataminer';
```

## API: `action=spineupload` (POST, token `csrf`, needs `spine-upload`)

| Param | Meaning |
| --- | --- |
| `step` | `check`, `save` or `discard` |
| `filekeys` | stash keys of the picked files |
| `game`, `character`, `set` | form fields (`game` and `character` are required for `check` and `save`) |
| `name` | file-name part; optional, default `character` minus the game's `dropSuffix` (prefix map) |
| `license` | license template name from the dropdown, or empty |

`step=check` returns:

```json
{ "spineupload": {
  "result": "ok" | "refused",
  "reasons": [ "Texture not in the set or on the wiki: cookie06792.png", … ],
  "files": [ { "filekey": "…", "name": "Crk Pure Vanilla default spine.skel", "action": "new|same|overwrite", "previewUrl": "…" } ],
  "warnings": [ "There is no runtime page MediaWiki:Spine-runtime-3.8.js yet, …" ],
  "unused": [ "Crk Pure Vanilla default spine 2.png" ],
  "version": "3.8.99", "branch": "3.8"
} }
```

Refusal reasons: not exactly one skeleton/atlas; skeleton/atlas does not parse; non-PNG texture; texture missing; version disagrees with the map; overwrite without `reupload`; the other skeleton format (`.json` for `.skel` and the reverse) already exists under the same base name (an administrator must delete or move it first); the new skeleton is of another Spine branch (major.minor) than the one it overwrites, so existing textures are not reused and every atlas page needs a newly picked PNG (each missing page is named). The stored version of the old skeleton is read from its metadata, or from the file when none is stored.

`warnings` is separate from `reasons` and never refuses: today only a missing `MediaWiki:Spine-runtime-<branch>.js` for the set's branch. `unused` lists old textures of the set (`<base> <k>.png` beyond the new page count, probed until the first missing name) that the new atlas no longer uses; they are for administrators to review and are never deleted. Older clients ignore both fields.

`step=save` re-runs the check, then publishes each `new`/`overwrite` file and returns `{ "result", "reasons", "files": [ { "name", "filekey", "result": "saved|skipped|failed", "error"? } ], "unused": [ … ] }`.

Saving is file by file: each file is its own upload, textures and atlas first and the skeleton last, and there is no rollback. After a partial failure (`failed` entries) the failed files are uploaded again; saved files are then `same` and skipped.

`step=discard` (POST, token `csrf`, only `filekeys` needed) removes those keys from the caller's own upload stash and returns `{ "discarded": [ keys removed ] }`. Unknown keys and keys of other users are ignored, never an error. `save` already removes the keys it published (core's `UploadFromStash`), so the UI discards only the `skipped` ones afterwards.

`Special:UploadSpine` keeps a queue of the picked files: files are added to it, each has a trash button (discard that key, then check again), and one trash button clears the queue. The License field shows the parsed `{{<template>}}` (`action=parse`, `pst`) under it.

## Saved file names and page text (wiki-configurable messages)

- Base name: message `spineviewer-upload-basename`, default `$1 $2 $3 spine` ($1 game prefix without `_`, $2 name, $3 set). Skeleton `<base>.skel|.json`, atlas `<base>.atlas`, textures by atlas page order `<base>.png`, `<base> <k>.png`.
- Page text: message `spineviewer-upload-pagetext`, default:

```wikitext
{{Spine file|game=$1|character=$2|source=datamine}}
$3
```

  ($1 map `game`, $2 character, $3 the license template call from the dropdown, or empty).
- Edit summaries: messages `spineviewer-upload-summary-new` (`Upload from datamine`) and `spineviewer-upload-summary-update` (`Update from datamine`). The bot uses the same texts (read with `action=query&meta=allmessages`).

## Bot (`bot/upload_spine.py`, replaces `upload_crk.py`)

`upload_spine.py <folder> --game Crk --set default --character "Pure Vanilla Cookie" --license "<template>" [--apply]`

The bot reads `dropSuffix` from the map page through the API; `--name` overrides the derived name. Dry run by default; skips equal SHA-1s; one set per run; same names and page text as above.
