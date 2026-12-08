# Research: Spine viewer gadget with externally hosted assets

Facts checked on 2026-12-06 against `cookierun.wiki` (logged out): MediaWiki 1.45.8, script path
`/mw`, extensions include Gadgets, ParserFunctions, Scribunto, MobileFrontend, TemplateStyles and
"ABXY Ads". The wiki is hosted by the ABXY wiki farm (abxy.org); "ABXY Ads" is that farm's ad
extension. Farm-level settings (CSP, `$wgCrossSiteAJAXdomains`, extensions) are ABXY's to change,
not the wiki's admins'.

## E1. Content Security Policy

- **Decision**: No action. Article pages on `cookierun.wiki` and `vi.cookierun.wiki` send no CSP
  header or meta tag. `api.php` sends `default-src 'self'; script-src 'none'`, which only governs
  the API response itself, not the pages that call it.
- **Still open**: re-check logged in and before launch (quickstart step 0).

## E2. Who sends the requests to the store

- **Decision**: The gadget fetches every file itself (`fetch` with `redirect: 'manual'`,
  `credentials: 'omit'`, an `AbortController` timeout of 20 s), turns each into a `blob:` URL and
  hands the player only `blob:` URLs through `rawDataURIs`.
- **Rationale**: The allowlist is checked in one function before each request (FR-009);
  redirects to another host cannot happen (`redirect: 'manual'`, an opaque redirect is reported, never followed); the player never touches the
  network, so its own image loading needs no `crossOrigin` handling; the same set on a page is
  fetched once (a promise cache keyed by URL). The current gadget already feeds the player
  `rawDataURIs` (local files), so this is the existing pattern.
- **Alternatives**: let the player load URLs (no single place to enforce the allowlist; depends
  on each runtime branch setting `crossOrigin`).

## E3. Detecting the Spine version (FR-015)

- **Decision**: a pure function `skeletonVersion(bytes, isJson)`:
  - JSON: `JSON.parse(text).skeleton.spine` (e.g. `"4.2.18"`).
  - Binary 3.8: header is `hash` string then `version` string.
  - Binary 4.x: header is two int32 (hash) then `version` string.
  - Strings are a varint length *n* (0 = null) followed by *n*−1 UTF-8 bytes. Try the 3.8 layout
    first; accept it only if the result matches `/^\d+\.\d+/`, else try the 4.x layout.
  - Map `3.8.*` → `3.8`, `4.1.*` → `4.1`, `4.2.*` → `4.2`; anything else is "unsupported".
- **Rationale**: the skeleton is downloaded anyway (E2); no editor input (constitution II).
- **Test**: synthetic byte arrays for each layout in `tests/spine.check.js`.

## E4. Several runtimes on one page (FR-016, FR-017)

- **Decision** (matches the pages already on the wiki): one plain page per branch,
  `MediaWiki:Spine-runtime-3.8.js`, `-4.1.js`, `-4.2.js`, written by the license holder. Each ends
  with `mw.spine.runtimes[ '<branch>' ] = { spine: spine, notice: SPINE_LICENSE_NOTICE, release: '<release>' };`
  (releases today: `3.8-8b4844b`, `4.1.55`, `4.2.120`). The core creates `mw.spine.runtimes` before
  loading a page and reads only `mw.spine.runtimes[branch]` (constitution I: one registry entry).
  The pages are not gadgets; the core loads them with `action=raw` on every wiki, home included.
- **Globals**: each page also leaves a global `spine` (and 3.8 its helpers); the last loaded wins,
  which is harmless because the core keeps the reference from the registry entry.
- **Runtime CSS**: not loaded. The gadget sets `showControls: false`, so the player's own CSS is
  not needed; this avoids clashes between the branches' `.spine-player` rules.

## E5a. Alpha mode (constitution IV)

- **Decision**: `atlasPma(text)` reads a `pma:` line in the atlas page header (`pma: true` in
  4.x atlases exported with premultiplied alpha); no such line → `false` (straight alpha, as the
  3.8 `Crk` exports). The player gets `premultipliedAlpha` from it. Verified on the dev wiki with
  one set of each kind (quickstart step 3).

## E5. Player differences between branches

- **Decision** (checked against the live runtime pages, 2026-12-08): all three branches accept
  `skelUrl` / `jsonUrl` and `atlasUrl` (4.1 accepts only these; 4.2 maps them to `skeleton` /
  `atlas`). Stop call: `stopRendering()` on 3.8, `dispose()` on 4.1 and 4.2. All branches read
  `rawDataURIs`, `showControls`, `alpha`, `backgroundColor`, `premultipliedAlpha`, `success`,
  `error`, `animation`, `animations`, `skin`, `viewport`.
- **Rationale**: one row per branch in the gadget; today the rows differ only in the stop call.

## E6. Loading code on language wikis (clarification B)

- **Decision**: a tiny default gadget `spine` on every wiki, the same file everywhere. It does
  nothing unless the page has a `.spine-player-placeholder`. Then:
  - (superseded 2026-12-08, FR-014e) on `cookierun.wiki` the `spine` gadget is the core itself;
    the loader exists only on language wikis;
  - on language wikis it loads `https://cookierun.wiki/mw/index.php?title=MediaWiki:Gadget-spine-core.js&action=raw&ctype=text/javascript`
    (and the matching `.css` with `ctype=text/css`) with `mw.loader.getScript` / `mw.loader.load`.
  Runtimes are always loaded with `action=raw` from the home wiki (research E4).
