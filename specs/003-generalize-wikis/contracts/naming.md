# Contract: Name building

Every name builder MUST return the same string for the same input:

- `SpineNames::baseName()` in PHP, used by the tag, `name=`/`sets=`, the uploader and the API;
- `names.js` in JS, used by the upload page and its live preview;
- `fill()` in `bot/upload_spine.py`.

## Rule

1. Replace `$1`, `$2` and `$3` in the pattern with the game, the name and the set.
2. Collapse every run of spaces to one space.
3. Trim both ends.

| Pattern | Game | Name | Set | Result |
|---|---|---|---|---|
| `$1 $2 $3 spine` | `Abc` | `Hero` | `default` | `Abc Hero default spine` |
| `$1 $2 $3 spine` | *(empty)* | `Hero` | `default` | `Hero default spine` |
| `$2 $3 spine` | *(empty)* | `Hero` | `portrait` | `Hero portrait spine` |

Textures stay `<base>.png` and `<base> <k>.png`.

## The game value

| Map state | Tag (`name=`, `sets=`) | API `game` | Special page | Bot `--game` |
|---|---|---|---|---|
| single-game | optional, ignored | optional, ignored | field hidden | optional, ignored |
| multi-game | required (`spineviewer-error-missing-param`) | required (`apierror-missingparam`) | select of the prefixed games | required |

## Pattern guard

If the pattern has no `$1` and the map is multi-game:

- `step=check` and `step=save` return the refusal `spineviewer-reason-pattern-game`.
- `Special:UploadSpine` shows the same message in an error box above the form, and the form cannot be saved.
- The bot exits with the same text.

`spineviewer-reason-pattern-game`:

> The file-name pattern (MediaWiki:Spineviewer-upload-basename) has no game part ($1), but MediaWiki:Spine-libraries.json lists several games. Add $1 to the pattern, or keep only the "*" entry in the map.
