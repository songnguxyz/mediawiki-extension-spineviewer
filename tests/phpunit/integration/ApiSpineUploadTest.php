<?php

namespace MediaWiki\Extension\SpineViewer\Tests\Integration;

use MediaWiki\Api\ApiUsageException;
use MediaWiki\Extension\SpineViewer\Tests\SpineFixtures;
use MediaWiki\MainConfigNames;
use MediaWiki\Tests\Api\ApiTestCase;
use MediaWiki\User\User;

/**
 * @group Database
 * @group medium
 * @covers \MediaWiki\Extension\SpineViewer\Api\ApiSpineUpload
 * @covers \MediaWiki\Extension\SpineViewer\SpineUploader
 */
class ApiSpineUploadTest extends ApiTestCase {
	use SpineFixtures;

	private static int $count = 0;

	private string $name;

	protected function setUp(): void {
		parent::setUp();
		$this->name = 'Api' . ++self::$count;
		$this->setMap( [ 'Crk_' => [ 'game' => 'Cookie Run: Kingdom', 'spine' => '3.8', 'dropSuffix' => ' Cookie' ] ] );
		$this->addRuntimePage( '3.8' );
	}

	private function user(): User {
		return $this->getTestUser( [ 'dataminer' ] )->getUser();
	}

	/** @return string Stash key of a file with the given extension */
	private function stash( User $user, string $ext, string $bytes ): string {
		$path = wfTempDir() . '/spine-test-' . bin2hex( random_bytes( 5 ) ) . ".$ext";
		file_put_contents( $path, $bytes );
		$stash = $this->getServiceContainer()->getRepoGroup()->getLocalRepo()->getUploadStash( $user );
		return $stash->stashFile( $path, 'file' )->getFileKey();
	}

	private function call( string $step, array $keys, array $more = [], ?User $user = null ): array {
		return $this->doApiRequestWithToken( $more + [
			'action' => 'spineupload', 'step' => $step, 'filekeys' => implode( '|', $keys ),
			'game' => 'Crk', 'character' => "{$this->name} Cookie", 'set' => 'default',
		], null, $user ?? $this->user() )[0]['spineupload'];
	}

	/** @return string[] The stash keys of skeleton, atlas and a texture */
	private function set( User $user, ?string $skeleton = null ): array {
		return [
			$this->stash( $user, 'skel', $skeleton ?? self::skeleton38() ),
			$this->stash( $user, 'atlas', self::atlas( [ 'tex.png' => [ 8, 8 ] ] ) ),
			$this->stash( $user, 'png', self::png( 8, 8 ) ),
		];
	}

	public function testRightIsRequired() {
		$plain = $this->getTestUser()->getUser();
		$this->expectException( ApiUsageException::class );
		$this->call( 'check', $this->set( $plain ), [], $plain );
	}

	public function testTokenIsRequired() {
		$user = $this->user();
		$this->expectException( ApiUsageException::class );
		$this->doApiRequest( [
			'action' => 'spineupload', 'step' => 'check', 'filekeys' => implode( '|', $this->set( $user ) ),
			'game' => 'Crk', 'character' => 'X',
		], null, false, $user );
	}

	public function testCheckPlansNames() {
		$user = $this->user();
		$result = $this->call( 'check', $this->set( $user ), [ 'filenames' => 'x.skel|x.atlas|tex.png' ] );
		$this->assertSame( 'ok', $result['result'] );
		$this->assertSame( '3.8.99', $result['version'] );
		$this->assertSame( '3.8', $result['branch'] );
		$this->assertSame(
			[ "Crk {$this->name} default spine.skel", "Crk {$this->name} default spine.atlas", "Crk {$this->name} default spine.png" ],
			array_column( $result['files'], 'name' )
		);
		$this->assertSame( [ 'new', 'new', 'new' ], array_column( $result['files'], 'action' ) );
		$this->assertStringContainsString( 'UploadStash', $result['files'][0]['previewUrl'] );
	}