- **Rationale**: script and style tags need no CORS; `action=raw` of `MediaWiki:` pages is a
  long-standing way to share scripts between wikis. One loader file, one `HOME` constant.
- **Ceiling**: `action=raw` is not minified or versioned like ResourceLoader; language wikis get
  updates after the raw page's cache expires (`maxage=3600` is added). Switch to cross-wiki
  `load.php` if the language wikis' traffic makes that matter.

## E7. Reading the store list (FR-010–FR-012)

- **Decision**: page `MediaWiki:Gadget-spine-sources.json` on `cookierun.wiki` (one `base` per game
  code, see contracts/sources.md; JSON content model;
  only interface admins can edit `MediaWiki:*.json`). The gadget reads it with
  `api.php?action=query&prop=revisions&rvprop=content&rvslots=main&titles=…&format=json&formatversion=2&origin=*&maxage=300&smaxage=300`.
- **Rationale**: checked 2026-12-06: the API answers `origin=*` from `https://vi.cookierun.wiki` with
  `access-control-allow-origin: *`, so no `$wgCrossSiteAJAXdomains` change is needed. This removes
  the spec's dependency on the home wiki's admins. The 5-minute cache bounds how long a store
  change takes to reach readers.
- **Validation**: done in a pure function `parseSources(json)` (see data-model.md); any error →
  every player shows "store list is broken" and sends no store request.

## E8. Template and save-time checks (FR-022)

- **Decision**: `{{Spine}}` calls a small `Module:Spine` (Scribunto is installed). The module checks
  the folder-name rules of FR-007 and the game-code shape and the `https://` prefix of `skeleton=`/`atlas=`, emits the placeholder
  `div` with `data-` attributes, and adds the broken-players category on a syntax error.
- **Rationale**: ParserFunctions has no pattern matching; the current wikitext template is already
  hard to read. The same folder-name rule is a regex in the gadget; `contracts/template.md` holds the one
  definition both follow.
- **Test**: the module's checks are pure Lua functions (`p._check(args)`). `tests/spine.check.lua`
  loads `wiki/Module/Spine.lua` with a stub `mw` table and runs the case tables of
  contracts/template.md, printing `ok` (constitution V: one runnable check per on-wiki script).
  It runs with a local `lua` 5.1 interpreter. The dev-wiki test page (quickstart step 4) checks
  the rendered output and the category.

## E11. Template parameters follow spec 002

- **Decision**: `{{Spine|<name>|<set>|game=|type=}}` with the same names and meanings as the
  extension's template on main (`name={{{1}}}`, `set={{{2}}}`, `game=`), plus the new optional
  `type=`. Unused 002 parameters are accepted and ignored.
- **Rationale**: constitution II: moving between gadget and extension must not need page edits,
  and `1` keeps its meaning (analysis findings C1, C2).
- **Ceiling**: the extension (002) does not know `type=` or external stores yet; moving to it later
  needs the extension to read the same store list, which is a later spec.

## E12. Any subdomain

- **Decision**: the loader treats `location.hostname === 'cookierun.wiki'` as home and every other
  host as a language wiki loading from home; nothing lists subdomains. The API read uses
  `origin=*`, so any origin works. Store CORS uses `*` (contracts/sources.md).

## E9. What is removed

- File-page lookups (`mw.Api` imageinfo, `characterFrom` and the file template `{{Spine file}}`, `textureCandidates`, `filesFor` with the
  `Crk_` rule), the `#ifexist` checks in the template and the `rights=delete` restriction.
- `bot/upload_crk.py` and `bot/README.md` (they upload to the wiki, which is no longer used).
- Kept: "Open files from computer" (needs no upload and no store), controls, reduced motion,
  off-screen pause, mobile "Load animation" button, license dialog.

## E10. Accessible name without a file page

- **Decision**: accessible name = `<name> – <set>` (`GingerBrave – default`); for full URLs, the
  skeleton file name without extension. The current animation is appended as today.

## E13. Message packs (FR-014d)

- **Decision**: the core holds the English text of every key (contracts/messages.md) and reads a
  translation with `mw.messages.get(key)` first. Each language wiki has a local page
  `MediaWiki:Gadget-spine-i18n.js` holding only `mw.messages.set({ 'spine-load': '…', … })` for its
  language, loaded with the loader in the same gadget (`spine…|spine.js|spine-i18n.js`). The home
  wiki needs none. A key with no translation shows the English text.
- **Rationale**: no fetch, no JSON parsing, works on any wiki; adding a language is one local page.

## E14. Click to load (FR-003, `preload=`)

- **Decision**: every placeholder gets a "Load SpineViewer" button. A click starts the player at
  once. With `data-preload="1"` (set by `Module:Spine` when `preload=` is a `{{Yesno}}` yes value)
  the IntersectionObserver starts it when it comes near the viewport, as before. The mobile-only
  "Load animation" button is replaced by this one.
- **Retry (FR-014c)**: errors carry a `retry` flag; the box then shows a "Retry" button that
  deletes the failed URLs from the fetch cache (and a failed store list or runtime load) and calls
  `start` again.

