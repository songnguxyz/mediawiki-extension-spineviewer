<?php

namespace MediaWiki\Extension\SpineViewer;

/**
 * Reads the Spine version out of a skeleton and the page names out of an atlas.
 * Pure and stateless (research E5).
 */
class SpineFile {

	private const VERSION_REGEX = '/^\d+\.\d+\.\d+$/';

	/**
	 * @param string $bytes The start of a .skel (the first 64 bytes are enough) or a whole Spine .json
	 * @return string|null The version such as "3.8.99", or null if this is not a Spine skeleton
	 */
	public static function version( string $bytes ): ?string {
		if ( ltrim( $bytes ) !== '' && ltrim( $bytes )[0] === '{' ) {
			return self::jsonVersion( $bytes );
		}
		// 4.x: two 4-byte hashes, then the version. 3.8: a hash string, then the version.
		$candidates = [ 8 ];
		$hashEnd = self::readString( $bytes, 0 );
		if ( $hashEnd ) {
			$candidates[] = $hashEnd[1];
		}
		foreach ( $candidates as $offset ) {
			$read = self::readString( $bytes, $offset );
			if ( $read && preg_match( self::VERSION_REGEX, $read[0] ) ) {
				return $read[0];
			}
		}
		return null;
	}

	/**
	 * @param string $json
	 * @return bool Whether the text is a JSON object with a "skeleton" member (a Spine skeleton, valid or not)
	 */
	public static function isSpineJson( string $json ): bool {
		$data = json_decode( $json, true );
		return is_array( $data ) && isset( $data['skeleton'] ) && is_array( $data['skeleton'] );
	}

	private static function jsonVersion( string $json ): ?string {
		$data = json_decode( $json, true );
		$version = is_array( $data ) ? ( $data['skeleton']['spine'] ?? null ) : null;
		return is_string( $version ) && preg_match( self::VERSION_REGEX, $version ) ? $version : null;
	}

	/**
	 * Spine binary string: varint byte count (0 = null, 1 = empty, else n - 1 bytes of UTF-8).
	 * @return array|null [ string, offset after the string ]
	 */
	private static function readString( string $bytes, int $offset ): ?array {
		$count = 0;
		for ( $shift = 0; $shift < 35; $shift += 7 ) {
			if ( !isset( $bytes[$offset] ) ) {
				return null;
			}
			$b = ord( $bytes[$offset++] );
			$count |= ( $b & 0x7F ) << $shift;
			if ( !( $b & 0x80 ) ) {
				break;
			}
		}
		if ( $count < 2 || $count > 64 || $offset + $count - 1 > strlen( $bytes ) ) {
			return null;
		}
		return [ substr( $bytes, $offset, $count - 1 ), $offset + $count - 1 ];
	}

	/**
	 * @param string $text
	 * @return string[]|null Page names in order, or null if the atlas is not valid
	 * @see parseAtlas()
	 */
	public static function atlasPages( string $text ): ?array {
		$pages = self::parseAtlas( $text );
		return $pages === null ? null : array_column( $pages, 0 );
	}

	/**
	 * @param string $text
	 * @return string[] Page names that do not end in .png (any case); textures must be PNG (FR-005a)
	 */
	public static function nonPngPages( string $text ): array {
		return array_values( array_filter(
			self::atlasPages( $text ) ?? [], static fn ( $page ) => !preg_match( '/\.png$/i', $page )
		) );
	}

	/**
	 * @param string $text
	 * @return array[]|null [ width, height ] of each page in order, or null if the atlas is not valid
	 */
	public static function atlasSizes( string $text ): ?array {
		$pages = self::parseAtlas( $text );
		return $pages === null ? null : array_map( static fn ( $page ) => [ $page[1], $page[2] ], $pages );
	}

	/**
	 * Page names are the first non-blank line and each non-blank line after a blank line.
	 * Valid when there is at least one page and each page header has a "size:" line.
	 *
	 * @param string $text
	 * @return array[]|null [ name, width, height ] per page, or null if the atlas is not valid
	 */
	private static function parseAtlas( string $text ): ?array {
		$pages = [];
		$first = true;
		// Page header: the "key: value" lines right after the page name, up to the first region name.
		// Some exporters indent them, and 3.8 regions have their own indented "size:", so position decides.
		$header = false;
		foreach ( preg_split( '/\r?\n/', preg_replace( '/^\xEF\xBB\xBF/', '', $text ) ) as $line ) {
			if ( trim( $line ) === '' ) {
				$first = true;
			} elseif ( $first ) {
				$pages[] = [ trim( $line ), null, null ];
				$first = false;
				$header = true;
			} elseif ( $header && !str_contains( $line, ':' ) ) {
				$header = false;
			} elseif ( $header && preg_match( '/^\s*size:\s*(\d+)\s*,\s*(\d+)\s*$/', $line, $m ) ) {
				$pages[count( $pages ) - 1][1] = (int)$m[1];
				$pages[count( $pages ) - 1][2] = (int)$m[2];
			}
		}
		foreach ( $pages as $page ) {
			if ( ( $page[1] ?? null ) === null ) {
				return null;
			}
		}
		return $pages ?: null;
	}
}
