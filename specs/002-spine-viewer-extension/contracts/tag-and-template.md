# Contract: `<spine>` tag and `{{Spine}}`

Frozen from the extension's first live release (constitution II). Parameters may be added later; existing ones keep their meaning.

## `{{Spine}}` (Template:Spine)

```wikitext
{{Spine|<name>|<set>|game=|sets=|animation=|animations=|skin=|controls=|width=|height=|background=|fallback=|skeleton=|atlas=}}
```

| Param | Default | Meaning |
| --- | --- | --- |
| `1` | — (required unless `skeleton=` and `atlas=`) | Character name without a trailing ` Cookie` (`Pure Vanilla`, `GingerBrave`) |
| `2` | `default` | Set name |
| `game` | `Crk` | Short game prefix |
| `sets` | — | Extra set names for the same name and game, comma-separated (`portrait, acquire 05`) |
| `skeleton`, `atlas` | built | Override the built names one by one |
| others | as `<spine>` | Passed through |

Output: `{{#tag:spine||name=<name>|set=<set>|game=<game>|skeleton=|atlas=|sets=<s>,…|…}}`: the tag builds the file names from `name`, `set` and `game`. The template uses only core (`#tag`), no ParserFunctions.
With no `1`, `skeleton` or `atlas`: the error box "no Spine file given" (edge case) and the tracking category.

Examples:

```wikitext
{{Spine|Pure Vanilla}}
{{Spine|Pure Vanilla|portrait|sets=acquire 05}}
{{Spine|Brave|game=Crob|animation=run}}
```

## `<spine>` tag

```wikitext
<spine skeleton="Crk Pure Vanilla default spine.skel" atlas="Crk Pure Vanilla default spine.atlas" animation="idle" />
```

| Attribute | Required | Default | Meaning |
| --- | --- | --- | --- |
| `skeleton` | yes, unless `name` | — | File name of the `.skel` or `.json`, without `File:` |
| `atlas` | yes, unless `name` | — | File name of the `.atlas` |
| `sets` | no | — | Extra sets, comma-separated. An entry ending in `.skel` or `.json` is a skeleton file name; any other entry is a set name, turned into a file name with the upload naming rule (message `spineviewer-upload-basename`) from `game` and `name`. Each set uses the atlas with the same base name |
| `name`, `set`, `game` | `name` builds the names left out: each of `skeleton` and `atlas` that is empty is built as `<game> <name> <set> spine.skel`/`.atlas` (`set` defaults to `default`; missing `game`: error box). A given `skeleton` or `atlas` overrides just that one name. Empty values count as absent. `game`/`name` also needed with set names in `sets` | — | Game prefix and character name of the main skeleton; `{{Spine}}` passes them. Missing: error box and tracking category |
| `animation` | no | `idle` if present, else first clip | Clip on load (first set only) |
| `animations` | no | all clips not hidden | Clips offered, in order (first set only) |
| `skin` | no | `default` | Skin on load (first set only); unknown name falls back to `default`. On a rig with `group/name` skins it pre-selects that skin in its group (others start empty) |
| `controls` | no | `yes` | `no` hides the control bar |
| `width` | no | `100%` | Box width, `<n>px` or `<n>%` (a bare number means px); never wider than the column |
| `height` | no | 16:9 of the width | Box height in px (bare number means px); without it the box keeps 16:9 |
| `background` | no | transparent | CSS colour |
| `fallback` | no | text notice | Existing wiki image shown without JS/WebGL |
| `version` | no | automatic | Forces a branch (`3.8`, `4.1`, `4.2`); edge cases only |

## Placeholder HTML (server → client)

```html
<div class="spine-player" role="region" aria-label="<character> – <animation>"
     style="width:100%;max-width:100%;aspect-ratio:16/9"
     data-spine='{"sets":[…],"animation":"idle",…}'>
  <!-- fallback image or <span class="spine-notice">…</span> -->
</div>
```

`data-spine` follows data-model.md "Player". Server-detected errors are rendered as a Codex error box inside the placeholder (and in `sets[i].error`), so they show without JS too.

## Tracking and warnings

- `Category:Pages with broken Spine players` (message `spineviewer-broken-category`): missing skeleton or atlas, missing texture, no supported runtime — for any listed set.
- Preview only: map/header mismatch warning naming both versions; prefix map missing or invalid.
