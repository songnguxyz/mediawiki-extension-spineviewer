# Feature Specification: Spine animation gadget MVP for Cookie Run Wiki

**Feature Branch**: `001-spine-gadget-mvp`

**Created**: 2026-12-01

**Status**: Complete (live rollout tasks T002, T006, T028–T038 left open: blocked on host whitelist and licence holder)

## Clarifications

### Session 2026-12-01

- Q: What do readers without the gadget see in place of a player? → A: A short text notice pointing to the gadget in preferences.
- Q: Who may turn the gadget on? → A: Administrators (sysop) and above only, from preferences (default off); amended 2026-12-01, replacing "any logged-in user".
- Q: What does `{{Spine}}` take? → A: The base name as an unnamed parameter; `skeleton=`/`atlas=` are optional overrides.
- Q: Default background? → A: Transparent (Pisces).
- Q: File names? → A: The game's file ID with `Crk_` in front (`Crk_cookie0679.skel`); the character's name goes only in `{{Spine file|character=}}`.
- Q: Default clip? → A: `idle` if present, else the first clip.
- Q: Where does the accessible name's character come from, given ID file names? → A: The gadget reads `character=` from the skeleton's file page (no new template parameter).
- Q: Hide clips by default in the MVP? → A: No; all clips are offered, and editors narrow with `animations=`.
- Q: Which runtime? → A: Matches 3.8.99 data; pinned to spine-ts `3.8` branch commit `8b4844b`. Its player does not fall back on an unknown clip or skin, so those now show an error.
- Q: How big is the player on narrow screens such as phones? → A: A 400×400 square that shrinks to the available width and stays square; the character is fitted inside, and the rest is transparent.
- Q: Does the MVP player need a playback speed control? → A: Yes: a keyboard-operable choice of 0.25×, 0.5×, 1× and 2×, starting at 1×.
- Q: Must the player work in the wiki's mobile view? → A: Yes: both desktop (Vector) and mobile view (MobileFrontend + Timeless), with the same features; the gadget is enabled from desktop preferences.
- Q: Should pages whose `{{Spine}}` names a missing skeleton or atlas be flagged during the MVP? → A: Yes: the template checks both files with `#ifexist` and adds the page to `Category:Pages with broken Spine players`, the category the extension will also use.
- Q: On phones, should players load by themselves or wait for a tap? → A: In mobile view, every player waits for a tap on a "Load animation" button before downloading anything; desktop view loads when scrolled into view.
- Q: Does the bot need an approved list of announced characters? → A: No. Only trusted dataminers upload and they are responsible for not uploading unannounced characters; the bot takes the character name as an argument for each run.

### Session 2026-12-02

- Q: Can a tester play Spine files from their own computer without uploading them? → A: Yes (Pisces). Every player gets an "Open files from computer" button; `{{Spine}}` with no parameters now outputs an empty player that only has this button, instead of the error box. Same audience as the gadget (administrators who opted in). Purpose: avoid depending on the host's upload rules, and a test tool. The files stay in the tester's browser; nothing is uploaded and nobody else sees them, so articles still need uploaded files.
- Q: Where should the Spine Runtimes License text appear for readers? → A: In the console once per page, and in a dialog opened from a very small link on each player (Pisces). Native `<dialog>` with Codex classes, since CSS-only Codex has no dialog and OOUI windows are heavy.
- Q: Should the player's controls use OOUI or Codex? → A: Codex, CSS-only (`codex-styles`, in core since 1.41; no Vue). OOUI is in maintenance mode and heavier for a few buttons and selects.

**Input**: User description: "Spine viewer extension technical spec for Cookie Run Wiki (Nov 28, 2026), Milestone 0 only: a gadget that plays Cookie Run: Kingdom animations for opted-in testers, using one runtime branch (3.8), no extension code, and the `{{Spine}}` template that the later extension will take over."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tester watches a Kingdom character animate on a wiki page (Priority: P1)

A tester who has turned on the Spine gadget opens a character page that uses `{{Spine}}`. Instead of a static image or GIF, they see the character animating, can pause it, and can switch to another animation or skin.

**Why this priority**: This is the whole point of the MVP: proving that Cookie Run: Kingdom (`Crk_`) exports play from ordinary wiki files on real pages.

