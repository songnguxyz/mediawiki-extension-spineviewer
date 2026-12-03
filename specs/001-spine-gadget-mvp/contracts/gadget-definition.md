# Contract: gadgets and on-wiki pages

## `MediaWiki:Gadgets-definition` entries

```text
== spine ==
* spine[ResourceLoader|rights=delete|dependencies=mediawiki.api,mediawiki.util,codex-styles]|spine.js|spine.css
* spine-runtime-38[ResourceLoader|hidden]|spine-runtime-38.js|spine-runtime-38.css
```

If the wiki uses JSON gadget definitions (`MediaWiki:Gadgets/*.json`), the same fields apply. No `requiresES6` is needed because the wiki runs MediaWiki 1.45.

- `spine` is off by default and has `rights=delete`, so only administrators (sysop) and above can see and turn it on (research R6). It has no `skins=` limit, so it runs in desktop view (Vector) and in mobile view (MobileFrontend + Timeless).
- `spine-runtime-38` is hidden and loaded on demand by `mw.loader.using('ext.gadget.spine-runtime-38')` when the first placeholder comes into view (desktop) or when the first "Load animation" button is pressed (mobile view, `wgMFMode` set). It then sets `window.spine` and `spine.LICENSE_NOTICE` (the licence text, FR-023).

## Pages

| Page | Created by | Content |
| --- | --- | --- |
| `MediaWiki:Gadget-spine-runtime-38.js` | **Spine licence holder** (needs interface-admin) | First a comment saying the wiki's content licence does not apply, then the original Spine Runtimes License header, `var SPINE_LICENSE_NOTICE = "...";`, and the pinned 3.8 `spine-player.js` build as it is |
| `MediaWiki:Gadget-spine.js` / `.css` | interface admin | Wrapper (wiki content licence) |
| `MediaWiki:Gadget-spine` | interface admin | Gadget description; links the notice page |
| `MediaWiki:Gadget-spine-runtime-38` | licence holder | Short description |
| `MediaWiki:Spine-runtimes-license-3.8-8b4844b` | licence holder | Exact licence text of the pinned build |

## Wrapper ↔ runtime boundary

Verified against `player/src/Player.ts` at the pinned commit `8b4844b`. The wrapper only touches these:

```js
new spine.SpinePlayer(element, {
  skelUrl | jsonUrl,          // one of them, by file extension
  atlasUrl,                   // direct wiki URL of the atlas
  rawDataURIs,                // { "<atlas dir URL>/<page name>": "<texture URL>" }
  animation,                  // only if set in {{Spine}}; otherwise success() calls setAnimation('idle', true) when skeleton.data.findAnimation('idle') exists
  animations,                 // array, only if set
  skin,                       // only if set
  showControls: false,        // the wrapper draws accessible controls (research R8)
  alpha: true, backgroundColor: "#00000000",   // transparent (R10)
  premultipliedAlpha: false,  // Crk_ textures are straight alpha (research R11); the 3.8 default true gives dark fringes
  success: player => {},      // build the controls, start or pause
  error: (player, msg) => {}  // show msg in the error box
});
// afterwards: player.setAnimation(name, true), player.play(), player.pause(), player.speed = 0.25 | 0.5 | 1 | 2,
//             player.skeleton.setSkinByName(name); player.skeleton.setSlotsToSetupPose()
```

- **Lookups (2 API queries per player)**: (1) `titles=File:<skeleton>|File:<atlas>&prop=imageinfo|revisions&iiprop=url&rvprop=content&rvslots=main` returns the URLs and the skeleton page's `{{Spine file|character=}}`, which gives the accessible name (research R8). (2) After the atlas text is fetched: `prop=imageinfo&iiprop=url` for every texture candidate, both `Crk_<page>` and `<page>`.
- **Texture mapping**: The player resolves each atlas page as `<atlas URL up to the last "/">/<page name>`, then replaces that path with `rawDataURIs[path]` when present. Before constructing the player, the wrapper fetches the atlas text (the browser then serves it from cache for the player), reads the page names, looks up `Crk_<page>` and then `<page>` through `imageinfo`, and fills `rawDataURIs`. If neither name exists, the wrapper shows the error box listing both names and does not construct the player.
- **Errors at the player level**: These include a skin or animation missing from the skeleton, an `animation` outside `animations`, and a missing file. In all of them the player calls `error`/`showError` and does not play.
