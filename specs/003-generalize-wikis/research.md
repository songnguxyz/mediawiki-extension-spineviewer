# Research: Generalize SpineViewer for other wikis

The 1.43 findings come from a REL1_43 core (1.43.13) set up beside the existing 1.45 and 1.47 cores. It held a copy of the extension with only `requires` lowered, and the test suite was run before and after each fix.

## G1. Lowest supported release: 1.43

- **Decision**: Support MediaWiki 1.43 to 1.47 and test 1.43, 1.45 and 1.47 in CI.
- **Rationale**: 1.43 is the current LTS. With the fixes in G2 to G4, the copy on 1.43 passes all 105 PHPUnit tests, all 16 parser tests and phan. The extension registers cleanly, and `update --quick` reports nothing.
- **Alternatives considered**:
  - 1.44: it is not an LTS, so wikis that stay on LTS gain nothing.
  - 1.39: support ended, and it would need many more aliases.

## G2. `MediaWiki\FileRepo\RepoGroup` is missing on 1.43

- **Finding**: 1.43 has only the global `RepoGroup`; the namespaced class arrives in 1.44. `SetResolver` and `SpineUploader` type-hint the namespaced class. On 1.43 the parser tag, the file page and the upload API all fail with a TypeError.
- **Decision**: Alias it once, at the top of `src/ServiceWiring.php`, which loads before any service is built:
  `if ( !class_exists( \MediaWiki\FileRepo\RepoGroup::class ) ) { class_alias( \RepoGroup::class, \MediaWiki\FileRepo\RepoGroup::class ); }`
  Mark it with a `ponytail:` comment to delete it when 1.43 is dropped.
- **Alternatives considered**: Dropping the type hints would lose type safety in two classes and in phan. Using the global name breaks 1.47, where the global name is only a deprecated alias.

## G3. Files in the upload stash have no stored MIME type on 1.43

- **Finding**: In 1.43, `UploadStash::getFile` builds the stash file without the stored MIME type, so `getMimeType()` sniffs the content again. A binary `.skel` then comes back as `unknown/unknown` and a `.json` skeleton as `text/plain`. `SpineUploader::classify()` treats both as "not part of a Spine set". Without a fix, every upload through the special page and the API is refused. This caused 8 failures in `ApiSpineUploadTest`.
- **Decision**: In `classify()`, pass the type through `MimeAnalyzer::improveTypeFromExtension( $mime, $ext )`, which exists in all three releases. The analyzer comes from the constructor (dependency injection), not a global lookup. On 1.45 and 1.47 the call changes nothing, because the stored type is already correct.
- **Alternatives considered**: Reading the stash row ourselves duplicates core and depends on its schema.

## G4. Codex icon name `cdxIconFullscreen`

- **Finding**: 1.43 ships Codex 1.14.0, which spells the icon `cdxIconFullScreen`. 1.45 (Codex 2.3.2) and 1.47 (Codex 2.7.0) spell it `cdxIconFullscreen`. `CodexModule` silently drops names it does not know, so on 1.43 the icon is `undefined` and `icon()` throws, which breaks the whole control bar. Our other 13 icons, every Codex CSS class we use and the `codex-styles` module all exist in 1.43. We use no Codex Vue components.
- **Decision**:
  - List both spellings in the `icons.json` callback parameter.
  - In `controls.js`, use `icons.cdxIconFullscreen || icons.cdxIconFullScreen`.
  - Make `icon()` return a text label when an icon is missing, so a later renamed icon degrades to text rather than a crash. This is the documented presentation difference that FR-002 allows.
- **Alternatives considered**: Shipping our own SVG would duplicate Codex assets and drift from the skin.

## G5. JavaScript language level on 1.43

- **Finding**: 1.43's startup module admits ES2015 browsers. Our modules use ES2017 (`async` in the export code). 1.43's minifier handles all 14 files, and `node --check` on the minified output passes. A browser with ES2015 but no ES2017, such as Safari 10 or Chrome 55 and older, would load the modules and fail to parse them. Modern browsers are unaffected. RuntimeModule skips script validation (Peast is set to ES2016 on 1.43), as on 1.45.
- **Decision**: Keep ES2017. Document that on 1.43 the player needs a browser with ES2017; older ones see the no-JavaScript fallback or nothing. Add this to the list of 1.43 differences.
- **Alternatives considered**: Transpiling to ES2015 adds a build step (constitution V). Adding a feature-detect guard costs code to save browsers that are about ten years old.

## G6. Docblock type `MediaWiki\Page\ImagePage`

- **Finding**: Only phan complains, at `FilePageHooks.php:22-23`; 1.43 has the global `ImagePage`. There is no runtime effect.
- **Decision**: `@param \ImagePage|\MediaWiki\Page\ImagePage $imagePage`.

