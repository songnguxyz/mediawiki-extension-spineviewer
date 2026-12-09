# Contract: `{{Spine}}` additions (005)

All 004 parameters keep their meaning (constitution II). Two optional parameters are added.

| Parameter | Meaning |
|---|---|
| `parts` | comma list of `group/name` skins worn over `default` (data-model Combination) |
| `layout` | `builder`: large stage left, part grids right (stacked on narrow screens) |
| `sets` | comma list of extra set folders; adds a Set menu (spec 002 meaning) |
| `width` | CSS width, `<n>px` or `<n>%`; default 100% of the column (spec 002 meaning) |
| `height` | `<n>px`; default 16:9 of the width |

`width` and `height` change only the default box (004: fixed 400px square); no page edit is
needed, which constitution II allows because the parameters were ignored before.

Output adds `data-parts`, `data-layout` and `data-sets` to the 004 placeholder; the `style` becomes
`width:<width or 100%>;max-width:100%;` plus `height:<height>` or `aspect-ratio:16/9;max-height:70vh` (cap only when `height=` is empty).

## Save-time checks (FR-022)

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
