<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Extension\SpineViewer\PlayerHtml;
use MediaWiki\ResourceLoader\Module;
use MediaWikiIntegrationTestCase;

/**
 * @covers \MediaWiki\Extension\SpineViewer\PlayerHtml
 */
class StyleModulesTest extends MediaWikiIntegrationTestCase {

	/** OutputPage drops a general module from the styles queue, so the player CSS would never load */
	public function testStylesAreStylesOnlyModules() {
		$loader = $this->getServiceContainer()->getResourceLoader();
		foreach ( PlayerHtml::STYLES as $name ) {
			$this->assertSame( Module::LOAD_STYLES, $loader->getModule( $name )->getType(), $name );
		}
	}
}
