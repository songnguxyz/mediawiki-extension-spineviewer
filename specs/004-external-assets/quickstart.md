# Quickstart: validate the external-asset viewer

## Prerequisites

- Two dev wikis on MediaWiki 1.45 with Gadgets, ParserFunctions, Scribunto, MobileFrontend: a
  "home" wiki and a "language" wiki on another subdomain (e.g. `dev.example` and `vi.dev.example`).
  Set `HOME` in the loader to the home wiki for the test.
- A test bucket (R2 or S3) with HTTPS, CORS for both dev origins, and one set each of 3.8, 4.1 and
  4.2 laid out as `<game>/<type>/<name>/<set>/<set>.*` (constitution v2.3.1).
- Runtime pages 3.8/4.1/4.2 installed by the license holder per [contracts/runtime.md](contracts/runtime.md).
- Pure checks: `node tests/spine.check.js` and `lua tests/spine.check.lua` both print `ok`.

## Steps

0. **CSP**: on the live wiki, logged in and logged out, `curl -sI https://cookierun.wiki/w/Cookie_Run_Wiki`
   and look in DevTools → Network → the page's response headers. Expected: no
   `Content-Security-Policy`, or one whose `connect-src` includes the store host.
1. **Store list**: create `MediaWiki:Gadget-spine-sources.json` on home ([contracts/sources.md](contracts/sources.md)),
   with a `Test` game pointing at the test bucket as default. As a non-interface-admin, try to edit it → refused (US4/1).
2. **US1**: logged out, open a page with `{{Spine|<name>|<set>|type=<type>}}` on home and on the
   language wiki → the box shows "Load SpineViewer" and nothing is requested from the bucket; click → plays. Measure the time from scrolling to the first frame (SC-001: ≤ 3 s). DevTools → Network: requests go only to the wiki and the bucket.
3. **US3 / branches**: one page with the 3.8, 4.1 and 4.2 sets → all three play; Network shows the
   three runtime loads once each. A page with only the 4.2 set loads only the 4.2 runtime. Confirm
   the config keys and stop call in research.md E5 and fix the table if one differs.
4. **Template checks and preload**: a page with `{{Spine|…|preload=yes}}` (also `Y`, ` true `, `1`, `on`) loads on its own near the viewport, while `preload=no`, `0`, `false`, empty and `maybe` wait for the click (`data-preload` is `1` or empty). A test page with every row of the table in [contracts/template.md](contracts/template.md)
   → bad rows show an inline error and the page is in "Pages with broken Spine players"; good rows
   don't.
5. **US2 / allowlist**: `{{Spine|skeleton=https://not-listed.example/a.skel|atlas=https://not-listed.example/a.atlas}}`
   → "Host not allowed", and Network shows no request to `not-listed.example`. Same with an
   allowed host over `http://` (template error on save).
6. **No player, no requests (SC-002)**: open a page without `{{Spine}}` → no request to the bucket,
   no runtime load and no store request (on language wikis, no core load either).
7. **Lazy load**: a page with a player far below the fold → no bucket request until scrolled near.
8. **Failures and Retry** ([contracts/messages.md](contracts/messages.md)): break the store list JSON → every
   player shows the broken-list message and no bucket request; remove CORS from a test object →
   the cross-site message; delete a texture → "File not found"; add a redirect rule → redirect
   message. Retry: temporary failures (timeout, CORS/network, store 5xx, runtime or store list
   unreachable) show a "Retry" button; fix the cause, click it → the failed files are fetched again
   and the player loads. Permanent ones (404, redirect, bad name, host) show no Retry.
9. **Store change (US4)**: remove the `Test` game from the list → after ≤ 5 minutes its players say
   "Unknown game" and its full URLs "Host not allowed"; add it back → they play.
10. **Readers**: mobile view ("Load SpineViewer" button), reduced motion (starts paused), no
    JavaScript (fallback image or notice), keyboard-only use of controls, license link opens the
    notice of the branch in use.

11. **Message pack**: on `vi.cookierun.wiki` (gadget `spine|spine.js|spine-i18n.js`) the button reads
    "Tải SpineViewer", the controls, loading text and errors are Vietnamese with `$1`/`$2` filled
    in, and "Thử lại" appears for temporary failures. On the home wiki and with the pack removed
    the English text shows.

Record results in `specs/004-external-assets/checklists/` (constitution, Development Workflow).
