<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Extension\SpineViewer\SetResolver;
use MediaWiki\Extension\SpineViewer\Tests\SpineFixtures;
use MediaWikiIntegrationTestCase;

/**
 * @group Database
 * @covers \MediaWiki\Extension\SpineViewer\SetResolver
 * @covers \MediaWiki\Extension\SpineViewer\PrefixMap
 */
class SetResolverTest extends MediaWikiIntegrationTestCase {
	use SpineFixtures;

	private static int $count = 0;

	private string $base;

	private const MAP = [
		'Crk_' => [ 'game' => 'Cookie Run: Kingdom', 'spine' => '3.8', 'hide' => [ '^backup/' ], 'premultipliedAlpha' => true ],
		'Crk_Test_' => [ 'game' => 'Longer prefix', 'spine' => '4.2' ],
		'Free_' => [ 'game' => 'Free', 'spine' => null ],
	];

	protected function setUp(): void {
		parent::setUp();
		// Every test gets its own file names: the file backend keeps old revisions under the same second
		$this->base = 'Crk Pure Cookie ' . ++self::$count . ' default spine';
		$this->setMap( self::MAP );
		$this->addRuntimePage( '3.8' );
		$this->addRuntimePage( '4.2' );
	}

	private function under(): string {
		return str_replace( ' ', '_', $this->base );
	}

	private function resolve( ?string $skeleton = null, ?string $version = null, bool $fresh = true ): array {
		$skeleton ??= $this->base . '.skel';
		if ( $fresh ) {
			// A new resolver and map: the map is read once per service
			$this->getServiceContainer()->resetServiceForTesting( 'SpineViewer.PrefixMap' );
			$this->getServiceContainer()->resetServiceForTesting( 'SpineViewer.SetResolver' );
		}
		/** @var SetResolver $resolver */
		$resolver = $this->getServiceContainer()->get( 'SpineViewer.SetResolver' );
		return $resolver->resolve( $skeleton, SetResolver::baseOf( $skeleton ) . '.atlas', $version );
	}

	public function testResolvesASet() {
		$pages = [ 'cookie0001.png' => [ 8, 8 ], 'cookie00012.png' => [ 16, 16 ] ];
		$this->uploadSet( $this->base, self::skeleton38(), $pages, '{{Spine file|game=Crk|character=Test Cookie}}' );
		$set = $this->resolve( $this->base . '.skel', '3.8' );

		$this->assertNull( $set['error'] );
		$this->assertNull( $set['warning'] );
		$this->assertSame( '3.8', $set['branch'] );
		$this->assertSame( 'Test Cookie', $set['character'] );
		$this->assertMatchesRegularExpression( '/' . preg_quote( $this->under() . '.skel', '/' ) . '\?\d{14}$/', $set['skel'] );
		$this->assertMatchesRegularExpression( '/' . preg_quote( $this->under() . '.atlas', '/' ) . '\?\d{14}$/', $set['atlas'] );
		// Atlas page order: page 1 is "<base>.png", page 2 is "<base> 2.png"
		$this->assertSame( [ 'cookie0001.png', 'cookie00012.png' ], array_keys( $set['textures'] ) );
		$this->assertMatchesRegularExpression( '/' . preg_quote( $this->under() . '.png', '/' ) . '\?\d{14}$/', $set['textures']['cookie0001.png'] );
		$this->assertMatchesRegularExpression(
			'/' . preg_quote( $this->under() . '_2.png', '/' ) . '\?\d{14}$/', $set['textures']['cookie00012.png']
		);
		$this->assertSame( [ '^backup/' ], $set['hide'] );
		$this->assertTrue( $set['pma'] );
		$names = array_column( $set['files'], 0 );
		$this->assertContains( $this->under() . '_2.png', $names );
	}

	public function testMissingFilesAreErrors() {
		$set = $this->resolve( 'Crk Nobody default spine.skel' );
		$this->assertSame( 'spineviewer-error-missing-file', $set['error']->getKey() );
		$this->assertNull( $set['skel'] );
		// Missing files are still listed, so that uploading them re-renders the page
		$this->assertSame( [ 'Crk_Nobody_default_spine.skel', false, false ], $set['files'][0] );
	}

	public function testMissingTextureIsAnErrorNamingIt() {
		$base = 'Crk Half Cookie default spine';
		$this->assertStatusGood( $this->uploadFile( "$base.png", self::png() ) );
		$this->assertStatusGood( $this->uploadFile( "$base.atlas", self::atlas( [ 'a.png' => [ 8, 8 ], 'b.png' => [ 8, 8 ] ] ) ) );
		$this->assertStatusGood( $this->uploadFile( "$base.skel", self::skeleton38() ) );
		$set = $this->resolve( "$base.skel" );
		$this->assertSame( 'spineviewer-error-missing-texture', $set['error']->getKey() );
		$this->assertStringContainsString( "$base 2.png", $set['error']->text() );
		$this->assertSame( [ 'a.png' ], array_keys( $set['textures'] ) );
	}

	public function testNotASkeletonIsAnError() {
		$this->uploadSet( $this->base, self::skeleton38(), [ 'a.png' => [ 8, 8 ] ] );
		// A PNG given as skeleton
		$set = $this->resolve( $this->base . '.png' );
		$this->assertSame( 'spineviewer-error-not-spine', $set['error']->getKey() );
	}

	public function testVersionParameter() {
		$this->uploadSet( $this->base, self::skeleton38(), [ 'a.png' => [ 8, 8 ] ] );
		// version= wins over map and header
		$this->assertSame( '4.2', $this->resolve( $this->base . '.skel', '4.2' )['branch'] );
		// An unsupported branch is an error and there is no fallback
		$set = $this->resolve( $this->base . '.skel', '4.1' );
		$this->assertSame( 'spineviewer-error-noruntime', $set['error']->getKey() );
		$this->assertNull( $set['branch'] );
	}

	public function testLongestPrefixAndHeaderMismatchWarning() {
		// "Crk_Test_" (4.2) is the longest prefix, the header says 3.8: the header wins and warns
		$this->uploadSet( 'Crk Test Mismatch default spine', self::skeleton38(), [ 'a.png' => [ 8, 8 ] ] );
		$set = $this->resolve( 'Crk Test Mismatch default spine.skel' );
		$this->assertSame( '3.8', $set['branch'] );
		$this->assertSame( 'spineviewer-warning-mismatch', $set['warning']->getKey() );
		$this->assertSame( [ '4.2', '3.8' ], $set['warning']->getParams() );
	}

	public function testMapNullAndNoMapUseTheHeader() {
		$this->uploadSet( 'Free Header default spine', self::skeleton4(), [ 'a.png' => [ 8, 8 ] ] );
		$this->assertSame( '4.2', $this->resolve( 'Free Header default spine.skel' )['branch'] );

		$this->editPage( 'MediaWiki:Spine-libraries.json', '{broken' );
		$set = $this->resolve( 'Free Header default spine.skel' );
		$this->assertSame( '4.2', $set['branch'] );
		$this->assertNull( $set['error'] );
	}

	public function testMissingRuntimePageIsTheNoRuntimeError() {
		$this->uploadSet( 'Free Norun default spine', self::skeleton4( '4.1.55' ), [ 'a.png' => [ 8, 8 ] ] );
		$set = $this->resolve( 'Free Norun default spine.skel' );
		$this->assertSame( 'spineviewer-error-noruntime', $set['error']->getKey() );
		$this->assertSame( [ '4.1.55' ], $set['error']->getParams() );
	}
}
