<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Unit;

use MediaWiki\Extension\SpineViewer\SpineNames;
use MediaWikiUnitTestCase;

/**
 * @covers \MediaWiki\Extension\SpineViewer\SpineNames
 */
class SpineNamesTest extends MediaWikiUnitTestCase {

	public function testBaseName() {
		$this->assertSame(
			'Crk Pure Vanilla default spine',
			SpineNames::baseName( '$1 $2 $3 spine', 'Crk', 'Pure Vanilla', 'default' )
		);
		$this->assertSame(
			'Crob-Brave-acquire 05',
			SpineNames::baseName( '$1-$2-$3', 'Crob', 'Brave', 'acquire 05' )
		);
	}

	public function testTextureNames() {
		$base = 'Crk Pure Vanilla default spine';
		$this->assertSame( [], SpineNames::textureNames( $base, 0 ) );
		$this->assertSame( [ "$base.png" ], SpineNames::textureNames( $base, 1 ) );
		$this->assertSame( [ "$base.png", "$base 2.png", "$base 3.png" ], SpineNames::textureNames( $base, 3 ) );
	}

	public static function provideDropSuffix(): array {
		return [
			'dropped' => [ 'Pure Vanilla Cookie', ' Cookie', 'Pure Vanilla' ],
			'unchanged' => [ 'GingerBrave', ' Cookie', 'GingerBrave' ],
			'empty suffix' => [ 'Pure Vanilla Cookie', '', 'Pure Vanilla Cookie' ],
			'only the end' => [ 'Cookie Cutter', ' Cookie', 'Cookie Cutter' ],
			'whole name is the suffix' => [ ' Cookie', ' Cookie', ' Cookie' ],
		];
	}

	/** @dataProvider provideDropSuffix */
	public function testDropSuffix( string $character, string $suffix, string $expected ) {
		$this->assertSame( $expected, SpineNames::dropSuffix( $character, $suffix ) );
	}
}
