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

"Random" picks one part (or none, where a group allows none) in every group at once; "Reset"
goes back to the starting combination.

**Why this priority**: fun and quick exploration, but the builder works without it.

**Independent Test**: press Random several times and see different full outfits; press Reset and
see the starting outfit again.

**Acceptance Scenarios**:

1. **Given** a loaded builder, **When** the reader presses "Random", **Then** every group gets a
   new pick at once and the stage shows a character that draws something.
2. **Given** any combination, **When** the reader presses "Reset", **Then** the combination the
   player started with (from `parts=`, the link, or `default` alone) is restored.

---

### Edge Cases

- `parts=` or a link names a part that the set does not have: that entry is dropped with a
  console warning, as 004 does for unknown animations and skins; the rest still apply.
- `parts=` names two parts of the same group: the last one wins.
- A combination draws nothing: the 004 hint shows; Random never produces such a combination
  unless every group allows only "None".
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
- **FR-002**: Each part picture MUST show that part alone (on the character's default look where
  the part needs a body to be seen), rendered in the reader's browser from the set itself; no
  picture files are added to the store or the wiki for this feature.
- **FR-003**: Picking a part MUST replace that group's previous part and update the stage; the
  chosen part MUST be visibly marked and exposed as selected to assistive technology.
- **FR-004**: Groups and parts MUST be keyboard operable (Tab between groups, arrow keys within a
  grid, Enter/Space to choose) and each picture MUST have an accessible name (`group/name`).
- **FR-005**: Pictures MUST be made only after the reader loads the player, and only for groups
  the reader can see or opens, so a load does not stall on drawing every part.

**Builder page**

- **FR-006**: An editor MUST be able to place a builder with the existing template plus one new
  optional parameter, `layout=builder`; without it the player keeps 004's layout.
- **FR-007**: The builder layout MUST put a large stage on the left and the part groups on the
  right on wide screens, and stack them (stage first) on narrow screens.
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

- **FR-014**: "Random" MUST choose a part for every group at once, with "None" allowed only in
  groups where the starting combination had none, and MUST avoid combinations that draw nothing.
- **FR-015**: "Reset" MUST restore the starting combination (from `parts=`/link, else `default`
  alone).

**Kept from 004**

- **FR-016**: Click-to-load, `preload=`, allowlist, retry, reduced motion, pausing off screen and
  the license link MUST behave as in 004; the builder adds no request before the reader loads.
- **FR-017**: `parts=` and `layout=` MUST be checked on save by `Module:Spine` (each entry a valid
  `group/name` of folder-rule names; `layout` only `builder`), putting the page in the broken
  players category otherwise.

### Key Entities

- **Part**: one skin named `group/name`; belongs to one group.
- **Group**: the text before the last `/` of a part name; holds parts and "None".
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

## Assumptions

- My Cookie sets are 4.2 OvenBreak exports already in the store under `Crob/mycookie/My Cookie/<set>/`
  as for 004; no new upload or renaming.
- The builder page itself is an ordinary wiki page holding `{{Spine|My Cookie|lobby|game=Crob|type=mycookie|layout=builder}}`;
  which page and set is an editorial choice.
- Links carry the combination in the page URL; nothing is saved on the server or in an account.
- Part pictures are drawn by the same runtime that plays the set; no thumbnails are stored.
- Group order and display names are the skin names as exported; translations of group names
  are out of scope.

## Dependencies

- Spec 004 gadget (store, runtimes, group skin pickers, exports) deployed on `cookierun.wiki`.
- `Module:Spine` and `Template:Spine` from 004.

## Out of Scope

- Saving combinations to an account or a gallery page; voting or listing popular outfits.
- Color tinting of parts beyond what the skins contain.
- Builders for other games' rigs (the feature works for any set with `group/name` skins, but only
  My Cookie is tested).
