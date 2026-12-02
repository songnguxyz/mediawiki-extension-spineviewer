<?php

namespace MediaWiki\Extension\SpineViewer\Special;

use MediaWiki\Extension\SpineViewer\PlayerHtml;
use MediaWiki\Extension\SpineViewer\PrefixMap;
use MediaWiki\Html\Html;
use MediaWiki\HTMLForm\HTMLForm;
use MediaWiki\SpecialPage\SpecialPage;

/**
 * Special:UploadSpine: the form; ext.spineViewer.upload does the work through action=spineupload.
 */
class SpecialUploadSpine extends SpecialPage {

	public function __construct( private PrefixMap $prefixMap ) {
		parent::__construct( 'UploadSpine' );
	}

	/** @inheritDoc */
	public function getRestriction(): string {
		// The constructor's $restriction parameter was removed in 1.47
		return 'spine-upload';
	}

	/** @inheritDoc */
	public function execute( $par ) {
		$this->setHeaders();
		$this->checkPermissions();
		$this->checkReadOnly();
		$out = $this->getOutput();
		$map = $this->prefixMap->getMap() ?? [];
		if ( !$map ) {
			$out->addHTML( Html::errorBox( $this->msg( 'spineviewer-uploadspine-nogames' )->escaped() ) );
			return;
		}
		$games = $suffixes = [];
		foreach ( $map as $prefix => $entry ) {
			$game = rtrim( (string)$prefix, '_' );
			$games[$entry['game']] = $game;
			$suffixes[$game] = $entry['dropSuffix'] ?? '';
		}
		$licenses = class_exists( 'MediaWiki\\Specials\\FormFields\\Licenses' )
			? 'MediaWiki\\Specials\\FormFields\\Licenses' : 'Licenses';
		$form = HTMLForm::factory( 'codex', [
			'Game' => [
				'type' => 'select', 'options' => $games, 'label-message' => 'spineviewer-uploadspine-game',
			],
			'Character' => [
				'type' => 'text', 'required' => true, 'label-message' => 'spineviewer-uploadspine-character',
			],
			'Name' => [ 'type' => 'text', 'label-message' => 'spineviewer-uploadspine-name' ],
			'Set' => [
				'type' => 'text', 'default' => 'default', 'label-message' => 'spineviewer-uploadspine-set',
			],
			'License' => [
				'type' => 'select', 'class' => $licenses, 'label-message' => 'spineviewer-uploadspine-license',
			],
		], $this->getContext() );
		// The Check and Save buttons are added by upload.js
		$form->suppressDefaultSubmit()
			->setSubmitCallback( static fn () => false )
			->prepareForm();

		$out->addWikiMsg( 'spineviewer-uploadspine-intro' );
		$out->addJsConfigVars( 'wgSpineViewerDropSuffix', $suffixes );
		$out->addModuleStyles( PlayerHtml::STYLES );
		$out->addModules( 'ext.spineViewer.upload' );
		$out->addHTML( Html::openElement( 'div', [
			'id' => 'spineviewer-upload', 'class' => 'spineviewer-upload',
		] ) );
		$form->displayForm( false );
		$out->addHTML( Html::closeElement( 'div' ) );
	}

	/** @inheritDoc */
	public function doesWrites() {
		return true;
	}

	/** @inheritDoc */
	protected function getGroupName() {
		return 'media';
	}
}