**Independent Test**: With one uploaded `Crk_` set and one page calling `{{Spine}}`, a tester with the gadget enabled sees the animation play, and can pause it and change animation and skin.

**Acceptance Scenarios**:

1. **Given** a tester with the gadget enabled and a page with `{{Spine}}` naming an uploaded `Crk_` set, **When** the player scrolls into view, **Then** the chosen animation (or `idle` if the skeleton has it, else the first clip) plays with the chosen skin (or `default`).
2. **Given** a playing player, **When** the tester uses play/pause, **Then** it pauses and resumes at the same point.
3. **Given** a player whose set has several clips and skins, **When** the tester picks another clip or skin, **Then** the player switches to it without reloading the page.
4. **Given** a playing player, **When** the tester picks 0.5× in the speed picker, **Then** the animation plays at half speed, and the speed stays the same when the clip or skin changes.
5. **Given** `animations=` lists some clips, **When** the tester opens the animation picker, **Then** only those clips appear, in the listed order.
6. **Given** a playing player, **When** it scrolls out of view or the browser tab is hidden, **Then** it pauses, and it resumes when visible again.
7. **Given** a tester whose system asks for reduced motion, **When** the page loads, **Then** every player starts paused on its first frame with a visible play button.
8. **Given** a keyboard-only tester, **When** they tab through the player, **Then** play/pause and the animation, skin and speed pickers can be reached and used, and the player announces an accessible name made of the character and the animation.
9. **Given** a tester in the wiki's mobile view, **When** a page with players loads and is scrolled, **Then** no animation data is downloaded until they tap a player's "Load animation" button, and only that player then loads and plays.

---

### User Story 2 - Editor adds an animation to a page without knowing the Spine version (Priority: P1)

An editor adds `{{Spine}}` to a page with the character's file names, an optional animation, clip list and skin. They never state a Spine version, and the wikitext they write keeps working unchanged when the extension later replaces the gadget.

**Why this priority**: Pages written during the MVP must never need editing later; the template's interface is the contract between the MVP and every later milestone.

**Independent Test**: An editor adds `{{Spine}}` to a sandbox page using only the documented parameters; it renders for testers, and nothing in the wikitext refers to the gadget or to a Spine version.

**Acceptance Scenarios**:

1. **Given** the documented parameters (an unnamed file ID, or `skeleton`/`atlas`, plus `animation`, `animations`, `skin`), **When** an editor saves a page using them, **Then** the page renders a player placeholder for testers with those values.
2. **Given** a page using `{{Spine}}`, **When** the template is later switched to the extension's tag, **Then** the page's wikitext needs no change.
3. **Given** a reader who has not enabled the gadget, **When** they view a page with `{{Spine}}`, **Then** they see a short text notice in place of the player saying the animated preview is being tested and will be available to all readers later, with a pointer for administrators to Preferences → Gadgets on the desktop site, and no Spine runtime is loaded for them.

---

### User Story 3 - Bot uploads the first batch of Kingdom exports (Priority: P2)

Dataminers hand over exported `Crk_` sets. A bot uploads them as ordinary wiki files under the naming convention, with a standard description template, so every set can be played by `{{Spine}}`.

**Why this priority**: The player needs real files to show; without a first batch there is nothing to test, but the batch can follow the player once one hand-uploaded set exists.

**Independent Test**: After the batch run, every uploaded set plays on a test page, and re-running the bot uploads nothing new.

**Acceptance Scenarios**:

1. **Given** an exported set (skeleton, atlas, textures) for a released character, **When** the bot runs, **Then** each file keeps the game's file name with `Crk_` in front (e.g. `cookie0679.skel` → `Crk_cookie0679.skel`; textures are named the same way, which matches the page name in the atlas), with `{{Spine file|game=|character=|source=datamine}}` filled in.
2. **Given** a file whose content hash matches an existing upload, **When** the bot runs, **Then** it skips that file.
3. **Given** an updated export of an existing character, **When** the bot runs, **Then** the changed files go up as new revisions under the same names and pages using them update without edits.

---

### User Story 4 - Licence holder publishes the runtime under their licence (Priority: P2)

