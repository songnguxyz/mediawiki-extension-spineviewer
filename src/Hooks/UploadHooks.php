<?php

namespace MediaWiki\Extension\SpineViewer\Hooks;

use MediaWiki\Context\RequestContext;
use MediaWiki\Extension\SpineViewer\SpineFile;
use MediaWiki\Logger\LoggerFactory;
use MediaWiki\Permissions\PermissionManager;
use Psr\Log\LoggerInterface;

/**
 * Content check (FR-006) and who-may-upload rule (FR-005a) for .skel, .atlas and Spine .json files.
 */
class UploadHooks {

	private const MAX_READ = 16 * 1024 * 1024;

	private LoggerInterface $logger;

	public function __construct( private PermissionManager $permissionManager ) {
		$this->logger = LoggerFactory::getInstance( 'SpineViewer' );
	}

	/**
	 * @param \UploadBase $upload
	 * @param string $mime
	 * @param array|string|true &$error
	 */
	public function onUploadVerifyFile( $upload, $mime, &$error ) {
		$ext = self::extension( $upload );
		$path = $upload->getTempPath();
		if ( $path === null || !in_array( $ext, [ 'skel', 'atlas', 'json' ], true ) ) {
			return;
		}
		$bytes = file_get_contents( $path, false, null, 0, self::MAX_READ );
		if ( $bytes === false ) {
			return;
		}
		if ( $ext === 'skel' || ( $ext === 'json' && SpineFile::isSpineJson( $bytes ) ) ) {
			if ( SpineFile::version( $bytes ) === null ) {
				$error = [ 'spineviewer-upload-bad-skeleton' ];
			}
		} elseif ( $ext === 'atlas' && SpineFile::atlasPages( $bytes ) === null ) {
			$error = [ 'spineviewer-upload-bad-atlas' ];
		} elseif ( $ext === 'atlas' && SpineFile::nonPngPages( $bytes ) ) {
			$error = [ 'spineviewer-reason-texture-not-png', SpineFile::nonPngPages( $bytes )[0] ];
		}
		if ( $error !== true ) {
			$this->logger->info( 'Refused {ext} upload: {error}', [ 'ext' => $ext, 'error' => $error[0] ] );
		}
	}

	/**
	 * @param \UploadBase $upload
	 * @param \MediaWiki\User\User $user
	 * @param array|null $props
	 * @param string $comment
	 * @param string|false $pageText
	 * @param array|null &$error
	 */
	public function onUploadVerifyUpload( $upload, $user, $props, $comment, $pageText, &$error ) {
		$ext = self::extension( $upload );
		$path = $upload->getTempPath();
		if ( $path === null || !in_array( $ext, [ 'skel', 'atlas', 'json' ], true ) ) {
			return;
		}
		if ( $ext === 'json' && !SpineFile::isSpineJson( (string)file_get_contents( $path, false, null, 0, self::MAX_READ ) ) ) {
			return;
		}
		$title = RequestContext::getMain()->getTitle();
		if ( $title && $title->isSpecial( 'Upload' ) ) {
			$error = [ 'spineviewer-upload-use-special' ];
		} elseif ( !$this->permissionManager->userHasRight( $user, 'spine-upload' ) ) {
			$error = [ 'spineviewer-upload-no-right' ];
		}
		if ( $error ) {
			$this->logger->info( 'Refused {ext} upload by {user}: {error}',
				[ 'ext' => $ext, 'user' => $user->getName(), 'error' => $error[0] ] );
		}
	}

	/** @param mixed $upload */
	private static function extension( $upload ): ?string {
		$title = $upload->getTitle();
		return $title ? strtolower( pathinfo( $title->getText(), PATHINFO_EXTENSION ) ) : null;
	}
}
