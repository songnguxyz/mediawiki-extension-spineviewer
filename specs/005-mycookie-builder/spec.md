# Feature Specification: My Cookie builder

**Feature Branch**: `005-mycookie-builder`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "005: Trình dựng MyCookie (My Cookie builder) cho Cookie Run Wiki, xây trên gadget Spine của 004 (store ngoài, runtime 4.2 OvenBreak, bộ chọn trang phục theo nhóm group/name đã có). Thêm: (1) lưới ảnh thu nhỏ cho từng nhóm bộ phận (dough, eye, hair, …) để bấm chọn thay vì menu thả xuống; (2) lưu và chia sẻ tổ hợp: sao chép liên kết và sao chép mã wiki {{Spine|My Cookie|<set>|game=Crob|parts=...}} để dán vào trang, player đọc parts= để hiện đúng tổ hợp; (3) nút ngẫu nhiên và đặt lại về mặc định; (4) một trang dựng riêng với khung lớn (nhân vật bên trái, các nhóm bộ phận bên phải). Giữ nguyên ràng buộc constitution: không đưa runtime hay tài nguyên game vào repo, tải theo yêu cầu người đọc, khả năng truy cập bàn phím."

## Context

OvenBreak's My Cookie is one skeleton whose skins are parts named `group/name` (`dough/…`,
`eye/…`, `hair/…`, about 13 groups). Spec 004 (FR-020a) already plays it: one drop-down per
group, at most one part per group, merged over `default`, and a hint while the combination
draws nothing. This feature turns that into a builder readers enjoy using and can share.

"Part" below means one skin of a group; "combination" means the chosen part of each group (or
none).

## Clarifications

### Session 2026-12-08

