# Feature Specification: Generalize SpineViewer for other wikis

**Feature Branch**: `003-generalize-wikis`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "làm mục 2, 3, 4". The three items are from the review of what ties SpineViewer to CookieRun Wiki:
- item 2: it requires MediaWiki 1.45, so wikis on the 1.43 LTS cannot install it;
- item 3: the naming convention requires a game prefix;
- item 4: the uploader group is hard-coded as `dataminer`.

## Clarifications

### Session 2026-12-03

- Q: When the map has prefixed entries but the file-name pattern has no game part, what happens? → A: Refuse. The game part may be left out only when the map has nothing but the default entry. Otherwise uploads are refused with a message telling the administrator to fix the pattern or the map.
- Q: If something the extension uses exists only from 1.45 on, must 1.43 behave identically? → A: No. Small documented differences are allowed on 1.43, such as a text button where 1.45 shows an icon, provided every core function still works.
- Q: Which group should hold the Spine upload right on a fresh install? → A: Administrators (`sysop`). The extension creates no group of its own. Other wikis give the right to more groups in their configuration.
- Q: (follow-up) What happens to CookieRun Wiki's `dataminer` group? → A: It is dropped. CookieRun Wiki uses a Spine uploader group (`spine-uploader`), which the extension names in its messages but does not enable by default. Any existing `dataminer` members are moved to it.
- Q: Which key marks the default entry in the prefix map? → A: `"*"`, for example `{ "*": { "game": "My Game", "spine": "4.2" } }`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Install on a wiki that runs the LTS release (Priority: P1)

A wiki administrator runs MediaWiki 1.43 LTS, or a farm that stays on LTS. They install SpineViewer and get the same player, tag, file page player, upload page and export as on 1.45 and later.

**Why this priority**: Most independent and farm-hosted wikis run the LTS release. Without it, the other two stories help almost nobody outside CookieRun Wiki.

**Independent Test**: Install the extension on a clean 1.43 wiki. Upload one set through the upload page. Place it with the tag. The animation plays and a PNG and a GIF can be exported.

**Acceptance Scenarios**:

1. **Given** a clean MediaWiki 1.43 wiki, **When** the administrator installs SpineViewer, **Then** installation and the database update finish without errors or deprecation warnings that come from SpineViewer.
2. **Given** that wiki, **When** an uploader saves a skeleton, an atlas and their textures on the upload page, **Then** the files are stored with the same names, checks and refusals as on 1.45 and later.
3. **Given** a page with a player on 1.43, **When** a reader opens it, **Then** the player offers the same functions as on 1.45 and later: lazy loading, controls, skins and export. Any difference in presentation is one listed in the documentation.
4. **Given** a wiki on any supported release, **When** the automated test suite runs, **Then** it passes on 1.43, 1.45 and 1.47.

---

### User Story 2 - Run a wiki with only one game (Priority: P2)

A wiki about a single game does not want every file name to start with a game prefix. The administrator sets up one default entry instead of one entry per prefix. Uploaders never pick a game, and editors place players by character name and set only.

**Why this priority**: Most wikis cover one game. Making them invent a prefix is the most visible sign that the extension was built for one wiki.