## G7. Default prefix-map entry

- **Decision**: The key is `"*"` (clarification Q4). `PrefixMap::match()` returns the longest matching prefix and falls back to `"*"`. Validation accepts `"*"` and keys matching `^\p{Lu}\S*_$`. Any other key is refused with a message that shows both forms, using neutral examples (`Abc_` and `*`).
- **Rationale**: The fallback keeps today's longest-prefix rule and adds one branch. JSON cannot hold two `"*"` keys, so there is no duplicate check to write.
- **Alternatives considered**: An empty key `""` is hard to see, and `"default"` clashes with Spine's `default` set and skin.

## G8. Names when the map has no prefixed entries

- **Decision**: A map is in single-game mode when its only key is `"*"`. In that mode:
  - the game is empty;
  - `SpineNames::baseName()` substitutes an empty `$1`, then collapses repeated spaces and trims, so the default pattern `$1 $2 $3 spine` already gives `Pure Vanilla default spine` and no message edit is needed;
  - a game sent to the API or the bot is ignored.
- **Rule from clarification Q1**: If the pattern lacks `$1` and the map has any prefixed key, `check` and `save` add the refusal `spineviewer-reason-pattern-game`. The special page shows the same message before the form, and the bot exits.
- **Rationale**: Collapsing spaces lets single-game wikis work with the shipped message, and collapsing is the same in PHP, JS and Python. The Q1 guard prevents silent collisions on wikis with several games.
- **Alternatives considered**: Asking admins to edit the pattern is one more setup step that is easy to miss.

## G9. Where game prefixes are required today

These places must accept an empty game in single-game mode and keep today's behavior otherwise:

| Place | Today | Change |
|---|---|---|
| `ParserHooks` (`name=`, `sets=` building) | error `missing-param game` | allow an empty game in single-game mode |
| `ApiSpineUpload` | `game` required | required unless in single-game mode |
| `SpineUploader::plan()` | looks up `"{$game}_"` | looks up `"*"` in single-game mode |
| `SpecialUploadSpine` | game select built from the keys | hide the field in single-game mode; skip `"*"` in a mixed map |
| `names.js` / `upload.js` | name preview uses the game | empty game in single-game mode; same space collapsing |
| `bot/upload_spine.py` | `--game` required | optional in single-game mode; same collapsing |

## G10. Upload right on a fresh install

- **Decision**: In `extension.json`, set `GroupPermissions: { "sysop": { "spine-upload": true } }`. Remove the `dataminer` group, its `AddGroups` and `RemoveGroups` entries and its three messages (clarification Q3). Ship messages for an optional `spine-uploader` group ("Spine uploaders") without granting it anything. Wikis that want a dedicated group turn it on with three lines. Tests use a test group that is granted the right in `setUp`.
- **CookieRun Wiki migration (follow-up decision)**: CookieRun Wiki drops `dataminer` and enables `spine-uploader` with:
  `$wgGroupPermissions['spine-uploader']['spine-upload'] = true; $wgAddGroups['bureaucrat'][] = 'spine-uploader'; $wgRemoveGroups['bureaucrat'][] = 'spine-uploader';`
  If `dataminer` has members, core's `php maintenance/run.php migrateUserGroup dataminer spine-uploader` moves them. The script exists on 1.43 through 1.47 and prints "Nothing to do" when the group is empty. Leftover on-wiki `MediaWiki:Group-dataminer*` pages can be deleted.
- **Alternatives considered**: Keeping `dataminer` in the defaults contradicts FR-012 and FR-013.

## G11. Neutral examples (FR-016)

- **Decision**: Replace Cookie Run examples with neutral ones (`Abc_`, "Example Game", "Hero") in:
  - `i18n/en.json` and `i18n/qqq.json`;
  - the API example;
  - the bot help and its self-check;
  - README and `docs/mediawiki.org/`;
  - `wiki/Template/Spine/doc`.
- Move Cookie Run's map and templates to `wiki/examples/cookierun/`, labelled as an example configuration. Ship a neutral `wiki/Template/Spine.wikitext` with `game={{{game|}}}` and a neutral `wiki/MediaWiki/Spine-libraries.json` with a `"*"` entry.
- PHPUnit fixtures may keep `Crk_` data, because tests are not shipped to wiki users. Code comments are neutralized only where they are edited anyway.

## G12. Constitution note

The Content & Asset rule `<game> <name> <set> spine.<ext>` is Cookie Run Wiki's naming agreement, and this feature keeps it for that wiki. The constitution is titled for Cookie Run Wiki, so other wikis are outside it. I recommend a PATCH amendment through `/speckit-constitution` that says the rule is Cookie Run Wiki's configuration. It does not block this plan.
