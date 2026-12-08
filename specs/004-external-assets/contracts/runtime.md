# Contract: runtime pages (license holder only)

On `cookierun.wiki` only. Never committed to this repository (constitution I). These pages
already exist; this contract records their shape so the gadget can rely on it.

| Page | Built from | Release | Notice page |
|---|---|---|---|
| `MediaWiki:Spine-runtime-3.8.js` | EsotericSoftware/spine-runtimes `3.8` @ `8b4844b` | `3.8-8b4844b` | `MediaWiki:Spine-runtimes-license-3.8-8b4844b` |
| `MediaWiki:Spine-runtime-4.1.js` | npm `@esotericsoftware/spine-player@4.1.55` (IIFE) | `4.1.55` | `MediaWiki:Spine-runtimes-license-4.1.55` |
| `MediaWiki:Spine-runtime-4.2.js` | npm `@esotericsoftware/spine-player@4.2.120` (IIFE) | `4.2.120` | `MediaWiki:Spine-runtimes-license-4.2.120` |

Each page, in this order:

1. a comment saying the wiki's content license does not apply to this page;
2. the Spine Runtimes License header;
3. `var SPINE_LICENSE_NOTICE = "…";` and the built file, unchanged;
4. `mw.spine.runtimes[ '<branch>' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '<release>' };`

The page does not create `mw.spine.runtimes`; the gadget core does, before loading it with
`https://cookierun.wiki/mw/index.php?title=MediaWiki:Spine-runtime-<branch>.js&action=raw&ctype=text/javascript`
(on every wiki). The notice page is `MediaWiki:Spine-runtimes-license-<release>`. A new release
means a new notice page. Before any language wiki loads a runtime, the license holder writes on
the notice page that the license covers the language wikis (constitution I).

No gadget definition is needed for the runtimes.
