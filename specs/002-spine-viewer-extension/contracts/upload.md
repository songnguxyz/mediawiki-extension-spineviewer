# Contract: Spine uploads

## Who may upload what (FR-005a)

| Path | `.skel` / `.atlas` / Spine `.json` | `.png` textures |
| --- | --- | --- |
| `Special:Upload` | refused for everyone, message links `Special:UploadSpine` | normal rules |
| `Special:UploadSpine` | needs `spine-upload`; overwrite also needs `reupload` | same |
| API `action=upload` | needs `spine-upload` (the bot account) | normal rules |

Every accepted skeleton/atlas passes the content check (FR-006); every texture must be PNG.

## Rights and groups (extension.json defaults; host may override; discussed with the community before rollout)

```php
$wgGroupPermissions['dataminer']['spine-upload'] = true;
$wgAddGroups['bureaucrat'][] = 'dataminer';
$wgRemoveGroups['bureaucrat'][] = 'dataminer';
```

## API: `action=spineupload` (POST, token `csrf`, needs `spine-upload`)

| Param | Meaning |
| --- | --- |
| `step` | `check` or `save` |
| `filekeys` | stash keys of the picked files, or one zip |
| `game`, `character`, `set` | form fields |
| `name` | file-name part; optional, default `character` minus the game's `dropSuffix` (prefix map) |
| `licence` | licence template name from the dropdown, or empty |

`step=check` returns:

```json
{ "spineupload": {
  "result": "ok" | "refused",
  "reasons": [ "Texture not in the set or on the wiki: cookie06792.png", … ],
  "files": [ { "filekey": "…", "name": "Crk Pure Vanilla default spine.skel", "action": "new|same|overwrite", "previewUrl": "…" } ],
  "version": "3.8.99", "branch": "3.8"
} }
```

Refusal reasons: not exactly one skeleton/atlas; skeleton/atlas does not parse; non-PNG texture; texture missing; version disagrees with the map; overwrite without `reupload`; zip with folders/too many entries/too large.

`step=save` re-runs the check, then publishes each `new`/`overwrite` file and returns `[ { "name", "result": "saved|skipped|failed", "error"? } ]`.

## Saved file names and page text (wiki-configurable messages)

- Base name: message `spineviewer-upload-basename`, default `$1 $2 $3 spine` ($1 game prefix without `_`, $2 name, $3 set). Skeleton `<base>.skel|.json`, atlas `<base>.atlas`, textures by atlas page order `<base>.png`, `<base> <k>.png`.
- Page text: message `spineviewer-upload-pagetext`, default:

```wikitext
{{Spine file|game=$1|character=$2|source=datamine}}
$3
```

  ($1 map `game`, $2 character, $3 the licence template call from the dropdown, or empty).
- Edit summaries: messages `spineviewer-upload-summary-new` (`Upload from datamine`) and `spineviewer-upload-summary-update` (`Update from datamine`). The bot uses the same texts (read with `action=query&meta=allmessages`).

## Bot (`bot/upload_spine.py`, replaces `upload_crk.py`)

`upload_spine.py <folder> --game Crk --set default --character "Pure Vanilla Cookie" --licence "<template>" [--apply]`

The bot reads `dropSuffix` from the map page through the API; `--name` overrides the derived name. Dry run by default; skips equal SHA-1s; one set per run; same names and page text as above.
