<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Unit;

use MediaWiki\Extension\SpineViewer\SpineUploader;
use MediaWikiUnitTestCase;

/**
 * @covers \MediaWiki\Extension\SpineViewer\SpineUploader::zipProblems
 */
class SpineUploaderZipTest extends MediaWikiUnitTestCase {

	private const GOOD = [ [ 'a.skel', 10 ], [ 'a.atlas', 10 ], [ 'a.png', 10 ], [ 'folder/a2.png', 10 ] ];

	private function keys( array $entries, int $max = 1000 ): array {
		return array_column( SpineUploader::zipProblems( $entries, $max ), 0 );
	}

	private static function pngs( int $n ): array {
		return array_map( static fn ( $i ) => [ "t$i.png", 1 ], range( 1, $n ) );
	}

	public function testGoodSet() {
		$this->assertSame( [], $this->keys( self::GOOD ) );
		$this->assertSame( [], $this->keys( [ [ 'x/a.json', 1 ], [ 'x/a.atlas', 1 ] ] ) );
	}

	public function testEntryLimit() {
		$set = [ [ 'a.skel', 1 ], [ 'a.atlas', 1 ] ];
		$this->assertSame( [], $this->keys( array_merge( self::pngs( 48 ), $set ) ) );
		$this->assertSame(
			[ 'spineviewer-reason-zip-too-many' ],
			$this->keys( array_merge( self::pngs( 49 ), $set ) )
		);
	}

	public function testFolderDepth() {
		$this->assertSame( [ 'spineviewer-reason-zip-folders' ], $this->keys( array_merge( self::GOOD, [ [ 'a/b/c.png', 1 ] ] ) ) );
	}

	public function testUnpackedTotal() {
		$this->assertSame( [], $this->keys( self::GOOD, 40 ) );
		$this->assertSame( [ 'spineviewer-reason-zip-too-large' ], $this->keys( self::GOOD, 39 ) );
	}

	public function testExactlyOneSkeletonAndAtlas() {
		$this->assertSame( [ 'spineviewer-reason-count' ], $this->keys( [ [ 'a.atlas', 1 ], [ 'a.png', 1 ] ] ) );
		$this->assertSame(
			[ 'spineviewer-reason-count' ],
			$this->keys( array_merge( self::GOOD, [ [ 'b.skel', 1 ] ] ) )
		);
		$this->assertSame(
			[ 'spineviewer-reason-count' ],
			$this->keys( array_merge( self::GOOD, [ [ 'b.atlas', 1 ] ] ) )
		);
	}

	public function testOtherFilesAreRefusedByName() {
		$problems = SpineUploader::zipProblems( array_merge( self::GOOD, [ [ 'tex.webp', 1 ], [ 'notes.txt', 1 ] ] ), 1000 );
		$this->assertSame(
			[ [ 'spineviewer-reason-texture-not-png', 'tex.webp' ], [ 'spineviewer-reason-unknown-file', 'notes.txt' ] ],
			$problems
		);
	}
}