- Q: How wide is a player by default? → A: The full width of the content column, 16:9; `width=`
  (spec 002's parameter, ignored by 004) makes it smaller, `height=` sets another height.
- Q: How does one player show a character's several sets (default, portrait, costumes)? → A: With
  spec 002's `sets=` parameter: a Set menu lists the main set and the extra sets; a set downloads
  only when picked. The store keeps every set of a character, costumes included, as a set folder
  under that character (`<game>/<type>/<name>/<set>/`).

- Q: What does each part picture show? → A: Only that part, cropped tight to its own drawing and
  scaled to fill the tile (so small parts such as eyes are easy to tell apart).

- Q: Which groups may Random leave empty? → A: None: Random picks one part in every group
  ("Other" included, except `default`, which is always the base), never "None".
- Q: Is an unfinished combination kept when the reader leaves the builder and comes back? → A: Yes,
  in the reader's own browser (last combination per builder page and set). A link wins over it;
  "Reset" returns to the page's starting combination, not the remembered one.
- Q: Should the narrow builder grow after Load? → A: No (2026-12-09): fixed 10:16 box from page load, groups scroll inside.
- Q: Should a full-width player be capped in height (compared with ModelViewer)? → A: Yes
  (2026-12-09): the 16:9 box is at most 70% of the window height unless `height=` is given.
- Q: Where does "Load SpineViewer" sit before loading? → A: Centred in the reserved box, under the
  character's name.
- Q: Can readers scrub through a clip? → A: Yes: a position slider with the time (e.g.
  "1.20 / 2.50 s") in the bottom row; the zoom % button is labelled "Reset view" and resets zoom
  and pan.
- Q: Why do straight-alpha sets show fringes when magnified? → A: Linear filtering on straight-alpha texels; the gadget premultiplies straight textures at upload and draws premultiplied (2026-12-09).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Readers dress My Cookie on a builder page (Priority: P1)

A reader opens the builder page, clicks "Load SpineViewer", and sees a large stage on the left
and the part groups on the right. Each group shows its parts as a grid of small pictures; a
click (or Enter/Space) puts that part on the character at once.

**Why this priority**: it is the feature; the other stories build on it.

**Independent Test**: on the builder page, load the player, pick one part in each of three
groups by clicking pictures, and check the stage shows them.

**Acceptance Scenarios**:

1. **Given** the builder page, **When** the reader clicks "Load SpineViewer", **Then** a large
   stage shows the character and every part group is listed with a picture for each part and a
   "None" choice.
2. **Given** a loaded builder, **When** the reader picks a part picture, **Then** the stage shows
   that part within 1 s and the picture is marked as chosen; the group's previous part is
   removed.
3. **Given** a loaded builder, **When** the reader uses only the keyboard, **Then** every group
   and every part can be reached and chosen, and the chosen part is announced by name.
4. **Given** a narrow (phone) screen, **When** the builder loads, **Then** the stage comes first
   and the groups follow below it, with no sideways scrolling.

---

### User Story 2 - Readers share a combination (Priority: P2)

A reader who likes a combination copies a link to it, or copies ready wikitext to put on a page.
Anyone opening the link sees the same combination; an editor who pastes the wikitext gets a
player showing it.

**Why this priority**: sharing is what makes a builder worth a page on the wiki, and the
wikitext lets editors show outfits in articles.

**Independent Test**: build a combination, copy the link, open it in a private window, load the
player and compare; paste the copied wikitext into a sandbox and preview it.

**Acceptance Scenarios**:

1. **Given** a combination, **When** the reader presses "Copy link", **Then** a link to the
   builder page holding the combination is on the clipboard and a short confirmation appears.
2. **Given** that link, **When** someone opens it and loads the player, **Then** the same parts
   are chosen and shown.
3. **Given** a combination, **When** the reader presses "Copy wikitext", **Then** text of the
   form `{{Spine|My Cookie|<set>|game=Crob|parts=<group/name>,<group/name>,…}}` is on the
   clipboard.
4. **Given** a page with that wikitext, **When** a reader loads its player, **Then** it shows the
   listed parts, and the skin pickers start on them.

---

### User Story 3 - Readers try random outfits and start over (Priority: P3)

"Random" picks one part in every group at once; "Reset"
goes back to the starting combination.

**Why this priority**: fun and quick exploration, but the builder works without it.

**Independent Test**: press Random several times and see different full outfits; press Reset and
see the starting outfit again.

**Acceptance Scenarios**:

1. **Given** a loaded builder, **When** the reader presses "Random", **Then** every group gets a
   part (never "None") at once and the stage shows a character that draws something.
2. **Given** any combination, **When** the reader presses "Reset", **Then** the combination the
   player started with (from `parts=`, the link, or `default` alone) is restored.

---

### User Story 4 - One player for all of a character's sets (Priority: P2)

An editor writes `{{Spine|Boucheael|ingame|sets=portrait, acquire 05, costume Moonlight}}`. Readers
get one full-width player with a Set menu; picking a set loads it in the same player, with its own
animations and skins.

**Why this priority**: character pages show costumes and portraits without one player each.

**Independent Test**: on a sandbox with that call, load the player, switch through every set and
check each plays; check the network shows a set downloaded only when picked.

**Acceptance Scenarios**:

1. **Given** a player with `sets=`, **When** it loads, **Then** a Set menu lists the main set then
   the extra sets in the written order, and only the main set is downloaded.
2. **Given** a loaded player, **When** the reader picks another set, **Then** it replaces the
   stage in place, keeping speed, loop, zoom and background; animation and skin reset to that
   set's defaults.
3. **Given** sets of different Spine versions, **When** the reader switches between them, **Then**
   each plays with its own runtime.
4. **Given** a set in `sets=` that is missing from the store, **When** it is picked, **Then** the
   004 "file not found" message shows in the player with the Set menu still usable.

---

### User Story 5 - Players use the page width (Priority: P2)

A player fills the content column by default (16:9), so animations are not squeezed into 400px.

**Independent Test**: a page with `{{Spine|…}}` on a wide screen and on a phone: the player spans
the column in both, with no sideways scrolling; `width=400px` gives the old size.

**Acceptance Scenarios**:

1. **Given** no `width=`, **When** the page renders, **Then** the placeholder (fallback included)
   is as wide as the content column with a 16:9 box, so the page does not jump when it loads.
2. **Given** `width=400px` (or `60%`) and/or `height=300px`, **When** the page renders, **Then** the
   player uses those sizes, never wider than the column.

---

### Edge Cases

- `sets=` repeats the main set or a set twice: duplicates are dropped.
- Switching set while a set is still loading: the last pick wins; earlier downloads are discarded.
- `sets=` on the builder: the Set menu shows; each set gets its own part grids and its own
  remembered combination (FR-019).

- `parts=` or a link names an unknown part, or two parts of one group: see FR-013; the rest still
  apply.
- A combination draws nothing: the 004 hint shows; Random never produces such a combination.
- Clipboard is not available (old browser, permission refused): the text is shown selected in a
  box so the reader can copy it by hand.
- A link is opened by a reader who never clicks "Load SpineViewer": nothing loads; the
  combination applies once they do.
- The builder page is opened on a set that has no `group/name` skins: the builder shows the plain
  player of 004 with no part grids.
- Reduced motion: the builder follows 004 (starts paused unless loaded by an explicit click).
- Several builders on one page: each keeps its own combination; a link names one of them.

## Requirements *(mandatory)*

### Functional Requirements

**Part grids**

- **FR-001**: For a set with `group/name` skins, the builder MUST show every group with one
  picture per part plus a "None" choice, and an "Other" group for ungrouped skins (004 FR-020a).
  `default` gets no tile: it is always the base under every combination.
- **FR-002**: Each part picture MUST show only that part, cropped to the bounds of its own
  attachments and scaled to fill the tile, drawn in the reader's browser from the set itself; no
  picture files are added to the store or the wiki for this feature. A part that draws nothing on
  its own shows its name instead of a picture.
- **FR-003**: Picking a part MUST replace that group's previous part and update the stage; the
  chosen part MUST be visibly marked and exposed as selected to assistive technology.
- **FR-004**: Groups and parts MUST be keyboard operable (Tab between groups, arrow keys within a
  grid, Enter/Space to choose) and each picture MUST have an accessible name (`group/name`).
- **FR-005**: Pictures MUST be made only after the reader loads the player, and only for groups
  the reader can see or opens, so a load does not stall on drawing every part.

**Builder page**

- **FR-006**: An editor MUST be able to place a builder with the existing template and the optional
  parameter `layout=builder`; without it the player keeps 004's layout. (005 adds `parts`, `layout`,
  `sets`, `width` and `height` in all; see contracts/template.md.)
