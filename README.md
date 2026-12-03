# SpineViewer

SpineViewer is a MediaWiki extension that plays [Spine](https://esotericsoftware.com/) skeletal animations from files uploaded to the wiki. It needs MediaWiki 1.45 or later.

It adds:

- a `<spine>` tag for any page, and a player on the description page of each skeleton file;
- `Special:UploadSpine`, where members of the Dataminer group upload a skeleton, its atlas and its textures in one go;
- export in the browser: the current pose as PNG, or a loop as APNG, WebP, GIF or WebM.

Documentation for readers, editors and wiki administrators is at <https://www.mediawiki.org/wiki/Extension:SpineViewer>.

## Installation

1. Put this repository in `extensions/SpineViewer`.
2. Add to `LocalSettings.php`:

   ```php
   wfLoadExtension( 'SpineViewer' );
   $wgEnableUploads = true;
   $wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json' ] );

   // Optional
   $wgSpineViewerMaxPlaying = 4;                            // players animating at once
   $wgSpineViewerRuntimeBranches = [ '3.8', '4.1', '4.2' ]; // add a branch only with its runtime page
   ```

3. Give the wiki's Spine license holder the `interface-admin` right, so they can create the runtime pages described under [License](#license).

The `{{Spine}}` template in `wiki/Template/` uses only `{{#tag:}}` from MediaWiki core, so ParserFunctions is not needed.

### File types

The extension registers `.skel` as `application/x-spine-skel` and `.atlas` as `text/plain`. Spine JSON is detected as `application/json`. MediaWiki's normal upload checks still apply: a `.skel` that is really a PNG is refused as a type mismatch, and an atlas or skeleton containing HTML or script is refused as a bad MIME type.

Adding `json` to `$wgFileExtensions` lets users upload any JSON file through `Special:Upload`, not only Spine skeletons. Leave it out if the wiki only uses binary `.skel` files.

## License

The extension's code is GPL-2.0-or-later (see `COPYING`). Files adapted from other projects keep their MIT notice in the file header:

- The APNG and WebP muxers and the sprite density estimate in `resources/ext.spineViewer.export/` come from [SKeyDB](https://github.com/dansa/SKeyDB) (`animated-image-export.ts` and `sprite-density.ts`, commit `b632b05`). MIT License, Copyright (c) the SKeyDB authors.
- The GIF encoder `resources/ext.spineViewer.export/gifenc.js` is a trimmed copy of [gifenc](https://github.com/mattdesl/gifenc) 1.0.3. MIT License, Copyright (c) 2017 Matt DesLauriers. Its LZW code and PNN quantizer come from older MIT and free sources named in the header.

The Spine Runtimes are not part of this extension and its license does not cover them. They are licensed per wiki under the Spine Runtimes License. Each wiki that uses SpineViewer needs its own Spine license holder, who adds the runtime as the page `MediaWiki:Spine-runtime-<branch>.js` together with its notice page (see `runtime/README.md`). Until that page exists, the player shows a "no runtime" message in place of the animation. A fork of this extension is not covered by any wiki's Spine license.

## Development

```bash
composer install && composer test   # parallel-lint, minus-x, phpcs
npm install && npm test             # eslint, stylelint, banana
```

PHPUnit, the parser tests and phan run inside a MediaWiki checkout; `.github/workflows/ci.yml` shows how.

## Maintainers

Pisces and EchoManiac267. Report bugs and send pull requests at <https://github.com/songnguxyz/mediawiki-extension-spineviewer/issues>.