The team member who holds the Spine Editor licence creates the runtime gadget page, and the wiki has a page with the exact licence notice for the pinned 3.8 runtime release, reachable from the gadget description.

**Why this priority**: Without this, integrating the runtime on a public wiki is not permitted under the Spine Runtimes License; it gates turning the gadget on at all, but is a one-time setup step.

**Independent Test**: The runtime gadget page's first revision is by the licence holder, it states that the wiki's content licence does not apply to it, and the notice page exists and is linked.

**Acceptance Scenarios**:

1. **Given** the gadget is being set up, **When** the runtime gadget page is created, **Then** its creator is the licence holder and the page opens with the Spine Runtimes License header and a statement that the wiki's content licence does not apply.
2. **Given** the pinned 3.8 release, **When** a tester opens the gadget description, **Then** it links to a notice page holding that release's exact licence text.

---

### User Story 5 - Tester plays Spine files from their own computer (Priority: P2)

A tester has a Spine 3.8 export on their computer and wants to see it play without uploading anything to the wiki. They press "Open files from computer" on any player, or on an empty `{{Spine}}` placed on a test page, pick the skeleton, atlas and textures, and the set plays in that player.

**Why this priority**: It lets testers check exports while the host has not yet allowed `.skel`/`.atlas` uploads, and before running the bot.

**Independent Test**: Put `{{Spine}}` with no parameters on a test page, open the three `cookie0679` files from disk, and watch the set play; reload the page and see the player empty again.

**Acceptance Scenarios**:

1. **Given** a tester with the gadget on, **When** they view a page with `{{Spine}}` and no parameters, **Then** they see an empty square player with an "Open files from computer" button and no error.
2. **Given** that empty player, **When** they pick a `.skel` (or `.json`), an `.atlas` and every texture the atlas names, **Then** the set plays with the same controls as an uploaded set, and nothing is sent to the wiki.
3. **Given** a player showing an uploaded set, **When** the tester opens files from their computer, **Then** that player switches to the local set; other players and the page are unchanged, and a reload brings back the uploaded set.
4. **Given** a reader without the gadget, **When** they view a page with an empty `{{Spine}}`, **Then** they see the same text notice as for any other player.

---

### Edge Cases

- Local files missing a part (no skeleton, no atlas, or a texture the atlas names was not picked): the player shows a plain message naming what is missing and does not try to play.
- Local files of any name may be opened; the `Crk_` prefix rule (FR-002) applies only to files on the wiki.