- **FR-007**: The builder layout MUST put a large stage on the left and the part groups on the
  right on wide screens, and stack them (stage first) on narrow screens (box narrower than 720 px).
  The narrow builder MUST keep a fixed 10:16 box from page load (the core sets the stacked state
  before Load), with a square stage on top and the groups scrolling inside the box: no layout shift
  on Load, no page growth. An explicit `height=` still wins.
- **FR-008**: The builder MUST keep every 004 player control (animation, speed, zoom, background,
  full screen, "⋯" menu with exports); exports render the current combination.

**Combinations and sharing**

- **FR-009**: The template MUST accept a new optional parameter `parts=`: a comma list of
  `group/name` skin names; the player MUST start with those parts over `default`. `parts=` and
  `skin=` together: `skin=` is applied first, then `parts=`.
- **FR-010**: "Copy link" MUST put on the clipboard a link to the current page that carries the
  combination (and the set), such that opening it and loading the player restores it.
- **FR-011**: "Copy wikitext" MUST put on the clipboard a `{{Spine}}` call with the name, set,
  game, type (when used) and `parts=` of the current combination, in group order.
- **FR-012**: When the clipboard cannot be used, the text MUST be shown selected for manual copy.
- **FR-013**: Unknown parts in `parts=` or a link MUST be dropped with a console warning; two parts
  of one group: the last wins.

**Random and reset**

- **FR-014**: "Random" MUST choose one part in every group at once, never "None", and MUST avoid
  combinations that draw nothing.
- **FR-015**: "Reset" MUST restore the page's starting combination (`parts=`, else `default`
  alone).
- **FR-016**: A builder MUST remember the reader's last combination in the reader's browser (per
  page, player and set) and start with it on the next visit. Precedence on start: link > remembered
  > `parts=` > `default`. If the browser refuses storage, the builder works without remembering.

**Size and sets**

