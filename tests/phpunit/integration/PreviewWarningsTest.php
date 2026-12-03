<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Extension\SpineViewer\Tests\SpineFixtures;
use MediaWiki\Parser\ParserOptions;
use MediaWiki\Title\Title;
use MediaWikiIntegrationTestCase;

/**
 * @group Database
 * @covers \MediaWiki\Extension\SpineViewer\Hooks\ParserHooks
 */
class PreviewWarningsTest extends MediaWikiIntegrationTestCase {
	use SpineFixtures;

	private function warning( bool $preview ): ?string {
		$this->setMap( [ 'Crk_' => [ 'game' => 'G', 'spine' => '4.2' ] ] );
		$this->addRuntimePage( '3.8' );
		$this->addRuntimePage( '4.2' );
		$n = (int)$preview;
		// Both sets are 3.8 files under a 4.2 map: each one disagrees with the map (FR-012)
		foreach ( [ 'default', 'portrait' ] as $set ) {
			$this->assertStatusGood( $this->uploadFile( "Crk Warn$n $set spine.atlas", self::atlas( [ 'a.png' => [ 8, 8 ] ] ) ) );
			$this->assertStatusGood( $this->uploadFile( "Crk Warn$n $set spine.skel", self::skeleton38() ) );
		}
		$services = $this->getServiceContainer();
		$options = ParserOptions::newFromAnon();
		$options->setIsPreview( $preview );
		$html = $services->getParserFactory()->getInstance()->parse(
			"<spine skeleton='Crk Warn$n default spine.skel' atlas='Crk Warn$n default spine.atlas' "
				. "sets='Crk Warn$n portrait spine.skel' />",
			Title::makeTitle( NS_MAIN, 'PreviewWarnings' ), $options
		)->getContentHolderText();
		preg_match( '/data-spine="([^"]*)"/', $html, $m );
		return json_decode( html_entity_decode( $m[1] ), true )['warning'];
	}

	public function testPreviewShowsEverySetsWarningWithItsSetName() {
		$warning = $this->warning( true );
		$this->assertStringContainsString( 'Crk Warn1 default spine: ', $warning );
		$this->assertStringContainsString( 'Crk Warn1 portrait spine: ', $warning );
	}

	public function testNoWarningOutsidePreview() {
		$this->assertNull( $this->warning( false ) );
	}
}
