# Contract: player messages (FR-021)

One line in the player box, English (the gadget is not localised today).

| Cause | Message |
|---|---|
| store list missing or invalid | `Spine viewer: the store list is broken.` |
| home wiki unreachable (language wikis) | `Spine viewer is unavailable right now.` |
| name, set or type breaks the rule | `Bad Spine name: <value>` |
| `game=` not on the store list | `Unknown game: <code>` |
| no `game=` and no usable default | `No default game is set.` |
| URL not HTTPS or host not listed | `Host not allowed: <host>` |
| HTTP 404 | `File not found: <file name>` |
| other HTTP error | `Store error <status>: <file name>` |
| fetch rejected (CORS or network) | `Store refused cross-site access or is unreachable: <host>` |
| redirect | `Store redirected the request: <file name>` |
| over 20 s | `Timed out loading <file name>` |
| bad texture name in atlas | `Bad texture name in atlas: <name>` |
| version not 3.8/4.1/4.2 | `Unsupported Spine version <version>` |
| skeleton has no readable version | `Not a Spine skeleton` |
| player error | the player's own message |
