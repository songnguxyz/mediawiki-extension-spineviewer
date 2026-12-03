<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Api\ApiUsageException;
use MediaWiki\Tests\Api\ApiTestCase;

/**
 * @group Database
 * @group medium
 * @covers \MediaWiki\Extension\SpineViewer\Hooks\MapEditHooks
 */
class MapEditHooksTest extends ApiTestCase {

	private function save( string $text ): array {
		return $this->doApiRequestWithToken(
			[ 'action' => 'edit', 'title' => 'MediaWiki:Spine-libraries.json', 'text' => $text ],
			null,
			$this->getTestUser( [ 'interface-admin' ] )->getAuthority()
		)[0];
	}

	public static function provideRefused(): array {
		return [
			'invalid JSON' => [ '{nope', 'spineviewer-map-invalid-json' ],
			'unknown branch' => [ '{"Crk_":{"game":"G","spine":"9.9"}}', 'spineviewer-map-bad-branch' ],
			'unknown field' => [ '{"Crk_":{"game":"G","spine":"3.8","hidee":[]}}', 'spineviewer-map-unknown-field' ],
			'bad key' => [ '{"crk":{"game":"G","spine":"3.8"}}', 'spineviewer-map-bad-key' ],
			'bad regex' => [ '{"Crk_":{"game":"G","spine":"3.8","hide":["("]}}', 'spineviewer-map-bad-regex' ],
		];
	}

	/** @dataProvider provideRefused */
	public function testInvalidMapIsRefused( string $text, string $code ) {
		try {
			$this->save( $text );
			$this->fail( 'The save should have been refused' );
		} catch ( ApiUsageException $e ) {
			$this->assertSame( $code, $e->getStatusValue()->getMessages()[0]->getKey() );
		}
		$this->assertFalse( $this->getServiceContainer()->getTitleFactory()
			->makeTitle( NS_MEDIAWIKI, 'Spine-libraries.json' )->exists() );
	}

	public function testValidMapIsSaved() {
		$map = '{"Crk_":{"game":"Cookie Run: Kingdom","spine":"3.8","dropSuffix":" Cookie","hide":["^backup/"]},'
			. '"Free_":{"game":"Free","spine":null}}';
		$this->assertSame( 'Success', $this->save( $map )['edit']['result'] );
	}

	public function testOtherPagesAreLeftAlone() {
		$result = $this->doApiRequestWithToken(
			[ 'action' => 'edit', 'title' => 'MediaWiki:Something-else.json', 'text' => '{"Crk":1}' ],
			null,
			$this->getTestUser( [ 'interface-admin' ] )->getAuthority()
		);
		$this->assertSame( 'Success', $result[0]['edit']['result'] );
	}
}
