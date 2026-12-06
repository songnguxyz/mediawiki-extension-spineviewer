# Contract: store list page

Page: `MediaWiki:Gadget-spine-sources.json` on `cookierun.wiki` only. Content model JSON; edited by
interface admins. Never holds credentials (constitution, Content & Asset Rules).

```json
{
	"default": "crk",
	"stores": {
		"crk": {
			"base": "https://assets.example.org/cookierun/",
			"owner": "User:Example",
			"contact": "User talk:Example",
			"note": "Cookie Run: Kingdom exports"
		},
		"test": {
			"base": "https://test-bucket.example.org/cookierun/",
			"owner": "User:Example",
			"contact": "User talk:Example"
		}
	}
}
```

Rules are in [../data-model.md](../data-model.md#store-list-mediawikigadget-spine-sourcesjson-on-cookierunwiki).

## How the gadget reads it

`GET https://cookierun.wiki/mw/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&titles=MediaWiki:Gadget-spine-sources.json&format=json&formatversion=2&origin=*&maxage=300&smaxage=300`

Read once per page view, only when the page has a player. A change reaches readers within about
5 minutes.

## What each store owner must set

- HTTPS on the bucket's public host.
- CORS: `Access-Control-Allow-Origin` for `https://cookierun.wiki` and each language subdomain in use
  (or `*`), methods `GET`, no credentials.
- No redirects for object URLs (the gadget refuses redirects).
