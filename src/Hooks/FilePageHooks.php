<?php

namespace MediaWiki\Extension\SpineViewer\Hooks;

use MediaWiki\Extension\SpineViewer\PlayerHtml;
use MediaWiki\Extension\SpineViewer\SetResolver;
use MediaWiki\Extension\SpineViewer\SpineHandler;
use MediaWiki\Html\Html;

/**
 * A player on the file page of a skeleton (FR-008); nothing on atlas or texture pages.
 */
class FilePageHooks {

	public function __construct( private SetResolver $resolver ) {
	}

	/**
	 * @param \MediaWiki\Page\ImagePage $imagePage
	 * @param \MediaWiki\Output\OutputPage $output
	 */
	public function onImageOpenShowImageInlineBefore( $imagePage, $output ) {
		$file = $imagePage->getDisplayedFile();
		if ( !$file || !$file->exists() || !self::isSkeleton( $file ) ) {
			return;
		}
		$name = $file->getTitle()->getText();
		$set = $this->resolver->resolve( $name, SetResolver::baseOf( $name ) . '.atlas' );
		$output->addModuleStyles( PlayerHtml::STYLES );
		$output->addModules( PlayerHtml::MODULES );
		$notice = Html::element( 'span', [ 'class' => 'spine-notice' ], $output->msg( 'spineviewer-notice-nojs' )->text() );
		$output->addHTML( PlayerHtml::render(
			[ $set ],
			[ 'width' => 400, 'height' => 400 ],
			$output->getLanguage(),
			$notice
		) );
	}

	/** @param mixed $file */
	private static function isSkeleton( $file ): bool {
		$mime = $file->getMimeType();
		return $mime === 'application/x-spine-skel'
			|| ( $mime === 'application/json' && SpineHandler::versionOfFile( $file ) !== null );
	}
}
