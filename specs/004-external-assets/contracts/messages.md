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

Player layout labels (spec 002's control bar, FR-020a), added with the layout; all through the same lookup:

| Key | English |
|---|---|
| `spine-zoom-in` / `spine-zoom-out` / `spine-zoom-reset` | `Zoom in` / `Zoom out` / `Reset zoom` |
| `spine-background` | `Background` |
| `spine-background-transparent` / `-light` / `-dark` / `-custom` | `Transparent` / `Light` / `Dark` / `Custom color` |
| `spine-fullscreen` | `Full screen` |
| `spine-loop` | `Loop` |
| `spine-more` | `More` |
| `spine-save-png` | `Save PNG` |
| `spine-ungrouped` | `Other` (skin pickers and clip headings without a group) |
| `spine-skin-none` | `None` |
| `spine-control-current` | `$1: $2` (accessible name of a menu button: caption and current value) |
| `spine-skin-empty` | `Nothing to show yet. Pick skins to dress the character.` |
| `spine-stage-hint` | `Animation view. Press the pointer on it, then scroll to zoom and drag to move. Double-click to reset.` |
| `spine-save-loop` | `Save loop` |

Export dialog (Save PNG and Save loop; the strings of spec 002's export module, loaded with `Gadget-spine-export.js`):

| Key | English |
|---|---|
| `spine-export-title` | `Save animation` |
| `spine-export-format` / `-size` / `-fps` / `-background` | `Format` / `Size` / `Frames per second` / `Background` |
| `spine-export-size-native` | `Native ($1 × $2 px)` |
| `spine-export-start` / `-cancel` | `Save` / `Cancel` |
| `spine-export-progress` | `Saving… $1%` |
| `spine-export-webp-browser` | `This browser cannot save WebP. Use APNG instead.` |
| `spine-export-webm-browser` | `This browser cannot record WebM. Use APNG instead.` |
| `spine-export-webm-background` | `WebM needs a background that is not transparent. Pick a light, dark, or custom background to save WebM.` |
| `spine-export-too-long` | `The animation is too long to save (30 seconds at most).` |
| `spine-export-too-large` | `The result would be too large to save. Pick a smaller size.` |
| `spine-export-failed` | `Saving failed: $1` |
| `spine-export-hidden-tab` | `Saving stopped because the tab was hidden.` |
