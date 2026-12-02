# Spine runtime pages (license holder only)

The Spine runtime is **never committed to this repository**. Only the Spine license holder (EchoManiac267) creates or edits the pages below, on every wiki (constitution Principle I). The page layout, in order, is in `specs/002-spine-viewer-extension/contracts/runtime-page.md`.

## Pins

| Branch | Page | Module | Pin | Notice page |
| --- | --- | --- | --- | --- |
| 3.8 | `MediaWiki:Spine-runtime-3.8.js` | `ext.spineViewer.runtime.38` | `EsotericSoftware/spine-runtimes` branch `3.8`, commit `8b4844b` | `MediaWiki:Spine-runtimes-license-3.8-8b4844b` |
| 4.1 | `MediaWiki:Spine-runtime-4.1.js` | `ext.spineViewer.runtime.41` | npm `@esotericsoftware/spine-player` `4.1.55` | `MediaWiki:Spine-runtimes-license-4.1.55` |
| 4.2 | `MediaWiki:Spine-runtime-4.2.js` | `ext.spineViewer.runtime.42` | npm `@esotericsoftware/spine-player` `4.2.120` | `MediaWiki:Spine-runtimes-license-4.2.120` |

Upgrading a pin: edit the page and its notice page, change the table above in the same change, and pass `quickstart.md` on the dev wiki first (constitution III).

## Build a runtime page

1. Get the pinned build, unchanged: 3.8 `spine-ts/build/spine-player.js` at the commit; 4.x `dist/iife/spine-player.js` from the npm package. Do not take `spine-player.css`: the extension ships the few container rules it needs.
2. Create the page with, in this order:
   1. a comment: the wiki's content license does not apply to this page; integrated under the Spine license of the license holder;
   2. the release's Spine Runtimes License text as a comment;
   3. `var SPINE_LICENSE_NOTICE = "…";`, the same text as a JS string;
   4. the downloaded `spine-player.js`;
   5. the registry line, with the branch and release of the row above: `mw.spine.runtimes[ '4.2' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '4.2.120' };`
3. Create the notice page from the same license text (3.8: `wiki/MediaWiki/Spine-runtimes-license-3.8.wikitext`).
4. Nothing goes on `window`: the module depends on `ext.spineViewer.registry`, which defines `mw.spine.runtimes`.

A branch counts as available only when its page exists and the branch is in `$wgSpineViewerRuntimeBranches`.

Check, in the browser console: `mw.loader.using( 'ext.spineViewer.runtime.42' ).then( () => console.log( mw.spine.runtimes[ '4.2' ] ) )`

## Dev wiki

A private MediaWiki where we control the config (quickstart.md).

1. Install MediaWiki 1.45 or 1.47 (Docker or a plain LAMP install), with SQLite or MariaDB.
2. In `LocalSettings.php`:
   ```php
   wfLoadExtension( 'SpineViewer' );
   $wgEnableUploads = true;
   $wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json', 'zip' ] );
   ```
   The `zip` entry is only needed for zip uploads on `Special:UploadSpine`; it also lets zips through `Special:Upload`. PHP needs the `zip` extension. Raise PHP `upload_max_filesize` and `post_max_size` above the largest texture (about 3 MB).
3. Create the runtime and notice pages above, then `MediaWiki:Spine-libraries.json` from `wiki/MediaWiki/Spine-libraries.json`, and the templates from `wiki/Template/`.
