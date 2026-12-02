<?php

namespace MediaWiki\Extension\SpineViewer\Hooks;

class MimeHooks {

	/**
	 * Teach core the Spine file types so the host only adds the extensions to $wgFileExtensions (research E6).
	 *
	 * @param \Wikimedia\Mime\MimeAnalyzer $mimeMagic
	 */
	public function onMimeMagicInit( $mimeMagic ) {
		$mimeMagic->addExtraTypes( "application/x-spine-skel skel\ntext/plain atlas" );
	}
}
