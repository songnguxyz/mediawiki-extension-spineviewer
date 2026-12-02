# Spine runtime page (licence holder only)

The runtime is **never committed to this repository**. Only the Spine licence holder creates or edits
`MediaWiki:Gadget-spine-runtime-38.js` and `.css`, on every wiki (constitution Principle I).

Pinned build: `EsotericSoftware/spine-runtimes`, branch `3.8`, commit
`8b4844bd4b193ba9e54487ed397a777993cbad56` (research.md R2).

## Build `MediaWiki:Gadget-spine-runtime-38.js`

1. Download `spine-ts/build/spine-player.js` (already built and committed at that commit; no build step)
   and `spine-ts/player/css/spine-player.css` at the commit above.
2. Create the page with, in this order:
   1. a comment saying the wiki's content licence does not apply to this page;
   2. the Spine Runtimes License header (the leading comment block of `spine-ts/player/src/Player.ts`) at that commit;
   3. `var SPINE_LICENSE_NOTICE = "…";` (the same notice as a JS string);
   4. the downloaded `spine-player.js`, unchanged.
3. Make sure the page ends with `window.spine = spine; spine.LICENSE_NOTICE = SPINE_LICENSE_NOTICE;`
   (ResourceLoader wraps the page in a function, so only what is put on `window` is visible to the gadget;
   the gadget shows `spine.LICENSE_NOTICE` in the console and the licence dialog, FR-023).
4. Create `MediaWiki:Gadget-spine-runtime-38.css` from `spine-player.css`.
5. Create `MediaWiki:Spine-runtimes-license-3.8-8b4844b` from `wiki/MediaWiki/Spine-runtimes-license-3.8.wikitext`.

Check: `mw.loader.using('ext.gadget.spine-runtime-38').then(() => console.log(window.spine.SpinePlayer))`.

## Dev wiki

A private MediaWiki 1.45 where we control the config (phases 1-6 of tasks.md).

1. Install MediaWiki 1.45 (Docker `mediawiki:1.45` or a plain LAMP install).
2. Enable the extensions Gadgets, ParserFunctions (for `#ifexist`) and MobileFrontend; enable the Vector
   and Timeless skins. Gadgets, ParserFunctions, Vector and Timeless ship in the 1.45 tarball;
   MobileFrontend (REL1_45) does not. Timeless is the mobile skin, like Cookie Run Wiki:
   `$wgDefaultMobileSkin = 'timeless';`.
3. In `LocalSettings.php`:
   ```php
   $wgEnableUploads = true;
   $wgFileExtensions[] = 'skel';
   $wgFileExtensions[] = 'atlas';
   $wgFileExtensions[] = 'json';
   // .atlas is plain text and is otherwise refused as filetype-mime-mismatch (research.md R4)
   $wgHooks['MimeMagicInit'][] = static function ( $mime ) { $mime->addExtraTypes( 'text/plain atlas' ); };
   ```
   Raise PHP `upload_max_filesize` and `post_max_size` above 2 MB (textures are ~3 MB).
4. If `.skel` is refused with a MIME error, record the exact message in research.md R4.
   Upload through Special:Upload, the API or the bot; `importImages` in 1.45 has no `--prefix`.
5. Install `wiki/MediaWiki/Gadgets-definition.txt` as `MediaWiki:Gadgets-definition`, and copy the files in
   `wiki/` to the pages named in plan.md.
