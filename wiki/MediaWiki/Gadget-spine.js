/* Spine gadget loader (wiki content licence). Same file on every wiki; loads the viewer from the home wiki only when a player is on the page. */
( function () {
	var HOME = 'cookierun.wiki',
		RAW = 'https://' + HOME + '/mw/index.php?action=raw&maxage=3600&smaxage=3600&title=MediaWiki:Gadget-spine-core.';

	if ( !document.querySelector( '.spine-player-placeholder' ) ) { return; }

	function text( key, en ) { return mw.messages.get( key ) || en; } // pack from spine-i18n.js, if any

	function load() {
		var loading;
		if ( location.hostname === HOME ) {
			loading = mw.loader.using( 'ext.gadget.spine-core' );
		} else {
			loading = mw.loader.using( [ 'mediawiki.util', 'codex-styles' ] ).then( function () {
				mw.loader.load( RAW + 'css&ctype=text/css', 'text/css' );
				return mw.loader.getScript( RAW + 'js&ctype=text/javascript' );
			} );
		}
		loading.then( null, function () {
			Array.prototype.forEach.call( document.querySelectorAll( '.spine-player-placeholder' ), function ( el ) {
				var btn = document.createElement( 'button' );
				btn.type = 'button';
				btn.className = 'cdx-button';
				btn.textContent = text( 'spine-retry', 'Retry' );
				btn.addEventListener( 'click', function () {
					el.textContent = '';
					load(); // loads the core again; the core then finds the placeholders as at first
				} );
				el.textContent = text( 'spine-unavailable', 'Spine viewer is unavailable right now.' ) + ' ';
				el.appendChild( btn );
			} );
		} );
	}

	load();
}() );
