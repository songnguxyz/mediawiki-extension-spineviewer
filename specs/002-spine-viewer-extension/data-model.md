# Data model: Spine viewer extension

No new database tables. Data lives in wiki files, file metadata, one JSON page and page markup.

## Spine set

| Field | Source | Rule |
| --- | --- | --- |
| game | `{{Spine|…|game=}}`, default `Crk` | Short prefix; one of the map's prefixes without `_` |
| iID | `{{Spine|<iID>}}` | In-game ID, e.g. `cookie0679` |
| set | `{{Spine|<iID>|<set>}}`, default `default` | `default`, `portrait`, `acquire 05`, … |
| skeleton | `<game> <iID> <set> spine.skel` (or `skeleton=`, e.g. `.json`) | Must exist; must have a stored or readable Spine version |
| atlas | `<game> <iID> <set> spine.atlas` (or `atlas=`) | Must exist and parse; stored unchanged |
| textures | one per atlas page | `<game> <page name without extension> <set> spine.png`; PNG only |
| character | `character=` in `{{Spine file}}` on the skeleton's file page | Falls back to the iID |

Example: atlas `Crk cookie0679 default spine.atlas` names `cookie0679.png` and `cookie06792.png` → textures `Crk cookie0679 default spine.png`, `Crk cookie06792 default spine.png`.

DB keys use underscores (`Crk_cookie0679_default spine.skel`), which is what the prefix map matches.

## Skeleton file revision metadata

| Field | Rule |
| --- | --- |
| `spineVersion` | Read on upload (E5): `.json` → `skeleton.spine`; `.skel` → 4.x layout, else 3.8 layout. Must match `^\d+\.\d+\.\d+$`, else the upload is refused |

Stored per file revision by the media handler; shown on the file page as "Spine 3.8.99".

## Prefix map (`MediaWiki:Spine-libraries.json`)

| Field | Type | Rule |
| --- | --- | --- |
| key | string | Prefix on the DB key, ends with `_` (`Crk_`) |
| `game` | string | Display name, used by `{{Spine file|game=}}` and the upload form |
| `spine` | `"3.8"` \| `"4.1"` \| `"4.2"` \| `null` | Must be a configured branch; `null` = header decides |
| `hide` | string[] (optional) | Regexes on clip names; hidden in pickers and exports |
| `premultipliedAlpha` | bool (optional, default `false`) | Texture alpha mode for that game |

Full contract: `contracts/prefix-map.md`.

## Runtime branch

| Field | Rule |
| --- | --- |
| branch | `3.8`, `4.1`, `4.2` (`$wgSpineRuntimeBranches`) |
| runtime page | `MediaWiki:Spine-runtime-<branch>.js`, created only by the licence holder |
| module | `ext.spine.runtime.<38|41|42>` |
| pin | `3.8-8b4844b`, `4.1.55`, `4.2.120` (research E3), written in the page's registry entry |
| notice page | `MediaWiki:Spine-runtimes-license-<pin>` |

A branch is available when it is configured and its runtime page exists. Otherwise its players show the "no runtime" error.

## Player (one `<spine>` tag)

Resolved on the server (research E7) into the placeholder's `data-spine`:

| Field | From | Default |
| --- | --- | --- |
| `sets[]` | first set + `sets=` | one set |
| `sets[i].name` | set name or skeleton file name | — |
| `sets[i].skel`, `atlas` | file URLs | — |
| `sets[i].textures` | `{ "<atlas page>": "<url>" }` | — |
| `sets[i].branch` | E8 | — |
| `sets[i].hide` | map `hide` | `[]` |
| `sets[i].pma` | map `premultipliedAlpha` | `false` |
| `sets[i].character` | `{{Spine file}}` | iID |
| `sets[i].error` | server-detected error (missing file, texture, no runtime) | none |
| `animation`, `animations`, `skin` | tag, first set only | `idle` if present, else first clip; all clips; `default` |
| `controls` | tag | `yes` |
| `width`, `height` | tag | 400, 400 |
| `background` | tag | transparent |
| `warning` | map/header mismatch, preview only | none |

Client-only state (not saved): current set, clip, skin, speed (0.25/0.5/1/2, default 1), loop (default on), background pick, full screen.

### States

```text
placeholder ─(desktop: in view | mobile: "Load animation")─▶ loading ─ok─▶ playing ⇄ paused
                                                              └─fail─▶ error
loading ─ok─(reduced motion, or cap reached)─▶ waiting (first frame) ─(play pressed)─▶ playing
playing ─(out of view / tab hidden)─▶ paused-by-system ─(back)─▶ playing
playing ─(another player starts, cap reached, this is least recent)─▶ waiting
playing ─(loop off, clip ends)─▶ paused (last frame)
any ─(set picked)─▶ loading (new set)
```

A user pause is never undone by coming back into view (as in 001).

## Upload set (`Special:UploadSpine`)

| Field | Rule |
| --- | --- |
| files | stashed files, or one stashed zip unpacked to stash entries; exactly one skeleton and one atlas |
| game | from the map (form select) |
| iID | prefilled from the skeleton file name (part before the first `_` or `.`), editable |
| set | default `default` |
| character | free text, required |
| licence | `MediaWiki:Licenses` dropdown |
| planned names | `<game> <iID> <set> spine.skel|.json|.atlas`; textures `<game> <page> <set> spine.png` |
| per file | `new` / `same` (skipped) / `overwrite` (needs `reupload`) |

### States

```text
picked ─(stash upload)─▶ stashed ─(check)─▶ refused (reasons) | preview ─(save)─▶ saved (per-file report)
```
