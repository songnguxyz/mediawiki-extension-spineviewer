<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\ResourceLoader\Context;
use MediaWiki\ResourceLoader\WikiModule;

/**
 * A Spine runtime branch served from MediaWiki:Spine-runtime-<branch>.js (contracts/runtime-page.md).
 * The page, created only by the license holder, ends by filling the registry the registry module defines.
 *
 * Core validates wiki JS against ES2017 (1.45) or ES2019 (1.47); the 4.x builds use class fields (ES2022),
 * so validation is skipped here. Each runtime module has its own load group (extension.json), so a broken
 * page can only break itself, not modules batched with it. Only interface admins can edit these pages.
 */
class RuntimeModule extends WikiModule {

	/**
	 * @param Context|null $context
	 * @return string[]
	 */
	public function getDependencies( ?Context $context = null ) {
		return [ 'ext.spineViewer.registry' ];
	}

	/**
	 * @param string $fileName
	 * @param string $contents
	 * @return string
	 */
	protected function validateScriptFile( $fileName, $contents ) {
		return $contents;
	}
}
