# Contract: first-batch bot upload

## Input

```text
<batch>/
├── approved.tsv              # <file ID prefix> TAB <character name>, e.g. cookie0679	<name>
└── <any folder>/
    ├── cookie0679.skel | .json
    ├── cookie0679.atlas
    └── cookie0679.png        # as named in the atlas
```

## Behaviour

1. A set is identified by its skeleton's file ID. If that ID (or the part before the first `_`, so `cookie0679_portrait` → `cookie0679`) is not in `approved.tsv`, skip the whole set and log it.
2. Target name: `Crk_` + the file name, unchanged.
3. If the target exists and its `sha1` matches the local file, skip it. If it exists and differs, upload a new revision with the summary `Update from datamine`.
4. New files get the page text `{{Spine file|game=Cookie Run: Kingdom|character=<name from approved.tsv>|source=datamine}}`.
5. Dry run by default (`--apply` to write). At the end, print a table of uploaded, updated, skipped-same and skipped-unapproved files.
