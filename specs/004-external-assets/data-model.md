# Data model: Spine viewer gadget with externally hosted assets

## Store list (`MediaWiki:Gadget-spine-sources.json` on `cookierun.wiki`)

Exact format in [contracts/sources.md](contracts/sources.md).

| Field | Type | Rule |
|---|---|---|
| `default` | string | game code used when `game=` is empty; MUST be a key of `games` |
| `games` | object | key = game code (`^[A-Z][a-z]+$`, e.g. `Crk`), value = Game entry |

### Game entry

| Field | Type | Rule |
|---|---|---|
| `base` | string | absolute `https://` URL ending in `/`; the game's folder in a store |

- An entry whose `base` is missing, not HTTPS or not ending in `/` is dropped (FR-011).
- Allowed hosts = the hosts of the kept entries' `base`. Matching is exact and case-insensitive;
  no wildcards, no ports other than 443.
- If `default` names a dropped or missing game, a call without `game=` shows "No default game is
  set."; calls with a valid `game=` and full URLs still work.
- JSON that does not parse, or a top level that is not an object → the whole list is broken
  (FR-012).
- No owner or contact here: they are on `Template:Spine/doc` (constitution v2.3.1).

## Set address (from the template)

Either:

- **Name form**: `name` (param `1`, required), `set` (param `2`, default `default`), `game`
  (default = Store list `default`), `type` (optional).
  - Folder name rule for `name`, `set` and `type`: `^[A-Za-z0-9_\- ][A-Za-z0-9_\-. ]*$` (FR-007).
  - `game` must be a key of Store list `games`; else "Unknown game".
  - Folder: `<base>[<type>/]<name>/<set>/`, each part percent-encoded.
  - Skeleton: `<folder><set>.skel`, then `<folder><set>.json` if the `.skel` returns 404.
  - Atlas: `<folder><set>.atlas`.
- **URL form**: `skeleton=` and `atlas=`, both absolute `https://` URLs on an allowed host; used
  together and never with `1`. `.json` at the end of the skeleton URL selects the JSON loader.

Both forms: `preload` is yes when its trimmed, lower-cased value is one of `yes`, `y`, `true`,
`t`, `on`, `1` (as `{{Yesno}}`); anything else, or absent, is no. The placeholder carries
`data-preload="1"` for yes and `data-preload=""` otherwise.

## Texture pages

- Names come from the atlas (`atlasPages`, unchanged from today).
- Alpha mode: a `pma: true` line in the atlas page header means premultiplied alpha; otherwise
  straight alpha (research E5a).
- Each name MUST match the folder name rule above (so no `/`, no `..`, no scheme); otherwise
  "Bad texture name in atlas". URL = atlas folder + encoded name, so textures stay in the atlas's
  folder and host (FR-008).

## Player state (in the browser)

`idle → fetching → (error | ready) → playing ⇄ paused`

- `fetching`: store list, allowlist check, skeleton → version → runtime, atlas → textures. The
  placeholder shows "Loading…" meanwhile.
- `error`: one message from [contracts/messages.md](contracts/messages.md).
- `playing`/`paused`: unchanged from the current gadget.

## Runtime branch

| Branch | Detected from version | Gadget (home wiki) | Registry entry |
|---|---|---|---|
| 3.8 | `3.8.*` | `MediaWiki:Spine-runtime-3.8.js` | `mw.spine.runtimes['3.8']` |
| 4.1 | `4.1.*` | `MediaWiki:Spine-runtime-4.1.js` | `mw.spine.runtimes['4.1']` |
| 4.2 | `4.2.*` | `MediaWiki:Spine-runtime-4.2.js` | `mw.spine.runtimes['4.2']` |
