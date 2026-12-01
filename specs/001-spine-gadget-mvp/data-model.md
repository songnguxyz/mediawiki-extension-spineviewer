# Data model: Spine gadget MVP

No database. Everything is wiki files and page markup.

## Spine set

| Field | Source | Rule |
| --- | --- | --- |
| file ID | `{{Spine|<ID>}}` | The game's file ID, e.g. `cookie0679`, `cookie0679_portrait` |
| skeleton | `skeleton=` or `Crk_<ID>.skel` | Must exist as a file; must be Spine 3.8 data |
| atlas | `atlas=` or `Crk_<ID>.atlas` | Must exist; plain text |
| textures | page names inside the atlas | Each resolved as `Crk_<page>` first, then `<page>` |

All three file kinds start with `Crk_`. A skeleton or atlas name without that prefix ends in the error state and is never loaded (FR-002).

## Player (one per `{{Spine}}` call)

| Field | From | Default |
| --- | --- | --- |
| skeleton, atlas | above | — |
| animation | `animation=` | `idle` if present, else first clip |
| animations | `animations=` (comma list, ordered) | all clips |
| skin | `skin=` | `default` |
| speed | speed picker | `1` (choices 0.25, 0.5, 1, 2; kept across clip and skin changes) |
| character | `character=` from `{{Spine file}}` on the skeleton's file page | file ID (from `{{Spine|<ID>}}`, or skeleton name without `Crk_` and extension) |

Unknown `animation`/`skin` values end in the error state (research R9).

### States

```text
placeholder ──(gadget on, desktop: in view | mobile view: "Load animation" pressed)──▶ loading ──ok──▶ playing ⇄ paused
     │                                   │                ▲
     │                                   └─fail──▶ error  │
     └─(reduced motion)─ … loading ──ok──▶ paused (frame 0)┘
playing ──(out of view / tab hidden)──▶ paused-by-system ──(back)──▶ playing
```

A user pause is never undone by coming back into view.

## Uploaded file (bot)

| Field | Rule |
| --- | --- |
| name | `Crk_` + the game's file name, unchanged (`Crk_cookie0679.skel`, `.atlas`, `.png`) |
| description | `{{Spine file|game=Cookie Run: Kingdom|character=<--character argument>|source=datamine}}` |
| sha1 | equal to existing → skip |
| character | given with `--character` for each run (one character per run); not checked against any list |
