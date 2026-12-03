<?php

namespace MediaWiki\Extension\SpineViewer\Hooks;

use MediaWiki\Content\TextContent;
use MediaWiki\EditPage\EditPage;
use MediaWiki\Extension\SpineViewer\PrefixMap;

/**
 * Refuses to save an invalid MediaWiki:Spine-libraries.json (FR-015).
 */
class MapEditHooks {

	public function __construct( private PrefixMap $prefixMap ) {
	}

	/**
	 * @param \MediaWiki\Context\IContextSource $context
	 * @param \MediaWiki\Content\Content $content
	 * @param \MediaWiki\Status\Status $status
	 * @param string $summary
	 * @param \MediaWiki\User\User $user
	 * @param bool $minoredit
	 * @return bool
	 */
	public function onEditFilterMergedContent( $context, $content, $status, $summary, $user, $minoredit ) {
		$title = $context->getTitle();
		if ( !$title || $title->getNamespace() !== NS_MEDIAWIKI || $title->getText() !== PrefixMap::PAGE
			|| !( $content instanceof TextContent )
		) {
			return true;
		}
		$data = json_decode( $content->getText(), true );
		if ( !is_array( $data ) ) {
			$status->fatal( 'spineviewer-map-invalid-json' );
		} else {
			$status->merge( $this->prefixMap->validate( $data ) );
		}
		if ( $status->isGood() ) {
			return true;
		}
		$status->value = EditPage::AS_HOOK_ERROR_EXPECTED;
		return false;
	}
}
