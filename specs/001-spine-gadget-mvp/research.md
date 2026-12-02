# Research: Spine gadget MVP

Items marked **Verify** could not be checked from here, because Cookie Run Wiki is not configured in this session's wiki tools. Each one has a decision that works either way, plus a check to run first.

## R1. JavaScript level allowed in gadgets — Resolved

- **Decision**: Write the wrapper in ES2017, without `requiresES6` and without a build step.
- **Rationale**: Cookie Run Wiki runs MediaWiki 1.45 (confirmed 2026-12-01), which accepts ES2017 in every gadget.
- **Upgrade to 1.47 LTS next year**: Retest the quickstart after the upgrade. The `spine` and `spine-runtime-38` gadget definitions, `mw.loader.using` and `mw.Api` should not need changes, but the test is still required.

## R2. Which 3.8 runtime build to pin — Resolved

- **Decision**: Pin `spine-ts/build/spine-player.js` at commit `8b4844bd4b193ba9e54487ed397a777993cbad56`, the head of the `3.8` branch of `EsotericSoftware/spine-runtimes` on 2026-12-01. It is the runtime for 3.8.99 data. The licence notice page is `MediaWiki:Spine-runtimes-license-3.8-8b4844b`.
- **Rationale**: `3.8.99` is the editor version that exported the data. spine-ts has no 3.8.99 tag (only `3.8.95` and the libGDX tags exist), and npm starts at 4.0. The branch head is the last 3.8 code, so its commit hash is the exact pin.
- **Licence header**: The built `spine-player.js` **does not contain** the Spine Runtimes License header; only the `.ts` sources do ("Last updated January 1, 2020"). The licence holder must paste that header at the top of the runtime page, plus `SPINE_LICENSE_NOTICE` as a JS string.
- **Verified API at this commit** (`player/src/Player.ts`): see the boundary section of `contracts/gadget-definition.md`.

## R3. Can WebGL textures be loaded from the wiki's upload host? — Resolved

- **Finding (2026-12-01)**: Uploads are served from `cdn.wikimg.net/en/cookierunwiki/images/…`, which is not the wiki's own origin. A PNG requested with `Origin: https://cookierun.wiki` (and with an unrelated origin) comes back with `access-control-allow-origin: *`. Textures loaded with `crossOrigin = "anonymous"` will work.
- **Still to confirm**: The player also loads `.skel`/`.json` and `.atlas` through `XMLHttpRequest`, so these need the same header. Check this on the first uploaded set. It is very likely, because the header appears to be set for the whole CDN path, not per file type.
- **Note**: On Windows PowerShell, `curl` is an alias of `Invoke-WebRequest`; use `curl.exe` for the check command.

## R4. Will `.skel`, `.atlas` and `.json` uploads be accepted? — Blocked on host

- **Status**: Not possible yet. The host has not whitelisted these file types (2026-12-01).
- **Action**: Send the host one ticket asking for:
  1. `skel`, `atlas` and `json` in the allowed file extensions;
  2. if their MIME check would reject `.skel` as `application/octet-stream`, either a MIME mapping or an exclusion, or confirmation that only `.json` will be allowed;
  3. a MIME mapping of `atlas` to `text/plain`, since a stock 1.45 refuses `.atlas` otherwise (see Local test below).

  CORS is already in place (R3), so it does not need to be in the ticket.
- **Local test (2026-12-02, MediaWiki 1.45.8)**: with only the extensions whitelisted, `.skel` is accepted (stored as `unknown/unknown`) but `.atlas` is refused: `verification-error: File extension ".atlas" does not match the detected MIME type of the file (text/plain).` (`filetype-mime-mismatch`). The fix is a MIME mapping in site config (`MimeMagicInit` hook: `$mime->addExtraTypes( 'text/plain atlas' );`, see runtime/README.md). Add this to the host ticket.
- **Decision once unblocked**: Test-upload one real `Crk_` set. If `.skel` is still refused, export `.json` skeletons. The template keeps building the skeleton name from the file ID, so its built extension changes once, from `.skel` to `.json`, and no pages need editing.
- **Until then**: Development and the test page can use a private or local MediaWiki 1.45 where we control the config. Wiki-side acceptance (SC-001, SC-002) waits for the host.

## R5. Bot: Litmus or pywikibot

- **Decision**: pywikibot `upload` with a small wrapper script (`bot/upload_crk.py`). It walks a folder of sets for one character (`--character`), compares the SHA-1 of each file with the wiki's `imageinfo&iiprop=sha1`, and uploads with `{{Spine file|...}}`.
- **Rationale**: pywikibot runs offline from the dataminer's folder and needs no extra hosting.
- **Alternative**: Litmus can replace it if it offers a file-upload job with a dry run. Its dry run plus approval matches the review step well. Check with `litmus_commands` before the first run.

## R6. Who may opt in

- **Decision** (amended 2026-12-01): The gadget is off by default and limited with `rights=delete`, a right that only administrators (sysop) and above hold by default, so only they see it in Preferences → Gadgets. Gadgets are limited by right, not by group, which is why a right is used here.
- **Verify**: On Cookie Run Wiki, `Special:ListGroupRights` must show that `delete` is not granted to any group below sysop (for example, a content moderator group). If it is, pick another sysop-only right such as `block`.
- **Note**: A closed group keeps licence exposure small while Esoteric's answer is pending.

