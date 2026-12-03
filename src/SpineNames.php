<?php

namespace MediaWiki\Extension\SpineViewer;

/**
 * File names of a Spine set (data-model.md "Spine set"). Pure and stateless.
 */
class SpineNames {

	/**
	 * @param string $pattern Message spineviewer-upload-basename: $1 game prefix, $2 name, $3 set
	 * @param string $game Game prefix without the trailing "_", e.g. "Crk"
	 * @param string $name
	 * @param string $set
	 * @return string
	 */
	public static function baseName( string $pattern, string $game, string $name, string $set ): string {
		return strtr( $pattern, [ '$1' => $game, '$2' => $name, '$3' => $set ] );
	}

	/**
	 * @param string $base
	 * @param int $pageCount
	 * @return string[] "<base>.png", "<base> 2.png", ... by atlas page order
	 */
	public static function textureNames( string $base, int $pageCount ): array {
		$names = [];
		for ( $k = 1; $k <= $pageCount; $k++ ) {
			$names[] = $k === 1 ? "$base.png" : "$base $k.png";
		}
		return $names;
	}

	/**
	 * @param string $character Character name, e.g. "Pure Vanilla Cookie"
	 * @param string $suffix The game's dropSuffix, e.g. " Cookie"
	 * @return string
	 */
	public static function dropSuffix( string $character, string $suffix ): string {
		$length = strlen( $suffix );
		if ( $length && $length < strlen( $character ) && substr( $character, -$length ) === $suffix ) {
			return substr( $character, 0, -$length );
		}
		return $character;
	}
}