- Skeleton or atlas file named in `{{Spine}}` does not exist: the player shows a plain message naming the missing file, and the page is listed in `Category:Pages with broken Spine players` for everyone (FR-018).
- A texture named in the atlas is not on the wiki: the player shows a plain message naming the texture and the file names it tried (`Crk_` + atlas name, then the name as written).
- The file is not Spine 3.8 data (for example a 4.x export uploaded under `Crk_`): the player shows a general load error rather than playing something wrong.
- `skeleton=` or `atlas=` names a file without the `Crk_` prefix: the player shows an error box saying only `Crk_` files are supported in this version, and does not try to load it (FR-002).
- `animation=` or `skin=` names a clip or skin the set does not have, or `animation=` is not in `animations=`: the player shows an error box naming the clip or skin (the runtime does not fall back; see research R9).
- Screen narrower than 400 px (phones): the box shrinks to the screen width and stays square, with no horizontal scroll.
- Many `{{Spine}}` calls on one page: players off screen do not run; only those in view animate.
- Mobile view (MobileFrontend): each player shows a "Load animation" button and downloads nothing until tapped; once loaded it behaves as on desktop. A tester who enabled the gadget on desktop gets it on mobile too.
- Browser without WebGL or JavaScript: no player starts; the reader sees the same text notice as a non-tester.
- The atlas names a texture whose first letter is lower case: lookup still succeeds because the `Crk_` prefix absorbs the forced capital letter.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The gadget MUST be off by default and available only to administrators (sysop) and above, who MAY opt in from their preferences; it MUST NOT appear in the preferences of other users, and logged-out readers and non-administrators never get the player.
- **FR-002**: The gadget MUST play Spine 3.8 exports of files whose names start with `Crk_`, and MUST NOT attempt files of any other prefix or version.
- **FR-003**: `{{Spine}}` MUST accept the game's file ID as its first unnamed parameter (e.g. `{{Spine|cookie0679}}`, `{{Spine|cookie0679_portrait}}`), from which it builds `Crk_<ID>.skel` and `Crk_<ID>.atlas`; and `animation`, `animations` (comma-separated, ordered) and `skin` (optional), with the defaults: `idle` if the skeleton has it, else the first clip; all clips (none hidden); `default` skin.
- **FR-004**: `{{Spine}}` MUST also accept `skeleton=` and `atlas=`, which override the built file names one by one (for sets named off the convention or exported as `.json`); with no parameters at all, it MUST output an empty player for local files (FR-020); with only one of `skeleton=`/`atlas=` and no file ID, it MUST show the error box instead of a player.
- **FR-005**: Wikitext written with `{{Spine}}` during the MVP MUST keep working unchanged when the template later outputs the extension's tag.
- **FR-006**: The player MUST resolve each texture named in the atlas by trying `Crk_` + the atlas name first, then the name as written.
- **FR-007**: The player MUST offer play/pause, an animation picker, a skin picker and a speed picker (0.25×, 0.5×, 1×, 2×; default 1×).
- **FR-008**: In desktop view the player MUST start only once scrolled into view (in mobile view see FR-019), and MUST pause when out of view or when the tab is hidden.
- **FR-009**: Under a reduced-motion preference, every player MUST start paused on its first frame with a play button.
- **FR-010**: Controls MUST be keyboard operable, and each player MUST carry an accessible name made of the character and the current animation. The character name is read from `character=` in `{{Spine file}}` on the skeleton's file page; if it is missing, the file ID is used.
- **FR-011**: On any load failure the player MUST show a plain-text message in its own box, naming the missing file, texture, clip or skin where known; it MUST NOT break the rest of the page.
- **FR-012**: The runtime MUST be served from the wiki itself (no external CDN), from a gadget page created by the Spine licence holder.
- **FR-013**: The runtime gadget page MUST keep the runtime's original licence header and state that the wiki's content licence does not apply to it; a notice page with the exact licence text of the pinned 3.8 release MUST exist and be linked from the gadget description.
- **FR-014**: The bot MUST upload sets under the naming convention with `{{Spine file|game=|character=|source=datamine}}`, skip files whose hash matches an existing upload The character name for `character=` is given by the person running the bot.
- **FR-015**: The wiki MUST accept `.skel` (or, if `.skel` cannot pass upload checks with site configuration alone, `.json` skeleton exports) and `.atlas` uploads.
- **FR-016**: Each player MUST occupy a square box of 400×400 px, which shrinks to the available width on narrower screens while staying square. The box size is fixed before any file loads (no layout shift), and the character's setup pose is fitted inside it.
- **FR-017**: The player MUST work the same in desktop view (Vector) and mobile view (MobileFrontend with Timeless); the gadget MUST NOT be limited by skin. The notice for readers without the gadget MUST say the preview is being tested and point administrators to Preferences → Gadgets on the desktop site, since mobile preferences have no Gadgets tab.
- **FR-018**: `{{Spine}}` MUST check, when the page is saved, that the skeleton and atlas files exist, using `#ifexist` on the `Media:` namespace, and MUST add the page to `Category:Pages with broken Spine players` if either is missing, whether or not the reader has the gadget. Textures, clips and skins are not checked by the template.
- **FR-019**: In mobile view (MobileFrontend), each player MUST show a keyboard-operable "Load animation" button and MUST download no runtime or Spine file until it is pressed. Pressing it loads and plays that one player, even under reduced motion, because the press is the reader's explicit request. Other players stay waiting.
- **FR-020**: Every player, and the empty player from `{{Spine}}` with no parameters, MUST offer a keyboard-operable "Open files from computer" button that accepts several files at once (skeleton `.skel` or `.json`, `.atlas`, and the textures). The set MUST play in that player only, from the files in the browser, with the same controls (FR-007) and pausing rules (FR-008, FR-009); nothing is uploaded or saved, and a reload restores the page as written. Textures are matched by the name written in the atlas. The `Crk_` rule of FR-002 does not apply to local files; the 3.8-only rule does.
- **FR-023**: When the runtime first loads on a page, the gadget MUST print the full Spine Runtimes License text once to the browser console (`console.info`). Each player MUST show a very small "Spine Runtimes License" link that opens a modal dialog (native `<dialog>` styled with Codex `cdx-dialog` classes; closable with Esc and a close button, focus returned to the link) holding the full licence text. The text comes from `spine.LICENSE_NOTICE`, set by the runtime page (no extra request).
- **FR-022**: The player's buttons, pickers, "Load animation" and "Open files from computer" buttons and error boxes MUST use the Codex design system's CSS-only components (`cdx-button`, `cdx-select`, `cdx-message`) from the core `codex-styles` module, with no Vue and no OOUI, so they match the wiki's own interface in Vector and Timeless.
- **FR-021**: If the picked files lack a skeleton, an atlas or any texture the atlas names, the player MUST show a plain message naming what is missing (FR-011) and keep its previous state.

