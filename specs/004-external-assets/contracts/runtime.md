# Contract: runtime pages (license holder only)

On `cookierun.wiki` only. Never committed to this repository (constitution I).

| Page | Built from (EsotericSoftware/spine-runtimes) |
|---|---|
| `MediaWiki:Gadget-spine-runtime-38.js` | branch `3.8`, `spine-ts/build/spine-player.js` (pinned commit in `runtime/README.md`) |
| `MediaWiki:Gadget-spine-runtime-41.js` | branch `4.1`, `spine-ts/spine-player/dist/iife/spine-player.js` (commit pinned when added) |
| `MediaWiki:Gadget-spine-runtime-42.js` | branch `4.2`, same path (commit pinned when added) |

The 3.8 page already on the wiki is kept unchanged (`window.spine`, research E4). Each new page
(4.1, 4.2), in this order:

1. a comment saying the wiki's content license does not apply to this page;
2. the Spine Runtimes License header;
3. `(function () {`
4. `var SPINE_LICENSE_NOTICE = "…";`
5. the built file, unchanged;
6. `spine.LICENSE_NOTICE = SPINE_LICENSE_NOTICE;`
   `(window.spineRuntimes = window.spineRuntimes || {})['<branch>'] = spine;`
7. `}());`

The wrapper in step 3/7 keeps `spine` out of the global scope, so several branches can share a
page whether the page is loaded by ResourceLoader (home wiki) or as `action=raw` (language wikis).

A notice page per branch: `MediaWiki:Spine-runtimes-license-<branch>-<short commit>`. Before any
language wiki loads a runtime, the license holder writes on that page that the license covers the
language wikis (constitution I).

Gadget definitions on `cookierun.wiki` (no `.css`: the gadget uses `showControls: false`):

```
* spine-runtime-38[ResourceLoader|hidden]|spine-runtime-38.js
* spine-runtime-41[ResourceLoader|hidden]|spine-runtime-41.js
* spine-runtime-42[ResourceLoader|hidden]|spine-runtime-42.js
```
