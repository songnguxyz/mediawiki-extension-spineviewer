# Quickstart: validate the Spine gadget MVP

## Prerequisites

- Host has whitelisted the Spine file types (R4 in [research.md](./research.md)). Until then, run this guide on a private MediaWiki 1.45. CORS is already fine (R3); recheck it once for the first `.skel`/`.atlas`.
- Gadget pages created per [contracts/gadget-definition.md](./contracts/gadget-definition.md), with the runtime page created by the licence holder.
- At least one released `Crk_` set uploaded (by hand or by the bot dry run, then apply).

## 1. Pure helpers

```bash
node tests/spine.check.js
```

Expected: prints `ok`. Covers parameter parsing, the base-name → file-name mapping and the texture candidate order.

## 2. Player (US1)

Create `User:<you>/Spine test` with:

```text
{{Spine|cookie0679}}
{{Spine|cookie0679|animations=idle,walk,skill1|skin=cookie0679tr03}}
{{Spine|cookie0679_portrait}}
{{Spine|cookie0679_acquire_05}}
{{Spine|missing}}
```

Then, with the gadget on:

| Step | Expected |
| --- | --- |
| Scroll to player 1 | `idle` plays within 3 s (not `axe`, the first clip alphabetically) |
| Play/pause, change clip, skin and speed | Works with no page reload; 0.5× plays at half speed and stays when the clip changes |
| Player 2 picker | Shows only `idle`, `walk`, `skill1`, in that order; character wears the `tr03` extra parts |
| Players 3–4 (portrait, acquire) | `idle` plays |
| Scroll away / switch tab | Pauses; resumes on return unless paused by hand |
| Turn on OS reduced motion and reload | All players paused on frame 0 with a play button |
| Tab through with the keyboard | Play/pause and both pickers can be reached; the screen reader reads "<character= from File:Crk_cookie0679.skel> – idle"; remove `character=` from that file page in a sandbox copy and it reads "cookie0679 – idle" |
| Player 3 | Box saying `Crk_missing.skel` is missing; the page appears in `Category:Pages with broken Spine players`, also when logged out |
| `{{Spine|cookie0679|skin=nope}}` | Error box naming skin `nope` |
| `{{Spine|skeleton=Crob_x.skel|atlas=Crob_x.atlas}}` | Error box saying only `Crk_` files are supported; Network panel shows no request for either file |
| DevTools console | No errors from players 1 and 2 |
| `User:<you>/Spine test 10` with 10 × `{{Spine|cookie0679}}` | Only players in view animate; scrolling starts and pauses them (SC-004) |

## 2b. Mobile view

Open the same test page in mobile view (`?useformat=mobile`, or on a phone; the skin is Timeless) and check that each player shows a "Load animation" button and the Network panel shows no `spine-runtime-38`, `.skel`, `.atlas` or texture requests before a tap (FR-019). Tap one: only it loads and plays. Then repeat the first four rows of §2 on it, plus the narrow-screen check: the box shrinks to the screen width and stays square, with no horizontal scroll.

## 3. Non-testers (US2)

Load the same page logged out, and again as a logged-in user who is not an administrator. Expected: each placeholder shows the text notice, and the Network panel shows no `spine-runtime-38` request. The non-administrator's Preferences → Gadgets does not list the Spine gadget (FR-001).

## 4. Bot (US3)

```bash
python bot/upload_crk.py <batch> --character "Bouchéael Cookie"
```

```bash
python bot/upload_crk.py <batch> --character "Bouchéael Cookie" --apply
```

```bash
python bot/upload_crk.py <batch> --character "Bouchéael Cookie" --apply
```

Expected: the dry run lists the planned uploads; the first apply uploads them; the second apply uploads 0 files (SC-007). Every uploaded set plays on the test page (SC-002).

## 5. Licence (US4)

The runtime page's history shows the licence holder as creator. The page starts with the content-licence disclaimer and the Spine header. The gadget description links `MediaWiki:Spine-runtimes-license-<pinned>`.
