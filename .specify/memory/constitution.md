# Cookie Run Wiki Spine Viewer Constitution

## Core Principles

### I. Spine License Boundary (NON-NEGOTIABLE)

- Spine runtimes MUST be integrated only under the Spine Editor license of the named team license
  holder; only that person creates or edits runtime pages or modules, on every wiki (dev or live).
- Wrapper code (gadget, extension, adapters, template) MUST NOT contain or copy runtime source. It
  reaches a runtime only through one global or registry entry (`window.spine` in the MVP,
  `mw.spine.runtimes['<branch>']` in the extension).
- Runtime files MUST keep the Spine Runtimes License header and a copy of the notice as a JS string,
  and each pinned runtime MUST have an on-wiki notice page linked from the player or gadget.
- Runtime code MUST NOT be relicensed under GPL, LGPL, BSD, MIT or the wiki's content license, and
  MUST NOT be committed to this repository.
- The license holder's Spine Editor license covers integrating the runtimes on the public wiki
  under clause (a) of the Spine Runtimes License, so the player MAY be open to all readers. Sibling
  language wikis that load the runtimes from that wiki (Principle V) are covered only once the
  license holder has confirmed it in writing on the runtime notice page.
- Anyone (developers, interface admins) MAY change wrapper code without a Spine license. Changing
  runtime code needs a Spine license, so runtime pages and modules stay with the license holder
  (see the first rule).
- Forks do not inherit the license: whoever forks this project and integrates the runtimes MUST
  hold their own Spine Editor license.

Rationale: The Spine Runtimes License allows a public website only through the integrator's
license; mixing code would void the separation Esoteric asks for.

### II. Frozen Wikitext Interface

- Editors MUST never state a Spine version; the runtime branch is chosen by the system.
- Parameters of `{{Spine}}` (and later `<spine>`) are frozen once published. A parameter MAY be
  added, but an existing parameter's meaning or default MUST NOT change without a spec amendment
  and a migration that needs no page edits.
- Moving from the gadget to the extension (or between runtime branches) MUST NOT require editing
  any page that uses the template.
- One-time exception (2026-12-02): `{{Spine}}`'s unnamed parameters become the name and set
  name, building the new file names (spec 002), before any page on Cookie Run Wiki uses the
  template (the host had not opened the Spine file types). Pages on the dev wiki are updated by
  hand. The rules above apply again from the extension's first live release.

Rationale: Pages written today must keep working through every milestone.

### III. Pinned Runtimes, No Cross-Branch Fallback

- Each runtime branch MUST be pinned to one exact spine-ts release or commit, recorded in the
  repository and on its notice page.
- Upgrading a branch is a reviewed change, one branch at a time, verified against the test page
  (quickstart) before it reaches the live wiki.
- A file whose version has no bundled runtime MUST show an error; the player MUST NOT try another
  branch.
- Runtime behaviour assumed by the wrapper (config fields, method names) MUST be verified against
  the pinned source, not documentation for another branch.

Rationale: Spine 3.8, 4.0, 4.1 and 4.2 cannot read each other's data, and their player APIs differ.

### IV. Readers First

- Readers who do not use the player MUST download no runtime code and MUST NOT contact an
  external asset store: a player requests external assets only when it loads.
- Players MUST load only when the reader asks (a load button) or, where an editor opted in, when
  scrolled into view; they MUST pause when off screen or when the tab is hidden.
- Accessibility is not optional:
  - every control MUST be operable from the keyboard;
  - each player MUST carry an accessible name (character + animation);
  - under `prefers-reduced-motion` every player MUST start paused, except one the reader has just
    loaded with an explicit click (the click is the request to play).
- Failures MUST show a visible, specific message in place of the player and MUST NOT break the
  rest of the page.
- The default background is transparent; rendering MUST match the asset's alpha mode (for example,
  straight alpha for `Crk_`).

Rationale: The wiki is read far more than it is edited; a broken or heavy player costs every reader.

### V. Simplest Thing On-Wiki

- Spine exports MUST be stored either as ordinary wiki files (history, licensing, categories) or
  in an external object store (for example Cloudflare R2 or S3) whose folders the wiki's interface
  admins list on an on-wiki configuration page; the hosts of those folders are the allowlist. No server-side rendering, stored frames, GIFs or videos.
- An external store MUST serve over HTTPS and send CORS headers that allow the wiki's origin. The
  player MUST refuse any asset URL whose host is not on the allowlist, so editors cannot make
  readers' browsers contact any other host.
- Runtimes and wrappers MUST be served by the wiki itself (gadget or ResourceLoader) or by one
  home wiki of the same project: a sibling wiki on the same registered domain, run by the same
  admin team, whose runtime pages the license holder controls. Language wikis MAY load code and
  the store allowlist from that home wiki and then keep only a loader. No external CDN. The
  external-store exception covers Spine exports only, never code.
- Prefer, in order:
  1. native browser or MediaWiki features;
  2. code already in this repository;
  3. new code.

  New dependencies and build steps need a stated reason in the plan's Complexity Tracking.
- Every non-trivial pure function (parsing, naming, lookup order) MUST have a test. The extension
  uses MediaWiki's standard test layout and tools (Principle VI); scripts outside the extension
  (bot, on-wiki pages) keep one runnable check each (printing `ok`).
