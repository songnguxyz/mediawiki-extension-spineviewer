<?php

namespace MediaWiki\Extension\SpineViewer\Hooks;

use MediaWiki\Config\Config;
use MediaWiki\Extension\SpineViewer\PlayerHtml;
use MediaWiki\Extension\SpineViewer\PrefixMap;
use MediaWiki\Extension\SpineViewer\SetResolver;
use MediaWiki\Extension\SpineViewer\SpineNames;
use MediaWiki\Html\Html;
use MediaWiki\Parser\Parser;
use MediaWiki\Parser\PPFrame;
use MediaWiki\Title\TitleFactory;

/**
 * The <spine> tag (contracts/tag-and-template.md).
 */
class ParserHooks {

	public function __construct(
		private SetResolver $resolver,
		private PrefixMap $prefixMap,
		private TitleFactory $titleFactory,
		private Config $config
	) {
	}

	/**
	 * @param Parser $parser
	 */
	public function onParserFirstCallInit( $parser ) {
		$parser->setHook( 'spine', [ $this, 'render' ] );
	}

	/**
	 * @param string|null $input
	 * @param string[] $args
	 * @param Parser $parser
	 * @param PPFrame $frame
	 * @return string HTML
	 */
	public function render( ?string $input, array $args, Parser $parser, PPFrame $frame ): string {
		$output = $parser->getOutput();
		$output->addModuleStyles( PlayerHtml::STYLES );
		$lang = $parser->getTargetLanguage();

		$skeleton = trim( $args['skeleton'] ?? '' );
		$atlas = trim( $args['atlas'] ?? '' );
		if ( ( $skeleton === '' || $atlas === '' ) && trim( $args['name'] ?? '' ) !== '' ) {
			// name= (+ set=, game=) builds each missing name like the uploader does; the template relies on this.
			// A given skeleton= or atlas= overrides only its own name.
			$game = trim( $args['game'] ?? '' );
			if ( $game === '' ) {
				$parser->addTrackingCategory( 'spineviewer-broken-category' );
				return PlayerHtml::errorBox( wfMessage( 'spineviewer-error-missing-param', 'game' )
					->inLanguage( $lang )->escaped() );
			}
			$base = SpineNames::baseName(
				wfMessage( 'spineviewer-upload-basename' )->inContentLanguage()->plain(),
				$game, trim( $args['name'] ), trim( $args['set'] ?? '' ) ?: 'default'
			);
			$skeleton = $skeleton === '' ? "$base.skel" : $skeleton;
			$atlas = $atlas === '' ? "$base.atlas" : $atlas;
		}
		if ( $skeleton === '' || $atlas === '' ) {
			$parser->addTrackingCategory( 'spineviewer-broken-category' );
			$error = $skeleton === '' && $atlas === ''
				? wfMessage( 'spineviewer-error-nofile' )
				: wfMessage( 'spineviewer-error-missing-param', $skeleton === '' ? 'skeleton' : 'atlas' );
			return PlayerHtml::errorBox( $error->inLanguage( $lang )->escaped() );
		}

		$version = trim( $args['version'] ?? '' ) ?: null;
		$names = [ [ $skeleton, $atlas ] ];
		foreach ( explode( ',', $args['sets'] ?? '' ) as $extra ) {
			$extra = trim( $extra );
			if ( $extra === '' ) {
				continue;
			}
			if ( !preg_match( '/\.(skel|json)$/i', $extra ) ) {
				// A set name: built like the uploader names files, from game= and name= (the template passes them)
				$game = trim( $args['game'] ?? '' );
				$name = trim( $args['name'] ?? '' );
				if ( $game === '' || $name === '' ) {
					$parser->addTrackingCategory( 'spineviewer-broken-category' );
					return PlayerHtml::errorBox( wfMessage( 'spineviewer-error-missing-param', $game === '' ? 'game' : 'name' )
						->inLanguage( $lang )->escaped() );
				}
				$extra = SpineNames::baseName(
					wfMessage( 'spineviewer-upload-basename' )->inContentLanguage()->plain(), $game, $name, $extra
				) . '.skel';
			}
			$names[] = [ $extra, SetResolver::baseOf( $extra ) . '.atlas' ];
		}
		$sets = [];
		foreach ( $names as [ $skelName, $atlasName ] ) {
			$set = $this->resolver->resolve( $skelName, $atlasName, $version );
			foreach ( $set['files'] as [ $dbKey, $timestamp, $sha1 ] ) {
				$output->addImage( $dbKey, $timestamp, $sha1 );
			}
			$sets[] = $set;
		}

		$animations = array_values( array_filter( array_map( 'trim', explode( ',', $args['animations'] ?? '' ) ), 'strlen' ) );
		$options = [
			'animation' => trim( $args['animation'] ?? '' ) ?: null,
			'animations' => $animations ?: null,
			'skin' => trim( $args['skin'] ?? '' ) ?: null,
			'controls' => strtolower( trim( $args['controls'] ?? 'yes' ) ) !== 'no',
			'width' => self::size( $args['width'] ?? '' ),
			'height' => self::size( $args['height'] ?? '' ),
			'background' => self::color( $args['background'] ?? '' ),
		];
		if ( $parser->getOptions()->getIsPreview() ) {
			$options['warning'] = [];
			foreach ( $sets as $set ) {
				if ( $set['warning'] ) {
					$options['warning'][] = count( $sets ) > 1
						? wfMessage( 'spineviewer-warning-set', $set['name'], $set['warning'] ) : $set['warning'];
				}
			}
			if ( !$options['warning'] && $this->prefixMap->getProblem() ) {
				$options['warning'][] = wfMessage( 'spineviewer-warning-map-' . $this->prefixMap->getProblem() );
			}
		}

		foreach ( $sets as $set ) {
			if ( $set['error'] ) {
				$parser->addTrackingCategory( 'spineviewer-broken-category' );
				break;
			}
		}
		$hidden = $sets[0]['hide'];
		if ( $options['animation'] !== null && self::matchesAny( $hidden, $options['animation'] ) ) {
			$sets[0]['error'] ??= wfMessage( 'spineviewer-error-unknownclip', $options['animation'] );
			$parser->addTrackingCategory( 'spineviewer-broken-category' );
		}

		$output->addModules( PlayerHtml::MODULES );
		$output->setJsConfigVar( 'wgSpineViewerMaxPlaying', (int)$this->config->get( 'SpineViewerMaxPlaying' ) );
		return PlayerHtml::render( $sets, $options, $lang, $this->fallback( $args['fallback'] ?? '', $options, $parser, $frame ) );
	}

