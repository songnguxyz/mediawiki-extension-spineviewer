# Upload bot

`python bot/upload_crk.py <batch> --character "<name>"` (dry run); add `--apply` to write. Needs pywikibot configured for the target wiki. `--self-check` runs the offline check.

Litmus: checked `litmus_commands` (2026-12-02). It offers category, delete, gadget-deploy, move, protect, redirect-fix, replace, template and touch only, with no file-upload job, so uploads use this script.