## R7. Players in view, tab visibility and reduced motion

- **Decision**: One `IntersectionObserver` for all placeholders (start on enter, pause on leave) and one `visibilitychange` listener. Under `matchMedia('(prefers-reduced-motion: reduce)')`, a player is built paused at frame 0 with the player's own play button.
- **Rationale**: These are native browser APIs, so no library is needed.

## R8. Accessible controls — Resolved

- **Finding**: In the pinned 3.8 player, the control buttons are icon-only `<button>`s with no accessible name. The animation and skin lists are `<li>` items that only respond to clicks, so the built-in controls fail FR-010.
- **Decision**: Construct the player with `showControls: false`. The wrapper draws its own bar: a play/pause `<button>` with a text label, and two native `<select>`s for animation and skin. It drives the player through `setAnimation(name, true)` (public), `play()`/`pause()` (marked private in TypeScript but plain methods in the build, so safe while the build is pinned), and `skeleton.setSkinByName()` + `setSlotsToSetupPose()`. A speed `<select>` (0.25×, 0.5×, 1×, 2×) sets the player's `speed` field, which is private in TypeScript but a plain property in the build; its built-in slider covers 0–2×.
- **Region**: The placeholder gets `role="region"` with an `aria-label` of "<character> – <animation>"; the canvas gets `aria-hidden="true"`.
- **Character name** (Pisces, 2026-12-01: option B): The name comes from `character=` in `{{Spine file}}` on the skeleton's file page. The wrapper already makes one API query for the skeleton and atlas URLs, so it adds `prop=revisions&rvprop=content&rvslots=main` to that same query, which means **no extra request**. It reads the value with `/\|\s*character\s*=\s*([^|}]*)/`. If the value is missing, the name falls back to the file ID.

## R9. Unknown `animation=` / `skin=` values — Resolved, spec changed

- **Finding**: The 3.8 player does not fall back. A name missing from the skeleton, or an `animation` outside `animations`, ends in `showError(...)` with no playback. Falling back would mean the wrapper reading the skeleton itself before the player does.
- **Decision**: Show the player's message in the error box, naming the clip or skin. This catches editor typos instead of hiding them. The spec's edge case and FR-011 were updated on 2026-12-01.

## R10. Background — Resolved (Pisces, 2026-12-01: transparent by default)

- **Finding**: The player defaults to an opaque black background (`backgroundColor` `#000000`, `alpha: false`).
- **Decision**: For the transparent default, pass `alpha: true, backgroundColor: "#00000000"`.

## R11. First real `Crk_` sets — Analysed 2026-12-01

These are three sets for character `cookie0679`: the in-game sprite, the gacha portrait (`_portrait`) and an acquire sequence (`_acquire_05`). They were parsed with the pinned runtime in Node.

| Set | `.skel` | Version | Atlas pages | Skins | Clips |
| --- | --- | --- | --- | --- | --- |
| `cookie0679` | 815 KB, binary | 3.8.99 | `cookie0679.png` (1940×588) | `default` (257 attachments), `cookie0679` (0), `cookie0679tr01` (3), `tr02` (7), `tr03` (12) | 55 |
| `cookie0679_portrait` | 200 KB, binary | 3.8.99 | `cookie0679_portrait.png` (2036×1988) | same 5 | `idle` |
| `cookie0679_acquire_05` | 122 KB, binary | 3.8.99 | `cookie0679_acquire_05.png` (1068×848) | `default` | `idle` |

- **Version**: 3.8.99 is confirmed, and the binary `.skel` loads in the pinned runtime. This confirms the `Crk_` row of the source spec.
- **Alpha**: Textures are straight (not premultiplied) alpha: semi-transparent pixels have colour > alpha. → `premultipliedAlpha: false`.
- **Skins**: `default` holds the whole character. The `tr0x` skins only add a few attachments, and the runtime falls back to `default` for everything else, so selecting one shows the full character with the extra parts. `skin` defaulting to `default` is correct.
- **Clip order**: The runtime lists clips alphabetically, so "first clip" in the main set is `axe`, not `idle`. It also has `_back` variants and technical clips (`fx_mix`, `q_fx_mix`, `shadow_mix`).
- **File names**: The game names files by ID (`cookie0679*`), and the atlas references `cookie0679.png`. Texture lookup (R3 contract) therefore needs `Crk_cookie0679.png` on the wiki, whatever the skeleton is called.
- Each set has one texture page, so there is one texture file per set.

## R12. Storing Spine files outside the wiki — Considered, not adopted (2026-12-01)

- **Idea**: Put `.skel`/`.atlas`/`.png` in separate storage (for example R2), so the wiki keeps only images and docs it needs. This would also avoid the host whitelist (R4).
- **Decision**: Keep wiki files, as the source spec and Constitution V require. Wiki files give history, licensing, categories and `{{Spine file}}`, and the hosting stays with the wiki host.
- **Numbers to revisit if storage becomes a problem**: About 6 MB per character for 3 sets (R11), so roughly 1.2 GB for 200+ cookies, plus old revisions. The wiki sends no CSP header today, so external fetches would currently work.
- Revisiting this would be a constitution MAJOR change (Principle V), not an MVP task.
