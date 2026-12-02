# Spine runtime page (licence holder only)

The runtime is **never committed to this repository**. Only the Spine licence holder creates or edits
`MediaWiki:Gadget-spine-runtime-38.js` and `.css`, on every wiki (constitution Principle I).

Pinned build: `EsotericSoftware/spine-runtimes`, branch `3.8`, commit
`8b4844bd4b193ba9e54487ed397a777993cbad56` (research.md R2).

## Build `MediaWiki:Gadget-spine-runtime-38.js`

1. Download `spine-ts/build/spine-player.js` and `spine-player.css` at the commit above.
2. Create the page with, in this order:
   1. a comment saying the wiki's content licence does not apply to this page;
   2. the Spine Runtimes License header from `spine-ts/player/src/Player.ts` at that commit;
   3. `var SPINE_LICENSE_NOTICE = "…";` (the same notice as a JS string);
   4. the downloaded `spine-player.js`, unchanged.
3. Make sure the page ends with `window.spine = spine;` (the gadget wrapper reads only `window.spine`).
4. Create `MediaWiki:Gadget-spine-runtime-38.css` from `spine-player.css`.
5. Create `MediaWiki:Spine-runtimes-license-3.8-8b4844b` from `wiki/MediaWiki/Spine-runtimes-license-3.8.wikitext`.

Check: `mw.loader.using('ext.gadget.spine-runtime-38').then(() => console.log(window.spine.SpinePlayer))`.

## Dev wiki

A private MediaWiki 1.45 where we control the config (phases 1-6 of tasks.md).

1. Install MediaWiki 1.45 (Docker `mediawiki:1.45` or a plain LAMP install).
2. Enable the extensions Gadgets and MobileFrontend; install the Vector and Timeless skins
   (Timeless is the mobile skin, like Cookie Run Wiki).
3. In `LocalSettings.php`:
   ```php
   $wgEnableUploads = true;
   $wgFileExtensions[] = 'skel';
   $wgFileExtensions[] = 'atlas';
   $wgFileExtensions[] = 'json';
   ```
4. If `.skel` is refused with a MIME error, record the exact message in research.md R4.
5. Install `wiki/MediaWiki/Gadgets-definition.txt` as `MediaWiki:Gadgets-definition`, and copy the files in
   `wiki/` to the pages named in plan.md.
