<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\FileRepo\RepoGroup;
use MediaWiki\Message\Message;
use MediaWiki\Permissions\PermissionManager;
use MediaWiki\Status\Status;
use MediaWiki\Title\TitleFactory;
use MediaWiki\User\User;
use Psr\Log\LoggerInterface;
use UploadBase;
use UploadFromStash;
use ZipArchive;

/**
 * Checks and saves one Spine set from the upload stash (contracts/upload.md, research E10).
 * Shared by action=spineupload; the special page is a front end of that API.
 */
class SpineUploader {

	public const MAX_ZIP_ENTRIES = 50;

	public function __construct(
		private RepoGroup $repoGroup,
		private TitleFactory $titleFactory,
		private PermissionManager $permissionManager,
		private PrefixMap $prefixMap,
		private LoggerInterface $logger
	) {
	}

	/**
	 * @param User $user
	 * @param string[] $keys Stash keys: the files of the set, or one zip file
	 * @param string $game Game prefix without "_"
	 * @param string $character
	 * @param string $set
	 * @param string|null $name Name for the file names, default: character minus the game's dropSuffix
	 * @param string[] $filenames Original names of the files, in the order of $keys; the stash does not keep them.
	 *   Without them textures are matched to atlas pages by image size, then by upload order.
	 * @return array{result:string,reasons:Message[],files:array[],existing:array[],version:?string,branch:?string}
	 *   Each file is [ 'filekey', 'name', 'action' (new|same|overwrite), 'previewUrl' ].
	 *   'existing' lists textures of the atlas that are already on the wiki, as [ 'name', 'url' ].
	 */
	public function check(
		User $user, array $keys, string $game, string $character, string $set, ?string $name, array $filenames = []
	): array {
		$plan = $this->plan( $user, $keys, $game, $character, $set, $name, $filenames );
		return array_diff_key( $plan, [ 'items' => 1, 'gameName' => 1 ] );
	}

	/**
	 * Re-runs the check, then publishes every new or changed file.
	 *
	 * @param User $user
	 * @param string[] $keys
	 * @param string $game
	 * @param string $character
	 * @param string $set
	 * @param string|null $name
	 * @param string $license License template name, or empty
	 * @param string[] $filenames
	 * @return array{result:string,reasons:Message[],files:array[]} Files are [ 'name', 'result' (saved|skipped|failed), 'error'? ]
	 */
	public function save(
		User $user, array $keys, string $game, string $character, string $set, ?string $name,
		string $license, array $filenames = []
	): array {
		$plan = $this->plan( $user, $keys, $game, $character, $set, $name, $filenames );
		if ( $plan['result'] !== 'ok' ) {
			return [ 'result' => 'refused', 'reasons' => $plan['reasons'], 'files' => [] ];
		}
		$licenseTitle = $license === '' ? null : $this->titleFactory->makeTitleSafe( NS_TEMPLATE, $license );
		$pageText = wfMessage( 'spineviewer-upload-pagetext' )->inContentLanguage()->params(
			$plan['gameName'], $character, $licenseTitle ? '{{' . $licenseTitle->getPrefixedText() . '}}' : ''
		)->plain();
		$stash = $this->repoGroup->getLocalRepo()->getUploadStash( $user );
		$results = [];
		// Textures and atlas first, the skeleton last: the player works once the skeleton exists.
		foreach ( array_reverse( $plan['items'] ) as $item ) {
			if ( $item['action'] === 'same' ) {
				$results[] = [ 'name' => $item['name'], 'result' => 'skipped' ];
				continue;
			}
			$summary = wfMessage( $item['action'] === 'new' ? 'spineviewer-upload-summary-new' : 'spineviewer-upload-summary-update' )
				->inContentLanguage()->plain();
			$upload = new UploadFromStash( $user, $stash, $this->repoGroup->getLocalRepo() );
			try {
				$upload->initialize( $item['key'], $item['name'] );
				$verify = $upload->verifyUpload();
				$status = $verify['status'] === UploadBase::OK
					? $upload->performUpload( $summary, $pageText, false, $user )
					: Status::newFatal( 'spineviewer-reason-verify', $item['name'] );
			} catch ( \Exception ) {
				$status = Status::newFatal( 'spineviewer-reason-stash', $item['key'] );
			}
			$result = [ 'name' => $item['name'], 'result' => $status->isGood() ? 'saved' : 'failed' ];
			if ( !$status->isGood() ) {
				$result['error'] = $status->getMessage()->inContentLanguage()->text();
				$this->logger->warning( 'Saving {name} failed: {error}', [ 'name' => $item['name'], 'error' => $result['error'] ] );
			}
			$results[] = $result;
		}
		return [ 'result' => 'ok', 'reasons' => [], 'files' => array_reverse( $results ) ];
	}

