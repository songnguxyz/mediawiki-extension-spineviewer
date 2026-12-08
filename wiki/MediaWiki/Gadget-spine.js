/* Spine gadget loader (wiki content licence). Same file on every wiki; loads the viewer from the home wiki only when a player is on the page. */
( function () {
	const HOME = 'cookierun.wiki';
	const RAW = `https://${ HOME }/mw/index.php?action=raw&maxage=3600&smaxage=3600&title=MediaWiki:Gadget-spine-core.`;

	if ( !document.querySelector( '.spine-player-placeholder' ) ) { return; }

	const text = ( key, en ) => mw.messages.get( key ) || en; // pack from spine-i18n.js, if any

	// Raw URLs, as language wikis do. Also used for every retry: ResourceLoader keeps a failed module
	// in error state, so mw.loader.using() on the home wiki could never succeed a second time.
	const loadByUrl = () => mw.loader.using( [ 'mediawiki.util', 'codex-styles' ] ).then( () => {
		mw.loader.load( `${ RAW }css&ctype=text/css`, 'text/css' );
		return mw.loader.getScript( `${ RAW }js&ctype=text/javascript` );
	} );

	function showFailure() {
		document.querySelectorAll( '.spine-player-placeholder' ).forEach( ( el ) => {
			const box = document.createElement( 'div' );
			const btn = document.createElement( 'button' );
			box.className = 'spine-load-error';
			btn.type = 'button';
			btn.className = 'cdx-button';
			btn.textContent = text( 'spine-retry', 'Retry' );
			btn.addEventListener( 'click', () => {
				// Only our own elements go: the placeholder's fallback image / notice stays.
				document.querySelectorAll( '.spine-load-error' ).forEach( ( e ) => e.remove() );
				load( true ); // the core then finds the placeholders as at first
			} );
			box.append( `${ text( 'spine-unavailable', 'Spine viewer is unavailable right now.' ) } `, btn );
			el.appendChild( box );
		} );
	}

	function load( retry ) {
		const loading = location.hostname === HOME && !retry ? mw.loader.using( 'ext.gadget.spine-core' ) : loadByUrl();
		loading.then( null, showFailure );
	}

	load( false );
}() );
