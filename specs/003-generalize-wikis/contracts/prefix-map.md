# Contract: Prefix map, delta to 002

`specs/002-spine-viewer-extension/contracts/prefix-map.md` still applies. This contract adds the following.

## Default entry

```json
{ "*": { "game": "Example Game", "spine": "4.2", "dropSuffix": "" } }
```

- The key `"*"` is optional and appears at most once. Its fields and their validation are the same as for any other entry.
- Matching:
  1. The longest prefixed key that the file's DB key starts with wins.
  2. If no prefixed key matches, `"*"` applies.
  3. If there is no `"*"` either, nothing matches, as before.
- Single-game mode means `"*"` is the only key. Multi-game mode means any prefixed key is present.

## Validation message

`spineviewer-map-bad-key` (parameter `$1` is the key):

> The key "$1" is not valid. Use a prefix that starts with a capital letter and ends with an underscore, such as "Abc_", or "*" for the default entry.

## Mixed maps

In a mixed map (prefixed keys plus `"*"`), the upload page offers only the prefixed games. `"*"` covers files whose names match no prefix, for example files uploaded before the map existed.
