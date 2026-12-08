# Feature Specification: Spine viewer extension for Cookie Run Wiki

**Feature Branch**: `002-spine-viewer-extension`

**Created**: 2026-12-02

**Status**: Implementation complete on the branch (on-wiki acceptance pending: T029 etc.)

**Input**: User description: "002: Implement the MediaWiki Spine viewer extension (replacing the 001 gadget MVP) based on the technical spec 'Spine viewer extension: technical spec for Cookie Run Wiki' (Nov 28, 2026), milestones 1–6: `<spine>` parser tag, upload validation and version metadata with file-page player, multi-runtime (3.8, 4.1, 4.2) side by side with a `MediaWiki:Spine-libraries.json` prefix map, production rollout (player cap, reduced motion, error tracking category), `Special:UploadSpine`, reader export and GIF phase-out."

## Clarifications

### Session 2026-12-08 (box size)

- Q: What size is a player with no `width`/`height`? → A: Amended by spec 005 FR-017: it fills the content column (`width` 100%) at 16:9. `width` takes px or %, `height` takes px; `width=400px` keeps the old size.

### Session 2026-12-03 (layout, zoom, full screen)

- Q: Where do the controls sit, and is there an overflow menu after all? → A: Decided 2026-12-03 (SKeyDB layout, replacing the 2026-12-02 "No overflow (⋯) menu" answer): two control rows. Top row: Set, Animation and Skin menus, each with a caption. Bottom bar: play/pause and speed on the left; zoom −, zoom %, zoom +, background, full screen and "⋯" on the right. The "⋯" menu holds Loop, Save PNG, Save loop and the "Spine Runtimes License" link.
- Q: May readers zoom and pan the stage? → A: Yes, decided 2026-12-03: mouse wheel, drag, pinch and keyboard keys, from 0.5× to 8×, with zoom −/+ and the percentage on the bottom bar; the view resets with the set. Exports ignore the view (they render the fitted pose). Full screen is also offered (Esc leaves; hidden where the browser does not allow it).
- Q: Two players of the same set on one page: shared cache? → A: No (2026-12-03): the browser cache serves repeat fetches; file URLs carry the file timestamp (T097).

### Session 2026-12-02

- Q: How does runtime code for 3.8, 4.1 and 4.2 reach the wiki, given it is not committed here and only the license holder may create or edit it? → A: As on-wiki `MediaWiki:` pages created by the license holder (as in 001); the extension loads each one as its own ResourceLoader module. Upgrades need no host ticket.
- Q: Where do the operating settings (how many players run at once) live, and who changes them? → A: In the host's site configuration (LocalSettings); each change is a ticket to the host.
- Q: Who replaces animated GIFs of Spine characters with `{{Spine}}` in the GIF phase-out? → A: A Litmus bot job: dry run, a person reviews the diff and approves; replaced GIFs go on a list for administrators to review for deletion.
- Q: May `Special:UploadSpine` overwrite existing files (new revisions when a game updates a character)? → A: Yes, but only for users who also hold the wiki's `reupload` right, and the preview warns which files will be overwritten; files with identical content are skipped.
- Q: Must opening the player to all readers wait for Esoteric's answer? → A: No (Pisces): the license holder's license covers a public website under clause (a) of the Spine Runtimes License, as other public Spine viewers do; constitution amended to 1.2.0. The extension serves all readers, with no audience setting.
- Q: Do others who change code around the runtimes need their own Spine license? → A: Wrapper code: no. Runtime code: yes, so runtime pages stay with the license holder (Pisces; constitution 1.2.1).
- Q: Does a fork inherit the license holder's license? → A: No; whoever forks and integrates the runtimes needs their own Spine license (Pisces; constitution 1.2.2).
- Q: When does the extension go onto Cookie Run Wiki? → A: Once, when Milestones 1–5 are done (`Special:UploadSpine` included, since Spine files can no longer go up through `Special:Upload`); the gadget stays until then. Milestone 6 follows later as an update. The bot keeps uploading through the API.
- Q: Who gets the "Open files from computer" button once the player is open to all readers? → A: Nobody; the extension drops it (001 FR-020 is not carried over).
- Q: Where do the extra actions (save image/loop, license) sit on the player? → A: As in 001, visible on the player: the control bar gets "Save PNG" and "Save loop" buttons, and the small "Spine Runtimes License" link stays below it. (Superseded 2026-12-03: Save PNG, Save loop and the license link now sit in a "⋯" menu, see Session 2026-12-03.)
- Q: Does the player have a full-screen button? → A: Yes, on the control bar; Esc leaves full screen.
- Q: May readers change the background on the player itself, not only when exporting? → A: Yes: a background picker on the control bar (transparent, light, dark, custom colour); the choice is not kept after a reload. Placed on the bottom bar (superseded 2026-12-03 only for the extra actions, which moved to "⋯").

