# Feature Specification: Spine viewer gadget with externally hosted assets

**Feature Branch**: `004-external-assets`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Biến gadget thành một Spine viewer bình thường với runtime đã load sẵn trên wiki, không phụ thuộc vào tính năng tải lên; asset đặt ở kho lưu trữ bên thứ ba (Cloudflare R2 / S3). Gọi bằng tên lẫn URL đầy đủ, cả hai đều qua danh sách host cho phép. Bật cho mọi người đọc. Hỗ trợ Spine 3.8, 4.1 và 4.2."

## Clarifications

### Session 2026-12-06

- Q: Which wiki host must the CSP check cover? → A: `cookierun.wiki` and its language
  subdomains (for example `vi.cookierun.wiki`). Checked 2026-12-06 as a logged-out reader on
  MediaWiki 1.45.8 behind Cloudflare: no `Content-Security-Policy` header and no CSP meta tag on
  either host.
- Q: Should the gadget still play sets uploaded as wiki files? → A: No. External store only; the
  wiki-file mode is removed.
- Q: How are sets named and laid out in the store? → A: By folders, no `Crk_` prefix: game →
  type (optional) → name → set. (Superseded on 2026-12-08 for the template syntax, see below.)
- Q: Which failures put a page in the broken-players category on save? → A: Only syntax errors
  the template can see (missing parameters, a bad path, a URL that is not HTTPS). Hosts that are
  not listed, missing files and unsupported versions are shown only in the player box.
- Q: Do language wikis keep their own copy of the gadget, runtimes and store list? → A: No. The
  gadget, runtimes and store list live only on `cookierun.wiki`; language wikis (e.g.
  `vi.cookierun.wiki`) load them from there and keep only a small loader and the template.

### Session 2026-12-08

- Q: What does an editor write? → A: The same parameters as spec 002's template, so pages need
  no edit when moving between gadget and extension (constitution II):
  `{{Spine|<name>|<set>|game=<code>|type=<type>}}`. `<set>` defaults to `default`; `game` takes
  the short code (`Crk`, `Crob`, `Crwc`) and defaults to the store list's default game; `type` is
  optional.
- Q: What does the store list hold? → A: One entry per game code: the game folder's `base` URL.
  Owners and contacts are not in the store list; they go on the template's documentation page.
- Q: Which language subdomains are supported? → A: Only `vi.cookierun.wiki` exists today, but
  every subdomain of `cookierun.wiki` must work without a code change.
- Q: How many players load on their own? → A: None by default. Every player shows a "Load
  SpineViewer" button and loads only when clicked. A new optional parameter `preload=` (default
  `false`) makes a block load on its own when it comes near the viewport; any value that
  `{{Yesno}}` reads as yes (`yes`, `y`, `true`, `t`, `on`, `1`) turns it on. Typical pages hold one
  or two players; collection and help pages may hold many, still click-to-load unless set.
- Q: Exports come named like `cookie0679_acquire_05.skel`; how are they named in the store? → A:
  The skeleton and atlas are renamed to `<set>.skel` (or `<set>.json`) and `<set>.atlas` when put
  in the store; texture images keep the names the atlas gives them.
- Q: Can a reader retry after a temporary failure? → A: Yes. A timeout, a network or CORS
  failure, a store error (5xx) or "viewer unavailable" shows a "Retry" button; it forgets the
  failed downloads and loads again. Permanent errors (bad name, host not allowed, file not found,
  unsupported version, bad texture name) show no button.
- Q: In which language are the player's buttons and messages? → A: The wiki's content language.
  English is built into the core; each language wiki carries its own message pack (English plus
  its language) as a local page next to the loader. A missing translation falls back to English.
