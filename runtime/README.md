# Spine runtime pages (licence holder only)

Runtimes are **never committed to this repository** (constitution I). Only the Spine licence holder
creates or edits the pages below on `cookierun.wiki`. They are plain script pages, not gadgets; the
gadget core creates `mw.spine.runtimes` and loads each page with `action=raw` on every wiki.

| Branch | Page | Source |
|---|---|---|
| 3.8 | `MediaWiki:Spine-runtime-3.8.js` | git `EsotericSoftware/spine-runtimes`, branch `3.8`, commit `8b4844bd4b193ba9e54487ed397a777993cbad56` |
| 4.1 | `MediaWiki:Spine-runtime-4.1.js` | npm `@esotericsoftware/spine-player@4.1.55` |
| 4.2 | `MediaWiki:Spine-runtime-4.2.js` | npm `@esotericsoftware/spine-player@4.2.120` |

## Page layout

1. a comment saying the wiki's content licence does not apply to this page;
2. the Spine Runtimes License header;
3. `var SPINE_LICENSE_NOTICE = "…";` and the built player file, unchanged;
4. last line:
   `mw.spine.runtimes[ '<branch>' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '<release>' };`

## Notice pages

`MediaWiki:Spine-runtimes-license-<release>` where release is `3.8-8b4844b`, `4.1.55` or `4.2.120`.
Templates: `wiki/MediaWiki/Spine-runtimes-license-<release>.wikitext`. Each holds the licence text and the
licence holder's written confirmation for the language wikis.

## Updating a release

Rebuild the page from the new source, change `release` in the last line, pin the new version in the table
above, and create a new notice page named after the new release (add its template file here). Verify on the
dev wiki before the live wiki (constitution III).
