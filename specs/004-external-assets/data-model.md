# Data model: Spine viewer gadget with externally hosted assets

## Store list (`MediaWiki:Gadget-spine-sources.json` on `cookierun.wiki`)

Exact format in [contracts/sources.md](contracts/sources.md).

| Field | Type | Rule |
|---|---|---|
| `default` | string | MUST be a key of `stores` |
| `stores` | object | key = store id (`[a-z0-9-]+`), value = Store |

### Store

| Field | Type | Rule |
|---|---|---|
| `base` | string | absolute `https://` URL ending in `/`; its host is the store host; its path is the game folder |
| `owner` | string | non-empty |
| `contact` | string | non-empty |
| `note` | string | optional |

- A store missing `base`, `owner` or `contact`, or with a non-HTTPS `base`, is dropped (FR-011).
- If `default` names a dropped or missing store, path addressing is unavailable; full URLs on the
  remaining hosts still work.
- Allowed hosts = the hosts of the kept stores' `base`. Matching is exact and case-insensitive; no
  wildcards, no ports other than 443.
- JSON that does not parse, or a top level that is not an object → the whole list is broken
  (FR-012).

## Set address (from the template)

Either:

- **Path**: 1–4 segments joined by `/`; each segment matches `^[A-Za-z0-9_\- ][A-Za-z0-9_\-. ]*$`
  (FR-007). Resolves to
  - skeleton: `<base><path>/<leaf>.skel`, then `<base><path>/<leaf>.json` if the `.skel` returns 404;
  - atlas: `<base><path>/<leaf>.atlas`;
  where `<leaf>` is the last segment; segments are percent-encoded when the URL is built.
- **URLs**: `skeleton=` and `atlas=`, both absolute `https://` URLs on an allowed host. `.json` in the
  skeleton URL selects the JSON loader, anything else the binary loader.

## Texture pages

- Names come from the atlas (`atlasPages`, unchanged from today).
- Each name MUST be one path segment matching the segment rule above (no `/`, no `..`, no scheme);
  otherwise the set fails with "bad texture name". URL = atlas folder + encoded name, so textures
  always stay in the atlas's folder and host (FR-008).

## Player state (in the browser)

`idle → fetching → (error | ready) → playing ⇄ paused`

- `fetching`: allowlist check, skeleton → version → runtime, atlas → textures.
- `error`: one message from the list in [contracts/messages.md](contracts/messages.md).
- `playing`/`paused`: unchanged from the current gadget (user pause, system pause off-screen or in a
  hidden tab, reduced motion starts paused).

## Runtime branch

| Branch | Detected from version | Gadget (home wiki) | Registry entry |
|---|---|---|---|
| 3.8 | `3.8.*` | `spine-runtime-38` | `window.spineRuntimes['3.8']` |
| 4.1 | `4.1.*` | `spine-runtime-41` | `window.spineRuntimes['4.1']` |
| 4.2 | `4.2.*` | `spine-runtime-42` | `window.spineRuntimes['4.2']` |
