<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Extension\SpineViewer\SpineHandler;
use MediaWiki\Extension\SpineViewer\Tests\SpineFixtures;
use MediaWikiIntegrationTestCase;

/**
 * @group Database
 * @covers \MediaWiki\Extension\SpineViewer\SpineHandler
 * @covers \MediaWiki\Extension\SpineViewer\Hooks\MimeHooks
 */
class SpineHandlerTest extends MediaWikiIntegrationTestCase {
	use SpineFixtures;

	private function file( string $name ) {
		$repoGroup = $this->getServiceContainer()->getRepoGroup();
		$title = $this->getServiceContainer()->getTitleFactory()->makeTitle( NS_FILE, $name );
		return $repoGroup->getLocalRepo()->newFile( $title );
	}

	public function testVersionIsStoredPerRevision() {
		$this->assertStatusGood( $this->uploadFile( 'Handler test.skel', self::skeleton38( '3.8.99' ) ) );
		$file = $this->file( 'Handler test.skel' );
		$this->assertSame( 'application/x-spine-skel', $file->getMimeType() );
		$this->assertSame( '3.8.99', SpineHandler::versionOfFile( $file ) );
		$this->assertSame( 'Spine 3.8.99', strip_tags( $file->getHandler()->getShortDesc( $file ) ) );
		$this->assertStringContainsString( 'Spine 3.8.99', $file->getHandler()->getLongDesc( $file ) );

		// A new revision follows its own version (old file revisions are archived under the second)
		sleep( 1 );
		$this->assertStatusGood( $this->uploadFile( 'Handler test.skel', self::skeleton4( '4.2.43' ) ) );
		$file = $this->file( 'Handler test.skel' );
		$this->assertSame( '4.2.43', SpineHandler::versionOfFile( $file ) );
		$old = $file->getHistory( 1 );
		$this->assertSame( '3.8.99', SpineHandler::versionOfFile( $old[0] ) );
	}

	public function testDescriptionsWithoutStoredVersion() {
		$this->assertStatusGood( $this->uploadFile( 'Handler plain.skel', self::skeleton38( '3.8.99' ) ) );
		$file = $this->getMockBuilder( \LocalFile::class )->disableOriginalConstructor()
			->onlyMethods( [ 'getMetadataArray', 'getSize', 'getMimeType' ] )->getMock();
		$file->method( 'getMetadataArray' )->willReturn( [] );
		$file->method( 'getSize' )->willReturn( 10 );
		$file->method( 'getMimeType' )->willReturn( 'application/x-spine-skel' );
		$handler = $this->getServiceContainer()->getMediaHandlerFactory()->getHandler( 'application/x-spine-skel', 'en' );
		$this->assertIsString( $handler->getLongDesc( $file ) );
		$this->assertIsString( $handler->getShortDesc( $file ) );
	}

	public function testSpineJsonStoresVersion() {
		$json = '{"skeleton":{"hash":"x","spine":"4.1.24"},"bones":[{"name":"root"}]}';
		$this->assertStatusGood( $this->uploadFile( 'Handler json.json', $json ) );
		$this->assertSame( '4.1.24', SpineHandler::versionOfFile( $this->file( 'Handler json.json' ) ) );
	}

	public function testAtlasIsPlainText() {
		$this->assertStatusGood( $this->uploadFile( 'Handler atlas.atlas', self::atlas( [ 'a.png' => [ 8, 8 ] ] ) ) );
		$this->assertSame( 'text/plain', $this->file( 'Handler atlas.atlas' )->getMimeType() );
	}
}
