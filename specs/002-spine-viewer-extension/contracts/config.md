# Contract: site configuration (host)

Set in LocalSettings by the host. Every change is a ticket to the host (clarification Q2).

```php
wfLoadExtension( 'SpineViewer' );
$wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json' ] );
$wgSpineMaxPlaying = 4;                         // FR-018
$wgSpineRuntimeBranches = [ '3.8', '4.1', '4.2' ]; // E8; add a branch only with its runtime page
```

The extension itself registers MIME types (`MimeMagicInit`), the media handler, the `spine-upload` right, the `dataminer` group, the tag, the special page and the API module. Host prerequisites: uploads enabled, PHP `zip` extension (zip uploads; research E10), and the licence holder given interface-admin.