	/** @return array The check result plus 'items' (key, name, action) and 'gameName' for save() */
	private function plan(
		User $user, array $keys, string $game, string $character, string $set, ?string $name, array $filenames
	): array {
		$out = [
			'result' => 'refused', 'reasons' => [], 'files' => [], 'existing' => [], 'version' => null,
			'branch' => null, 'items' => [], 'gameName' => '',
		];
		$reasons = &$out['reasons'];
		$entry = $this->prefixMap->getMap()["{$game}_"] ?? null;
		if ( !$entry ) {
			$reasons[] = wfMessage( 'spineviewer-reason-game', $game );
			return $out;
		}
		$out['gameName'] = $entry['game'];

		$stash = $this->repoGroup->getLocalRepo()->getUploadStash( $user );
		$entries = $this->readStash( $stash, $keys, $filenames, $reasons );
		$kinds = [ 'skel' => [], 'json' => [], 'atlas' => [], 'png' => [] ];
		foreach ( $entries as $e ) {
			$kinds[$e['kind']][] = $e;
		}
		$skeletons = array_merge( $kinds['skel'], $kinds['json'] );
		if ( count( $skeletons ) !== 1 || count( $kinds['atlas'] ) !== 1 ) {
			$reasons[] = wfMessage( 'spineviewer-reason-count', count( $skeletons ), count( $kinds['atlas'] ) );
		}
		if ( $reasons ) {
			return $out;
		}
		[ $skeleton ] = $skeletons;
		[ $atlas ] = $kinds['atlas'];

		$version = SpineHandler::versionOfPath( $skeleton['path'] );
		$pages = SpineFile::atlasPages( $atlas['text'] );
		$sizes = SpineFile::atlasSizes( $atlas['text'] );
		if ( $version === null ) {
			$reasons[] = wfMessage( 'spineviewer-reason-bad-skeleton' );
		}
		if ( $pages === null ) {
			$reasons[] = wfMessage( 'spineviewer-reason-bad-atlas' );
		}
		if ( $reasons || $version === null || $pages === null || $sizes === null ) {
			return $out;
		}
		$out['version'] = $version;
		$out['branch'] = substr( $version, 0, (int)strrpos( $version, '.' ) );
		if ( $entry['spine'] !== null && $entry['spine'] !== $out['branch'] ) {
			$reasons[] = wfMessage( 'spineviewer-reason-version', $version, $entry['spine'] );
		}

		$name = trim( (string)$name ) ?: SpineNames::dropSuffix( trim( $character ), $entry['dropSuffix'] ?? '' );
		$base = SpineNames::baseName(
			wfMessage( 'spineviewer-upload-basename' )->inContentLanguage()->plain(), $game, $name, $set
		);
		$planned = [
			[ 'key' => $skeleton['key'], 'name' => $base . ( $skeleton['kind'] === 'json' ? '.json' : '.skel' ),
				'file' => $skeleton['file'] ],
			[ 'key' => $atlas['key'], 'name' => "$base.atlas", 'file' => $atlas['file'] ],
		];
		$textures = SpineNames::textureNames( $base, count( $pages ) );
		foreach ( $this->matchTextures( $kinds['png'], $pages, $sizes ) as $i => $png ) {
			if ( $png ) {
				$planned[] = [ 'key' => $png['key'], 'name' => $textures[$i], 'file' => $png['file'] ];
			} else {
				$file = $this->findFile( $textures[$i] );
				if ( $file ) {
					$out['existing'][] = [ 'name' => $textures[$i], 'url' => $file->getUrl() ];
				} else {
					$reasons[] = wfMessage( 'spineviewer-reason-texture-missing', $pages[$i] );
				}
			}
		}
		foreach ( $kinds['png'] as $png ) {
			if ( !in_array( $png['key'], array_column( $planned, 'key' ), true ) ) {
				$reasons[] = wfMessage( 'spineviewer-reason-unknown-file', $png['name'] ?? $png['key'] );
			}
		}

		foreach ( $planned as $item ) {
			$existing = $this->findFile( $item['name'] );
			if ( !$existing && !$this->titleFactory->makeTitleSafe( NS_FILE, $item['name'] ) ) {
				$reasons[] = wfMessage( 'spineviewer-reason-name', $item['name'] );
			}
			$action = !$existing ? 'new' : ( $existing->getSha1() === $item['file']->getSha1() ? 'same' : 'overwrite' );
			if ( $action === 'overwrite' && !$this->permissionManager->userHasRight( $user, 'reupload' ) ) {
				$reasons[] = wfMessage( 'spineviewer-reason-reupload', $item['name'] );
			}
			$out['items'][] = [ 'key' => $item['key'], 'name' => $item['name'], 'action' => $action ];
			$out['files'][] = [
				'filekey' => $item['key'], 'name' => $item['name'], 'action' => $action,
				'previewUrl' => $item['file']->getUrl(),
			];
		}
		$out['result'] = $reasons ? 'refused' : 'ok';
		return $out;
	}