- Q: Who may upload `.skel`, `.atlas` and Spine `.json` through the ordinary upload page? → A: Nobody: Spine files go up only through `Special:UploadSpine` (and the bot account through the API, which holds `spine-upload`); `Special:Upload` refuses them for everyone.
- Q: Does `Special:UploadSpine` accept zip files? → A: No. Decided 2026-12-02: no zip uploads; the wiki will not allow the zip extension. Dataminers select the loose `.skel`/`.json`, `.atlas` and `.png` files of one set together in one file picker. One upload holds one set; large files go up in chunks to the upload stash (MediaWiki 1.46/1.47), bounded by the wiki's maximum upload size.
- Q: What does the player do when `animation=` or `skin=` names something the set does not have (and the clip is not hidden)? → A: Decided 2026-12-03 (Pisces): fall back silently, `animation=` to `idle` or else the first offered clip, `skin=` to `default`. Only a clip hidden by the prefix map shows the "unknown clip" error (FR-014).
- Q: How do skins combine on a dress-up rig whose skins are named `group/name`, and what does the stage show when a combination draws nothing? → A: Decided 2026-12-03 (Pisces): one picker per group (plus "Other" for ungrouped skins), at most one skin per group or "None", merged over `default`; `skin=` pre-selects its skin in its group; an empty result (two or more skins only) shows a hint, not an error; picks persist across animations and reset per set; export uses the combined skin (FR-004a).
- Q: How do uploaded Spine files state their copyright/license? → A: `Special:UploadSpine` shows the same license dropdown as the ordinary upload form (the wiki's `MediaWiki:Licenses` list), and the chosen license tag goes next to `{{Spine file}}`; the bot takes the license tag as an argument.
- Q: Which image formats may textures use? → A: PNG only; an atlas naming any other format makes the set refused with a message.

- Q: How does a clip play once the reader picks it? → A: A loop toggle on the control bar, on by default; with it off, the clip plays once and stops on its last frame.
- Q: How does the animation picker show sets with many clips (30+)? → A: Grouped by the part of the clip name before the first `/` (`skill/attack` under "skill"); clips without `/` come first, ungrouped.
- Q: Can one player switch between a character's several sets (e.g. `default`, `portrait`, `acquire 05`)? → A: Yes: a new optional `sets=` parameter lists extra sets, and the player gets a set picker; a set is downloaded only when picked.
- Q: How does the player change from one clip to another? → A: At once: the new clip starts from its first frame, with no crossfade.
- Q: What is the agreed file naming format? → A: `<game> <name> <set> spine.<ext>` for every file of a set (agreed with the admin team; final form in the last bullet of this session): short game prefix (`Crk`, `Crob`, `Crwc`), the character's name, the set name (`default` for the main export, `portrait`, `acquire 05`, ...) and ` spine`. The atlas is stored unchanged. DB keys (`Crk_Pure_Vanilla_default_spine.skel`) still match the `Crk_` prefix map entry.
- Q: What parameters does `{{Spine}}` take with the new names? → A: The name, then the set name (default `default`), with `game=` (default `Crk`): `{{Spine|Pure Vanilla}}`, `{{Spine|Pure Vanilla|portrait|sets=acquire 05}}`, `{{Spine|Brave|game=Crob}}`. The file names it builds differ from 001's (`Crk_cookie0679.skel`); allowed once because no Cookie Run Wiki page uses `{{Spine}}` yet (constitution 1.4.0).
- Q: Should Spine file names carry a marker so they are not confused with ordinary images? → A: Yes (a member's suggestion, Pisces): every file of a set ends with ` spine` before the extension (`Crk Pure Vanilla default spine.skel`); constitution 1.5.0.
- Q: With the ` spine` marker, may names use the character's name instead of the in-game ID? → A: Yes (Pisces): `<name>` is the character's name with a trailing ` Cookie` dropped (`Pure Vanilla Cookie` → `Pure Vanilla`); names without it stay whole (`GingerBrave`, `Cookie of Darkness`). Textures use the same name plus the page number in the atlas's page order: page 1 `Crk Pure Vanilla default spine.png`, page 2 `Crk Pure Vanilla default spine 2.png`. The in-game ID is no longer used in names; constitution 1.6.0.
- Q: How should loop exports work (after reviewing SKeyDB's sprite viewer, MIT)? → A: As SKeyDB does (Pisces): render each frame by clip time into an off-screen framebuffer of the player's own WebGL context and read it back, so the player is not rebuilt; output size defaults to the set's native detail (from atlas texel density), long edge at most 2048 px, reader may pick a smaller one; frame rate 12, 24 or 30 fps; loops use the playback speed currently picked; clips up to 30 s and encoded output up to 96 MB; WebM recorded in real time with MediaRecorder. The APNG and WebP muxers are adapted from SKeyDB under its MIT license with attribution. Animated GIF was added as a fourth loop format (admins' requirement), encoded in the browser with a vendored `gifenc`.
- Q: At what size does "Save as PNG" export? → A: Like loops (Pisces): default "Native" from the set's texture detail, long edge at most 2048 px, smaller on request; not the player's on-screen pixel size.

## Context

Spine data plays only in a runtime of the same branch: 3.8, 4.0, 4.1 and 4.2 cannot read each other's files. Cookie Run Wiki covers several games that export with different branches, all in one file repository, told apart only by the file-name prefix.

| Game | Prefix | Spine version | Source |
| --- | --- | --- | --- |
| Cookie Run: Kingdom | `Crk_` | 3.8.99 | Confirmed |
| Cookie Run: OvenBreak | `Crob_` | 4.2.43 | Datamine, to confirm from file headers |
| Cookie Run: Witch's Castle | `Crwc_` | 4.1.24 | Datamine, to confirm from file headers |

Spec 001 shipped a gadget for administrators who opt in, playing `Crk_` (3.8) only, behind the `{{Spine}}` template. This feature replaces that gadget with a wiki extension, adds the other games, and opens the player to every reader. The behaviour fixed by 001 (template parameters, file naming, controls, pausing, mobile tap-to-load, license dialog, error category) carries over unless a requirement below says otherwise.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pages keep playing when the extension replaces the gadget (Priority: P1) · Milestone 1

A reader opens a Kingdom character page written during the MVP. The page now plays through the extension instead of the gadget, with the same controls and look, and nobody edited the page.

**Why this priority**: The extension must at least do what the gadget did, on the same wikitext, before anything new is worth adding.

**Independent Test**: On a private test wiki with the gadget removed and the extension installed, every 001 acceptance page plays as before, and `{{Spine}}` and a hand-written `<spine>` tag give the same player.

**Acceptance Scenarios**:

1. **Given** a page using `{{Spine|Pure Vanilla}}`, **When** the page is viewed, **Then** it shows the player for `Crk Pure Vanilla default spine.skel`/`.atlas` with the same clip, skin and controls as the 001 gadget had.
2. **Given** `<spine skeleton="Crk Pure Vanilla default spine.skel" atlas="Crk Pure Vanilla default spine.atlas" animation="idle" />`, **When** the page is viewed, **Then** the set plays with textures resolved from the atlas by page order (`… spine.png`, `… spine 2.png`, …) and working animation, skin and speed pickers.
3. **Given** a reader in the wiki's mobile view, **When** a page with players loads, **Then** each player waits for a tap on "Load animation", as in 001.
4. **Given** a browser without JavaScript or WebGL, **When** the page loads, **Then** the player area shows the `fallback=` image if given, else a short text notice.

---

### User Story 2 - Dataminer uploads Spine files that the wiki checks (Priority: P1) · Milestone 2

A dataminer uploads a skeleton, atlas and textures. The wiki accepts them only if they really are Spine data, records the Spine version of each skeleton, and shows a working player on the skeleton's file page.

**Why this priority**: Opening new file types without checks lets anyone store arbitrary content under them; the stored version also drives runtime choice (US3).

**Independent Test**: Through the bot (M2; `Special:UploadSpine` from M5 on), upload a real `.skel`, `.json` and `.atlas`, then a renamed PNG and a text file as `.skel` and `.atlas`; the real ones are accepted and the fakes are refused. The `.skel` file page shows its version and a player.

**Acceptance Scenarios**:

1. **Given** any user, **When** they try to upload a `.skel`, `.atlas` or Spine `.json` through `Special:Upload`, **Then** it is refused with a message pointing to `Special:UploadSpine`.
2. **Given** a valid Spine skeleton (`.skel` or `.json`), **When** it is uploaded through `Special:UploadSpine` or the bot, **Then** it is accepted and its Spine version (e.g. `3.8.99`) is stored with the file revision and shown on the file page.
3. **Given** a file named `.skel` or `.json` with no readable Spine version, or an `.atlas` that does not parse, **When** it is uploaded, **Then** the upload is refused with a message saying why.
4. **Given** a skeleton file page whose atlas exists under the same base name, **When** anyone views it, **Then** a player for that set appears on the page.
5. **Given** a new revision of a skeleton with a different version, **When** it is uploaded, **Then** the stored version follows the new revision.

---

### User Story 3 - Players from several games play side by side (Priority: P1) · Milestone 3

An editor builds a cross-game comparison page with a Kingdom, an OvenBreak and a Witch's Castle character. Each player picks the right Spine runtime by itself; the editor never states a version.

**Why this priority**: Multi-game support is the main reason for an extension rather than the gadget.

**Independent Test**: One test page with a `Crk_` (3.8), a `Crwc_` (4.1) and a `Crob_` (4.2) set: all three play at once with no console errors. A page with only `Crk_` sets fetches only the 3.8 runtime.

**Acceptance Scenarios**:

1. **Given** the prefix map lists `Crk_`, `Crob_` and `Crwc_`, **When** a page shows one set of each, **Then** each plays in its own branch's runtime and none breaks another.
2. **Given** a page with only `Crk_` sets, **When** it loads, **Then** only the 3.8 runtime is downloaded.
3. **Given** prefixes `Cro_` and `Crob_` both in the map, **When** a `Crob_` file is played, **Then** the longer prefix `Crob_` wins.
4. **Given** a prefix mapped to `"spine": null`, or a file matching no prefix, **When** it is played, **Then** the version stored from the file's header decides the runtime.
5. **Given** the map says 4.2 but the file header says 4.1, **When** an editor previews the page, **Then** the player uses 4.1 and shows a warning naming both versions; readers of the saved page see no warning.
6. **Given** a file whose version has no supported runtime (e.g. 4.0), **When** it is played, **Then** the player shows an error naming the version found and does not try another branch.
7. **Given** the map hides clips matching `^backup/` for a game, **When** a reader opens the animation picker of that game's player, **Then** those clips are not offered.
8. **Given** an interface admin adds a new prefix to the map for a game on a supported branch, **When** a page uses that prefix, **Then** it plays with no code change.

---

### User Story 4 - Every reader sees players, and broken ones are tracked (Priority: P2) · Milestone 4

When the extension goes live, the player is open to all readers, logged in or not. Pages with many players stay light, readers who prefer less motion get paused players, and editors find broken players through a category.

**Why this priority**: This is the public launch; it depends on US1–US3.

**Independent Test**: A logged-out reader opens a page with 10 players: at most 4 animate at once, the rest wait on their first frame until clicked. A page with a missing texture is listed in `Category:Pages with broken Spine players`.

**Acceptance Scenarios**:

1. **Given** the extension is live, **When** a logged-out reader views a page with a player, **Then** the player works for them with no opt-in.
2. **Given** a reader views a page with no player, **When** it loads, **Then** no runtime is downloaded.
3. **Given** a page with more players in view than the cap (default 4), **When** it loads, **Then** at most that many animate; the others show their first frame and start when clicked, pausing the least recently started one.
4. **Given** reduced motion is requested, **When** the page loads, **Then** every player starts paused on its first frame with a play button.
5. **Given** a page whose player names a missing skeleton, atlas or texture, or a version with no runtime, **When** the page is saved, **Then** it is added to `Category:Pages with broken Spine players`, and a preview shows the error box.
6. **Given** the extension is live, **When** an editor opens `Template:Spine/doc`, **Then** it documents every parameter, and the gadget is removed from Gadgets-definition.

---

### User Story 5 - Dataminer uploads a whole set in one go (Priority: P1) · Milestone 5

A dataminer opens `Special:UploadSpine`, drops in a skeleton, atlas and textures, checks a preview, and saves the whole set at once, named and described exactly as the bot does.

**Why this priority**: It replaces the bot for day-to-day uploads, but the bot keeps working meanwhile.

**Independent Test**: A user in the `dataminer` group uploads the Pure Vanilla `default` set as separate files; it produces the same file names and descriptions as `bot/upload_spine.py`. A set missing a texture is refused.

**Acceptance Scenarios**:

1. **Given** a user without the `spine-upload` right, **When** they open `Special:UploadSpine`, **Then** they are told they lack permission.
2. **Given** a dataminer picks the skeleton, atlas and texture files together, **When** they submit, **Then** the set is checked, and a playing preview is shown before anything is saved.
3. **Given** a set whose atlas names a texture that is neither in the set nor already on the wiki, **When** it is checked, **Then** it is refused with a message naming the texture.
4. **Given** a skeleton whose version disagrees with the prefix map, **When** it is checked, **Then** it is refused with a message naming both versions.
5. **Given** a confirmed preview, **When** the dataminer saves, **Then** each file is saved separately with the bot's naming and `{{Spine file|game=|character=|source=datamine}}` description; files whose content matches the current revision are skipped.
6. **Given** a set where some files already exist with different content, **When** a dataminer with the `reupload` right checks it, **Then** the preview lists those files as "will be overwritten"; a dataminer without that right is refused with a message naming them.
7. **Given** one file fails to save, **When** the save finishes, **Then** the dataminer sees which files saved and which did not.

---

### User Story 6 - Reader saves an animation, and GIFs are phased out (Priority: P3) · Milestone 6

A reader saves the current pose as a PNG, or a loop as APNG, animated WebP, animated GIF or WebM, with a transparent or chosen background, straight from the player. Editors then replace animated GIFs of Spine characters with `{{Spine}}`.

**Why this priority**: Nice to have once players are public; it lets the wiki stop hosting GIF uploads.

**Independent Test**: In current Chrome, Firefox and Safari, export a PNG and each loop format from one player; formats the browser cannot encode are marked unsupported. A list of replaced GIFs exists for deletion.

**Acceptance Scenarios**:

1. **Given** a playing player, **When** the reader picks "Save as PNG", **Then** the current pose downloads as a PNG at the size picked in the save dialog (default "Native", as for loops, FR-028), with a transparent or chosen background.
2. **Given** a reader picks a loop format, **When** the export finishes, **Then** one full loop of the current clip at the playback speed currently picked downloads, and nothing is uploaded to or stored on the wiki.
3. **Given** a browser that cannot encode a format, **When** the reader opens the export menu, **Then** that format is shown as unsupported with a short reason.
4. **Given** a clip hidden by the prefix map, **When** the reader opens the export menu, **Then** it cannot be exported.
5. **Given** pages that use animated GIFs of Spine characters, **When** the Litmus phase-out job is reviewed and approved, **Then** they use `{{Spine}}` instead and the replaced GIFs are listed on a maintenance page for deletion review.

---

### Edge Cases

- A page mixes `{{Spine}}` and a hand-written `<spine>` tag for the same set: both work, each is its own player.
- `version=` names a branch that is supported: it overrides map and header; a branch that is not supported is an error (no fallback).
- The prefix map page is missing or is not valid JSON: players fall back to the header version and an editor preview shows a warning naming the map page; saving the map page with invalid JSON is refused.
- A skeleton uploaded before the extension (no stored version): the version is read from the file on first use and stored, or the map decides; if neither works the player shows the "no runtime" error.
- `skeleton=` or `atlas=` points to a file that is not a Spine file (for example a PNG): error box, page tracked.
- Two players of the same set on one page: the browser cache serves the repeat fetches, and file URLs carry the file timestamp (T097) so a re-uploaded file is never served stale. No shared cache in the player.
- Non-Spine files or more than one skeleton among the picked files: only one set per upload; extra files are listed and the set is refused.
- Very large upload: the wiki's maximum upload size applies to each file; large files go in chunks to the upload stash.
- An atlas naming a texture that is not PNG (for example `.webp` or `.jpg`): the set is refused with a message naming the texture.
- The file page of an atlas or texture: no player (only the skeleton's page has one).
- A reader exports a very long loop: a progress indicator is shown and the export can be cancelled.
- The player cap is reached and the reader presses play on a waiting player: it starts, and the least recently started one pauses.
- `{{Spine}}` with no parameters (the 001 empty local-files player): shows the error box "no Spine file given" instead of a player.
- `sets=` names a set whose skeleton or atlas is missing: the set still appears in the picker; picking it shows the error box for that set, and the page is tracked (FR-020). The other sets keep working.
- A clip with several `/` (`skill/a/b`): grouped under the part before the first `/` ("skill"), shown with its full name.
- Full screen on a browser that does not allow it (for example iPhone Safari outside a video): the button is not shown.

## Requirements *(mandatory)*

### Functional Requirements

#### Tag and template (Milestone 1)

- **FR-001**: The extension MUST provide a `<spine>` tag with the parameters `skeleton`, `atlas` (required), `animation`, `animations`, `skin`, `controls` (default `yes`), `width` (px or %, default 100% of the content column), `height` (px, default 16:9 of the width; amended by spec 005 FR-017), `background` (default transparent), `fallback` and `version` (default automatic), with the meanings and defaults of `contracts/tag-and-template.md` and of 001 FR-003 (default clip `idle` if present, else the first; default skin `default`).
- **FR-001a**: The tag and `{{Spine}}` MUST accept an optional `sets=` parameter: a comma-separated list of extra sets for the same player (in `{{Spine}}`, set names such as `portrait`, for the same name and game; in `<spine>`, set names built into file names with `game=` and `name=`, or skeleton file names whose atlas has the same base name). The player then MUST show a set picker listing the first set and the extra ones in that order; a set MUST be downloaded only when picked, and switching set resets the clip and skin to that set's defaults (`animation=`, `animations=` and `skin=` apply to the first set only). Each set picks its own runtime branch (FR-011). On save, every listed set's skeleton and atlas are checked for FR-020.
- **FR-001b**: `{{Spine}}` MUST take the name (the character's name minus the game's `dropSuffix` in the prefix map, ` Cookie` for the Cookie Run games) as its first unnamed parameter, the set name as its second (default `default`) and `game=` (default `Crk`), and build `<game> <name> <set> spine.skel` and `.atlas` from them; `skeleton=` and `atlas=` still override the built names one by one (e.g. for `.json` skeletons).
- **FR-002**: `{{Spine}}` MUST output the `<spine>` tag; from the extension's first live release on, no page using it MUST need an edit (constitution II).
- **FR-003**: Without JavaScript or WebGL, the player area MUST show the `fallback=` image (an existing wiki image) or, if none, a short text notice. The server MUST NOT pre-render frames, GIFs or videos.
- **FR-004**: The 001 behaviours MUST carry over to the extension's player: square box that shrinks on narrow screens without layout shift, play/pause and animation, skin and speed pickers, start in view and pause off screen or in a hidden tab, mobile tap-to-load, keyboard operation, accessible name (character + animation), Codex CSS-only controls, the license console notice and dialog, and texture lookup (by atlas page order: page 1 `<game> <name> <set> spine.png`, page *k* ≥ 2 `<game> <name> <set> spine <k>.png`). The "Open files from computer" button of 001 (FR-020, FR-021) MUST NOT be carried over.
- **FR-004a**: The player MUST have two control rows. Top row: Set (only when `sets=` is given), Animation and Skin menus, each with a caption. Bottom bar: play/pause and speed on the left; on the right zoom −, zoom % and zoom +, a background picker (transparent, light, dark, custom colour; starts at the tag's `background=`, not kept after a reload), a full-screen button (Esc leaves; hidden where the browser does not allow it) and a "⋯" menu. The "⋯" menu holds the loop toggle (on by default; off plays the clip once and stops on its last frame; pressing play then restarts it), "Save PNG", "Save loop" (FR-027) and the "Spine Runtimes License" link. The stage MUST zoom and pan with the wheel, drag, pinch and keys, from 0.5× to 8×; exports ignore the view. All of them MUST be keyboard operable, and the bar MUST wrap onto more lines on narrow screens rather than scroll sideways. `controls=no` hides the whole bar. Skins named `group/name` (group = the text before the last `/`) get one picker per group, each holding that group's skins and "None", so at most one skin per group is picked; the picks are merged over `default` (`Skin.addSkin`), and ungrouped skins of such a rig go in an "Other" picker. When the current skin or combination draws nothing and the set has two or more skins, the stage shows a hint instead of an error box (a single-skin set that draws nothing keeps the error; there is no automatic skin or animation fallback for load failures). `skin=` on such a rig pre-selects that skin in its group; otherwise the rig starts with `default` alone. Picks persist when the animation changes, reset when the set changes, and "Save PNG" and "Save loop" render the combined skin.
- **FR-004b**: The animation picker MUST group clips by the part of the name before the first `/` (one labelled group per prefix, in order of first appearance); clips without `/` MUST come first, ungrouped. Within a group the order follows the file, or `animations=` when given. Picking a clip MUST start it at once from its first frame, with no crossfade, keeping the speed and loop settings.
- **FR-005**: Without JavaScript the `fallback=` image MUST keep its size, so the page does not jump when the player replaces it.

#### Uploads and file pages (Milestone 2)

- **FR-005a**: `.skel`, `.atlas` and Spine `.json` files MUST be uploadable only through `Special:UploadSpine` and, for accounts holding `spine-upload` (the bot), through the API; `Special:Upload` MUST refuse them for everyone with a message pointing to `Special:UploadSpine`. Textures MUST be PNG.
- **FR-006**: The wiki MUST accept `.skel`, `.atlas` and `.json` uploads only when the content is Spine data: a skeleton (`.skel`, or `.json` with a `skeleton.spine` field) must contain a readable Spine version string, and an atlas must parse. Anything else under those extensions MUST be refused with a message saying why. A `.json` upload without a `skeleton` object is treated as non-Spine JSON and is accepted or refused by the wiki's normal rules.
- **FR-007**: The detected Spine version MUST be stored with each skeleton file revision and shown on its file page.
- **FR-008**: A skeleton's file page MUST show a player for the set, using the atlas with the same base name.

#### Runtime choice (Milestone 3)

- **FR-009**: The extension MUST support runtimes for the 3.8, 4.1 and 4.2 branches, each kept as an on-wiki page (one per branch, e.g. `MediaWiki:Spine-runtime-4.2.js`) created and edited only by the license holder, loaded by the extension as its own module, each pinned to one exact release recorded in the repository and on its notice page (constitution III), and MUST be able to run them on the same page without interference.
- **FR-010**: A page MUST download only the runtime branches its players need, and only once a player needs to start (in view on desktop, tapped on mobile).
- **FR-011**: The runtime branch for a player MUST be chosen as follows: `version=` on the tag wins; otherwise the prefix map gives the branch, except that the version stored from the file header is used when the map entry is `null`, no prefix matches, or the header disagrees with the map (FR-012). The prefix map is the on-wiki page `MediaWiki:Spine-libraries.json`, editable by interface admins; prefixes match the file's DB key; the longest matching prefix wins.
- **FR-012**: When the map and the header disagree, the player MUST follow the header and show a warning naming both versions, in preview only.
- **FR-013**: A version with no supported runtime MUST show an error naming that version; the player MUST NOT fall back to another branch.
- **FR-014**: A prefix map entry MAY list clip-name patterns to hide (`"hide": ["^backup/", "^test"]`); hidden clips MUST NOT appear in pickers or exports; `animations=` narrows further for one player. A hidden clip named in `animation=` MUST show the "unknown clip" error.
- **FR-015**: Saving `MediaWiki:Spine-libraries.json` with invalid JSON or an unknown branch MUST be refused with a message.
- **FR-016**: The `Crk_`-only rule of 001 FR-002 is lifted: any file whose branch is supported MAY be played; files on no map prefix are still allowed if their header version is supported.

#### Rollout (Milestone 4)

- **FR-017**: Once the extension is live, the player MUST work for every reader, logged in or not, with no opt-in and no audience setting (constitution I, v1.2.0). The 001 notice for readers without the gadget is retired with the gadget.
- **FR-018**: At most a set number of players (default 4, set in the host's site configuration) MAY animate at once on a page; others MUST wait on their first frame until clicked, and starting one beyond the cap MUST pause the least recently started one.
- **FR-019**: Under a reduced-motion preference, every player MUST start paused on its first frame with a play button (as in 001).
- **FR-020**: Errors MUST show as a visible box naming the cause (missing skeleton or atlas; missing texture and the names tried; version with no runtime; general load error with the version used), and on save the page MUST be added to `Category:Pages with broken Spine players` for every cause the server can detect without running a runtime: missing skeleton or atlas, missing texture named in the atlas, and a version with no supported runtime.
- **FR-021**: At rollout the 001 gadget MUST be removed or disabled (its 3.8 runtime page is replaced by, or moved by the license holder to, the extension's 3.8 runtime page), `Template:Spine/doc` MUST document every parameter, and the editor help page MUST link it.

#### Special:UploadSpine (Milestone 5)

- **FR-022**: `Special:UploadSpine` MUST require a new `spine-upload` right, granted by default to a new `dataminer` group that bureaucrats manage.
- **FR-023**: It MUST accept several files holding exactly one set; zip files are not accepted. Files MUST go up in chunks to the upload stash, each bounded by the wiki's maximum upload size.
- **FR-024**: Before saving, it MUST check that the skeleton and atlas parse, that the skeleton's version matches the prefix map for its prefix (when the map gives one), and that every texture named in the atlas is in the set or already on the wiki, and MUST show a playing preview.
- **FR-025**: It MUST save each file separately, named `<game> <name> <set> spine.<ext>` with the name and set from the form, textures by atlas page order: page 1 `<game> <name> <set> spine.png`, page *k* ≥ 2 `<game> <name> <set> spine <k>.png`; the atlas itself is stored unchanged and described with `{{Spine file|game=|character=|source=datamine}}` plus the license tag picked from the ordinary upload form's license dropdown (`MediaWiki:Licenses`), exactly as the bot does with its license argument, skipping files whose content matches the current revision. Overwriting an existing file (a new revision under the same name) MUST be allowed only when the user also holds the `reupload` right, and the preview MUST list which files would be overwritten; without that right such a set is refused with a message naming the existing files. It MUST report which files saved if any fail.
- **FR-026**: The form MUST ask for the character name (for `character=`; the name used in file names is derived by dropping the game's `dropSuffix` (` Cookie` for the Cookie Run games), shown and editable), the set name (default `default`), the game (from the prefix map) and the license (the ordinary upload form's license dropdown); it MUST NOT require an approved-character list or a confirmation step for unreleased characters (constitution, Content & Asset Rules).

#### Export and GIF phase-out (Milestone 6)

- **FR-027**: The player MUST offer "Save as PNG" of the current pose (size as in FR-028: default "Native", long edge at most 2048 px, smaller on request), and loop export as APNG, animated WebP, animated GIF and WebM (GIF keeps 1-bit transparency: pixels at least 50 % opaque are kept, the rest are transparent; with a solid background there is none), with the background currently picked on the player (transparent by default) or one chosen in the save dialog, encoded in the reader's browser and downloaded directly; nothing is uploaded or stored on the wiki.
- **FR-028**: Loops MUST export one full cycle of the current clip at the playback speed currently picked, with the current skin, at a frame rate the reader picks (12, 24 or 30 fps, default 30) and a size the reader picks (default "Native": the set's own detail, estimated from atlas texel density; long edge at most 2048 px). Clips longer than 30 s and outputs above 96 MB MUST be refused with a message suggesting a smaller size or frame rate; formats the browser cannot encode MUST be shown as unsupported; hidden clips MUST NOT be exportable.
- **FR-029**: Long exports MUST show progress and be cancellable; a WebM recording MUST also stop when the tab is hidden.
- **FR-030**: GIFs MUST be replaced by a Litmus bot job that runs as a dry run first and writes only after a person reviews the diff and approves (constitution, Content & Asset Rules). The replaced GIFs MUST be listed on a maintenance page for deletion review by administrators; nothing is deleted automatically.

#### Licensing and code split

- **FR-031**: Wrapper code (tag, upload handling, adapters, special page) MUST be under GPL-2.0-or-later (files adapted from MIT-licensed code, such as the export muxers, keep their MIT notice; MIT is GPL-compatible) and MUST NOT contain runtime source; runtime pages MUST open with a statement that the wiki's content license does not apply to them, keep their original headers plus the notice as a string, and be reached only through one registry entry per branch (constitution I).
- **FR-032**: Each pinned runtime release MUST have a wiki notice page with its exact license text (e.g. `MediaWiki:Spine-runtimes-license-4.1.55`); releases may carry different versions of the Spine Runtimes License (for example the 2020 text in 3.8, a newer text in 4.x), so no text is shared between branches. Each player's license dialog MUST show the text of the runtime that player uses and link to that release's notice page; when a player switches set to another branch (FR-001a), the dialog follows. The console notice MUST be printed once per page for each branch loaded, with that branch's text; the README and extension metadata MUST state the license split, that integrating the runtimes needs a Spine license, and that a fork does not inherit this project's license: whoever forks it and integrates the runtimes needs their own.
- **FR-033**: Runtime source MUST NOT be committed to this repository or shipped with the extension (constitution I); installing or upgrading a branch is the license holder creating or editing its runtime page, with no change to the extension or the host's server. A branch whose runtime page is missing MUST show the "no runtime" error (FR-013). Adding a branch that is not yet supported (e.g. 4.3) needs an extension release that declares its module; upgrading the pin of a supported branch does not.

### Key Entities

- **Spine set**: one character's export of one kind (`default`, `portrait`, `acquire 05`, ...): a skeleton, an atlas and textures.
- **Skeleton file**: `<game> <name> <set> spine.skel` or `.json`; carries the stored Spine version per revision.
- **Atlas file**: `<game> <name> <set> spine.atlas`; stored unchanged, so it names its texture pages by their original game names.
- **Texture**: a PNG page named in the atlas, stored by atlas page order: page 1 `<game> <name> <set> spine.png`, page *k* ≥ 2 `<game> <name> <set> spine <k>.png` (e.g. `Crk Pure Vanilla default spine 2.png`).
- **Prefix map**: `MediaWiki:Spine-libraries.json`; maps each prefix to a game name, a branch (or `null`), and optional hidden-clip patterns, texture alpha mode (`premultipliedAlpha`) and name suffix to drop (`dropSuffix`).
- **Runtime branch**: one supported, pinned Spine runtime (3.8, 4.1, 4.2), held on its own on-wiki runtime page created by the license holder, with its notice page.
- **Player**: one `<spine>` tag on a page, with its first set and optional extra sets (`sets=`), clips, skin, size, background and fallback.
- **Dataminer**: a user in the `dataminer` group, holding `spine-upload`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every documented `{{Spine}}` form (name only, name + set, `game=`, `sets=`, `skeleton=`/`atlas=` overrides) plays on the test page, and no page on Cookie Run Wiki needs an edit when the extension replaces the gadget.
- **SC-002**: One test page plays a 3.8, a 4.1 and a 4.2 set side by side with zero console errors in current Chrome, Firefox and Safari.
- **SC-003**: A page with only `Crk_` sets downloads only the 3.8 runtime; pages without a player download no runtime.
- **SC-004**: 100% of non-Spine files uploaded as `.skel`, `.atlas` or Spine-shaped `.json` in the validation test set are refused, and 100% of real exports in it are accepted with the correct version stored.
- **SC-005**: On a page with 10 players in view, no more than the cap (4 by default) animate at any time.
- **SC-006**: Every page saved with a missing skeleton, atlas or texture, or an unsupported version, appears in `Category:Pages with broken Spine players` within the normal category update delay.
- **SC-007**: A dataminer uploads a full set through `Special:UploadSpine` in one submit and one confirm, and the saved names and descriptions match the bot's output for the same set exactly.
- **SC-008**: PNG export works in current Chrome, Firefox and Safari; each loop format either exports or is marked unsupported in each of them, with no silent failure.
- **SC-009**: A reader sees the first frame of an in-view player within 3 seconds on a 25 Mbps connection with the cache disabled (as 001 SC-003), for every supported branch.
- **SC-010**: After the GIF phase-out, no main-namespace page shows an animated GIF of a character that has an uploaded Spine set, and every replaced GIF is on the deletion-review list.

## Assumptions

- The wiki host will install a custom extension and allow its site settings (file types, MIME mapping, upload hook, rights); until then all work and acceptance runs on a private wiki on the live wiki's MediaWiki version.
- Cookie Run–specific values are configuration, not code (constitution VI): the dropped ` Cookie` suffix is the prefix map's `dropSuffix`, the file-name base and file page text are wiki messages, and the `dataminer` group is an `extension.json` default a host may override. No separate community discussion of the new right and group is held (maintainer decision, recorded as a SHOULD deviation in the plan).
- If the game renames a character, its files are moved to the new name; MediaWiki follows file redirects, so existing `{{Spine}}` uses keep working until updated.
- The 001 bot, template and dev-wiki test pages use the old `Crk_<game file ID>` names; they are moved to the new names as part of this feature, which is possible without live-page edits only because the host never opened the Spine file types on Cookie Run Wiki.
- The 4.1 and 4.2 versions for Witch's Castle and OvenBreak are confirmed from real file headers before those branches are pinned; branch 4.0 is not supported.
- The extension goes onto Cookie Run Wiki once, when Milestones 1–5 pass on the private wiki; the 001 gadget keeps running until that switch. Milestone 6 ships later as an extension update.
- Anyone may change the wrapper code (tag, template, adapters, special page) without a Spine license; runtime pages need a Spine license and stay with the license holder.
- Spine files (skeletons, atlases, textures) are datamined game assets owned by Devsisters, not covered by the Spine license (which covers only runtime code). The wiki hosts them under the same policy as its datamined images, even though the raw files can be downloaded from their file pages. If Devsisters asks, files are removed through the wiki's usual takedown process, using the existing Nuke tool for mass deletion; players on affected pages then show the tracked missing-file error (FR-020).
- The bot `bot/upload_spine.py` replaces `bot/upload_crk.py` in this feature: same names, page text and summaries as `Special:UploadSpine`, uploading through the API with an account that holds `spine-upload`; it stays usable after `Special:UploadSpine` arrives.
- APNG and animated WebP are assembled by small muxers shipped with the extension, adapted from SKeyDB (`src/features/database/sprite/runtime/animated-image-export.ts`, MIT, commit `b632b05`) with its copyright notice kept; per-frame PNG/WebP and WebM encoding uses what the browser offers. Animated GIF is encoded by a trimmed copy of `gifenc` 1.0.3 (mattdesl, MIT, notice kept) vendored in `resources/ext.spineViewer.export/gifenc.js`, with a per-frame palette. MIT is compatible with the extension's GPL-2.0-or-later.
- If running several runtime branches on one page fails in practice, each player may run isolated in its own frame as a fallback, at a higher cost on pages with many players.
- The extension targets the MediaWiki version of the live wiki (1.45 now, 1.47 LTS after the planned upgrade).
- The extension is published for any wiki (GitHub, `Extension:SpineViewer` on mediawiki.org; constitution VI), but it ships no runtime: each wiki that uses it needs its own Spine license holder to create the runtime pages.

