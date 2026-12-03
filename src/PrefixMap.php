<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\Content\TextContent;
use MediaWiki\Revision\RevisionLookup;
use MediaWiki\Revision\SlotRecord;
use MediaWiki\Title\TitleFactory;
use Psr\Log\LoggerInterface;
use StatusValue;
use Wikimedia\AtEase\AtEase;

/**
 * The on-wiki prefix map MediaWiki:Spine-libraries.json and the runtime branches (contracts/prefix-map.md).
 */
class PrefixMap {

	public const PAGE = 'Spine-libraries.json';

	private const FIELDS = [ 'game', 'spine', 'hide', 'premultipliedAlpha', 'dropSuffix' ];

	private ?array $map = null;
	private ?string $problem = null;
	private bool $loaded = false;
	private ?array $available = null;

	/**
	 * @param RevisionLookup $revisionLookup
	 * @param TitleFactory $titleFactory
	 * @param LoggerInterface $logger
	 * @param string[] $branches $wgSpineViewerRuntimeBranches
	 */
	public function __construct(
		private RevisionLookup $revisionLookup,
		private TitleFactory $titleFactory,
		private LoggerInterface $logger,
		private array $branches
	) {
	}

	/**
	 * @param array $map Decoded JSON
	 * @return StatusValue Fatal, with one error per problem, if the map is not valid
	 */
	public function validate( array $map ): StatusValue {
		$status = StatusValue::newGood();
		foreach ( $map as $key => $entry ) {
			$key = (string)$key;
			if ( !preg_match( '/^\p{Lu}\S*_$/u', $key ) ) {
				$status->fatal( 'spineviewer-map-bad-key', $key );
				continue;
			}
			if ( !is_array( $entry ) || ( $entry && array_is_list( $entry ) ) ) {
				$status->fatal( 'spineviewer-map-bad-entry', $key );
				continue;
			}
			foreach ( array_diff( array_keys( $entry ), self::FIELDS ) as $field ) {
				$status->fatal( 'spineviewer-map-unknown-field', $key, (string)$field );
			}
			if ( !isset( $entry['game'] ) || !is_string( $entry['game'] ) || $entry['game'] === '' ) {
				$status->fatal( 'spineviewer-map-missing-game', $key );
			}
			if ( !array_key_exists( 'spine', $entry ) ) {
				$status->fatal( 'spineviewer-map-bad-branch', $key, '' );
			} elseif ( $entry['spine'] !== null && !in_array( $entry['spine'], $this->branches, true ) ) {
				$status->fatal( 'spineviewer-map-bad-branch', $key, is_string( $entry['spine'] ) ? $entry['spine'] : '' );
			}
			if ( isset( $entry['premultipliedAlpha'] ) && !is_bool( $entry['premultipliedAlpha'] ) ) {
				$status->fatal( 'spineviewer-map-bad-type', $key, 'premultipliedAlpha' );
			}
			if ( isset( $entry['dropSuffix'] ) && !is_string( $entry['dropSuffix'] ) ) {
				$status->fatal( 'spineviewer-map-bad-type', $key, 'dropSuffix' );
			}
			if ( isset( $entry['hide'] ) ) {
				if ( !is_array( $entry['hide'] ) ) {
					$status->fatal( 'spineviewer-map-bad-type', $key, 'hide' );
				} else {
					foreach ( $entry['hide'] as $regex ) {
						if ( !is_string( $regex ) || !self::validRegex( $regex ) ) {
							$status->fatal( 'spineviewer-map-bad-regex', $key, is_string( $regex ) ? $regex : '' );
						}
					}
				}
			}
		}
		return $status;
	}

	/** PCRE and JS compatible subset: it must compile and have no lookbehind. */
	private static function validRegex( string $regex ): bool {
		if ( str_contains( $regex, '(?<=' ) || str_contains( $regex, '(?<!' ) ) {
			return false;
		}
		return AtEase::quietCall( 'preg_match', '~' . str_replace( '~', '\~', $regex ) . '~u', '' ) !== false;
	}