**Independent Test**: On a wiki whose map has only a default entry, upload a set without choosing a game. Check that the files are named `<name> <set> spine.skel` (or follow the wiki's own pattern). Place the set with `<spine name="…" />` and check that it plays with the version and options of the default entry.

**Acceptance Scenarios**:

1. **Given** a map with one default entry and no prefixed entries, **When** an uploader opens the upload page, **Then** the game field is not shown and the files are named from the character and set alone.
2. **Given** a map with prefixed entries and a default entry, **When** a file name matches no prefix, **Then** the default entry gives its game, Spine version, hidden clips and alpha mode.
3. **Given** a map with prefixed entries and no default entry, **When** an uploader leaves the game empty, **Then** the upload is refused with a message naming the missing game. This is today's behavior.
4. **Given** CookieRun Wiki's current map and templates, **When** this feature is deployed, **Then** every existing player, file name and upload works as before without page edits.
5. **Given** the upload file-name pattern, **When** an administrator removes the game part from it, **Then** the upload page, the API, the bot script and the name preview all build the same names.

---

### User Story 3 - Choose who may upload sets (Priority: P3)

The administrator of another wiki wants to decide who uploads Spine sets: only administrators, or a group that fits their wiki such as file movers. They do not want a group named after CookieRun's dataminers.

**Why this priority**: It is a quick change, but it touches who can write files, so it must not open uploads to the wrong people or lock out CookieRun's existing uploaders.

**Independent Test**: On a fresh wiki, check that only administrators hold the upload right. Give the right to another group in the wiki configuration, and check that its members can upload and others cannot.

**Acceptance Scenarios**:

1. **Given** a fresh install with no extra configuration, **When** an administrator looks at the group rights, **Then** the Spine upload right belongs to administrators only, and the extension has added no user group.
2. **Given** a wiki that gives the right to another group in its configuration, **When** a member of that group opens the upload page, **Then** they can upload, and users without the right see the usual permission error.
3. **Given** CookieRun Wiki with members in the `dataminer` group, **When** this feature is deployed with the documented configuration and migration, **Then** those members are in the `spine-uploader` group and keep their upload right, and the `dataminer` group no longer exists.

---

### Edge Cases

- A map has both a default entry and a prefixed entry whose prefix the file name also matches: the longest matching prefix wins, and the default is used only when nothing else matches.
- A map has a key such as `"**"` or `"* "`, which looks like the default but is not: saving the map is refused with a message that names the valid default key `"*"`. (JSON cannot hold the same key twice, so there can only be one default.)
- A map has prefixed entries and a default entry: uploads must pick a prefixed game, because the name pattern then has a game part. The default entry only covers files whose names match no prefix, such as files uploaded before the map existed.
- A wiki removes the game from the name pattern but still has prefixed entries: names from different games would collide and the prefixed entries would never match. The upload page, the API and the bot refuse every upload until the administrator puts the game back in the pattern or reduces the map to the default entry.
- A wiki on 1.43 uses a browser or skin that 1.43 supports but 1.45 does not: the player follows the supported-browser list of the release the wiki runs.
- An administrator takes the right from administrators and gives it to no group: nobody can upload, and the upload page shows the usual permission error.

## Requirements *(mandatory)*

### Functional Requirements

**Supported releases (item 2)**

- **FR-001**: The extension MUST install and run on MediaWiki 1.43 LTS and on every later release up to the newest one tested, 1.47.
- **FR-002**: Every user-facing function MUST work on all supported releases: the tag, the file page player, the upload page and its API, the bot script and export. On releases before 1.45, small differences in presentation are allowed, such as a text button in place of an icon. Each one MUST be listed in the documentation and MUST NOT remove a function, a check or a refusal.
- **FR-003**: The automated tests MUST run and pass on the oldest supported release, on 1.45 and on the newest supported release.
- **FR-004**: The documentation MUST state the supported range and drop "1.45 or later".

**Naming without a game prefix (item 3)**

- **FR-005**: The prefix map MUST accept one default entry under the key `"*"`, used for any file name that matches no prefix. It has the same fields as other entries: game, Spine version, suffix to drop, hidden clips and alpha mode.
- **FR-006**: When the map has only the default entry, the upload page MUST NOT ask for a game, and the API and the bot script MUST accept uploads without one.
- **FR-007**: When the map has prefixed entries and no default entry, an upload without a game MUST be refused as it is today.
- **FR-008**: The file-name pattern MUST allow leaving out the game part, but only while the map has nothing but the default entry. If the pattern has no game part and the map has any prefixed entry, every upload MUST be refused with a message that tells the administrator to fix the pattern or the map. Every place that builds names MUST give identical names for the same input: the upload page, its live preview, the API, the bot script and the tag's name building.
- **FR-009**: The tag and the template MUST build file names without a game when the wiki's pattern has none, so editors can write `name=` and `set=` only.
- **FR-010**: Map validation MUST still refuse badly formed prefixed keys. The message MUST say how to write a prefixed key and how to write the default entry, and MUST NOT use a CookieRun example.
- **FR-011**: CookieRun Wiki's existing map, templates, file names and pages MUST keep working with no edits (constitution II).

**Upload right (item 4)**

- **FR-012**: On a fresh install, the Spine upload right MUST belong to administrators (`sysop`) only. The extension MUST NOT define a user group of its own.
- **FR-013**: The `dataminer` group, its name, its messages and the rule that lets bureaucrats add and remove its members MUST be removed from the extension's defaults.
- **FR-014**: A wiki MUST be able to give the upload right to any other group, or take it from administrators, through ordinary wiki configuration, with no code change.
- **FR-015**: The extension MUST ship the messages for an optional Spine uploader group (`spine-uploader`, shown as "Spine uploaders") without enabling it. The documentation MUST give the configuration that enables it, with bureaucrats able to add and remove members. CookieRun Wiki MUST use this group instead of `dataminer`, and the documentation MUST give the steps that move any existing `dataminer` members to it.
- **FR-016**: Messages, documentation and examples shipped with the extension MUST NOT use CookieRun names. Example sets, prefixes and characters MUST be neutral placeholders. CookieRun's own map and templates stay in the repository only as one example configuration and are labelled as such.

### Key Entities

- **Prefix map entry**: settings for the files of one game, keyed by a file-name prefix, or the single default entry under the key `"*"`. It has a game name, a Spine branch or none, a suffix to drop from character names, hidden clip patterns and an alpha mode.
- **File-name pattern**: the wiki's message that turns game, name and set into a base file name. The game part is optional.
- **Spine upload right**: the permission to upload skeletons, atlases and Spine JSON. Administrators hold it by default, and any wiki can give it to other groups in its configuration.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An administrator on MediaWiki 1.43 installs the extension and gets a playing animation on a page within 30 minutes by following only the published installation steps.
- **SC-002**: The automated test suite passes on three releases (1.43, 1.45 and 1.47) with no test skipped because of the release.
- **SC-003**: On a single-game wiki, an uploader saves a complete set without entering a game, and an editor places it with two parameters (name and set), in fewer steps than with a prefix.
- **SC-004**: After deployment, 100 % of CookieRun Wiki's existing players render as before and 100 % of its uploaders can still upload, with zero page edits.
- **SC-005**: No message, help page or example shipped with the extension mentions CookieRun, Cookie Run or a CookieRun character, outside the labelled example configuration.

## Assumptions

- The oldest supported release is 1.43, the current LTS. Releases older than 1.43 are out of scope.
- Spine runtimes and licensing are unchanged. Each wiki still needs its own Spine license holder (constitution I). That constraint is not part of this feature.
- Texture names keep the fixed numbering `<base>.png`, `<base> 2.png` and so on. Making it configurable is out of scope.
- Unity-style exports (`.skel.bytes` and `.atlas.txt`), Spine 4.0 or 4.3 assets, and translation into other languages are out of scope.
- CookieRun Wiki keeps its prefix map and its `Crk` default in the `{{Spine}}` template. Those are wiki content, not extension behavior.
