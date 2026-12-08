# Data model: My Cookie builder

## Part

- `name`: skin name `group/name` as exported (e.g. `hair/hair_03`).
- `group`: text before the last `/` (spine 004 `groupSkins`); ungrouped skins belong to "Other".
- Validation: each `/`-separated piece follows the 004 folder-name rule (data-model 004 Set
  address); at most 32 parts per combination.

## Group

- `name` (`''` for Other), `skins: Part[]` in skeleton order (004 `groupSkins`).
- Has a "None" choice.

## Combination

- `picks`: map group name → part name; at most one per group (004 `s.picks`).
- Serialised form (`parts=`, link, copied wikitext): picked part names joined by `,` in group
  order; empty groups omitted.
- Parsing rules: unknown part → dropped + `mw.log.warn`; two parts of one group → last wins;
  `default` in the list → ignored (always the base).
- Starting combination (Reset target): `skin=` (004) applied first, then `parts=`.
- Shown on load: link fragment if it matches, else the remembered combination, else the starting one.

## Remembered combination

- Kept in the reader's browser (`localStorage`, key `spine-builder:<page>:<n>:<set>`), value = the
  serialised combination; read and written in try/catch (private windows may refuse).

## Builder link

- `#spine-<n>=<set>:<p1>,<p2>,…` (research R3); `<n>` ≥ 1, `<set>` and each `<p>` percent-encoded.
- Applies only to the `<n>`-th placeholder on the page and only if `<set>` equals its `data-set`.
