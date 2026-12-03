<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Unit;

use MediaWiki\Extension\SpineViewer\SpineFile;
use MediaWikiUnitTestCase;

/**
 * @covers \MediaWiki\Extension\SpineViewer\SpineFile
 */
class SpineFileTest extends MediaWikiUnitTestCase {

	/** Spine binary string: varint( length + 1 ) then the bytes */
	private static function str( string $s ): string {
		return chr( strlen( $s ) + 1 ) . $s;
	}

	public function testVersionFromBinary38() {
		$bytes = self::str( 'aB3dEfGhIjK' ) . self::str( '3.8.99' ) . str_repeat( "\x01", 30 );
		$this->assertSame( '3.8.99', SpineFile::version( $bytes ) );
	}

	public function testVersionFromBinary4x() {
		$bytes = "\x12\x34\x56\x78\x9a\xbc\xde\xf0" . self::str( '4.2.43' ) . str_repeat( "\x01", 30 );
		$this->assertSame( '4.2.43', SpineFile::version( $bytes ) );
		$bytes = "\x00\x00\x00\x00\x00\x00\x00\x01" . self::str( '4.1.24' );
		$this->assertSame( '4.1.24', SpineFile::version( $bytes ) );
	}

	public function testVersionFromJson() {
		$this->assertSame( '4.1.24', SpineFile::version( '{"skeleton":{"hash":"x","spine":"4.1.24"},"bones":[]}' ) );
		$this->assertNull( SpineFile::version( '{"skeleton":{"hash":"x"}}' ) );
		$this->assertNull( SpineFile::version( '{"skeleton":{"spine":"latest"}}' ) );
		$this->assertNull( SpineFile::version( '{"other":1}' ) );
		$this->assertNull( SpineFile::version( '{broken' ) );
	}

	public static function provideNotSkeletons(): array {
		return [
			'empty' => [ '' ],
			'zeros' => [ str_repeat( "\0", 64 ) ],
			'png' => [ "\x89PNG\r\n\x1a\n\0\0\0\rIHDR" . str_repeat( "\0", 40 ) ],
			'text' => [ "Pure Vanilla\nsize: 1024,1024\n" ],
			'bad version' => [ self::str( 'hash' ) . self::str( '3.8' ) ],
			'truncated' => [ self::str( 'hash' ) . "\x20" . '3.8' ],
		];
	}

	/** @dataProvider provideNotSkeletons */
	public function testVersionRefusesOtherBytes( string $bytes ) {
		$this->assertNull( SpineFile::version( $bytes ) );
	}

	public function testIsSpineJson() {
		$this->assertTrue( SpineFile::isSpineJson( '{"skeleton":{"spine":"3.8.99"}}' ) );
		$this->assertTrue( SpineFile::isSpineJson( '{"skeleton":{}}' ) );
		$this->assertFalse( SpineFile::isSpineJson( '{"name":"x"}' ) );
		$this->assertFalse( SpineFile::isSpineJson( '[1,2]' ) );
		$this->assertFalse( SpineFile::isSpineJson( 'nope' ) );
	}

	public function testAtlasOnePage() {
		$atlas = "cookie0679.png\nsize: 1024,1024\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\n"
			. "body\n  rotate: false\n  xy: 2, 2\n  size: 10, 10\n";
		$this->assertSame( [ 'cookie0679.png' ], SpineFile::atlasPages( $atlas ) );
	}

	public function testAtlasSeveralPages() {
		$atlas = "\xEF\xBB\xBFa.png\r\nsize: 8,8\r\nfilter: Linear,Linear\r\nhead\r\n  size: 1, 1\r\n\r\n"
			. "b.png\r\nsize: 16, 16\r\n\r\n\r\nc.png\r\nsize:4,4\r\n";
		$this->assertSame( [ 'a.png', 'b.png', 'c.png' ], SpineFile::atlasPages( $atlas ) );
	}

	public function testAtlasIndentedPageHeader() {
		// Layout seen in a real 4.2 export: page header lines indented with a tab.
		$atlas = "boss.png\n\tsize: 2046, 2041\n\tfilter: Linear, Linear\n\tscale: 0.98\n03\n\tbounds: 935, 385, 233, 212\n";
		$this->assertSame( [ 'boss.png' ], SpineFile::atlasPages( $atlas ) );
		$this->assertSame( [ [ 2046, 2041 ] ], SpineFile::atlasSizes( $atlas ) );
	}

	public function testAtlasInvalid() {
		// Second page has no page-level size: (the indented region size does not count)
		$this->assertNull( SpineFile::atlasPages( "a.png\nsize: 8,8\n\nb.png\nformat: RGBA8888\nr\n  size: 1, 1\n" ) );
		$this->assertNull( SpineFile::atlasPages( "a.png\nformat: RGBA8888\n" ) );
		$this->assertNull( SpineFile::atlasPages( '' ) );
		$this->assertNull( SpineFile::atlasPages( "\n\n" ) );
	}

	public function testAtlasSizes() {
		$atlas = "a.png\nsize: 8,16\nr\n  size: 1, 1\n\nb.png\nsize: 32, 64\n";
		$this->assertSame( [ [ 8, 16 ], [ 32, 64 ] ], SpineFile::atlasSizes( $atlas ) );
		$this->assertNull( SpineFile::atlasSizes( 'nope' ) );
	}

	public function testNonPngPages() {
		$this->assertSame( [], SpineFile::nonPngPages( "a.png\nsize: 8,8\n\nB.PNG\nsize: 8,8\n" ) );
		// 4.x with tab-indented headers and a 3.8 layout, mixed with other formats
		$this->assertSame( [ 'b.webp', 'c.png.jpg' ], SpineFile::nonPngPages(
			"a.png\n\tsize: 8,8\n\tfilter: Linear,Linear\nr\n\tbounds: 0,0,1,1\n\n" .
				"b.webp\nsize: 8,8\nformat: RGBA8888\nr\n  size: 1, 1\n\nc.png.jpg\nsize: 4,4\n"
		) );
		$this->assertSame( [], SpineFile::nonPngPages( 'nope' ) );
	}
}
