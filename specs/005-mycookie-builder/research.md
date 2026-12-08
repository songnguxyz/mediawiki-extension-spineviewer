# Research: My Cookie builder

## R1. Where the builder code lives

- **Decision**: `parts=`, the link fragment and Random/Reset/Copy logic that also helps ordinary
  players stay small and live in the core (`Gadget-spine-core.js`). The builder layout and part
  grids live in a new page `MediaWiki:Gadget-spine-builder.js` (+ CSS in the core CSS), loaded
  from `cookierun.wiki` by `action=raw` only when a placeholder has `data-layout="builder"` and the
  reader loads it, exactly like `Gadget-spine-export.js` (004 T061).
- **Rationale**: pages without a builder pay nothing (constitution IV, SC-005); one loading path
  already exists and works on language wikis.
- **Alternatives**: all in the core (adds code to every home page); a separate gadget (another
  Gadgets-definition line on every wiki).

## R2. Part pictures

- **Decision**: draw each picture with the player's own WebGL context into an off-screen
  framebuffer, reusing the export page's off-screen target and pose drawing
  (`Gadget-spine-export.js`, `draw` / off-screen target). The skeleton wears `default` + that part
  in the setup pose; the camera is fitted to the bounds of only the slots whose attachment comes
  from the part skin (fallback: whole skeleton bounds). 96×96 CSS px, drawn at device pixel ratio,
  read back into a 2D canvas per picture. The export page gains a small `snapshot(ctx, skinNames,
  size)` entry next to `open`; the builder loads it.
- **Rationale**: no images to prepare or store (spec FR-002, Content & Asset Rules); the export
  code already handles 3.8/4.x differences, PMA and the view suspension.
- **Order and cost**: groups are drawn when they scroll into the side panel (IntersectionObserver)
  or are opened, a few pictures per animation frame, so the stage never stalls (FR-005, SC-003).
  A second skeleton instance (`new Skeleton(data)`) is used for snapshots so the stage's pose and
  skin are never touched.
- **Alternatives**: prepared thumbnails in the store (manual work for ~hundreds of parts, drift
  from the set); a second WebGL context (browsers cap contexts; doubles texture upload).

## R3. Link format

- **Decision**: URL fragment `#spine-<n>=<set>:<parts>` where `<n>` is the 1-based index of the
  player on the page, `<set>` the set folder and `<parts>` the comma list, each part
  `encodeURIComponent`-ed. The core reads it on start of player `<n>`; when the set is in the
  player's set list (main set and `sets=`), that set is opened with the parts; otherwise the link is
  ignored with a console warning.
- **Rationale**: a fragment never reaches the server or CDN cache (no Varnish variant, no parser
  cache split) and needs no wiki change; the index lets several builders share a page.
- **Alternatives**: query parameter (bypasses or splits page cache); `Special:` page (needs an
  extension).

## R4. Random

- **Decision**: for each group pick uniformly among its parts (never "None", clarification
  2026-12-08); retry up to 10 times if the result draws nothing (checked with the same
  bounds test as the empty hint), else keep the last.
- **Rationale**: FR-014; cheap; no special data needed.

## R5. Save-time checks

- **Decision**: `Module:Spine` checks `layout` ∈ {`builder`} and each `parts=` entry with the
  folder rule on each `/`-separated piece (same pattern as names), max 32 entries.
- **Rationale**: FR-022; same tests as 004 (`tests/spine.check.lua`, `tests/spine.check.js`).

## R6. Clipboard

- **Decision**: `navigator.clipboard.writeText`; on rejection or absence, a read-only `<textarea>`
  in the builder panel with the text selected and a "Copy by hand" note.
- **Rationale**: FR-012; no `execCommand` (deprecated).

## R7. Set switching (`sets=`)

- **Decision**: the Set menu calls the 004 `start()` path for the picked set inside the same
  placeholder (stop the old player with its adapter, new stage, same controls state carried in
  the state object). The store list, runtime and fetch caches are shared, so going back to a set
  is instant. A pick while loading cancels the earlier one by a per-placeholder counter.
- **Rationale**: one code path for every set and version; no runtime mixing (004 T063).
- **Alternatives**: one hidden player per set (memory, several WebGL contexts).

## R8. Default size

- **Decision**: `Module:Spine` writes `width:100%;max-width:100%;aspect-ratio:16/9` unless
  `width=`/`height=` are given (px or %, checked on save). Full screen and zoom are unchanged.
- **Rationale**: size is known before JavaScript runs, so the page does not jump (FR-017);
  stage fitting already follows the box.
