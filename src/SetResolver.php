<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\Content\TextContent;
use MediaWiki\FileRepo\RepoGroup;
use MediaWiki\Revision\RevisionLookup;
use MediaWiki\Revision\SlotRecord;
use MediaWiki\Title\TitleFactory;

/**
 * Turns the names of a skeleton and an atlas into everything a player needs (research E7):
 * file URLs, textures by atlas page order, runtime branch, hidden clips and the first error.
 */
class SetResolver {

	public function __construct(
		private RepoGroup $repoGroup,
		private TitleFactory $titleFactory,
		private RevisionLookup $revisionLookup,
		private PrefixMap $prefixMap
	) {
	}

	/**
	 * @param string $skeleton File name of the .skel or .json, without "File:"
	 * @param string $atlas File name of the .atlas
	 * @param string|null $version version= of the tag: forces a branch
	 * @return array Keys: name, skel, atlas, textures, branch, hide, pma, character, error, warning, files.
	 *   'files' lists every file looked at, as [ DB key, timestamp, SHA-1 ] (false when missing) for
	 *   ParserOutput::addImage().
	 */
	public function resolve( string $skeleton, string $atlas, ?string $version = null ): array {
		$set = [
			'name' => self::baseOf( $skeleton ),
			'skel' => null, 'atlas' => null, 'textures' => [], 'branch' => null, 'hide' => [],
			'pma' => false, 'character' => self::baseOf( $skeleton ), 'error' => null, 'warning' => null,
			'files' => [],
		];

		$skelFile = $this->find( $skeleton, $set );
		$atlasFile = $this->find( $atlas, $set );
		if ( !$skelFile ) {
			$set['error'] ??= wfMessage( 'spineviewer-error-missing-file', $skeleton );
		} else {
			$set['skel'] = self::versioned( $skelFile );
		}
		if ( !$atlasFile ) {
			$set['error'] ??= wfMessage( 'spineviewer-error-missing-file', $atlas );
		} else {
			$set['atlas'] = self::versioned( $atlasFile );
		}

		$header = null;
		if ( $skelFile ) {
			$header = SpineHandler::versionOfFile( $skelFile ) ?? $this->readVersion( $skelFile );
			if ( $header === null ) {
				$set['error'] ??= wfMessage( 'spineviewer-error-not-spine', $skeleton );
			}
			$set['character'] = $this->character( $skelFile ) ?? $set['character'];
		}

		$pages = null;
		if ( $atlasFile ) {
			$text = $atlasFile->getRepo()->getBackend()->getFileContents( [ 'src' => $atlasFile->getPath() ] );
			$pages = is_string( $text ) ? SpineFile::atlasPages( $text ) : null;
			if ( $pages === null ) {
				$set['error'] ??= wfMessage( 'spineviewer-error-bad-atlas', $atlas );
			}
		}
		if ( $pages ) {
			$this->textures( $set, $pages, self::baseOf( $atlas ) );
		}

		if ( $skelFile ) {
			$this->branch( $set, $version, $header, $this->titleFactory->makeTitleSafe( NS_FILE, $skeleton ) );
		}
		return $set;
	}

	/**
	 * File URL with the file timestamp, so a re-uploaded file is never served stale from caches
	 * @param \File $file
	 * @return string
	 */
	private static function versioned( $file ): string {
		return wfAppendQuery( $file->getUrl(), $file->getTimestamp() );
	}

	/** File name without its extension */
	public static function baseOf( string $fileName ): string {
		$dot = strrpos( $fileName, '.' );
		return $dot === false ? $fileName : substr( $fileName, 0, $dot );
	}

	/** @return \File|null The file, or null (and the name recorded as missing) */
	private function find( string $name, array &$set ) {
		$title = $this->titleFactory->makeTitleSafe( NS_FILE, $name );
		if ( !$title ) {
			$set['files'][] = [ str_replace( ' ', '_', $name ), false, false ];
			return null;
		}
		$file = $this->repoGroup->findFile( $title );
		$set['files'][] = $file
			? [ $title->getDBkey(), $file->getTimestamp(), $file->getSha1() ]
			: [ $title->getDBkey(), false, false ];
		return $file ?: null;
	}

	private function textures( array &$set, array $pages, string $base ): void {
		$missing = [];
		foreach ( SpineNames::textureNames( $base, count( $pages ) ) as $i => $name ) {
			$file = $this->find( $name, $set );
			if ( !$file ) {
				$missing[] = $name;
			} elseif ( $file->getMimeType() !== 'image/png' ) {
				$set['error'] ??= wfMessage( 'spineviewer-error-texture-not-png', $name );
			} else {
				$set['textures'][$pages[$i]] = self::versioned( $file );
			}
		}
		if ( $missing ) {
			$set['error'] ??= wfMessage( 'spineviewer-error-missing-texture' )
				->numParams( count( $missing ) )->params( implode( ', ', $missing ) );
		}
	}

	/**
	 * @param array &$set
	 * @param string|null $versionParam
	 * @param string|null $header
	 * @param mixed $title
	 */
	private function branch( array &$set, ?string $versionParam, ?string $header, $title ): void {
		$map = $this->prefixMap->match( $title ? $title->getDBkey() : '' );
		$choice = $this->prefixMap->chooseBranch( $versionParam, $header, $title ? $title->getDBkey() : '' );
		$set['branch'] = $choice['branch'];
		if ( $choice['warning'] ) {
			$set['warning'] = wfMessage( 'spineviewer-warning-mismatch', $choice['warning']['map'], $choice['warning']['header'] );
		}
		if ( $choice['branch'] === null || !$this->prefixMap->isAvailable( $choice['branch'] ) ) {
			$set['error'] ??= wfMessage( 'spineviewer-error-noruntime', $versionParam ?? $header ?? '?' );
			$set['branch'] = null;
		}
		$set['hide'] = $map['hide'] ?? [];
		$set['pma'] = $map['premultipliedAlpha'] ?? false;
	}

	/**
	 * Files uploaded before the extension have no stored version: read it from the file.
	 * @param mixed $file
	 */
	private function readVersion( $file ): ?string {
		$path = $file->getLocalRefPath();
		return $path ? SpineHandler::versionOfPath( $path ) : null;
	}

	/**
	 * character= of {{Spine file}} on the skeleton's file page
	 * @param mixed $file
	 */
	private function character( $file ): ?string {
		$rev = $this->revisionLookup->getRevisionByTitle( $file->getTitle() );
		$content = $rev ? $rev->getContent( SlotRecord::MAIN ) : null;
		if ( $content instanceof TextContent && preg_match( '/\|\s*character\s*=\s*([^|}\n]*)/', $content->getText(), $m ) ) {
			return trim( $m[1] ) ?: null;
		}
		return null;
	}
}
