# Request to the host: install SpineViewer

Please install the extension SpineViewer (https://github.com/songnguxyz/mediawiki-extension-spineviewer, tag or branch matching your MediaWiki: 1.45 or 1.47) and add this to `LocalSettings.php`:

```php
wfLoadExtension( 'SpineViewer' );
$wgFileExtensions = array_merge( $wgFileExtensions, [ 'skel', 'atlas', 'json', 'zip' ] );
$wgSpineViewerMaxPlaying = 4;
$wgSpineViewerRuntimeBranches = [ '3.8', '4.1', '4.2' ];
```

## Prerequisites

- [ ] Uploads are enabled (`$wgEnableUploads = true`).
- [ ] PHP `zip` extension is loaded (zip uploads on `Special:UploadSpine`). If it is not, tell us: the form then accepts single files only.
- [ ] The extension needs no database change and no other extension. `php maintenance/run.php update` is not required, but harmless.
- [ ] `EchoManiac267` (Spine license holder) has the interface-admin right, to create the `MediaWiki:Spine-runtime-*.js` pages.
- [ ] After install, for skeletons uploaded before the extension: `php maintenance/run.php refreshImageMetadata --mime=application/x-spine-skel` (skeletons uploaded earlier may carry another MIME type; ask us for the exact command if the count is 0).

## Notes for the host

- Wiki-specific values are on-wiki pages that interface admins edit, so no further tickets are needed: `MediaWiki:Spine-libraries.json`, `MediaWiki:Spineviewer-upload-basename`, `MediaWiki:Spineviewer-upload-pagetext`, `MediaWiki:Spineviewer-broken-category`.
- The extension adds the right `spine-upload` and the group `dataminer`. Skeleton, atlas and Spine `.json` files cannot be uploaded on `Special:Upload`; they go through `Special:UploadSpine` or the API with that right.
- The Spine runtime is not part of the extension. It is added by the license holder on wiki pages.
