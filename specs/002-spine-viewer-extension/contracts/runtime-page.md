# Contract: runtime pages and the registry

Only the license holder creates or edits these pages (constitution I). Runtime source is never in this repository.

## Pages per branch

| Branch | Runtime page | Module | Pin | Notice page |
| --- | --- | --- | --- | --- |
| 3.8 | `MediaWiki:Spine-runtime-3.8.js` | `ext.spineViewer.runtime.38` | git `3.8` @ `8b4844b` | `MediaWiki:Spine-runtimes-license-3.8-8b4844b` |
| 4.1 | `MediaWiki:Spine-runtime-4.1.js` | `ext.spineViewer.runtime.41` | npm `4.1.55` | `MediaWiki:Spine-runtimes-license-4.1.55` |
| 4.2 | `MediaWiki:Spine-runtime-4.2.js` | `ext.spineViewer.runtime.42` | npm `4.2.120` | `MediaWiki:Spine-runtimes-license-4.2.120` |

## Page layout (in order)

1. A comment: the wiki's content license does not apply to this page; integrated under the Spine license of <license holder>.
2. The release's Spine Runtimes License text as a comment header.
3. `var SPINE_LICENSE_NOTICE = "…";` — the same text as a JS string.
4. The pinned `spine-player.js` build, unchanged (3.8: `spine-ts/build/spine-player.js`; 4.x: `dist/iife/spine-player.js`).
5. The registry line:

```js
mw.spine.runtimes[ '4.2' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '4.2.120' };
```

No CSS page: the wrapper ships the few container rules it needs and never loads `spine-player.css` (research E2), so different branches' CSS never meet on one page.

Nothing is put on `window`. The module depends on `ext.spineViewer.registry` (which defines `mw.spine.runtimes = {}`), so the line always has its object.

## What the wrapper uses (verified against the pins, research E4)

`new spine.SpinePlayer( el, { skelUrl | jsonUrl, atlasUrl, rawDataURIs, showControls: false, alpha: true, backgroundColor: '#00000000', premultipliedAlpha, animation, skin, success, error } )`;
`player.setAnimation( name, loop )`, `play()`, `pause()`, `speed`, `skeleton`, `animationState`; `dispose()` if present, else `stopRendering()`.

Upgrading a pin: the license holder edits the page (steps 2–5) and the matching notice page, after the quickstart passes on the dev wiki (constitution III). The pin is recorded in `runtime/README.md` in the same change.
