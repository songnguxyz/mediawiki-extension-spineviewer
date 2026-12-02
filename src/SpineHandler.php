<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaHandler;

/**
 * Media handler for Spine skeletons (.skel and Spine .json). It stores the Spine version as file
 * metadata and makes no thumbnails (data-model.md "Skeleton file revision metadata").
 */
class SpineHandler extends MediaHandler {

	/** A skeleton is read in full only when it is JSON; binary skeletons need their first bytes. */
	private const MAX_JSON_BYTES = 16 * 1024 * 1024;

	/** @inheritDoc */
	public function getSizeAndMetadata( $state, $path ) {
		$metadata = [];
		$version = self::versionOfPath( $path );
		if ( $version !== null ) {
			$metadata['spineVersion'] = $version;
		}
		return [ 'width' => 0, 'height' => 0, 'metadata' => $metadata ];
	}

	/**
	 * @param string $path Local path of a skeleton
	 * @return string|null
	 */
	public static function versionOfPath( string $path ): ?string {
		$bytes = file_get_contents( $path, false, null, 0, 128 );
		if ( $bytes !== false && ltrim( $bytes ) !== '' && ltrim( $bytes )[0] === '{' && filesize( $path ) <= self::MAX_JSON_BYTES ) {
			$bytes = file_get_contents( $path );
		}
		return $bytes === false ? null : SpineFile::version( $bytes );
	}

	/**
	 * @param \File $file
	 * @return string|null E.g. "3.8.99"
	 */
	public static function versionOfFile( $file ): ?string {
		$version = $file->getMetadataArray()['spineVersion'] ?? null;
		return is_string( $version ) ? $version : null;
	}

	/** @inheritDoc */
	public function getLongDesc( $file ) {
		$version = self::versionOfFile( $file );
		if ( $version === null ) {
			return parent::getLongDesc( $file );
		}
		return wfMessage( 'spineviewer-file-longdesc', $version )
			->sizeParams( $file->getSize() )->params( $file->getMimeType() )->escaped();
	}

	/** @inheritDoc */
	public function getShortDesc( $file ) {
		$version = self::versionOfFile( $file );
		return $version === null ? parent::getShortDesc( $file )
			: wfMessage( 'spineviewer-file-shortdesc', $version )->escaped();
	}

	/** @inheritDoc */
	public function canRender( $file ) {
		return false;
	}

	/** @inheritDoc */
	public function getParamMap() {
		return [];
	}

	/** @inheritDoc */
	public function validateParam( $name, $value ) {
		return false;
	}

	/** @inheritDoc */
	public function makeParamString( $params ) {
		return '';
	}

	/** @inheritDoc */
	public function parseParamString( $str ) {
		return [];
	}

	/** @inheritDoc */
	public function normaliseParams( $image, &$params ) {
		return true;
	}

	/**
	 * @inheritDoc
	 * @suppress PhanTypeMismatchReturnProbablyReal
	 */
	public function doTransform( $image, $dstPath, $dstUrl, $params, $flags = 0 ) {
		return false;
	}
}
