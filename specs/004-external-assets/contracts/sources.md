# Contract: store list page

Page: `MediaWiki:Gadget-spine-sources.json` on `cookierun.wiki` only. Content model JSON; edited by
interface admins. Never holds credentials, owners or contacts (constitution v2.3.1).

```json
{
	"default": "Crk",
	"games": {
		"Crk": { "base": "https://assets.example.org/cookierun/" },
		"Crob": { "base": "https://assets.example.org/ovenbreak/" },
		"Test": { "base": "https://test-bucket.example.org/cookierun/" }
	}
}
```

Rules are in [../data-model.md](../data-model.md#store-list-mediawikigadget-spine-sourcesjson-on-cookierunwiki).

## How the gadget reads it

`GET https://cookierun.wiki/mw/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&titles=MediaWiki:Gadget-spine-sources.json&format=json&formatversion=2&origin=*&maxage=300&smaxage=300`

Read once per page view, only when the page has a player. A change reaches readers within about
5 minutes.

## What each store owner must set

- HTTPS on the bucket's public host; no redirects for object URLs.
- CORS rule (R2/S3 JSON). The objects are public and read-only and the gadget sends no
  credentials, so allowing every origin is safe and covers every present and future subdomain:

  ```json
  [ { "AllowedOrigins": [ "*" ], "AllowedMethods": [ "GET" ], "MaxAgeSeconds": 86400 } ]
  ```

  A store that wants to limit origins lists `https://cookierun.wiki` plus a subdomain wildcard
  (`https://*.cookierun.wiki`) if the provider supports one; otherwise each subdomain by hand.

## Where owners and contacts go

`Template:Spine/doc` has a "Stores" section: for each game code, the store's owner and how to
reach them.
