# Upload bot

`python bot/upload_spine.py <folder> --game Crk --set default --character "Pure Vanilla Cookie" [--license NAME]` is a dry run; add `--apply` to write. One set per run: one skeleton (`.skel` or `.json`), one `.atlas`, and the PNG textures the atlas names. Needs pywikibot configured for the target wiki and a bot account with `spine-upload`. `--self-check` runs the offline check.

It reads `MediaWiki:Spine-libraries.json` (game name, `dropSuffix`) and the messages `spineviewer-upload-basename`, `-pagetext`, `-summary-new`, `-summary-update` from the wiki, so file names, page text and summaries match `Special:UploadSpine`. `--name` overrides the file-name part. Files whose SHA-1 equals the wiki's are skipped; zips are not read (unzip first).

Litmus: checked `litmus_commands` (2026-12-02). It offers category, delete, gadget-deploy, move, protect, redirect-fix, replace, template and touch only, with no file-upload job, so uploads use this script.
