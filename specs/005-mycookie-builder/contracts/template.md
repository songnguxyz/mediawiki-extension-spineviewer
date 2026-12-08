# Contract: `{{Spine}}` additions (005)

All 004 parameters keep their meaning (constitution II). Two optional parameters are added.

| Parameter | Meaning |
|---|---|
| `parts` | comma list of `group/name` skins worn over `default` (data-model Combination) |
| `layout` | `builder`: large stage left, part grids right (stacked on narrow screens) |

Output adds `data-parts=""` and `data-layout=""` to the 004 placeholder.

## Save-time checks (FR-017)

Broken-player category and inline error when `layout` is not empty or `builder`, or a `parts`
entry breaks the folder rule on any piece, or there are more than 32 entries.

| Input (`parts`) | Result |
|---|---|
| `hair/hair_03,eye/eye_12` | ok |
| `hair/hair 03` | ok |
| `hair//x`, `/x`, `x/` | bad |
| `hair/../x`, `hair/.x` | bad |
| `hair/x?y` | bad |

| Input (`layout`) | Result |
|---|---|
| *(empty)*, `builder` | ok |
| `Builder`, `grid` | bad |

## Copied wikitext

`{{Spine|<name>|<set>|game=<code>[|type=<type>]|parts=<p1>,<p2>,…}}`, game and type as the
player's placeholder; `layout` not copied (the copy is for articles).