	/**
	 * @return array|null The valid map, or null when the page is missing or not valid
	 */
	public function getMap(): ?array {
		if ( !$this->loaded ) {
			$this->loaded = true;
			$this->load();
		}
		return $this->map;
	}

	/**
	 * @return string|null 'missing' or 'invalid' when getMap() is null, else null
	 */
	public function getProblem(): ?string {
		$this->getMap();
		return $this->problem;
	}

	private function load(): void {
		$title = $this->titleFactory->makeTitle( NS_MEDIAWIKI, self::PAGE );
		$rev = $this->revisionLookup->getRevisionByTitle( $title );
		if ( !$rev ) {
			$this->problem = 'missing';
			return;
		}
		$content = $rev->getContent( SlotRecord::MAIN );
		$data = $content instanceof TextContent ? json_decode( $content->getText(), true ) : null;
		if ( !is_array( $data ) ) {
			$this->problem = 'invalid';
			$this->logger->warning( 'Prefix map is not valid JSON' );
			return;
		}
		$status = $this->validate( $data );
		if ( !$status->isGood() ) {
			$this->problem = 'invalid';
			$this->logger->warning( 'Prefix map is not valid', [ 'errors' => count( $status->getMessages() ) ] );
			return;
		}
		$this->map = $data;
	}

	/**
	 * @param string $dbKey e.g. "Crk_Pure_Vanilla_default_spine.skel"
	 * @return array|null The entry of the longest matching prefix, plus its 'prefix'
	 */
	public function match( string $dbKey ): ?array {
		$best = null;
		foreach ( $this->getMap() ?? [] as $prefix => $entry ) {
			$prefix = (string)$prefix;
			if ( str_starts_with( $dbKey, $prefix ) && ( $best === null || strlen( $prefix ) > strlen( $best ) ) ) {
				$best = $prefix;
			}
		}
		return $best === null ? null : [ 'prefix' => $best ] + ( $this->map ?? [] )[$best];
	}

	/**
	 * Research E8: version= wins; else the map, except that the header decides when the map entry
	 * is null, nothing matches or the header disagrees (then 'warning' names both).
	 *
	 * @param string|null $versionParam version= of the tag
	 * @param string|null $headerVersion Version stored with the skeleton, e.g. "3.8.99"
	 * @param string $dbKey
	 * @return array{branch:?string,warning:?array{map:string,header:string}} branch is null when nothing decides
	 */
	public function chooseBranch( ?string $versionParam, ?string $headerVersion, string $dbKey ): array {
		if ( $versionParam !== null && $versionParam !== '' ) {
			return [ 'branch' => $versionParam, 'warning' => null ];
		}
		$header = $headerVersion !== null && preg_match( '/^(\d+\.\d+)\./', $headerVersion, $m ) ? $m[1] : null;
		$mapBranch = $this->match( $dbKey )['spine'] ?? null;
		if ( $mapBranch === null || $header === null || $mapBranch === $header ) {
			return [ 'branch' => $header ?? $mapBranch, 'warning' => null ];
		}
		return [ 'branch' => $header, 'warning' => [ 'map' => $mapBranch, 'header' => $header ] ];
	}

	/**
	 * @return string[] Configured branches whose MediaWiki:Spine-runtime-<branch>.js exists
	 */
	public function availableBranches(): array {
		$this->available ??= array_values( array_filter( $this->branches, function ( $branch ) {
			$title = $this->titleFactory->makeTitleSafe( NS_MEDIAWIKI, "Spine-runtime-$branch.js" );
			return $title && $this->revisionLookup->getRevisionByTitle( $title );
		} ) );
		return $this->available;
	}

	public function isAvailable( string $branch ): bool {
		return in_array( $branch, $this->availableBranches(), true );
	}
}
