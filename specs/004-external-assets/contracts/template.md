# Contract: `{{Spine}}`

Same parameter names and meanings as spec 002's template, so pages need no edit when moving
between the gadget and the extension (constitution II). The template calls `Module:Spine`.

| Parameter | Meaning |
|---|---|
| `1` | name (character), required unless `skeleton`/`atlas` are given |
| `2` | set, default `default` |
| `game` | short game code (`Crk`, `Crob`, `Crwc`); default = the store list's default game |
| `type` | optional folder between game and name (e.g. `cookies`) |
| `skeleton`, `atlas` | full HTTPS URLs; used together, instead of `1` |
| `animation` | clip to start with |
| `animations` | comma list: the clips offered, in this order |
| `skin` | skin to start with |
| `fallback` | an image on the wiki shown without JavaScript or WebGL |
| `preload` | default `false`: the reader clicks "Load SpineViewer"; a `{{Yesno}}` yes value (`yes`, `y`, `true`, `t`, `on`, `1`, any case) loads near the viewport |

No parameter states a Spine version. Parameters of spec 002 that the gadget does not use
(`sets`, `controls`, `width`, `height`, `background`, `version`) are accepted and ignored.

## Output

```html
<div class="spine-player-placeholder" data-name="GingerBrave" data-set="default" data-game=""
     data-type="cookies" data-skeleton="" data-atlas="" data-animation="" data-animations=""
     data-skin="" data-preload="" style="width:400px;max-width:100%;aspect-ratio:1/1">[fallback image or notice]</div>
```

## Save-time checks (FR-022)

The page goes into `[[Category:Pages with broken Spine players]]` and shows an inline error when:

- neither `1` nor both `skeleton` and `atlas` are given, or `1` is given with `skeleton`/`atlas`;
- `1`, `2` or `type` breaks the folder name rule (data-model.md Set address);
- `game` is not `^[A-Z][a-z]+$`;
- `skeleton` or `atlas` does not start with `https://`.

Not checked on save (player box only): unknown game, host not listed, missing file, CORS,
version, timeout.

## Cases the module and the gadget must agree on

Shared by `tests/spine.check.js` and `tests/spine.check.lua`.

| Input (folder name) | Result |
|---|---|
| `GingerBrave` | ok |
| `Pure Vanilla` | ok |
| `acquire 05` | ok |
| `v1.2` | ok |
| *(empty)* | bad (except `type`, which may be empty) |
| `..`, `.hidden` | bad (leading dot) |
| `a/b` | bad |
| `x?y`, `x#y`, `x\y`, `http:` | bad |

| Input (game) | Result |
|---|---|
| `Crk` | ok |
| `crk`, `CRK`, `Crk1` | bad |

| Input (URL) | Result |
|---|---|
| `https://a.example/x.skel` | ok |
| `http://a.example/x.skel` | bad |