### Key Entities

- **Spine set**: one character's export: a skeleton file, an atlas file and one or more texture images, all sharing the `Crk_` prefix and a file ID.
- **Skeleton file**: `Crk_<ID>.skel` or `.json`, where `<ID>` is the game's file ID (`cookie0679`, `cookie0679_portrait`, `cookie0679_acquire_05`); holds bones, clips (animations) and skins, Spine 3.8.99.
- **Atlas file**: `Crk_<ID>.atlas`; plain text naming the texture pages and the regions on them.
- **Texture**: `Crk_` + page name as written in the atlas, e.g. `Crk_cookie0679.png`.
- **Player**: one `{{Spine}}` call on a page, with its chosen set, clip list, starting clip and skin.
- **Tester**: an administrator (sysop) or above who has turned the gadget on in their preferences.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least one `Crk_` character plays through `{{Spine}}` on a live Cookie Run Wiki page for an opted-in tester.
- **SC-002**: 100% of sets in the first bot batch play on a test page without an error message.
- **SC-003**: A tester sees the first frame of an in-view player (desktop) or of a tapped player (mobile view) within 3 seconds on a broadband connection of at least 25 Mbps (first view measured with the browser cache disabled), with textures cached on later views.
- **SC-004**: A page with 10 players keeps no more than the players in view animating at any time.
- **SC-005**: Readers who have not opted in download no Spine runtime on any page, and in mobile view testers download none until they tap a player.
- **SC-006**: Zero pages using `{{Spine}}` need a wikitext edit when the template switches to the extension (Milestone 1 check).
- **SC-007**: Re-running the bot over an unchanged batch uploads zero files.
- **SC-008**: All three `cookie0679` sets play from local files in an empty `{{Spine}}` with no request to the wiki for Spine files.

## Assumptions

- Only Cookie Run: Kingdom (`Crk_`, Spine 3.8.99) is in scope; OvenBreak, Witch's Castle, the prefix map, header detection, upload validation, file-page players, tracking of load errors beyond missing skeleton/atlas files, `Special:UploadSpine`, the 4-player cap and reader export are later milestones.
- The runtime is pinned to spine-ts commit `8b4844b` (head of the `3.8` branch, which reads 3.8.99 data) and recorded on the runtime gadget page; it is not upgraded during the MVP.
- The licence holder's Spine Editor licence covers integrating the runtime on the public wiki for administrators who opt in (a closed group, which keeps exposure small until Esoteric answers; opening it to all readers waits on that answer); Esoteric's answer on others editing the code is still open, so only the licence holder edits the runtime gadget page until then.
- The bot is pywikibot (research R5), run by an existing bot account with upload rights.
- The wiki host must whitelist the Spine file types before anything plays on Cookie Run Wiki; until then work proceeds on a private wiki. Uploads on `cdn.wikimg.net` already send `Access-Control-Allow-Origin: *`.
- Only trusted dataminers run the bot or upload Spine files by hand; they make sure every character they upload has been publicly announced (constitution v1.1.0, Content & Asset Rules).
- `background`, `width`/`height`, `controls`, `fallback` and `version` parameters are not required in the MVP; if the template accepts them early it must not change their meaning later.
