# Contract: `{{Spine}}`

Frozen once published (constitution II). Same on every wiki; the template calls `Module:Spine`.

| Parameter | Meaning |
|---|---|
| `1` | path under the default store, e.g. `cookies/GingerBrave/Default` |
| `skeleton`, `atlas` | full HTTPS URLs; used together, instead of `1` |
| `animation` | clip to start with |
| `animations` | comma list: the clips offered, in this order |
| `skin` | skin to start with |
| `fallback` | an image on the wiki shown without JavaScript or WebGL |

No parameter states a Spine version.

## Output

```html
<div class="spine-player-placeholder" data-path="cookies/GingerBrave/Default"
     data-skeleton="" data-atlas="" data-animation="" data-animations="" data-skin=""
     style="width:400px;max-width:100%;aspect-ratio:1/1">[fallback image or notice]</div>
```

## Save-time checks (FR-022)

The page goes into `[[Category:Pages with broken Spine players]]` and shows an inline error when:

- neither `1` nor both `skeleton` and `atlas` are given, or both forms are given;
- `1` breaks the path rule (data-model.md);
- `skeleton` or `atlas` does not start with `https://`.

Not checked on save (shown in the player only): host not listed, missing file, CORS, version,
timeout.

## Cases the module and the gadget must agree on

| Input | Result |
|---|---|
| `cookies/GingerBrave/Default` | ok |
| `GingerBrave` | ok |
| `a/b/c/d` | ok |
| `a/b/c/d/e` | bad path (5 segments) |
| `cookies//Default` | bad path (empty segment) |
| `../x` | bad path (leading dot) |
| `.hidden` | bad path |
| `x?y`, `x#y`, `x\y`, `http://x` | bad path |
| `Pure Vanilla/Default` | ok (space allowed) |
| `skeleton=http://…` | bad URL |
