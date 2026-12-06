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
  type (optional) → character → costume. The game folder is the store's `base`; the editor
  writes the rest as a path, e.g. `{{Spine|cookies/GingerBrave/Default}}`.
- Q: Which failures put a page in the broken-players category on save? → A: Only syntax errors
  the template can see (missing parameters, a bad path, a URL that is not HTTPS). Hosts that are
  not listed, missing files and unsupported versions are shown only in the player box.
- Q: Do language wikis keep their own copy of the gadget, runtimes and store list? → A: No. The
  gadget, runtimes and store list live only on `cookierun.wiki`; language wikis (e.g.
  `vi.cookierun.wiki`) load them from there and keep only a small loader and the template.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Readers watch an animation stored outside the wiki (Priority: P1)

An editor writes `{{Spine|cookies/GingerBrave/Default}}` on a page. Any reader, logged in or not, sees a player
that loads the skeleton, atlas and textures from the wiki's external store and plays the default
animation. Nobody had to upload anything to the wiki.

**Why this priority**: This is the whole point of the change: animations work for every reader
without the wiki's upload feature.

**Independent Test**: Put one export set in the store, list the store on the allowlist page, add
the template to a page and open it logged out. The animation plays.

**Acceptance Scenarios**:

1. **Given** a set at `cookies/GingerBrave/Default` in the default store, **When** a logged-out
   reader opens a page with `{{Spine|cookies/GingerBrave/Default}}`, **Then** the player loads and plays the default animation.
2. **Given** a page with no player, **When** a reader opens it, **Then** the browser downloads no
   runtime code and contacts no external store.
3. **Given** a page with a player below the fold, **When** the reader has not scrolled to it,
   **Then** no request goes to the store until the player comes near the viewport.
4. **Given** a reader without JavaScript or WebGL, **When** they open the page, **Then** they see
   the fallback image or notice instead of a broken box.

---

### User Story 2 - Editors point at any allowlisted URL (Priority: P2)

An editor embeds a set that is not in the default store's naming layout by giving full URLs:
`{{Spine|skeleton=https://assets.example.org/x/a.skel|atlas=https://assets.example.org/x/a.atlas}}`.
It plays if the host is allowlisted and is refused with a clear message if not.

**Why this priority**: Covers test buckets, other stores and sets with irregular paths, but the
path form already serves most pages.

**Independent Test**: Use one URL on an allowlisted host and one on a host that is not listed.
The first plays; the second shows a refusal and makes no request to that host.

**Acceptance Scenarios**:

1. **Given** full URLs on an allowlisted host, **When** the page loads, **Then** the player plays.
2. **Given** a URL whose host is not on the allowlist, **When** the page loads, **Then** the
   player shows "host not allowed" and the reader's browser sends no request to that host.
3. **Given** a URL over plain HTTP, **When** the page loads, **Then** it is refused like a host
   that is not listed.
4. **Given** a template call with a bad path, missing parameters or a URL that is not HTTPS,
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
3. **Given** an editor who sets `version=` on the template, **When** the player loads, **Then**
   that version is used even if detection would pick another.

---

### User Story 4 - Interface admins manage the store allowlist (Priority: P3)

An interface admin adds, changes or removes a store on one on-wiki configuration page. The page
names each store's owner and contact. Changes take effect for readers without a code edit.

**Why this priority**: Needed once to set up and rarely after; the first store can be added
while building US1.

**Independent Test**: Remove a store from the page; its players show "host not allowed" after the
cache refreshes. Add it back; they play again.

**Acceptance Scenarios**:

1. **Given** the configuration page, **When** a user without interface-admin rights tries to
   edit it, **Then** the wiki refuses the edit.
2. **Given** a configuration page with a syntax error, **When** a page with a player loads,
   **Then** every player shows "store list is broken" and none contacts any external host.
3. **Given** a store entry with no owner or contact, **When** the page is checked, **Then** that
   store is treated as not listed.

### Edge Cases

- The store sends no CORS header, or one that does not allow the wiki's origin: the player shows
  "store refused cross-site access" instead of a blank canvas.