	/**
	 * Pages to PNGs: by original name when given, else by image size in upload order.
	 *
	 * @param array[] $pngs
	 * @param string[] $pages
	 * @param array[] $sizes
	 * @return array<int,array|null> PNG entry per page index
	 */
	private function matchTextures( array $pngs, array $pages, array $sizes ): array {
		$matched = array_fill( 0, count( $pages ), null );
		foreach ( [ 'name', 'size' ] as $by ) {
			foreach ( $pages as $i => $page ) {
				foreach ( $pngs as $j => $png ) {
					if ( $matched[$i] === null && ( $by === 'name' ? $png['name'] === $page : $png['size'] === $sizes[$i] ) ) {
						$matched[$i] = $png;
						unset( $pngs[$j] );
						break;
					}
				}
			}
		}
		return $matched;
	}

	/** @return mixed */
	private function findFile( string $name ) {
		$title = $this->titleFactory->makeTitleSafe( NS_FILE, $name );
		return $title ? ( $this->repoGroup->findFile( $title, [ 'latest' => true ] ) ?: null ) : null;
	}

	/**
	 * Reads the stashed files, unpacking a zip into new stash entries.
	 *
	 * @param mixed $stash
	 * @param string[] $keys
	 * @param string[] $filenames
	 * @param array &$reasons
	 * @return array[] Each: key, name (original, or null), kind, file, path, text (atlas), size (png)
	 */
	private function readStash( $stash, array $keys, array $filenames, array &$reasons ): array {
		$entries = [];
		foreach ( $keys as $i => $key ) {
			try {
				$file = $stash->getFile( $key );
			} catch ( \Exception ) {
				$reasons[] = wfMessage( 'spineviewer-reason-stash', $key );
				continue;
			}
			if ( $file->getMimeType() === 'application/zip' ) {
				if ( count( $keys ) > 1 ) {
					$reasons[] = wfMessage( 'spineviewer-reason-zip-alone' );
				} else {
					$entries = array_merge( $entries, $this->unzip( $stash, $key, $file, $reasons ) );
				}
				continue;
			}
			$entries[] = $this->classify( $key, $filenames[$i] ?? null, $file, $reasons );
		}
		return array_filter( $entries );
	}

	/**
	 * @param string $key
	 * @param string|null $name
	 * @param mixed $file
	 * @param array &$reasons
	 * @return array|null
	 */
	private function classify( string $key, ?string $name, $file, array &$reasons ): ?array {
		$path = $file->getLocalRefPath();
		$mime = $file->getMimeType();
		$entry = [ 'key' => $key, 'name' => $name, 'file' => $file, 'path' => $path, 'kind' => null ];
		if ( $mime === 'application/x-spine-skel' ) {
			$entry['kind'] = 'skel';
		} elseif ( $mime === 'application/json' && SpineFile::isSpineJson( (string)file_get_contents( $path ) ) ) {
			$entry['kind'] = 'json';
		} elseif ( $mime === 'text/plain' ) {
			$entry['text'] = (string)file_get_contents( $path );
			$entry['kind'] = SpineFile::atlasPages( $entry['text'] ) === null ? null : 'atlas';
		} elseif ( $mime === 'image/png' ) {
			$entry['kind'] = 'png';
			$entry['size'] = array_slice( getimagesize( $path ) ?: [], 0, 2 );
		} elseif ( str_starts_with( (string)$mime, 'image/' ) ) {
			$reasons[] = wfMessage( 'spineviewer-reason-texture-not-png', $name ?? $key );
			return null;
		}
		if ( $entry['kind'] === null ) {
			$reasons[] = wfMessage( 'spineviewer-reason-unknown-file', $name ?? $key );
			return null;
		}
		return $entry;
	}