- MediaWiki's standard development tooling (PHPUnit, QUnit, parser tests, CodeSniffer, Phan,
  ESLint, Stylelint, banana-checker) required by Principle VI is not a new dependency in this
  sense; it stays dev-only and never ships to readers.

Rationale: The fewer moving parts there are, the less there is for interface admins to maintain.

### VI. MediaWiki Extension Best Practices

- The extension MUST follow [Best practices for extensions](https://www.mediawiki.org/wiki/Best_practices_for_extensions)
  (revision checked: oldid=8551441, 2026-08-09). Items rated MUST there are mandatory here; items
  rated SHOULD are mandatory unless the plan's Complexity Tracking records the reason and the
  maintainer approves it; OPTIONAL items are chosen per feature.
- Exception (hosting): the extension is hosted on GitHub. Its issue tracker is the GitHub repository's
  issues, and code review is done through GitHub pull requests, instead of Phabricator and Gerrit.
  Exception (translations): submitting messages to and merging translations from translatewiki.net
  is not required. Messages still go through MediaWiki's i18n system (`i18n/en.json`, `qqq.json`
  for every message, extension prefix); translations are added by contributors in the repository.
  Every other item still applies.
- Items that apply only to deployment on Wikimedia Foundation wikis (performance and security
  review, the Maintainers page) do not apply while the extension is not deployed there.
- Items most likely to affect this project:
  - standard layout: `src/` (PSR-4, `MediaWiki\Extension\SpineViewer`, `AutoloadNamespaces`, one
    class per file), `modules/` or `resources/`, `i18n/` with `qqq.json` for every message,
    `tests/phpunit/{unit,integration}`, `tests/qunit`, `tests/parser`, `COPYING`, `README`;
  - an `Extension:SpineViewer` page and a `Help:Extension:SpineViewer` page on mediawiki.org;
  - structured logging on an extension channel; services through dependency injection;
  - every action available through the API as well as the interface, sharing one backend;
  - no hardcoded wikitext, template names or wiki-specific values: they come from configuration or
    messages, so the extension suits any wiki;
  - CSRF tokens on every write; `Html`/`Sanitizer` for output; parser cache kept on;
  - new rights and groups are discussed with the wiki's community before rollout.
- When this principle and another rule of this constitution disagree, the stricter one applies;
  Principle I always wins.

Rationale: Following MediaWiki's own conventions keeps the extension maintainable by any MediaWiki
developer and usable on wikis other than Cookie Run Wiki.

## Content & Asset Rules

- Sets for characters a game has not publicly announced MUST NOT be uploaded to a public wiki. This
  is the responsibility of the uploader: uploads are done only by trusted dataminers. Tools are not
  required to enforce it with an approved list or a confirmation step.
- Every file of a set is named `<game> <name> <set> spine.<ext>`, agreed with the wiki's admin
  team: the short game prefix (`Crk`, `Crob`, `Crwc`), the character's name without a trailing
  ` Cookie` (`Pure Vanilla`; `GingerBrave` stays whole) and the set name (`default` for the main
  export, `portrait`, `acquire 05`, ...). Textures follow the atlas's page order: page 1
  `Crk Pure Vanilla default spine.png`, page *k* ≥ 2 `Crk Pure Vanilla default spine <k>.png`. The
  atlas is stored unchanged. A character renamed by the game is handled by moving its files.
- Game assets (skeletons, atlases, textures) MUST NOT be committed to this repository; test sets
  stay local, on the dev wiki or in a test bucket.
- Sets in an external store follow the same announcement rules as wiki files. Folders replace
  the file-name pattern: `<game>/<type>/<name>/<set>/<set>.<ext>`, with `<type>` left out when a
  game does not need one; textures keep the names the atlas gives them. The game folder plays the
  role of the game prefix. The template's documentation page names each store's owner and how to
  reach them. Store credentials (access keys,
  tokens) MUST NOT be committed to this repository or written on the wiki.
- Bots MUST run as a dry run first and write only after a human reviews the result; they MUST skip
  files whose hash already matches.

## Development Workflow

- Features follow Spec Kit: specify → (clarify) → plan → tasks → implement. Open doubts are raised
  with the maintainer (Pisces), not guessed.
- Everything is proven on a private dev wiki running the live wiki's MediaWiki version before it
  touches Cookie Run Wiki.
- Changes to `MediaWiki:` pages need an interface admin. Runtime pages need the license holder
  (Principle I).
- A milestone is done only when its quickstart passes on the live wiki and its results are
  recorded under the feature's `checklists/`.

## Governance

- This constitution overrides other practice in this repository. Plans MUST pass its Constitution
  Check before Phase 0 and again after design; any deviation is recorded in Complexity Tracking
  with the simpler alternative that was rejected.
- Amendments are made through `/speckit-constitution`, reviewed by the maintainer, and committed
  with a Sync Impact Report. Dependent specs and plans are updated in the same change.
- Versioning: MAJOR when a principle is removed or redefined incompatibly; MINOR when a principle
  or section is added or materially expanded; PATCH for wording only.
- Compliance is checked at every plan and every review. Principle I is never waived.

**Version**: 2.4.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-08