- A path contains an empty segment, `..`, `?`, `#`, `\` or a scheme: it is refused before any URL is built.
- An atlas names a texture page whose URL would leave the set's folder or host: refused.
- The skeleton exists but the atlas or a texture returns 404: the player names the missing file.
- A redirect sends a request to a host that is not listed: the player treats it as a failure.
- The wiki's Content Security Policy blocks the store: nothing can be fixed in the gadget; this is
  checked before building (see Dependencies).
- The store is slow or down: the player shows a loading state, then a timeout message; the rest
  of the page is unaffected.
- The same set appears several times on one page: its files are downloaded once.
- Mobile and reduced motion behave as in the current gadget (no autoplay with reduced motion).

## Requirements *(mandatory)*

### Functional Requirements

**Loading and readers**

- **FR-001**: The viewer MUST be on for every reader, logged in or not, on desktop and mobile,
  without opting in through Preferences.
- **FR-002**: A page without a player MUST cause no runtime download and no request to any
  external store.
- **FR-003**: A player MUST request external files only when it comes near the viewport.
- **FR-004**: Readers without JavaScript or WebGL MUST see the fallback image (if given) or a
  short text notice.

**Addressing**

- **FR-005**: `{{Spine|<path>}}` MUST resolve the path against the default store's `base` (the
  game folder): the files are `<base>/<path>/<leaf>.skel` (or `.json`) and
  `<base>/<path>/<leaf>.atlas`, where `<leaf>` is the last path segment (the costume). Textures
  sit beside the atlas.
- **FR-006**: `skeleton=` and `atlas=` MUST accept full HTTPS URLs.
- **FR-007**: A path MUST have 1 to 4 segments separated by `/`. Each segment MUST be non-empty,
  use only letters, digits, space, `_`, `-` and `.`, and not start with a dot (so `..` is
  impossible). Anything else is refused before a URL is built. No `Crk_` or other prefix is added.
- **FR-008**: Texture URLs MUST be resolved relative to the atlas URL and MUST stay on the same
  host as the atlas.

**Allowlist**

- **FR-009**: Before every request (skeleton, atlas, each texture), the viewer MUST check that
  the URL is HTTPS and its host is exactly a listed host; otherwise it MUST NOT send the request
  and MUST show "host not allowed".
- **FR-010**: The allowlist and the default store MUST live on one configuration page on
  `cookierun.wiki` that only interface admins can edit. All language wikis use this page.
- **FR-011**: Each store entry MUST name the host, the owner and a contact; an entry missing any
  of these MUST be ignored.
- **FR-012**: If the configuration page is missing or cannot be read, every player MUST refuse to
  load and no external host is contacted.
- **FR-013**: Store credentials MUST NOT appear in the repository, the configuration page or any
  wiki page.

**Runtimes**

- **FR-014**: The runtimes for Spine 3.8, 4.1 and 4.2 and the viewer code MUST be served by
  `cookierun.wiki`; language wikis load them from there. No external CDN.
- **FR-014a**: A language wiki MUST hold only a loader and the template; editing the viewer,
  runtimes or store list on `cookierun.wiki` MUST take effect on every language wiki with no edit
  on the language wiki.
- **FR-014b**: If `cookierun.wiki` cannot be reached, players on a language wiki MUST show a
  one-line "viewer unavailable" message; the rest of the page is unaffected.
- **FR-015**: Each player MUST pick the runtime from the version recorded in the skeleton, unless
  the editor sets `version=` (accepted values: 3.8, 4.1, 4.2).
- **FR-016**: A page MUST download only the runtimes its players need, each at most once.
- **FR-017**: Players of different versions MUST work side by side on one page.
- **FR-018**: The Spine Runtimes license link MUST stay on every player's control bar, showing the
  license of the runtime that player uses.

**Behaviour kept from the current gadget**

- **FR-019**: `animation=`, `animations=`, `skin=` and `fallback=` MUST keep their current meaning.
- **FR-020**: The play/pause controls, the limit on players playing at once, pausing off-screen
  and the reduced-motion rule MUST work as they do now.

**Failures**

- **FR-021**: Every failure MUST show a one-line message in the player box naming the cause (host
  not allowed, bad path, file missing, CORS refused, unsupported version, timeout, store list
  broken).
- **FR-022**: Pages with a template call that has a syntax error visible on save (missing
  parameters, a path breaking FR-007, a `skeleton=`/`atlas=` value that is not an HTTPS URL)
  MUST go into the maintenance category for broken players. Failures only the browser can see
  (host not listed, missing file, CORS, unsupported version, timeout) are shown in the player box
  only.

**No upload dependency**

- **FR-023**: The viewer MUST NOT use the wiki's upload feature, the file API or file pages.
  Sets uploaded as wiki files are no longer played; such a template call shows the "bad path" or
  "file missing" message like any other unresolved set.
- **FR-024**: Every store MUST allow, through CORS, the origin of each wiki that embeds it: the
  main domain and each language subdomain in use.

### Key Entities

- **Store**: an external bucket that serves Spine exports. Has a host, an owner, a contact and an
  optional note. One store is the default for path addressing; its `base` is the game folder.
- **Store list (configuration page)**: the one page on `cookierun.wiki` holding all stores and
  the default, shared by every language wiki. Edited only by interface admins there.
- **Export set**: one skeleton (`.skel` or `.json`), one atlas and its texture pages, addressed
  by a path or by two URLs, exported with one Spine version.
- **Runtime**: the Spine player code for one version (3.8, 4.1, 4.2), served by
  `cookierun.wiki` to every language wiki and loaded only when a player needs it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A logged-out reader sees the first frame of an animation within 3 seconds of
  scrolling to it on a normal broadband connection.
- **SC-002**: A page without a player sends 0 requests to any external store and loads 0 bytes of
  runtime code.
- **SC-003**: 100% of test URLs on hosts that are not listed are refused with no network request
  to those hosts.
- **SC-004**: One test set of each of 3.8, 4.1 and 4.2 plays on a single page, and only the
  needed runtimes are downloaded.
- **SC-005**: An editor can add a working player with a single template line and no upload.
- **SC-006**: An interface admin can add or remove a store by editing one page, with no code
  change.

## Assumptions

- Recommended store layout: `<game>/<type>/<character>/<costume>/<costume>.skel|.atlas|.png`,
  with `<type>` left out when a game does not need it (e.g. `cookierun/cookies/GingerBrave/Default/`).
  The gadget only checks the path rules in FR-007; the layout itself is a convention for store
  owners. Sets that do not fit it use full URLs.
- Folders replace the `Crk_` prefix in the store: the game folder plays the role the prefix plays
  for wiki files. This needs a PATCH note in the constitution's naming rule during planning.
- The configuration page is a JSON page in the MediaWiki namespace, protected by the namespace's
  interface-admin rule.
- Store owners set CORS to allow the wiki's origin and serve over HTTPS; the viewer cannot fix a
  store that does not.
- The 4.1 and 4.2 runtimes are added on-wiki by someone who holds a Spine license, like the 3.8
  runtime today. Runtime source is never committed to this repository.
- Uploading files to the store is out of scope; owners use their own tools.
- Pages that use wiki-file sets today keep working only once their sets are copied to the store
  under the matching path; copying is a one-time manual step outside this feature.
- Readers' IP addresses become visible to the store's operator when a player loads; the allowlist
  page's owner and contact fields make that operator known.

## Dependencies

- **Constitution amendment (before planning)**: principle V says runtimes and wrappers are
  "served by the wiki itself". Loading them on language wikis from `cookierun.wiki` needs an
  amendment allowing a sibling wiki of the same project and license holder to serve them. The
  license holder must also confirm the Spine license covers the language wikis.
- `cookierun.wiki` must let its language wikis load the viewer code and read the store list
  across subdomains (for example by allowing them as cross-site request origins).

- **CSP check (done 2026-12-06)**: `cookierun.wiki` and `vi.cookierun.wiki` send no Content
  Security Policy to logged-out readers, so the store can be reached. Still to confirm while
  logged in, and again before launch in case the host adds a policy; if one appears it must
  allow the store host in `connect-src` and `img-src`.
- A Spine license holder to add the 4.1 and 4.2 runtimes on-wiki.
- At least one store with CORS set and one test set per supported version.

## Out of Scope

- Playing sets uploaded as wiki files (removed by this feature).
- Uploading or syncing to the store, rendering frames, GIFs or videos.
