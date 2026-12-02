# Contract: Spine uploads

## Who may upload what (FR-005a)

| Path | `.skel` / `.atlas` / Spine `.json` | `.png` textures |
| --- | --- | --- |
| `Special:Upload` | refused for everyone, message links `Special:UploadSpine` | normal rules |
| `Special:UploadSpine` | needs `spine-upload`; overwrite also needs `reupload` | same |
| API `action=upload` | needs `spine-upload` (the bot account) | normal rules |

Every accepted skeleton/atlas passes the content check (FR-006); every texture must be PNG.

## Rights and groups (extension.json defaults)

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
| `name` | file-name part; optional, default `character` with a trailing ` Cookie` dropped |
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

## Saved file page text

```wikitext
{{Spine file|game=<map game>|character=<character>|source=datamine}}
{{<licence>}}
```

Edit summary: `Upload from datamine` (new) or `Update from datamine` (overwrite). The bot uses the same text and summaries.

## Bot (`bot/upload_spine.py`, replaces `upload_crk.py`)

`upload_spine.py <folder> --game Crk --set default --character "Pure Vanilla Cookie" --licence "<template>" [--apply]`

`--name` overrides the derived name. Dry run by default; skips equal SHA-1s; one set per run; same names and page text as above.
