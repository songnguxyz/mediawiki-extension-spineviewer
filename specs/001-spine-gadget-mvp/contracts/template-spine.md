# Contract: `{{Spine}}`

This interface is frozen. The extension (Milestone 1) must accept every call written against it.

## Parameters

| Parameter | Required | Meaning |
| --- | --- | --- |
| `1` (unnamed) | Yes, unless both `skeleton` and `atlas` are given | The game's file ID, e.g. `cookie0679`, `cookie0679_portrait`, `cookie0679_acquire_05` |
| `skeleton` | No | File name without `File:`; overrides `Crk_<base>.skel` |
| `atlas` | No | File name without `File:`; overrides `Crk_<base>.atlas` |
| `animation` | No | Clip played on load |
| `animations` | No | Comma-separated clips to offer, in order |
| `skin` | No | Skin on load, default `default` |

Other parameters are not used in the MVP. If the template accepts any of them early, their meaning must match the source spec's `<spine>` table.

## Output during the MVP

```html
<div class="spine-player-placeholder"
     data-skeleton="Crk_cookie0679.skel"
     data-atlas="Crk_cookie0679.atlas"
     data-animation=""
     data-animations=""
     data-skin=""
     style="width:400px;max-width:100%;aspect-ratio:1/1">
  <span class="spine-notice">Animated preview is being tested and will be available to all readers later. (Administrators: turn on the Spine gadget in Preferences → Gadgets on the desktop site.)</span>
</div>
```

- Empty `data-` values mean "use the default": `idle` if the skeleton has it, else the first clip; all clips; `default` skin.
- With neither a base name nor both overrides, the template outputs `<strong class="error">{{Spine}}: give a file ID or both skeleton= and atlas=</strong>` (FR-004).
- For each of the skeleton and atlas names, `{{#ifexist:Media:<name>||[[Category:Pages with broken Spine players]]}}` is added (FR-018). That is 2 of the page's 500 expensive parser function calls per player. The extension keeps the same category name.
- At Milestone 1 the same parameters are passed to `<spine …/>`.

## Examples

```text
{{Spine|cookie0679}}                                   ← idle, default skin
{{Spine|cookie0679|animation=walk|skin=cookie0679tr01}}
{{Spine|cookie0679|animations=idle,walk,skill1}}
{{Spine|cookie0679_portrait}}
{{Spine|skeleton=Crk_cookie0679.json|atlas=Crk_cookie0679.atlas}}
```
