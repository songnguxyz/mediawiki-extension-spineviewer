# Contract: Upload right

- Right: `spine-upload`. Its meaning is unchanged: upload skeletons, atlases and Spine JSON through `Special:UploadSpine` and `action=spineupload`.
- Default: `$wgGroupPermissions['sysop']['spine-upload'] = true`. The extension defines no group, and no `AddGroups` or `RemoveGroups` entries.
- Overwriting still needs `reupload`.
- Other wikis grant the right to any group in `LocalSettings.php`.

## Cookie Run Wiki migration

Add these lines to `LocalSettings.php` when deploying the version with this change. They go through a host ticket.

```php
$wgGroupPermissions['dataminer']['spine-upload'] = true;
$wgAddGroups['bureaucrat'][] = 'dataminer';
$wgRemoveGroups['bureaucrat'][] = 'dataminer';
```

- Existing members stay in the group, because memberships are stored in the database.
- The group's name and page come from on-wiki messages. Create `MediaWiki:Group-dataminer` ("Dataminers"), `MediaWiki:Group-dataminer-member` ("dataminer") and `MediaWiki:Grouppage-dataminer` (`{{ns:project}}:Dataminers`) if they are not there yet.
- Optional: to stop sysops from uploading Spine sets, add `$wgGroupPermissions['sysop']['spine-upload'] = false;`.
