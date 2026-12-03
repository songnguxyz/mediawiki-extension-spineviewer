# Quickstart: Spine viewer extension

Run on the private dev wiki first (MediaWiki 1.45, Vector + Timeless, MobileFrontend, as in 001 `runtime/README.md`), then on Cookie Run Wiki at rollout. Record results in `checklists/acceptance-dev.md` / `acceptance-live.md`.

## 0. Setup

1. Checks (CI runs the same on every pull request, research E16):
   ```bash
   composer install && composer test
   ```
   ```bash
   npm install && npm test
   ```
   ```bash
   python3 bot/upload_spine.py --self-check
   ```
   In a MediaWiki 1.45 or 1.47 checkout with the extension loaded:
   ```bash
   composer phpunit:entrypoint -- extensions/SpineViewer/tests/phpunit
   ```
   ```bash
   php tests/parser/parserTests.php --file=extensions/SpineViewer/tests/parser/spineViewer.txt
   ```
   QUnit: open `Special:JavaScriptTest?filter=SpineViewer` (or CI's `npx grunt qunit --qunit-component=SpineViewer`).
2. Clone the repo into `extensions/SpineViewer` and add `contracts/config.md` to `LocalSettings.php`. Remove the 001 gadget lines from `MediaWiki:Gadgets-definition`.
3. License holder (interface admin): create the three runtime pages and three notice pages per `contracts/runtime-page.md`.
4. Interface admin: create `MediaWiki:Spine-libraries.json` from `contracts/prefix-map.md`; copy `wiki/Template/*` to the template pages.
5. Bureaucrat: add a test user to `dataminer`.
6. License holder (Echo): after saving each runtime page, run `mw.loader.using( 'ext.spineViewer.runtime.42' ).then( () => console.log( Object.keys( mw.spine.runtimes ) ) )` in the browser console; it must list the branch with no parse error (research E2).

## 1. Uploads (US2, US5)

1. As the test user, upload the Pure Vanilla `default` set in `Special:UploadSpine` as loose files, game `Crk`, character `Pure Vanilla Cookie` (name field shows `Pure Vanilla`), set `default`, a license from the dropdown. Expected: preview plays; names `Crk Pure Vanilla default spine.skel`, `.atlas`, `Crk Pure Vanilla default spine.png` (and `… spine 2.png` for a second atlas page); page text per `contracts/upload.md`.
2. Repeat with the same files. Expected: every file `same` → skipped (SC-007).
3. Try `Special:Upload` with the `.skel`. Expected: refused, message links `Special:UploadSpine`.
4. Fakes: a PNG renamed `.skel`, a text file renamed `.atlas`. Expected: refused with a reason (SC-004).
5. Remove one texture from the set. Expected: refused naming the texture.
6. A test user without `reupload` uploads a changed texture. Expected: refused naming the existing file.
7. Open `File:Crk Pure Vanilla default spine.skel`. Expected: "Spine 3.8.99" and a playing player.
8. Bot: `python3 bot/upload_spine.py <folder> --game Crk --set portrait --character "Pure Vanilla Cookie" --license "…"` → dry run listing; `--apply` uploads; `--apply` again → all skipped.

## 2. Player (US1)

On `Project:Spine test`:

```wikitext
{{Spine|Pure Vanilla}}
{{Spine|Pure Vanilla|portrait|sets=default}}
<spine skeleton="Crk Pure Vanilla default spine.skel" atlas="Crk Pure Vanilla default spine.atlas" animation="idle" controls="no" />
{{Spine}}
```

Expected:
- Players start when scrolled into view; `idle` plays; picker groups clips by the part before `/`.
- Loop off → clip stops on its last frame; play restarts it. Clip switch is instant.
- Set picker on the second player; picking `default` loads it then (network panel shows the request only then).
- Background picker changes the backdrop; full-screen button works (hidden on iPhone).
- `controls="no"` shows no bar; `{{Spine}}` alone shows "no Spine file given".
- License link opens the 3.8 notice text; console shows it once.
- Two players of the same set on one page: network panel shows each file fetched once.
- Network: no `api.php` request from the player; only `ext.spineViewer.runtime.38` loaded.
- Mobile view (`?useformat=mobile`): nothing downloads until "Load animation".
- JS off: fallback image or notice.
- Right-to-left: `?uselang=he` — control bar mirrors, nothing overlaps, messages show (qqq-documented keys, no raw `⧼…⧽`).

Dress-up set (FR-004a; any set with `group/name` skins, for example the `my_cookie` Crob test set; no asset files are kept here):

- One skin picker per group appears, each with "None", plus "Other" if the rig has ungrouped skins. Pick one skin in two groups: the stage shows both merged over `default`. Change the animation: picks stay. Switch set (`sets=`): picks reset.
- Pick "None" in every group: with two or more skins the stage shows a hint, not an error box.
- `skin=<group>/<name>` pre-selects it in its group; an unknown `skin=` or `animation=` falls back silently.
- Save PNG with a combination picked: the file shows the combined skin.

## 3. Multi-runtime (US3)

Upload one `Crob_` (4.2) and one `Crwc_` (4.1) set (Verify their headers first, research E3).

```wikitext
{{Spine|Pure Vanilla}}
{{Spine|<name>|game=Crwc}}
{{Spine|<name>|game=Crob}}
```

Expected in Chrome, Firefox, Safari: all three play at once, no console errors (SC-002); three license texts, one per player. Then:
- Map `Crob_` → `"4.1"` and preview: player uses 4.2 (header) and shows the mismatch warning; saved page shows none.
- Add `"Cro_": {"game":"X","spine":"4.2"}`: `Crob_` files still use the `Crob_` entry.
- `version="4.0"` → error naming 4.0, no fallback.
- Add `"hide": ["^idle"]` to `Crk_` and purge: `idle` gone from the picker.
- Save the map with a bad branch → refused.
- Page with only `Crk_` players → only `ext.spineViewer.runtime.38` loaded (SC-003).

## 4. Rollout behaviour (US4)

- Page with 10 players in view, logged out: at most 4 animate; playing a 5th pauses the least recent (SC-005).
- Reduced motion on: all start paused on frame 0.
- `{{Spine|nope}}` and a set with a deleted texture → page in `Category:Pages with broken Spine players` (SC-006); preview shows the error boxes.
- First frame ≤ 3 s at 25 Mbps, cache disabled, for each branch (SC-009).

## 5. Export (US6, Milestone 6)

In Chrome, Firefox, Safari: Save PNG; Save loop as APNG, WebP, GIF, WebM at Native size and at 30 and 12 fps, once at 0.5× speed (loop length doubles). Expected: files download, nothing in Special:ListFiles; unsupported formats say why (SC-008); a long clip shows progress and can be cancelled; a clip over 30 s is refused; hiding the tab stops a WebM recording; APNG and WebP keep transparency; GIF has 1-bit transparency and loops forever, its frame count and total length match the other formats. Then run the Litmus GIF job dry run, review, approve; check `Project:Spine/GIFs to delete` (SC-010).