	private function fallback( string $name, array $options, Parser $parser, PPFrame $frame ): string {
		$title = $name === '' ? null : $this->titleFactory->makeTitleSafe( NS_FILE, trim( $name ) );
		if ( !$title ) {
			return Html::element( 'span', [ 'class' => 'spine-notice' ],
				wfMessage( 'spineviewer-notice-nojs' )->inLanguage( $parser->getTargetLanguage() )->text() );
		}
		return $parser->recursiveTagParse(
			'[[' . $title->getPrefixedText() . "|{$options['width']}x{$options['height']}px|link=]]",
			$frame
		);
	}

	private static function size( string $value ): int {
		return ctype_digit( trim( $value ) ) && trim( $value ) > 0 ? min( (int)$value, 4000 ) : 400;
	}

	/** A CSS colour: letters, digits and the punctuation of #hex, rgb() and hsl() only */
	private static function color( string $value ): ?string {
		$value = trim( $value );
		return preg_match( '/^[#a-zA-Z0-9(),.% -]{1,50}$/', $value ) ? $value : null;
	}

	/** @param string[] $patterns Hide patterns of the prefix map */
	private static function matchesAny( array $patterns, string $clip ): bool {
		foreach ( $patterns as $pattern ) {
			if ( preg_match( '~' . str_replace( '~', '\~', $pattern ) . '~u', $clip ) ) {
				return true;
			}
		}
		return false;
	}
}
