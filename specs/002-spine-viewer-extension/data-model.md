# Data model: Spine viewer extension

No new database tables. Data lives in wiki files, file metadata, one JSON page and page markup.

## Spine set

| Field | Source | Rule |
| --- | --- | --- |
| game | `{{Spine|…|game=}}`, default `Crk` | Short prefix; one of the map's prefixes without `_` |
| name | `{{Spine|<name>}}` | Character name minus the game's `dropSuffix` (` Cookie` for Cookie Run games), e.g. `Pure Vanilla`, `GingerBrave` |
| set | `{{Spine|<name>|<set>}}`, default `default` | `default`, `portrait`, `acquire 05`, … |
| skeleton | `<game> <name> <set> spine.skel` (or `skeleton=`, e.g. `.json`) | Must exist; must have a stored or readable Spine version |
| atlas | `<game> <name> <set> spine.atlas` (or `atlas=`) | Must exist and parse; stored unchanged |
| textures | one per atlas page | page 1 `<game> <name> <set> spine.png`, page *k* ≥ 2 `<game> <name> <set> spine <k>.png`, in atlas page order; PNG only |
| character | `character=` in `{{Spine file}}` on the skeleton's file page | Falls back to the name |

Example: atlas `Crk Pure Vanilla default spine.atlas` names `cookie0679.png` and `cookie06792.png` (pages 1 and 2) → textures `Crk Pure Vanilla default spine.png`, `Crk Pure Vanilla default spine 2.png`. The atlas keeps the game's page names; only the server's page → file mapping uses the order.

DB keys use underscores (`Crk_Pure_Vanilla_default_spine.skel`), which is what the prefix map matches.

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
| `dropSuffix` | string (optional) | Removed from the end of the character name for file names |

Full contract: `contracts/prefix-map.md`.

## Runtime branch

| Field | Rule |
| --- | --- |
| branch | `3.8`, `4.1`, `4.2` (`$wgSpineViewerRuntimeBranches`) |
| runtime page | `MediaWiki:Spine-runtime-<branch>.js`, created only by the license holder |
| module | `ext.spineViewer.runtime.<38|41|42>` |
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
| `sets[i].character` | `{{Spine file}}` | name |
| `sets[i].error` | server-detected error (missing file, texture, no runtime) | none |
| `animation`, `animations`, `skin` | tag, first set only | `idle` if present, else first clip; all clips; `default` (an unknown clip or skin falls back silently) |
| `controls` | tag | `yes` |
| `width`, `height` | tag | 400, 400 |
| `background` | tag | transparent |
| `warning` | map/header mismatch, preview only | none |

Skins named `group/name` (group = text before the last `/`) form one picker per group; at most one per group or "None", merged over `default`; ungrouped skins of a mixed rig go in "Other"; `skin=` pre-selects its skin in its group, else the rig starts with `default` alone. Picks persist across animation changes, reset per set, and export renders the combined skin (FR-004a).

Client-only state (not saved): current set, clip, skin (or one pick per skin group), speed (0.25/0.5/1/2, default 1), loop (default on), background pick, full screen, view (zoom 0.5-8x and pan; reset with the set; exports ignore it). Controls: top row Set/Animation/Skin menus; bottom bar play and speed (left), zoom -/%/+, background, full screen and a "⋯" menu with Loop, Save PNG, Save loop and the license link (right). Skeleton, atlas and texture URLs carry the file timestamp as a query string.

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
| files | stashed files; exactly one skeleton and one atlas |
| game | from the map (form select) |
| name | derived from character minus the map's `dropSuffix`, editable |
| set | default `default` |
| character | free text, required; listed before name |
| license | `MediaWiki:Licenses` dropdown |
| planned names | base from message `spineviewer-upload-basename` (`<game> <name> <set> spine`): `<base>.skel|.json|.atlas`; textures `<base>.png`, `<base> <k>.png` by atlas page order |
| per file | `new` / `same` (skipped) / `overwrite` (needs `reupload`) |

### States

```text
picked ─(stash upload)─▶ stashed ─(check)─▶ refused (reasons) | preview ─(save)─▶ saved (per-file report)
```
