# SpineViewer

A MediaWiki extension that plays [Spine](http://esotericsoftware.com/) skeletal animations stored as uploaded files.

- `<spine>` tag on any page, a player on the file description page, and `Special:UploadSpine` for dataminers.
- PNG still and APNG/WebP/WebM loop export in the browser.
- Requires MediaWiki 1.45 or later.

Documentation for users and wiki admins: <https://www.mediawiki.org/wiki/Extension:SpineViewer>.

## Installation

1. Put this repository in `extensions/SpineViewer`.
2. Add to `LocalSettings.php`:

   ```php
   wfLoadExtension( 'SpineViewer' );
   $wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json' ] );  // add 'zip' to accept zip uploads on Special:UploadSpine
   $wgSpineViewerMaxPlaying = 4;                            // players animating at once
   $wgSpineViewerRuntimeBranches = [ '3.8', '4.1', '4.2' ]; // add a branch only with its runtime page
   ```

3. Uploads must be enabled. Zip uploads on `Special:UploadSpine` need the PHP `zip` extension.
4. Give the wiki's Spine license holder the `interface-admin` right so they can create the runtime pages (see below).

## License

The extension's own code is GPL-2.0-or-later (see `COPYING`). Files adapted from other projects keep their MIT notice in the file header.

The APNG and WebP muxers and the sprite density estimate in `resources/ext.spineViewer.export/` are adapted from [SKeyDB](https://github.com/dansa/SKeyDB) (`animated-image-export.ts`, `sprite-density.ts`, commit `b632b05`), MIT License, Copyright (c) the SKeyDB authors. The MIT permission notice is kept in the header of each adapted file.

**The Spine Runtimes are not part of this extension and are not covered by its license.** They are licensed per wiki under the Spine Runtimes License. Each wiki that uses SpineViewer needs its own Spine license holder, who places the runtime on the wiki as `MediaWiki:Spine-runtime-<branch>.js` together with its notice page (`runtime/README.md`). Until that page exists, the player shows a "no runtime" message instead of the animation. Forks of this extension are not covered by any wiki's Spine license.

## Development

```bash
composer install && composer test   # parallel-lint, minus-x, phpcs
npm install && npm test             # eslint, stylelint, banana
```

PHPUnit, parser tests and phan run inside a MediaWiki checkout; see `.github/workflows/ci.yml`.

## Maintainers and issues

Maintained by Pisces and EchoManiac267. Report bugs and send pull requests at <https://github.com/songnguxyz/mediawiki-extension-spineviewer/issues>.
