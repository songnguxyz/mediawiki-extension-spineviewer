# Contract: Supported releases

- `extension.json` requires `MediaWiki >= 1.43.0`.
- CI tests `REL1_43`, `REL1_45` and `REL1_47`. A change merges only when all three pass PHPUnit, the parser tests, QUnit and phan.
- Every function works on every supported release: the tag, the file page player, `Special:UploadSpine`, `action=spineupload`, the bot and export (FR-002).

## Documented differences on 1.43

These are the only allowed differences. Each one must also be listed on `Extension:SpineViewer` and in the README.

| Difference | Cause | What the user sees |
|---|---|---|
| The player needs a browser with ES2017 | 1.43's startup admits ES2015 browsers | browsers from before about 2017 do not start the player |
| A Codex icon that 1.43 does not ship is shown as a text label | Codex 1.14.0 on 1.43 | a text button in place of an icon; the function is unchanged |

Today no icon falls back to text, because both spellings of the fullscreen icon are requested (research G4). The text fallback guards against icons renamed later.

## Compatibility code

| Code | Location | Remove when |
|---|---|---|
| `class_alias( RepoGroup → MediaWiki\FileRepo\RepoGroup )` | `src/ServiceWiring.php` | 1.43 is dropped |
| `improveTypeFromExtension()` on stashed files | `SpineUploader::classify()` | 1.43 is dropped (harmless on later releases) |
| `cdxIconFullScreen` spelling | `extension.json`, `controls.js` | 1.43 is dropped |
| `\ImagePage` in the docblock | `FilePageHooks.php` | 1.43 is dropped |

Each place carries a `ponytail:` comment with its removal condition.