	/**
	 * One zip: a set's files at most one folder deep, unpacked into new stash entries; the zip is dropped.
	 * @param mixed $stash
	 * @param string $key
	 * @param mixed $file
	 * @param array &$reasons
	 */
	private function unzip( $stash, string $key, $file, array &$reasons ): array {
		$zip = new ZipArchive();
		if ( !class_exists( ZipArchive::class ) || $zip->open( $file->getLocalRefPath() ) !== true ) {
			$reasons[] = wfMessage( class_exists( ZipArchive::class ) ? 'spineviewer-reason-zip-unreadable' : 'spineviewer-reason-zip-unsupported' );
			return [];
		}
		$files = [];
		$list = [];
		for ( $i = 0; $i < $zip->numFiles; $i++ ) {
			$stat = $zip->statIndex( $i );
			if ( !str_ends_with( $stat['name'], '/' ) ) {
				$list[$i] = [ $stat['name'], $stat['size'] ];
				$files[$i] = [ basename( $stat['name'] ), $stat['size'] ];
			}
		}
		foreach ( self::zipProblems( $list, UploadBase::getMaxUploadSize( 'file' ) ) as $problem ) {
			$reasons[] = wfMessage( array_shift( $problem ), ...$problem );
		}
		if ( $reasons ) {
			return [];
		}
		$entries = [];
		foreach ( $files as $i => [ $basename, $size ] ) {
			$tmp = wfTempDir() . '/spineviewer-' . bin2hex( random_bytes( 6 ) ) . '.' . pathinfo( $basename, PATHINFO_EXTENSION );
			try {
				file_put_contents( $tmp, $zip->getFromIndex( $i, $size ) );
				$stashed = $stash->stashFile( $tmp, 'file' );
			} catch ( \Exception $e ) {
				$this->logger->warning( 'Cannot stash a zip entry: {error}', [ 'error' => $e->getMessage() ] );
				$reasons[] = wfMessage( 'spineviewer-reason-zip-unreadable' );
				return [];
			} finally {
				if ( is_file( $tmp ) ) {
					unlink( $tmp );
				}
			}
			$entries[] = $this->classify( $stashed->getFileKey(), $basename, $stashed, $reasons );
		}
		$stash->removeFile( $key );
		return $entries;
	}

	/**
	 * Limits for the files of a zip (edge cases of spec.md): at most 50 files, one folder level,
	 * unpacked total within the maximum upload size, exactly one skeleton and one atlas, others PNG.
	 *
	 * @param array[] $entries [ path in the zip, unpacked size ] of each file (not folders)
	 * @param int $maxTotal
	 * @return array[] Message key and parameters of each problem
	 */
	public static function zipProblems( array $entries, int $maxTotal ): array {
		$problems = [];
		if ( count( $entries ) > self::MAX_ZIP_ENTRIES ) {
			$problems[] = [ 'spineviewer-reason-zip-too-many', self::MAX_ZIP_ENTRIES ];
		}
		if ( array_sum( array_column( $entries, 1 ) ) > $maxTotal ) {
			$problems[] = [ 'spineviewer-reason-zip-too-large' ];
		}
		$skeletons = $atlases = 0;
		foreach ( $entries as [ $path ] ) {
			$ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
			if ( substr_count( $path, '/' ) > 1 ) {
				$problems[] = [ 'spineviewer-reason-zip-folders' ];
				break;
			}
			if ( $ext === 'skel' || $ext === 'json' ) {
				$skeletons++;
			} elseif ( $ext === 'atlas' ) {
				$atlases++;
			} elseif ( $ext === 'png' ) {
				continue;
			} elseif ( in_array( $ext, [ 'jpg', 'jpeg', 'webp', 'gif', 'bmp' ], true ) ) {
				$problems[] = [ 'spineviewer-reason-texture-not-png', basename( $path ) ];
			} else {
				$problems[] = [ 'spineviewer-reason-unknown-file', basename( $path ) ];
			}
		}
		if ( $skeletons !== 1 || $atlases !== 1 ) {
			$problems[] = [ 'spineviewer-reason-count', $skeletons, $atlases ];
		}
		return $problems;
	}
}
