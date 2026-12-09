# mediawiki-extension-spineviewer

Spine viewer for Cookie Run Wiki (`cookierun.wiki`), kept as the files of the on-wiki pages.

- **Players**: `{{Spine|<name>|<set>}}` plays a set stored in an external object store (R2/S3), for all
  readers. No uploads to the wiki. Spine 3.8, 4.1 and 4.2 are detected from the skeleton; each uses
  its own runtime.
- **Home wiki and loader**: code, runtimes and the store list live on `cookierun.wiki`. Every wiki
  has the small `Gadget-spine` loader, which loads `Gadget-spine-core` (the viewer) from home only
  on pages with a player.
- **Click to load**: every player shows a "Load SpineViewer" button; `preload=yes` loads it near the
  viewport instead. Temporary failures offer "Retry". Buttons and messages are translated by a
  message pack, `Gadget-spine-i18n.js` (Vietnamese), loaded on language wikis.
- **Size and sets** (005): a player fills the content column at 16:9 unless `width=` (`px` or `%`) or
  `height=` (`px`) say otherwise; `sets=` adds a Set menu that switches sets in place (a set is
  downloaded only when picked).
- **My Cookie builder** (005): `parts=` starts a dress-up character in a combination; `layout=builder`
  adds the builder (stage left, a picture grid per part group, Random, Reset, Copy link, Copy
  wikitext). Its code is the on-demand page `MediaWiki:Gadget-spine-builder.js`, loaded from home like
  the export page, only for builders and only after "Load SpineViewer". Combinations travel in the
  link fragment `#spine-<n>=<set>:<parts>` and are remembered per page, player and set in the
  reader's browser.
- **Exports** (006): "Save loop" opens on GIF and "Save PNG" on PNG with the standard settings: 50 fps,
  100% (one skeleton unit per pixel), cropped to the visible pixels plus 2 px, 8x multisampling
  (fewer where the browser allows less; the dialog says how many were used), transparent background,
  256 colours with colour dither 50, alpha threshold 10 and alpha dither 40. The dialog lets readers
  change frame rate, scale, crop, anti-aliasing and the GIF values, remembers them in their browser
  and has "Reset to defaults". Only the export page, its messages and CSS change.
- **Store list**: `MediaWiki:Gadget-spine-sources.json` (interface admins); its hosts are the only
  hosts the player contacts. Owners and contacts are on `Template:Spine/doc`.
- **Runtimes**: never in this repository; see `runtime/README.md`.
- **Deploy**: edit these pages on `cookierun.wiki` (interface admins; `Module:Spine` and
  `Template:Spine/doc` by an editor): `MediaWiki:Gadget-spine-core.js`, `Gadget-spine-core.css`,
  `Gadget-spine-export.js`, new `Gadget-spine-builder.js`, `Module:Spine`, `Template:Spine/doc`; and
  on language wikis `MediaWiki:Gadget-spine-i18n.js` (its pack). No change to `Gadget-spine`,
  the store list or the runtime pages. For 006 alone: `Gadget-spine-export.js`,
  `Gadget-spine-core.js`, `Gadget-spine-core.css`, `Gadget-spine-i18n.js`.
- **Layout**: `wiki/MediaWiki`, `wiki/Module/Spine.lua`, `wiki/Template` mirror the wiki pages;
  `specs/` holds the specs.
- **Checks**: `node tests/spine.check.js` and `lua tests/spine.check.lua` each print `ok`.
