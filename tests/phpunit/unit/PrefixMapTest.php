<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Unit;

use MediaWiki\Content\JsonContent;
use MediaWiki\Extension\SpineViewer\PrefixMap;
use MediaWiki\Revision\RevisionLookup;
use MediaWiki\Revision\RevisionRecord;
use MediaWiki\Title\Title;
use MediaWiki\Title\TitleFactory;
use MediaWikiUnitTestCase;
use Psr\Log\NullLogger;

/**
 * @covers \MediaWiki\Extension\SpineViewer\PrefixMap
 */
class PrefixMapTest extends MediaWikiUnitTestCase {

	private const MAP = [
		'Crk_' => [ 'game' => 'Cookie Run: Kingdom', 'spine' => '3.8', 'dropSuffix' => ' Cookie', 'hide' => [ '^backup/' ] ],
		'Crk_Special_' => [ 'game' => 'Special', 'spine' => '4.2' ],
		'Crob_' => [ 'game' => 'OvenBreak', 'spine' => '4.2', 'premultipliedAlpha' => true ],
		'Free_' => [ 'game' => 'Anything', 'spine' => null ],
	];

	/**
	 * @param array|string|null $map Map page content (array is encoded), null for a missing page
	 * @param string[] $pages Names of other existing MediaWiki: pages
	 * @param string[] $branches
	 */
	private function newMap( $map, array $pages = [], array $branches = [ '3.8', '4.1', '4.2' ] ): PrefixMap {
		$factory = $this->createMock( TitleFactory::class );
		$factory->method( 'makeTitle' )->willReturnCallback( function ( $ns, $text ) {
			$t = $this->createMock( Title::class );
			$t->method( 'getText' )->willReturn( $text );
			return $t;
		} );
		$factory->method( 'makeTitleSafe' )->willReturnCallback( function ( $ns, $text ) {
			$t = $this->createMock( Title::class );
			$t->method( 'getText' )->willReturn( $text );
			return $t;
		} );
		$lookup = $this->createMock( RevisionLookup::class );
		$lookup->method( 'getRevisionByTitle' )->willReturnCallback(
			function ( $t ) use ( $map, $pages ) {
				$rev = $this->createMock( RevisionRecord::class );
				if ( $t->getText() === PrefixMap::PAGE ) {
					if ( $map === null ) {
						return null;
					}
					$rev->method( 'getContent' )->willReturn(
						new JsonContent( is_string( $map ) ? $map : json_encode( $map ) )
					);
					return $rev;
				}
				return in_array( $t->getText(), $pages, true ) ? $rev : null;
			}
		);
		return new PrefixMap( $lookup, $factory, new NullLogger(), $branches );
	}

	public function testValidMapIsGood() {
		$this->assertStatusGood( $this->newMap( null )->validate( self::MAP ) );
		$this->assertStatusGood( $this->newMap( null )->validate( [] ) );
	}

