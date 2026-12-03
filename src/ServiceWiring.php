<?php

use MediaWiki\Extension\SpineViewer\PrefixMap;
use MediaWiki\Extension\SpineViewer\SetResolver;
use MediaWiki\Extension\SpineViewer\SpineUploader;
use MediaWiki\Logger\LoggerFactory;
use MediaWiki\MediaWikiServices;

return [
	'SpineViewer.PrefixMap' => static function ( MediaWikiServices $services ): PrefixMap {
		return new PrefixMap(
			$services->getRevisionLookup(),
			$services->getTitleFactory(),
			LoggerFactory::getInstance( 'SpineViewer' ),
			$services->getMainConfig()->get( 'SpineViewerRuntimeBranches' )
		);
	},
	'SpineViewer.SetResolver' => static function ( MediaWikiServices $services ): SetResolver {
		return new SetResolver(
			$services->getRepoGroup(),
			$services->getTitleFactory(),
			$services->getRevisionLookup(),
			$services->get( 'SpineViewer.PrefixMap' )
		);
	},
	'SpineViewer.Uploader' => static function ( MediaWikiServices $services ): SpineUploader {
		return new SpineUploader(
			$services->getRepoGroup(),
			$services->getTitleFactory(),
			$services->getPermissionManager(),
			$services->get( 'SpineViewer.PrefixMap' ),
			LoggerFactory::getInstance( 'SpineViewer' )
		);
	},
];
