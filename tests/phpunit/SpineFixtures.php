<?php

namespace MediaWiki\Extension\SpineViewer\Tests;

use MediaWiki\Extension\SpineViewer\SpineNames;
use MediaWiki\Request\FauxRequest;
use MediaWiki\User\User;
use UploadBase;
use UploadFromFile;

/**
 * Spine files built in code: no game assets in the repository (constitution I).
 * The upload helpers need a MediaWikiIntegrationTestCase.
 */
trait SpineFixtures {

	/** Spine binary string: varint( length + 1 ) then the bytes */
	private static function spineString( string $s ): string {
		return chr( strlen( $s ) + 1 ) . $s;
	}

	/** A .skel header of Spine 3.8 (hash string, version string) followed by filler */
	protected static function skeleton38( string $version = '3.8.99' ): string {
		return self::spineString( 'aB3dEfGhIjK' ) . self::spineString( $version ) . str_repeat( "\x01", 40 );
	}

	/** A .skel header of Spine 4.x (two 4-byte hashes, version string) followed by filler */
	protected static function skeleton4( string $version = '4.2.43' ): string {
		return "\x12\x34\x56\x78\x9a\xbc\xde\xf0" . self::spineString( $version ) . str_repeat( "\x01", 40 );
	}

	/**
	 * @param array<string,int[]> $pages Page name => [ width, height ]
	 * @return string
	 */
	protected static function atlas( array $pages ): string {
		$text = [];
		foreach ( $pages as $name => [ $w, $h ] ) {
			$text[] = "$name\nsize: $w,$h\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\n"
				. "body\n  rotate: false\n  xy: 0, 0\n  size: 4, 4\n  orig: 4, 4\n  offset: 0, 0\n  index: -1\n";
		}
		return implode( "\n", $text );
	}

	/** A valid truecolour PNG of one colour */
	protected static function png( int $w = 8, int $h = 8 ): string {
		$chunk = static fn ( string $type, string $data ) =>
			pack( 'N', strlen( $data ) ) . $type . $data . pack( 'N', crc32( $type . $data ) );
		$row = "\0" . str_repeat( "\x10\x80\xf0", $w );
		return "\x89PNG\r\n\x1a\n" . $chunk( 'IHDR', pack( 'NNCCCCC', $w, $h, 8, 2, 0, 0, 0 ) )
			. $chunk( 'IDAT', gzcompress( str_repeat( $row, $h ) ) ) . $chunk( 'IEND', '' );
	}

	/** Zip file bytes of name => content, built with ZipArchive */
	protected static function zip( array $files ): string {
		$path = tempnam( wfTempDir(), 'spinezip' );
		$zip = new \ZipArchive();
		$zip->open( $path, \ZipArchive::OVERWRITE );
		foreach ( $files as $name => $bytes ) {
			$zip->addFromString( $name, $bytes );
		}
		$zip->close();
		$bytes = file_get_contents( $path );
		unlink( $path );
		return $bytes;
	}

	/**
	 * @param string $name File name without "File:"
	 * @param string $bytes
	 * @return UploadFromFile
	 */
	protected function newUpload( string $name, string $bytes, User $user ): UploadFromFile {
		$tmp = $this->getNewTempFile();
		file_put_contents( $tmp, $bytes );
		$request = new FauxRequest( [], true );
		$request->setUpload( 'file', [
			'name' => $name, 'type' => 'application/octet-stream', 'tmp_name' => $tmp,
			'size' => strlen( $bytes ), 'error' => '',
		] );
		$upload = new UploadFromFile( $user );
		$upload->initialize( $name, $request->getUpload( 'file' ) );
		return $upload;
	}

	/**
	 * Publishes a file as a user who may upload Spine files (group dataminer, set by the extension).
	 *
	 * @return \MediaWiki\Status\Status
	 */
	protected function uploadFile( string $name, string $bytes, string $pageText = 'test' ) {
		$user = $this->getTestUser( [ 'dataminer' ] )->getUser();
		$upload = $this->newUpload( $name, $bytes, $user );
		// As in every real upload, verify first: it works out the MIME type from the extension
		$this->assertSame( UploadBase::OK, $upload->verifyUpload()['status'], "Verifying $name" );
		return $upload->performUpload( 'test upload', $pageText, false, $user );
	}

	/** Uploads a whole set named "$base.*" with one texture per atlas page, as Crk_ files. */
	protected function uploadSet( string $base, string $skeleton, array $pages, string $pageText = 'test' ): void {
		foreach ( SpineNames::textureNames( $base, count( $pages ) ) as $name ) {
			$this->assertStatusGood( $this->uploadFile( $name, self::png(), $pageText ) );
		}
		$this->assertStatusGood( $this->uploadFile( "$base.atlas", self::atlas( $pages ), $pageText ) );
		$this->assertStatusGood( $this->uploadFile( "$base.skel", $skeleton, $pageText ) );
	}

	protected function setMap( array $map ): void {
		$this->editPage( 'MediaWiki:Spine-libraries.json', json_encode( $map ) );
	}

	protected function addRuntimePage( string $branch ): void {
		$this->editPage( "MediaWiki:Spine-runtime-$branch.js", '// test runtime page' );
	}
}