	public static function provideInvalid(): array {
		return [
			'key without underscore' => [ [ 'Crk' => [ 'game' => 'G', 'spine' => '3.8' ] ] ],
			'lowercase key' => [ [ 'crk_' => [ 'game' => 'G', 'spine' => '3.8' ] ] ],
			'empty key' => [ [ '' => [ 'game' => 'G', 'spine' => '3.8' ] ] ],
			'entry not an object' => [ [ 'Crk_' => '3.8' ] ],
			'missing game' => [ [ 'Crk_' => [ 'spine' => '3.8' ] ] ],
			'empty game' => [ [ 'Crk_' => [ 'game' => '', 'spine' => '3.8' ] ] ],
			'unknown branch' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '9.9' ] ] ],
			'missing spine' => [ [ 'Crk_' => [ 'game' => 'G' ] ] ],
			'bad regex' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '3.8', 'hide' => [ '(' ] ] ] ],
			'lookbehind' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '3.8', 'hide' => [ '(?<=a)b' ] ] ] ],
			'hide not a list' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '3.8', 'hide' => '^a' ] ] ],
			'pma not a bool' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '3.8', 'premultipliedAlpha' => 'yes' ] ] ],
			'unknown field' => [ [ 'Crk_' => [ 'game' => 'G', 'spine' => '3.8', 'dropsuffix' => 'x' ] ] ],
		];
	}

	/** @dataProvider provideInvalid */
	public function testInvalidMapIsRefused( array $map ) {
		$this->assertStatusNotGood( $this->newMap( null )->validate( $map ) );
	}

	public function testBranchMustBeConfigured() {
		$map = [ 'Crk_' => [ 'game' => 'G', 'spine' => '4.2' ] ];
		$this->assertStatusNotGood( $this->newMap( null, [], [ '3.8' ] )->validate( $map ) );
	}

	public function testGetMapProblems() {
		$this->assertNull( $this->newMap( null )->getMap() );
		$this->assertSame( 'missing', $this->newMap( null )->getProblem() );
		$this->assertSame( 'invalid', $this->newMap( '{nope' )->getProblem() );
		$this->assertSame( 'invalid', $this->newMap( [ 'Crk' => [] ] )->getProblem() );
		$map = $this->newMap( self::MAP );
		$this->assertSame( self::MAP, $map->getMap() );
		$this->assertNull( $map->getProblem() );
	}

	public function testMatchLongestPrefix() {
		$map = $this->newMap( self::MAP );
		$this->assertSame( 'Crk_', $map->match( 'Crk_Pure_Vanilla_default_spine.skel' )['prefix'] );
		$this->assertSame( 'Crk_Special_', $map->match( 'Crk_Special_X_default_spine.skel' )['prefix'] );
		$this->assertSame( '4.2', $map->match( 'Crob_Brave_default_spine.skel' )['spine'] );
		$this->assertNull( $map->match( 'Other_X.skel' ) );
		$this->assertNull( $this->newMap( null )->match( 'Crk_X.skel' ) );
	}

	public static function provideChooseBranch(): array {
		return [
			'version= wins' => [ '4.1', '3.8.99', 'Crk_X.skel', [ '4.1', null ] ],
			'map and header agree' => [ null, '3.8.99', 'Crk_X.skel', [ '3.8', null ] ],
			'no header, map decides' => [ null, null, 'Crk_X.skel', [ '3.8', null ] ],
			'map null, header decides' => [ null, '4.1.55', 'Free_X.skel', [ '4.1', null ] ],
			'no prefix, header decides' => [ null, '4.2.1', 'Other_X.skel', [ '4.2', null ] ],
			'disagree, header and warning' => [ null, '4.1.55', 'Crk_X.skel',
				[ '4.1', [ 'map' => '3.8', 'header' => '4.1' ] ] ],
			'nothing decides' => [ null, null, 'Other_X.skel', [ null, null ] ],
			'map null and no header' => [ null, null, 'Free_X.skel', [ null, null ] ],
		];
	}

	/** @dataProvider provideChooseBranch */
	public function testChooseBranch( ?string $param, ?string $header, string $dbKey, array $expected ) {
		$result = $this->newMap( self::MAP )->chooseBranch( $param, $header, $dbKey );
		$this->assertSame( $expected, [ $result['branch'], $result['warning'] ] );
	}

	public function testChooseBranchWithoutMap() {
		$result = $this->newMap( null )->chooseBranch( null, '3.8.99', 'Crk_X.skel' );
		$this->assertSame( '3.8', $result['branch'] );
		$this->assertNull( $result['warning'] );
	}

	public function testAvailableBranchesNeedRuntimePage() {
		$map = $this->newMap( self::MAP, [ 'Spine-runtime-3.8.js', 'Spine-runtime-4.2.js', 'Spine-runtime-9.9.js' ] );
		$this->assertSame( [ '3.8', '4.2' ], $map->availableBranches() );
		$this->assertTrue( $map->isAvailable( '4.2' ) );
		$this->assertFalse( $map->isAvailable( '4.1' ) );
		$this->assertFalse( $map->isAvailable( '9.9' ) );
	}
}
