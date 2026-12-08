# mediawiki-extension-spineviewer

Spine viewer for Cookie Run Wiki (`cookierun.wiki`), kept as the files of the on-wiki pages.

- **Players**: `{{Spine|<name>|<set>}}` plays a set stored in an external object store (R2/S3), for all
  readers. No uploads to the wiki. Spine 3.8, 4.1 and 4.2 are detected from the skeleton; each uses
  its own runtime.
- **Home wiki and loader**: code, runtimes and the store list live on `cookierun.wiki`. Every wiki
  has the small `Gadget-spine` loader, which loads `Gadget-spine-core` (the viewer) from home only
  on pages with a player.
- **Store list**: `MediaWiki:Gadget-spine-sources.json` (interface admins); its hosts are the only
  hosts the player contacts. Owners and contacts are on `Template:Spine/doc`.
- **Runtimes**: never in this repository; see `runtime/README.md`.
- **Layout**: `wiki/MediaWiki`, `wiki/Module/Spine.lua`, `wiki/Template` mirror the wiki pages;
  `specs/` holds the specs.
- **Checks**: `node tests/spine.check.js` and `lua tests/spine.check.lua` each print `ok`.
