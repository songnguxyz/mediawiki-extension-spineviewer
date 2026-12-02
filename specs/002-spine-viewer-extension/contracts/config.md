# Contract: site configuration (host)

Set in LocalSettings by the host. Every change is a ticket to the host (clarification Q2).

```php
wfLoadExtension( 'SpineViewer' );
$wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json' ] );
$wgSpineViewerMaxPlaying = 4;                         // FR-018 (default)
$wgSpineViewerRuntimeBranches = [ '3.8', '4.1', '4.2' ]; // E8; add a branch only with its runtime page
```

The extension itself registers MIME types (`MimeMagicInit`), the media handler, the `spine-upload` right, the `dataminer` group, the tag, the special page and the API module. Wiki-specific values are not settings but on-wiki pages, editable by interface admins without a host ticket: `MediaWiki:Spine-libraries.json` (games, branches, `dropSuffix`), `MediaWiki:Spineviewer-upload-basename`, `MediaWiki:Spineviewer-upload-pagetext`, `MediaWiki:Spineviewer-broken-category`. All settings and messages are described in one place on `Extension:SpineViewer` (mediawiki.org).

Host prerequisites: uploads enabled (no `zip` extension: zip uploads are not supported), and the license holder given interface-admin.