	public function testRefusals() {
		$user = $this->user();
		// No texture in the set and none on the wiki
		$result = $this->call( 'check', array_slice( $this->set( $user ), 0, 2 ) );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( 'tex.png', $result['reasons'][0] );
		// Version 4.2 against a map that says 3.8
		$result = $this->call( 'check', $this->set( $user, self::skeleton4() ) );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( '4.2.43', $result['reasons'][0] );
		// A PNG renamed to something else is not a skeleton
		$result = $this->call( 'check', [ $this->stash( $user, 'png', self::png( 3, 3 ) ) ] );
		$this->assertSame( 'refused', $result['result'] );
		// An unknown game
		$result = $this->call( 'check', $this->set( $user ), [ 'game' => 'Nope' ] );
		$this->assertSame( 'refused', $result['result'] );
	}

	public function testSaveWritesFilesTextAndSummaries() {
		$user = $this->user();
		$result = $this->call( 'save', $this->set( $user ), [ 'license' => '' ] );
		$this->assertSame( [ 'saved', 'saved', 'saved' ], array_column( $result['files'], 'result' ) );

		$title = $this->getServiceContainer()->getTitleFactory()
			->makeTitle( NS_FILE, "Crk {$this->name} default spine.skel" );
		$file = $this->getServiceContainer()->getRepoGroup()->findFile( $title, [ 'latest' => true ] );
		$this->assertSame( '3.8.99', $file->getMetadataArray()['spineVersion'] );
		$text = $this->getServiceContainer()->getWikiPageFactory()->newFromTitle( $title )->getContent()->getText();
		$this->assertSame(
			"{{Spine file|game=Cookie Run: Kingdom|character={$this->name} Cookie|source=datamine}}",
			$text
		);
		$this->assertSame( 'Upload from datamine', $file->getDescription( \File::RAW ) );
	}

	public function testSameFilesAreSkippedAndOverwriteNeedsTheRight() {
		$user = $this->user();
		$this->call( 'save', $this->set( $user ) );
		$again = $this->call( 'check', $this->set( $user ) );
		$this->assertSame( [ 'same', 'same', 'same' ], array_column( $again['files'], 'action' ) );
		$saved = $this->call( 'save', $this->set( $user ) );
		$this->assertSame( [ 'skipped', 'skipped', 'skipped' ], array_column( $saved['files'], 'result' ) );

		// A changed skeleton overwrites; without reupload that is refused naming the file
		$changed = self::skeleton38( '3.8.98' );
		$this->assertSame( [ 'overwrite' ], array_diff( array_column(
			$this->call( 'check', $this->set( $user, $changed ) )['files'], 'action' ), [ 'same' ] ) );
		$this->overrideConfigValue( MainConfigNames::GroupPermissions, [
			'*' => [ 'read' => true ], 'user' => [ 'edit' => true, 'upload' => true ],
			'dataminer' => [ 'spine-upload' => true ],
		] );
		$result = $this->call( 'check', $this->set( $user, $changed ) );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( "Crk {$this->name} default spine.skel", $result['reasons'][0] );
	}

	public function testZipIsUnpackedIntoTheSet() {
		$user = $this->user();
		$zip = self::zip( [
			'a.skel' => self::skeleton38(), 'a.atlas' => self::atlas( [ 'tex.png' => [ 8, 8 ] ] ),
			'tex.png' => self::png( 8, 8 ),
		] );
		$result = $this->call( 'check', [ $this->stash( $user, 'zip', $zip ) ] );
		$this->assertSame( 'ok', $result['result'], implode( '; ', $result['reasons'] ) );
		$this->assertCount( 3, $result['files'] );
		// The new keys, not the zip's, are what save takes
		$saved = $this->call( 'save', array_column( $result['files'], 'filekey' ) );
		$this->assertSame( [ 'saved', 'saved', 'saved' ], array_column( $saved['files'], 'result' ) );
	}
}
