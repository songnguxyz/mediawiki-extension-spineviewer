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
		// An atlas page that is not a PNG names the page
		$result = $this->call( 'check', [
			$this->stash( $user, 'skel', self::skeleton38() ),
			$this->stash( $user, 'atlas', self::atlas( [ 'tex.webp' => [ 8, 8 ] ] ) ),
			$this->stash( $user, 'png', self::png( 8, 8 ) ),
		] );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( 'tex.webp', $result['reasons'][0] );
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

	/** A map that accepts any Spine version; the prefix map service keeps its first read */
	private function mapWithoutBranch(): void {
		$this->setMap( [ 'Crk_' => [ 'game' => 'Cookie Run: Kingdom', 'spine' => null ] ] );
		$this->resetServices();
	}

	private function base(): string {
		return "Crk {$this->name} default spine";
	}

	private function json( string $version = '3.8.99' ): string {
		return json_encode( [ 'skeleton' => [ 'spine' => $version ], 'bones' => [] ] );
	}

	public function testRuntimeWarningIsNotARefusal() {
		$this->mapWithoutBranch();
		$user = $this->user();
		$result = $this->call( 'check', $this->set( $user ) );
		$this->assertSame( [], $result['warnings'] );

		 fwrite( STDERR, 'RES ' . json_encode( $result ) . "\n" );
		$this->assertSame( 'ok', $result['result'], json_encode( $result['reasons'] ) );
		$this->assertCount( 1, $result['warnings'] );
		$this->assertCount( 1, $result['warnings'] );
		$this->assertStringContainsString( 'Spine-runtime-4.2.js', $result['warnings'][0] );
	}

	public function testOtherSkeletonFormatIsRefused() {
		$user = $this->user();
		$this->call( 'save', $this->set( $user ) );
		$result = $this->call( 'check', [
			$this->stash( $user, 'json', $this->json() ),
			$this->stash( $user, 'atlas', self::atlas( [ 'tex.png' => [ 8, 8 ] ] ) ),
			$this->stash( $user, 'png', self::png( 8, 8 ) ),
		] );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( $this->base() . '.skel', $result['reasons'][0] );
		$this->assertStringContainsString( 'administrator', $result['reasons'][0] );
	}

	public function testNewBranchDoesNotReuseTextures() {
		$this->mapWithoutBranch();
		$user = $this->user();
		$this->call( 'save', $this->set( $user ) );
		$noPng = static fn ( array $set ) => array_slice( $set, 0, 2 );

		// Same branch: the texture on the wiki is reused
		$result = $this->call( 'check', $noPng( $this->set( $user, self::skeleton38( '3.8.98' ) ) ) );
		$this->assertSame( 'ok', $result['result'] );
		// Other branch: the page is named and must be picked again
		$result = $this->call( 'check', $noPng( $this->set( $user, self::skeleton4() ) ) );
		$this->assertSame( 'refused', $result['result'] );
		$this->assertStringContainsString( 'tex.png', $result['reasons'][0] );
		$this->assertSame( [], $result['existing'] );
		// ... and is fine with a new PNG
		$result = $this->call( 'check', $this->set( $user, self::skeleton4() ) );
		$this->assertSame( 'ok', $result['result'] );
	}

	public function testUnusedOldTexturesAreListedNotDeleted() {
		$user = $this->user();
		$two = [
			$this->stash( $user, 'skel', self::skeleton38() ),
			$this->stash( $user, 'atlas', self::atlas( [ 'a.png' => [ 8, 8 ], 'b.png' => [ 4, 4 ] ] ) ),
			$this->stash( $user, 'png', self::png( 8, 8 ) ),
			$this->stash( $user, 'png', self::png( 4, 4 ) ),
		];
		$this->call( 'save', $two );
		$result = $this->call( 'save', $this->set( $user, self::skeleton38( '3.8.98' ) ) );
		$this->assertSame( [ $this->base() . ' 2.png' ], $result['unused'] );
		$title = $this->getServiceContainer()->getTitleFactory()->makeTitle( NS_FILE, $this->base() . ' 2.png' );
		$this->assertNotNull( $this->getServiceContainer()->getRepoGroup()->findFile( $title ) );
		$this->assertSame( [ $this->base() . ' 2.png' ], $this->call( 'check', $this->set( $user ) )['unused'] );
	}

	public function testDiscardRemovesOwnKeysOnly() {
		$user = $this->user();
		$other = $this->getMutableTestUser( [ 'dataminer' ] )->getUser();
		$mine = $this->stash( $user, 'png', self::png() );
		$theirs = $this->stash( $other, 'png', self::png() );
		$stash = static fn ( User $u ) => $u->isAnon() ? null :
			\MediaWiki\MediaWikiServices::getInstance()->getRepoGroup()->getLocalRepo()->getUploadStash( $u );

		$result = $this->doApiRequestWithToken( [
			'action' => 'spineupload', 'step' => 'discard', 'filekeys' => "$mine|$theirs|nope.nope.1.png",
		], null, $user )[0]['spineupload'];
		$this->assertSame( [ $mine ], $result['discarded'] );
		$this->assertNotNull( $stash( $other )->getFile( $theirs ) );
		$this->expectException( \Exception::class );
		$stash( $user )->getFile( $mine );
	}

	public function testDiscardNeedsPostTokenAndRight() {
		$plain = $this->getTestUser()->getUser();
		$this->expectException( ApiUsageException::class );
		$this->doApiRequestWithToken( [
			'action' => 'spineupload', 'step' => 'discard', 'filekeys' => 'x',
		], null, $plain );
	}

	public function testDiscardWithoutTokenIsRefused() {
		$this->expectException( ApiUsageException::class );
		$this->doApiRequest( [ 'action' => 'spineupload', 'step' => 'discard', 'filekeys' => 'x' ], null, false, $this->user() );
	}

	public function testSaveReportsFilekeysAndGameIsRequiredForCheck() {
		$user = $this->user();
		$keys = $this->set( $user );
		$this->call( 'save', $keys );
		$saved = $this->call( 'save', $this->set( $user ) );
		$this->assertCount( 3, array_filter( array_column( $saved['files'], 'filekey' ) ) );
		$this->expectException( ApiUsageException::class );
		$this->doApiRequestWithToken( [ 'action' => 'spineupload', 'step' => 'check', 'filekeys' => $keys[0] ], null, $user );
	}
}
