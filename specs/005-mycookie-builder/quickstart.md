# Quickstart: validate the My Cookie builder

Prerequisites: 004 deployed on cookierun.wiki; 005 pages deployed (core, core CSS,
`Gadget-spine-builder.js`, export page with `snapshot`, `Module:Spine`, i18n pack); a sandbox page
with `{{Spine|My Cookie|lobby|game=Crob|type=mycookie|layout=builder}}`.

1. `node tests/spine.check.js` and `lua tests/spine.check.lua` print `ok` (parts parsing, link
   parsing, save-time checks; contracts/template.md tables).
2. Open the sandbox: no store or runtime request before "Load SpineViewer" (SC-005).
3. Load: stage left, groups right; first pictures within 3 s (SC-003); pick parts in 5 groups by
   mouse, then by keyboard only (US1, SC-001, SC-006); narrow the window to phone width: stacked,
   no sideways scroll.
4. Copy link, open in a private window, load: same parts (US2, SC-004).
5. Copy wikitext, preview in a second sandbox: same parts in a normal (non-builder) player.
6. Random ×5: every result draws something; Reset: starting combination (US3).
7. Preview `parts=hair//x` and `layout=grid`: inline error and broken-players category.
8. Export a GIF from the builder: combination rendered (FR-008).
9. On vi.cookierun.wiki, repeat step 3 with the Vietnamese pack.
