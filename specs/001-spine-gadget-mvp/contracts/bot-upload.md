# Contract: first-batch bot upload

## Input

```text
<batch>/
└── <any folder>/
    ├── cookie0679.skel | .json
    ├── cookie0679.atlas
    └── cookie0679.png        # as named in the atlas
```

## Behaviour

1. One run uploads the sets of one character: `python bot/upload_crk.py <batch> --character "Bouchéael Cookie"`. There is no approved list; only trusted dataminers run the bot (constitution v1.1.0).
2. Target name: `Crk_` + the file name, unchanged.
3. If the target exists and its `sha1` matches the local file, skip it. If it exists and differs, upload a new revision with the summary `Update from datamine`.
4. New files get the page text `{{Spine file|game=Cookie Run: Kingdom|character=<--character>|source=datamine}}`.
5. Dry run by default (`--apply` to write). At the end, print a table of uploaded, updated and skipped-same files.
