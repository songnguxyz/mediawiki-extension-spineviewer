# Contract: `MediaWiki:Spine-libraries.json`

Edited by interface admins (`editsitejson`). Validated on save (FR-015).

```json
{
  "Crk_":  { "game": "Cookie Run: Kingdom",        "spine": "3.8", "hide": [ "^backup/", "^test" ] },
  "Crob_": { "game": "Cookie Run: OvenBreak",      "spine": "4.2", "premultipliedAlpha": true },
  "Crwc_": { "game": "Cookie Run: Witch's Castle", "spine": "4.1" }
}
```

| Rule | |
| --- | --- |
| Keys | non-empty, end with `_`, start with a capital letter (DB key form) |
| `game` | required string |
| `spine` | required: one of `$wgSpineRuntimeBranches`, or `null` |
| `hide` | optional array of valid regexes (PCRE and JS compatible subset: no lookbehind) |
| `premultipliedAlpha` | optional bool, default `false` |
| Unknown fields | refused (catches typos) |

Lookup: longest key that the file's DB key starts with. No match → header version.
Changes reach pages as they re-render (research E7); the page's edit notice says so.
