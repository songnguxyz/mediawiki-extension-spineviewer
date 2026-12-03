<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Context\RequestContext;
use MediaWiki\Extension\SpineViewer\Tests\SpineFixtures;
use MediaWiki\SpecialPage\SpecialPage;
use MediaWikiIntegrationTestCase;
use UploadBase;

/**
 * @group Database
 * @covers \MediaWiki\Extension\SpineViewer\Hooks\UploadHooks
 */
class UploadHooksTest extends MediaWikiIntegrationTestCase {
	use SpineFixtures;

	private function verify( string $name, string $bytes ): array {
		return $this->newUpload( $name, $bytes, $this->getTestUser( [ 'dataminer' ] )->getUser() )->verifyUpload();
	}

	public function testRealFilesAreAccepted() {
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify real.skel', self::skeleton38() )['status'] );
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify real4.skel', self::skeleton4() )['status'] );
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify real.atlas', self::atlas( [ 'a.png' => [ 8, 8 ] ] ) )['status'] );
		$json = '{"skeleton":{"spine":"3.8.99"},"bones":[]}';
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify real.json', $json )['status'] );
	}

	public function testPngRenamedSkelIsRefused() {
		$this->assertNotSame( UploadBase::OK, $this->verify( 'Verify fake.skel', self::png() )['status'] );
	}

	public function testGarbageSkelIsRefusedWithReason() {
		$result = $this->verify( 'Verify garbage.skel', random_bytes( 200 ) );
		$this->assertSame( UploadBase::VERIFICATION_ERROR, $result['status'] );
		$this->assertSame( [ 'spineviewer-upload-bad-skeleton' ], $result['details'] );
	}

	public function testTextRenamedAtlasIsRefusedWithReason() {
		$result = $this->verify( 'Verify fake.atlas', "just some text\nover two lines\n" );
		$this->assertSame( UploadBase::VERIFICATION_ERROR, $result['status'] );
		$this->assertSame( [ 'spineviewer-upload-bad-atlas' ], $result['details'] );
	}

	public function testAtlasWithNonPngPageIsRefusedNamingIt() {
		$result = $this->verify( 'Verify webp.atlas', self::atlas( [ 'a.png' => [ 8, 8 ], 'b.WEBP' => [ 8, 8 ] ] ) );
		$this->assertSame( UploadBase::VERIFICATION_ERROR, $result['status'] );
		$this->assertSame( [ 'spineviewer-reason-texture-not-png', 'b.WEBP' ], $result['details'] );
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify upper.atlas', self::atlas( [ 'A.PNG' => [ 8, 8 ] ] ) )['status'] );
	}

	public function testSpineJsonWithoutVersionIsRefusedButOtherJsonIsNot() {
		$this->assertSame( UploadBase::VERIFICATION_ERROR, $this->verify( 'Verify bad.json', '{"skeleton":{}}' )['status'] );
		$this->assertSame( UploadBase::OK, $this->verify( 'Verify other.json', '{"name":"not spine"}' )['status'] );
	}

	public function testSpecialUploadIsRefusedForEveryoneWithALink() {
		RequestContext::getMain()->setTitle( SpecialPage::getTitleFor( 'Upload' ) );
		$user = $this->getTestUser( [ 'dataminer' ] )->getUser();
		$status = $this->newUpload( 'Special route.skel', self::skeleton38(), $user )
			->performUpload( 'c', 'p', false, $user );
		$this->assertStatusNotGood( $status );
		$this->assertStatusError( 'spineviewer-upload-use-special', $status );
		$this->assertStringContainsString( 'Special:UploadSpine', wfMessage( 'spineviewer-upload-use-special' )->plain() );
		$this->assertFalse( $this->getServiceContainer()->getRepoGroup()->findFile( 'Special route.skel' ) );
	}

	public function testApiRouteNeedsTheRight() {
		RequestContext::getMain()->setTitle( SpecialPage::getTitleFor( 'Badtitle', 'dummy title for API calls set in api.php' ) );
		$plain = $this->getTestUser()->getUser();
		$status = $this->newUpload( 'Api route.skel', self::skeleton38(), $plain )->performUpload( 'c', 'p', false, $plain );
		$this->assertStatusError( 'spineviewer-upload-no-right', $status );

		$dataminer = $this->getTestUser( [ 'dataminer' ] )->getUser();
		$status = $this->newUpload( 'Api route.skel', self::skeleton38(), $dataminer )
			->performUpload( 'c', 'p', false, $dataminer );
		$this->assertStatusGood( $status );
	}

	public function testPngTexturesFollowNormalRules() {
		RequestContext::getMain()->setTitle( SpecialPage::getTitleFor( 'Upload' ) );
		$plain = $this->getTestUser()->getUser();
		$status = $this->newUpload( 'Plain texture.png', self::png(), $plain )->performUpload( 'c', 'p', false, $plain );
		$this->assertStatusGood( $status );
	}
}
