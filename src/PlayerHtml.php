<?php

namespace MediaWiki\Extension\SpineViewer;

use MediaWiki\Html\Html;
use MediaWiki\Language\Language;
use MediaWiki\Message\Message;

/**
 * The placeholder a <spine> tag (or a skeleton's file page) writes for the client (contracts/tag-and-template.md).
 */
class PlayerHtml {

	public const MODULES = [ 'ext.spineViewer.player' ];
	/** Styles-only modules: OutputPage drops a module with dependencies from the styles queue */
	public const STYLES = [ 'codex-styles', 'ext.spineViewer.player.styles' ];

	/**
	 * @param array $sets Results of SetResolver::resolve()
	 * @param array $options animation, animations, skin, controls, width, height, background, warning (Message[], one per notice)
	 * @param Language $lang Language of the texts in the data
	 * @param string $inner HTML shown without JavaScript (fallback image or notice); replaced by an error box
	 *   when the first set has an error
	 * @return string
	 */
	public static function render( array $sets, array $options, Language $lang, string $inner ): string {
		$text = static fn ( ?Message $msg ): ?string => $msg ? $msg->inLanguage( $lang )->text() : null;
		$data = [
			'sets' => array_map( static fn ( array $set ) => [
				'name' => $set['name'],
				'skel' => $set['skel'],
				'atlas' => $set['atlas'],
				'textures' => (object)$set['textures'],
				'branch' => $set['branch'],
				'hide' => $set['hide'],
				'pma' => $set['pma'],
				'character' => $set['character'],
				'error' => $text( $set['error'] ),
			], $sets ),
			'animation' => $options['animation'] ?? null,
			'animations' => $options['animations'] ?? null,
			'skin' => $options['skin'] ?? null,
			'controls' => $options['controls'] ?? true,
			'width' => $options['width'],
			'height' => $options['height'],
			'background' => $options['background'] ?? null,
			'warning' => ( $options['warning'] ?? [] ) ? implode( ' ', array_map(
				static fn ( Message $m ): string => $m->inLanguage( $lang )->text(),
				$options['warning']
			) ) : null,
		];
		$label = $sets[0]['character'] . ( $data['animation'] ? ' – ' . $data['animation'] : '' );
		if ( $sets[0]['error'] ) {
			$inner = self::errorBox( $sets[0]['error']->inLanguage( $lang )->escaped() );
		}
		return Html::rawElement( 'div', [
			'class' => 'spine-player',
			'role' => 'region',
			'aria-label' => $label,
			'style' => "width:{$options['width']}px;max-width:100%;aspect-ratio:{$options['width']}/{$options['height']}",
			'data-spine' => json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ),
		], $inner );
	}

	/**
	 * @param string $html Escaped HTML
	 * @return string A Codex error box
	 */
	public static function errorBox( string $html ): string {
		return Html::rawElement( 'div', [ 'class' => 'cdx-message cdx-message--block cdx-message--error spine-error' ],
			Html::element( 'span', [ 'class' => 'cdx-message__icon' ] ) .
			Html::rawElement( 'div', [ 'class' => 'cdx-message__content' ], $html )
		);
	}
}