- Q: Some skeletons (OvenBreak's My Cookie) build a character by combining one skin per part
  folder (`dough/`, `eye/`, `hair/`, …). Does 004 support that? → A: Yes, through the group skin
  pickers of spec 002 FR-004a (FR-020a); this replaces the earlier "out of scope" answer.
- Q: Should the player look like spec 002's (SKeyDB-style) player? → A: Yes (Pisces): 004 takes
  over spec 002's control layout, already built in `resources/ext.spineViewer.player/`, including
  "Save PNG" and the loop exports (FR-020a, FR-020b).
- Q: Does cookierun.wiki need the loader? → A: No (Pisces): there the `spine` gadget is the viewer
  itself; only language wikis keep the loader (FR-014e).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Readers watch an animation stored outside the wiki (Priority: P1)

An editor writes `{{Spine|GingerBrave|default|type=cookies}}` on a page. Any reader, logged in or not, sees a player
that loads the skeleton, atlas and textures from the wiki's external store and plays the default
animation. Nobody had to upload anything to the wiki.

**Why this priority**: This is the whole point of the change: animations work for every reader
without the wiki's upload feature.

**Independent Test**: Put one export set in the store, list its game on the store list, add
the template to a page and open it logged out. The animation plays.

**Acceptance Scenarios**:

1. **Given** a set at `<Crk base>/cookies/GingerBrave/default/` and `Crk` as the default game,
   **When** a logged-out reader opens a page with `{{Spine|GingerBrave|type=cookies}}`, **Then**
   the player loads and plays the default animation.
2. **Given** a page with no player, **When** a reader opens it, **Then** the browser downloads no
   runtime code and contacts no external store.
3. **Given** a page with a player below the fold, **When** the reader has not scrolled to it,
   **Then** no request goes to the store until the player comes near the viewport.
4. **Given** a reader without JavaScript or WebGL, **When** they open the page, **Then** they see
   the fallback image or notice instead of a broken box.

---

### User Story 2 - Editors point at any allowlisted URL (Priority: P2)

An editor embeds a set that does not follow the folder layout by giving full URLs:
`{{Spine|skeleton=https://assets.example.org/x/a.skel|atlas=https://assets.example.org/x/a.atlas}}`.
It plays if the host is allowlisted and is refused with a clear message if not.

**Why this priority**: Covers test buckets and sets with irregular folders, but the name form
already serves most pages.

**Independent Test**: Use one URL on an allowlisted host and one on a host that is not listed.
The first plays; the second shows a refusal and makes no request to that host.

**Acceptance Scenarios**:

1. **Given** full URLs on an allowlisted host, **When** the page loads, **Then** the player plays.
2. **Given** a URL whose host is not on the allowlist, **When** the page loads, **Then** the
   player shows "host not allowed" and the reader's browser sends no request to that host.
3. **Given** a URL over plain HTTP, **When** the page loads, **Then** it is refused like a host
   that is not listed.
4. **Given** a template call with a bad name, set or type, missing parameters or a URL that is not HTTPS,
   **When** the page is saved, **Then** it lands in the maintenance category for broken players.
   A host that is not listed does not add the category; the player box shows the refusal.

---

### User Story 3 - Sets exported with 3.8, 4.1 or 4.2 all play (Priority: P2)

The store holds sets exported with different Spine editor versions. Each set plays with the
matching runtime, and a page with sets of two versions plays both.

**Why this priority**: The game's assets span several export versions; a viewer limited to 3.8
cannot show newer sets.

**Independent Test**: Put one set of each version in the store and place all three on one page.
All three play, and only the runtimes those sets need are downloaded.

**Acceptance Scenarios**:

1. **Given** a set exported with 4.2, **When** its player loads, **Then** the 4.2 runtime is
   used and the 3.8 and 4.1 runtimes are not downloaded.
2. **Given** a set whose version is none of 3.8, 4.1 or 4.2, **When** its player loads, **Then**
   it shows "unsupported Spine version X" in the player box.
3. **Given** any template call, **When** the player loads, **Then** the runtime is chosen only
   from the skeleton; the template has no parameter for the Spine version (constitution II).

---

### User Story 4 - Interface admins manage the store list (Priority: P3)

An interface admin adds, changes or removes a game's folder on one on-wiki configuration page.
The hosts of those folders are the allowlist. Changes take effect for readers without a code
edit.

**Why this priority**: Needed once to set up and rarely after; the first store can be added
while building US1.

**Independent Test**: Remove a game from the page; its players show "Unknown game" and its full
URLs "host not allowed" after the cache refreshes. Add it back; they play again.

**Acceptance Scenarios**:

1. **Given** the configuration page, **When** a user without interface-admin rights tries to
   edit it, **Then** the wiki refuses the edit.
2. **Given** a configuration page with a syntax error, **When** a page with a player loads,
   **Then** every player shows "store list is broken" and none contacts any external host.
3. **Given** a game entry whose `base` is missing or not HTTPS, **When** the page is read, **Then**
   that game is treated as not listed.

### Edge Cases

- The store sends no CORS header, or one that does not allow the wiki's origin: the player shows
  "Can't reach the store, or it blocks this wiki" instead of a blank canvas.
- A name, set or type is empty, contains `/`, `..`, `?`, `#`, `\` or a scheme: it is refused before any URL is built.
- `game=` names a code that is not on the store list: "Unknown game" in the player box.
- An atlas names a texture page whose URL would leave the set's folder or host: refused.
- The skeleton exists but the atlas or a texture returns 404: the player names the missing file.
- A set was put in the store without renaming (`cookie0679_acquire_05.skel` instead of
  `<set>.skel`): "File not found" names the expected `<set>.skel`/`<set>.json`, so the store owner
  sees what to rename.
- A redirect sends a request to a host that is not listed: the player treats it as a failure.
- The wiki's Content Security Policy blocks the store: nothing can be fixed in the gadget; this is
  checked before building (see Dependencies).
- The store is slow or down: the player shows a loading state, then a timeout message; the rest
  of the page is unaffected. The message has a "Retry" button (FR-014c).
- The same set appears several times on one page: its files are downloaded once.
- Mobile and reduced motion behave as in the current gadget (no autoplay with reduced motion).
- A skeleton that needs several skins combined (one per part folder, e.g. My Cookie): one picker
  per part group; a combination that draws nothing shows a hint, not an error (FR-020a).
- A page with many players (a collection or help page): nothing loads until a reader clicks, so
  the browser's limit on live WebGL canvases is reached only by readers who load many players
  themselves.
- The skeleton was exported with a version other than 3.8, 4.1 or 4.2: "Spine version <version> is not
  supported"; no other runtime is tried.
- Neither `<set>.skel` nor `<set>.json` exists: the player names the missing file.
- The skeleton file is not a Spine skeleton (for example the store returns an HTML page with
  status 200): "This file is not a Spine skeleton".
- The store list page is missing, broken or cannot be read: every player shows its message and no
  store request is sent.
- A runtime page fails to load or does not register itself: "Spine viewer is unavailable right
  now."
- One page has sets of different branches: each player uses its own runtime.
- `animation=`, `animations=` or `skin=` names something the skeleton does not have: that name is
  dropped with a console warning and the set plays its default animation and skin.
- A texture page name outside the folder name rule (for example non-ASCII letters): "Bad texture
  name in atlas"; spaces are allowed and percent-encoded.

## Requirements *(mandatory)*

### Functional Requirements

**Loading and readers**

- **FR-001**: The viewer MUST be on for every reader, logged in or not, on desktop and mobile,
  without opting in through Preferences.
- **FR-002**: A page without a player MUST cause no runtime download and no request to any
  external store.
- **FR-003**: A player MUST request external files only after the reader clicks its "Load
  SpineViewer" button, or, with `preload=` set to a yes value, when it comes near the viewport.
  Without `preload=` (or with a value that is not yes), nothing loads on its own.
- **FR-004**: Readers without JavaScript or WebGL MUST see the fallback image (if given) or a
  short text notice.

**Addressing**

- **FR-005**: `{{Spine|<name>|<set>|game=<code>|type=<type>}}` MUST resolve to the folder
  `<base>/<type>/<name>/<set>/` (without `<type>/` when `type` is empty), where `<base>` is the
  game's entry on the store list, `<set>` defaults to `default` and `game` defaults to the store
  list's default game. The files are `<set>.skel` (or `<set>.json`), `<set>.atlas` and the
  textures the atlas names, all in that folder.
- **FR-006**: `skeleton=` and `atlas=` MUST accept full HTTPS URLs.
- **FR-007**: Name, set and type MUST each be one folder name: non-empty (type may be left out),
  only letters, digits, space, `_`, `-` and `.`, not starting with a dot (so `..` is impossible).
  Anything else is refused before a URL is built. No `Crk_` or other prefix is added.
- **FR-008**: Texture URLs MUST be resolved relative to the atlas URL and MUST stay on the same
  host as the atlas.

**Allowlist**

- **FR-009**: Before every request (skeleton, atlas, each texture), the viewer MUST check that
  the URL is HTTPS and its host is exactly a listed host; otherwise it MUST NOT send the request
  and MUST show "host not allowed".
- **FR-010**: The store list (one `base` URL per game code, and the default game) MUST live on
  one configuration page on `cookierun.wiki` that only interface admins can edit. All language
  wikis use this page. The allowed hosts are the hosts of those `base` URLs.
- **FR-011**: A game entry whose `base` is missing or not an HTTPS URL ending in `/` MUST be
  ignored. Each store's owner and contact MUST be named on the template's documentation page
  (`Template:Spine/doc`), not on the store list.
- **FR-012**: If the configuration page is missing or cannot be read, every player MUST refuse to
  load and no external host is contacted.
- **FR-013**: Store credentials MUST NOT appear in the repository, the configuration page or any
  wiki page.

**Runtimes**

- **FR-014**: The runtimes for Spine 3.8, 4.1 and 4.2 and the viewer code MUST be served by
  `cookierun.wiki`; language wikis load them from there. No external CDN.
- **FR-014a**: A language wiki MUST hold only a loader, its message pack (FR-014d), the template, its module and its
  documentation; editing the viewer,
  runtimes or store list on `cookierun.wiki` MUST take effect on every language wiki with no edit
  on the language wiki.
- **FR-014b**: If `cookierun.wiki` cannot be reached, players on a language wiki MUST show a
  one-line "viewer unavailable" message; the rest of the page is unaffected.
- **FR-014c**: Temporary failures (timeout, network or CORS failure, store 5xx, runtime or store
  list unreachable) MUST show a "Retry" button that discards those failed downloads and starts
  the player again; permanent failures MUST NOT show it.
- **FR-014d**: The player's buttons and messages MUST use the wiki's content language, from a
  message pack kept on that wiki (English plus its language); any message without a translation
  MUST be shown in English. Adding a language wiki MUST need no change to the core.
- **FR-014e**: On `cookierun.wiki` the default `spine` gadget MUST be the viewer itself (loaded
  by ResourceLoader, doing nothing on pages without a player); only language wikis use the
  loader of FR-014a.
- **FR-015**: Each player MUST pick the runtime from the version recorded in the skeleton. Editors
  never state a version (constitution II).
- **FR-016**: A page MUST download only the runtimes its players need, each at most once.
- **FR-017**: Players of different versions MUST work side by side on one page.
- **FR-018**: The Spine Runtimes license link MUST stay on every player's control bar, showing the
  license of the runtime that player uses.

**Behaviour kept from the current gadget**

- **FR-019**: `animation=`, `animations=`, `skin=` and `fallback=` MUST keep their current meaning.
- **FR-020**: The play/pause controls, pausing off-screen, the "Load SpineViewer" button (now on every device),
  "Open files from computer" and the reduced-motion rule MUST work as they do now.
- **FR-020a**: Once loaded, the player MUST use spec 002's layout (002 FR-004a and FR-004b):
  two control rows; top row Animation and Skin menus with captions (no Set menu: `sets=` stays
  ignored); bottom row play/pause and speed on the left, zoom −/%/+, background picker,
  full screen and a "⋯" menu on the right. The "⋯" menu holds Loop (on by default), "Save PNG",
  "Open files from computer" and the license link (FR-018). Zoom and pan 0.5–8× with wheel,
  drag, pinch and keys; keyboard operable; the bar wraps on narrow screens. Skins named
  `group/name` get one picker per group plus "Other", merged over `default`; an empty
  combination shows a hint. Clips are grouped by the text before the first `/`. The "⋯" menu also
  holds "Save loop" (FR-020b).
- **FR-020b**: "Save PNG" and "Save loop" MUST work as spec 002 FR-027: APNG, WebP, GIF and WebM;
  native size by default (long edge ≤ 2048 px), 12/24/30 fps, current speed, clips ≤ 30 s,
  output ≤ 96 MB; the combined skin is rendered and the view is ignored. The export code MUST
  load only when a reader opens an export, from its own page on `cookierun.wiki`, and keep the
  MIT notices of the SKeyDB-derived muxers and `gifenc`.

**Failures**

- **FR-021**: Every failure MUST show a one-line message in the player box naming the cause (host
  not allowed, bad name, unknown game, file missing, CORS refused, unsupported version, timeout,
  store list broken).
- **FR-022**: Pages with a template call that has a syntax error visible on save (missing
  parameters, a name, set or type breaking FR-007, a `game=` that is not a short game code, a
  `skeleton=`/`atlas=` value that is not an HTTPS URL)
  MUST go into the maintenance category for broken players. Failures only the browser can see
  (unknown game, host not listed, missing file, CORS, unsupported version, timeout) are shown in
  the player box
  only.

**No upload dependency**

- **FR-023**: The viewer MUST NOT use the wiki's upload feature, the file API or file pages.
  Sets uploaded as wiki files are no longer played; such a template call shows the "file missing" or
  "file missing" message like any other unresolved set.
- **FR-024**: Every store MUST allow, through CORS, `cookierun.wiki` and every subdomain of it,
  so a new language wiki works without a store change. The viewer itself MUST work on any
  subdomain of `cookierun.wiki` without a code change.

### Key Entities

- **Game entry**: a short game code (`Crk`, `Crob`, `Crwc`) and the `base` URL of that game's
  folder in an external store. Its host is an allowed host.
- **Store list (configuration page)**: the one page on `cookierun.wiki` holding the game entries
  and the default game, shared by every language wiki. Edited only by interface admins there.
- **Store**: an external bucket that serves Spine exports. Its owner and contact are named on
  `Template:Spine/doc`.
- **Export set**: one skeleton (`.skel` or `.json`), one atlas and its texture pages, addressed
  by name/set/game/type or by two URLs, exported with one Spine version.
- **Runtime**: the Spine player code for one version (3.8, 4.1, 4.2), served by
  `cookierun.wiki` to every language wiki and loaded only when a player needs it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A logged-out reader sees the first frame of an animation within 3 seconds of
  clicking "Load SpineViewer" (or of scrolling to a `preload=yes` player) on a normal broadband
  connection.
- **SC-002**: A page without a player sends 0 requests to any external store and loads 0 bytes of
  runtime code.
- **SC-003**: 100% of test URLs on hosts that are not listed are refused with no network request
  to those hosts.
- **SC-004**: One test set of each of 3.8, 4.1 and 4.2 plays on a single page, and only the
  needed runtimes are downloaded.
- **SC-005**: An editor can add a working player with a single template line and no upload.
- **SC-006**: An interface admin can add or remove a game's folder by editing one page, with no
  code change.

## Assumptions

- Store layout: `<game folder>/<type>/<name>/<set>/<set>.skel|.atlas` plus textures, with
  `<type>` left out when a game does not need it (e.g. `cookierun/cookies/GingerBrave/default/`).
  Sets that do not fit it use full URLs.
- Folders replace the `Crk_` prefix in the store: the game folder plays the role the prefix plays
  for wiki files (constitution v2.3.0, Content & Asset Rules).
- The configuration page is a JSON page in the MediaWiki namespace, protected by the namespace's
  interface-admin rule.
- Store owners set CORS to allow `cookierun.wiki` and its subdomains and serve over HTTPS; the
  viewer cannot fix a store that does not.
- The 4.1 and 4.2 runtimes are added on-wiki by someone who holds a Spine license, like the 3.8
  runtime today. Runtime source is never committed to this repository.
- Uploading files to the store is out of scope; owners use their own tools.
- Pages that use wiki-file sets today keep working only once their sets are copied to the store
  under the matching folders; copying is a one-time manual step outside this feature.
- Readers' IP addresses become visible to the store's operator when a player loads; the owner and
  contact on `Template:Spine/doc` make that operator known.

## Dependencies

- **Constitution v2.3.1**: principle V lets language wikis load code and the store list from
  one home wiki (`cookierun.wiki`); principle I requires the license holder to confirm in writing,
  on the runtime notice page, that the license covers the language wikis before they load it.
- Language wikis read the store list through the home wiki's API with anonymous cross-site
  access, which `cookierun.wiki` already allows (checked 2026-12-06); no admin change is needed.

- **CSP check (done 2026-12-06)**: `cookierun.wiki` and `vi.cookierun.wiki` send no Content
  Security Policy to logged-out readers, so the store can be reached. Still to confirm while
  logged in, and again before launch in case the host adds a policy; if one appears it must
  allow the store host in `connect-src` and `img-src`.
- A Spine license holder to add the 4.1 and 4.2 runtimes on-wiki.
- At least one store with CORS set and one test set per supported version.

## Out of Scope

- Playing sets uploaded as wiki files (removed by this feature).
- Uploading or syncing to the store.
