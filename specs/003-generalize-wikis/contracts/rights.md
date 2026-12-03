# Contract: Upload right

- Right: `spine-upload`. Its meaning is unchanged: upload skeletons, atlases and Spine JSON through `Special:UploadSpine` and `action=spineupload`.
- Default: `$wgGroupPermissions['sysop']['spine-upload'] = true`. The extension defines no group, and no `AddGroups` or `RemoveGroups` entries.
- Overwriting still needs `reupload`.
- Other wikis grant the right to any group in `LocalSettings.php`.

## Optional Spine uploader group

The extension ships the messages `group-spine-uploader` ("Spine uploaders"), `group-spine-uploader-member` ("Spine uploader") and `grouppage-spine-uploader` (`{{ns:project}}:Spine uploaders`). It grants the group nothing. To enable it:

```php
$wgGroupPermissions['spine-uploader']['spine-upload'] = true;
$wgAddGroups['bureaucrat'][] = 'spine-uploader';
$wgRemoveGroups['bureaucrat'][] = 'spine-uploader';
```

## Cookie Run Wiki migration

Cookie Run Wiki drops `dataminer` and uses `spine-uploader`. Deploy it through a host ticket:

1. Add the three lines above to `LocalSettings.php`. Remove any lines that name `dataminer`.
2. Run `php maintenance/run.php migrateUserGroup dataminer spine-uploader`. It moves existing members and prints "Nothing to do" if there are none.
3. Delete any leftover on-wiki `MediaWiki:Group-dataminer*` pages, and update links to the old group page.

Optional: to stop sysops from uploading Spine sets, add `$wgGroupPermissions['sysop']['spine-upload'] = false;`.
