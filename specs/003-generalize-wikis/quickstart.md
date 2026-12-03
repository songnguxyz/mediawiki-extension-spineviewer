# Quickstart: Generalize SpineViewer for other wikis

These checks prove the feature end to end. Run them on the local dev wikis: 1.43 at `scratchpad/mw43`, 1.45 at `scratchpad/mw` and 1.47 at `scratchpad/mw47`. Then run the Cookie Run check on the live wiki's version.

## 1. Tests on three releases (US1, SC-002)

For each core:

```bash
php maintenance/run.php update --quick
COMPOSER_ALLOW_SUPERUSER=1 composer phpunit:entrypoint -- extensions/SpineViewer/tests/phpunit
php tests/parser/parserTests.php --file=extensions/SpineViewer/tests/parser/spineViewer.txt
```

In the extension:

```bash
MW_INSTALL_PATH=<core> php vendor/bin/phan -d . --allow-polyfill-parser
```

Expected: all pass on 1.43, 1.45 and 1.47, and CI is green on all three jobs.

## 2. Player and upload on 1.43 (US1, SC-001)

1. On the 1.43 wiki, as an admin, upload one 4.2 set on `Special:UploadSpine` and press Check, then Save.
   Expected: the planned names and the save are the same as on 1.45.
2. Put `<spine name="…" set="default" game="Abc" />` on a page.
   Expected: it plays, the fullscreen button shows an icon, and PNG and GIF export work.
3. Compare the page with the list of 1.43 differences in `contracts/compatibility.md`. No other difference should be visible.

## 3. Single-game wiki (US2, SC-003)

1. Set `MediaWiki:Spine-libraries.json` to `{ "*": { "game": "Example Game", "spine": "4.2" } }`.
2. Open `Special:UploadSpine`. Expected: there is no game field.
3. Upload a set as character "Hero". Expected: the names are `Hero default spine.skel` and so on.
4. On a page, `<spine name="Hero" />` plays.
5. Add `"Abc_": {…}` to the map and change `MediaWiki:Spineviewer-upload-basename` to `$2 $3 spine`. Expected: the special page shows the pattern-game error, and the API `check` returns `spineviewer-reason-pattern-game`.
6. Save the map with a key `"**"`. Expected: the save is refused with the new bad-key message.

## 4. Rights (US3)

1. On a fresh install, open `Special:ListGroupRights`. Expected: `spine-upload` is listed under Administrators only, and there is no Dataminers group.
2. Add the three lines from `contracts/rights.md` that enable `spine-uploader`. Expected: its members can upload, and other users get the permission error.

## 5. Cookie Run Wiki unchanged (FR-011, SC-004)

On a dev wiki loaded with Cookie Run Wiki's map, the templates from `wiki/examples/cookierun/` and a user in `dataminer`, apply the migration in `contracts/rights.md`:

- every existing test page renders the same players as before;
- that user is now in Spine uploaders (`Special:ListUsers/spine-uploader`), and `dataminer` no longer appears in `Special:ListGroupRights`;
- that user uploads a set with game `Crk` and gets `Crk <name> <set> spine.*`;
- `<spine>` and `{{Spine}}` calls need no edits.

## 6. Neutral texts (SC-005)

```bash
grep -rniE "crk|cookie|vanilla|dataminer" i18n README.md docs wiki/Template wiki/MediaWiki bot extension.json
```

Expected: no hits outside `wiki/examples/cookierun/`.
