<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\ResourceLoader\Context;
use MediaWiki\ResourceLoader\WikiModule;

/**
 * A Spine runtime branch served from MediaWiki:Spine-runtime-<branch>.js (contracts/runtime-page.md).
 * The page, created only by the license holder, ends by filling the registry the registry module defines.
 */
class RuntimeModule extends WikiModule {

	/**
	 * @param Context|null $context
	 * @return string[]
	 */
	public function getDependencies( ?Context $context = null ) {
		return [ 'ext.spineViewer.registry' ];
	}
}
