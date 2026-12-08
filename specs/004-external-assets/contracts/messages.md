# Contract: player messages (FR-021, FR-014c, FR-014d)

One line in the player box. Each message has a key; English is built into the core, and a
wiki's message pack (`MediaWiki:Gadget-spine-i18n.js`, research E13) may translate any key.
`$1` is the value in angle brackets. **Retry** = the box also shows the "Retry" button (FR-014c).

| Key | Cause | English | Retry |
|---|---|---|---|
| `spine-load` | button on every player (FR-003) | `Load SpineViewer` | |
| `spine-retry` | retry button | `Retry` | |
| `spine-loading` | while loading | `Loading…` | |
| `spine-sources-broken` | store list missing or invalid | `The Spine viewer's store list is broken.` | |
| `spine-unavailable` | home wiki, store list or runtime unreachable | `Spine viewer is unavailable right now.` | yes |
| `spine-bad-name` | name, set or type breaks the rule | `Bad Spine name: $1` | |
| `spine-unknown-game` | `game=` not on the store list | `Unknown game: $1` | |
| `spine-no-default` | no `game=` and no usable default | `No default game is set.` | |
| `spine-host` | URL not HTTPS or host not listed | `Host not allowed: $1` | |
| `spine-not-found` | HTTP 404 | `File not found: $1` | |
| `spine-store-error` | other HTTP error (`$1` status, `$2` file) | `Store error $1: $2` | 5xx only |
| `spine-cors` | fetch rejected (CORS or network) | `Can't reach the store, or it blocks this wiki: $1` | yes |
| `spine-redirect` | redirect | `The store redirected the request for $1` | |
| `spine-timeout` | over 20 s | `Timed out loading $1` | yes |
| `spine-bad-texture` | bad texture name in atlas | `Bad texture name in atlas: $1` | |
| `spine-version` | version not 3.8/4.1/4.2 | `Spine version $1 is not supported` | |
| `spine-not-spine` | skeleton has no readable version | `This file is not a Spine skeleton` | |
| — | player error | the player's own message | |

Other control labels (Play, Pause, Animation, Skin, Open files from computer, Spine Runtimes
License) also go through the same lookup with keys `spine-play`, `spine-pause`,
`spine-animation`, `spine-skin`, `spine-open-local`, `spine-license`, and, added with the core,
`spine-speed` (`Speed`), `spine-close` (`Close`) and `spine-local-missing`
(`Can't open these files. Missing: $1`; the list itself stays in English).