- **FR-017**: Without `width=`, a player MUST be as wide as the content column with a 16:9 box;
  `width=` (CSS length in `px` or `%`) and `height=` (`px`) MUST override it, never exceeding the
  column. Without `height=`, the box MUST be at most 70% of the window height (the stacked builder
  of FR-007 excepted). The size MUST apply before the player loads (fallback and "Load SpineViewer" included).
  This amends spec 002 FR-001 (`width`/`height` default 400 px each): the extension MUST adopt the
  same defaults and value forms, so moving between gadget and extension changes no player's size
  (constitution II).
- **FR-018**: `sets=` (comma list of set folder names, folder-name rule) MUST add a Set menu
  listing the main set then those sets; duplicates dropped. A set MUST download only when picked.
- **FR-019**: Picking a set MUST rebuild the stage in place with that set's runtime, keeping
  speed, loop, zoom and background; animation and skin reset to the set's start values
  (`animation=`, `skin=`, `parts=` apply to the main set only). On a builder, the parts shown are
  that set's remembered combination if any (FR-016), else its start values; a plain player always
  uses the start values.
- **FR-020**: A link (FR-010) and copied wikitext (FR-011) MUST name the set shown.

**Kept from 004**

- **FR-021**: Click-to-load, `preload=`, allowlist, retry, reduced motion, pausing off screen and
  the license link MUST behave as in 004; the builder adds no request before the reader loads.
- **FR-023**: Before loading, the "Load SpineViewer" button MUST sit centred in the reserved box,
  under the character's name (and over the fallback image when there is one).
- **FR-024**: The bottom row MUST have a position slider for the current clip with the time shown
  as `<current> / <length> s`; dragging it or using its keys (arrows, Home, End) poses the clip at
  that time, pausing playback while dragging and resuming after if it was playing; it has an
  accessible name and value text. On narrow players it MAY take its own row.
- **FR-025**: The zoom % button MUST be named "Reset view" (title and accessible name) and reset
  both zoom and pan.
- **FR-022**: `parts=`, `layout=`, `sets=`, `width=` and `height=` MUST be checked on save by `Module:Spine` (each entry a valid
  `group/name` of folder-rule names; `layout` only `builder`), putting the page in the broken
  players category otherwise.

### Key Entities

- **Part**: one skin named `group/name`; belongs to one group.
- **Group**: the text before the last `/` of a part name; holds parts and "None".
- **Set list**: the main set (`2`) followed by `sets=`; each set is one folder with its own
  skeleton, atlas, textures and Spine version.
- **Combination**: at most one part per group, merged over `default`; written as a comma list in
  group order, used by `parts=`, links and copied wikitext.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can dress the character with a chosen part in five groups in under 1 minute
  on the builder page.
- **SC-002**: The stage reflects a new pick in under 1 second on a mid-range laptop and phone.
- **SC-003**: The first part pictures appear within 3 seconds of the player loading.
- **SC-004**: 100% of combinations copied as a link or wikitext reopen with exactly the same parts.
- **SC-005**: A page without a player, or with an unloaded builder, makes no store or runtime
  request (as 004).
- **SC-006**: Every builder control can be operated with the keyboard alone.
- **SC-007**: Switching set shows the new set within 3 seconds after its files are downloaded,
  and a page with `sets=` downloads nothing for sets that are never picked.

## Assumptions

- My Cookie sets are 4.2 OvenBreak exports already in the store under `Crob/mycookie/My Cookie/<set>/`
  as for 004; no new upload or renaming.
- The builder page itself is an ordinary wiki page holding `{{Spine|My Cookie|lobby|game=Crob|type=mycookie|layout=builder}}`;
  which page and set is an editorial choice.
- Links carry the combination in the page URL; the last combination is also kept in the reader's
  browser; nothing is saved on the server or in an account.
- Part pictures are drawn by the same runtime that plays the set; no thumbnails are stored.
- Group order and display names are the skin names as exported; translations of group names
  are out of scope.

## Dependencies

- The store keeps costumes as set folders of their character (to agree with store owners).
- Spec 004 gadget (store, runtimes, group skin pickers, exports) deployed on `cookierun.wiki`.
- `Module:Spine` and `Template:Spine` from 004.

## Out of Scope

- Saving combinations to an account or a gallery page; voting or listing popular outfits.
- Color tinting of parts beyond what the skins contain.
- Builders for other games' rigs (the feature works for any set with `group/name` skins, but only
  My Cookie is tested).
