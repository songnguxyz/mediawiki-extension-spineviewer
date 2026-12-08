/* Spine gadget core (wiki content licence). Reaches a Spine runtime only through mw.spine.runtimes[branch]. */
// Wrapped so a second load (Retry over action=raw) does not redeclare top-level consts.
( () => {
const spineHelpers = {
	// Folder name rule (data-model.md): same as Module:Spine. optional: empty is fine (type).
	checkName( value, optional ) {
		if ( !value ) { return !!optional; }
		return /^[A-Za-z0-9_\- ][A-Za-z0-9_\-. ]*$/.test( value );
	},
	checkGame( code ) { return /^[A-Z][a-z]+$/.test( code || '' ); },
	// Store list text -> { default, games: { code: base }, hosts } or { error } (FR-011, FR-012).
	parseSources( text ) {
		let data;
		const games = {};
		const hosts = [];
		try { data = JSON.parse( text ); } catch ( e ) { return { error: 'invalid JSON' }; }
		if ( !data || typeof data !== 'object' || Array.isArray( data ) ) { return { error: 'not an object' }; }
		for ( const code of Object.keys( data.games && typeof data.games === 'object' ? data.games : {} ) ) {
			const base = data.games[ code ] && data.games[ code ].base;
			let u;
			if ( !spineHelpers.checkGame( code ) || typeof base !== 'string' || !/\/$/.test( base ) ) { continue; }
			try { u = new URL( base ); } catch ( e ) { continue; }
			if ( u.protocol !== 'https:' || u.port || u.username || u.password ) { continue; }
			games[ code ] = base;
			if ( !hosts.includes( u.hostname ) ) { hosts.push( u.hostname ); }
		}
		return { default: games[ data.default ] ? data.default : '', games, hosts };
	},
	// HTTPS, port 443 only, exact case-insensitive host on the list, no credentials in the URL.
	hostAllowed( url, hosts ) {
		let u;
		try { u = new URL( url ); } catch ( e ) { return false; }
		return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
			hosts.some( ( h ) => h.toLowerCase() === u.hostname );
	},
	// Name form -> { skel, json, atlas } or { error }. base ends in '/'.
	setUrls( base, a ) {
		const set = a.set || 'default';
		const bad = [ [ a.name ], [ set ], [ a.type, true ] ].find( ( [ value, optional ] ) => !spineHelpers.checkName( value, optional ) );
		const enc = encodeURIComponent;
		if ( bad ) { return { error: `Bad Spine name: ${ bad[ 0 ] || '(empty)' }` }; }
		const folder = `${ base }${ a.type ? `${ enc( a.type ) }/` : '' }${ enc( a.name ) }/${ enc( set ) }/`;
		return { skel: `${ folder }${ enc( set ) }.skel`, json: `${ folder }${ enc( set ) }.json`, atlas: `${ folder }${ enc( set ) }.atlas` };
	},
	// Texture next to the atlas (FR-008); null when the page name breaks the rule.
	textureUrl( atlasUrl, page ) {
		return spineHelpers.checkName( page ) ? atlasUrl.slice( 0, atlasUrl.lastIndexOf( '/' ) + 1 ) + encodeURIComponent( page ) : null;
	},
	// A `pma: true` header line means premultiplied alpha; anything else is straight alpha (research E5a).
	atlasPma( text ) { return /^pma:\s*true\s*$/m.test( text || '' ); },
	// Spine version string from a skeleton file, or null (research E3).
	skeletonVersion( bytes, isJson ) {
		const str = ( start ) => { // varint length n (0 = null), then n-1 UTF-8 bytes
			let pos = start, n = 0, shift = 0, b;
			do {
				if ( pos >= bytes.length ) { return null; }
				b = bytes[ pos++ ];
				n |= ( b & 0x7f ) << shift;
				shift += 7;
			} while ( b & 0x80 && shift < 35 );
			if ( n < 1 || pos + n - 1 > bytes.length ) { return null; }
			return { s: new TextDecoder().decode( bytes.subarray( pos, pos + n - 1 ) ), pos: pos + n - 1 };
		};
		const ok = ( r ) => r && /^\d+\.\d+/.test( r.s ) ? r.s : null;
		if ( isJson ) {
			try { return JSON.parse( new TextDecoder().decode( bytes ) ).skeleton.spine || null; } catch ( e ) { return null; }
		}
		const hash = str( 0 ); // 3.8: hash string, then version string
		return ( hash && ok( str( hash.pos ) ) ) || ok( str( 8 ) ); // 4.x: two int32, then version
	},
	branchFor( version ) {
		const m = /^(3\.8|4\.1|4\.2)(\.|$)/.exec( version || '' );
		return m ? m[ 1 ] : null;
	},
	// Accessible name base: "<name> – <set>", or the skeleton file name for the URL form (research E10).
	labelFor( d ) {
		if ( d.skeleton ) {
			let file = d.skeleton.split( /[?#]/ )[ 0 ].split( '/' ).pop();
			try { file = decodeURIComponent( file ); } catch ( e ) { /* keep raw */ }
			return file.replace( /\.[^.]+$/, '' );
		}
		return `${ d.name } – ${ d.set || 'default' }`;
	},
	// Atlas pages: the first non-blank line and every non-blank line after a blank line.
	atlasPages( text ) {
		const pages = [];
		let first = true;
		for ( const line of text.split( /\r?\n/ ) ) {
			if ( !line.trim() ) { first = true; } else if ( first ) { pages.push( line.trim() ); first = false; }
		}
		return pages;
	},
	// Local files (FR-020/021): skeleton and atlas by extension; textures are the atlas page names, matched exactly.
	// atlasText may be left out to find the atlas first.
	localCheck( names, atlasText ) {
		const skeleton = names.find( ( n ) => /\.(skel|json)$/i.test( n ) );
		const atlas = names.find( ( n ) => /\.atlas$/i.test( n ) );
		const pages = atlasText ? spineHelpers.atlasPages( atlasText ) : [];
		const missing = [];
		if ( !skeleton ) { missing.push( 'skeleton (.skel or .json)' ); }
		if ( !atlas ) { missing.push( 'atlas (.atlas)' ); }
		for ( const p of pages ) { if ( !names.includes( p ) ) { missing.push( `texture ${ p }` ); } }
		return { skeleton, atlas, pages, missing };
	},
	// "$1", "$2" -> args; a placeholder with no argument stays as written (research E13).
	fillMsg( text, args ) {
		return text.replace( /\$(\d)/g, ( m, n ) => args && args[ n - 1 ] !== undefined ? String( args[ n - 1 ] ) : m );
	},
	parseList( str ) {
		return ( str || '' ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
	}
};

if ( typeof module !== 'undefined' && module.exports ) {
	module.exports = spineHelpers;
}

if ( typeof mw !== 'undefined' ) {
	( function () {
		const HOME = 'cookierun.wiki';
		const home = location.hostname === HOME;
		const API = `https://${ HOME }/mw/api.php`;
		const RAW = `https://${ HOME }/mw/index.php?action=raw&ctype=text/javascript&maxage=3600&smaxage=3600&title=`;
		const TIMEOUT = 20000;
		// English text of every key (contracts/messages.md); a wiki's message pack may translate any of them.
		const EN = {
			'spine-load': 'Load SpineViewer', 'spine-retry': 'Retry', 'spine-loading': 'Loading…',
			'spine-sources-broken': 'The Spine viewer\'s store list is broken.',
			'spine-unavailable': 'Spine viewer is unavailable right now.',
			'spine-bad-name': 'Bad Spine name: $1', 'spine-unknown-game': 'Unknown game: $1',
			'spine-no-default': 'No default game is set.', 'spine-host': 'Host not allowed: $1',
			'spine-not-found': 'File not found: $1', 'spine-store-error': 'Store error $1: $2',
			'spine-cors': 'Can\'t reach the store, or it blocks this wiki: $1',
			'spine-redirect': 'The store redirected the request for $1', 'spine-timeout': 'Timed out loading $1',
			'spine-bad-texture': 'Bad texture name in atlas: $1', 'spine-version': 'Spine version $1 is not supported',
			'spine-not-spine': 'This file is not a Spine skeleton', 'spine-play': 'Play', 'spine-pause': 'Pause',
			'spine-animation': 'Animation', 'spine-skin': 'Skin', 'spine-speed': 'Speed', 'spine-close': 'Close',
			'spine-open-local': 'Open files from computer', 'spine-license': 'Spine Runtimes License',
			'spine-local-missing': 'Can\'t open these files. Missing: $1'
		};
		// Per-branch player differences (research E5); one row per supported branch (constitution III).
		const ADAPTERS = {
			'3.8': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop( p ) { p.stopRendering(); } },
			'4.1': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop( p ) { p.dispose(); } },
			'4.2': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop( p ) { p.dispose(); } }
		};
		const reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		const states = new Map(); // placeholder -> { player, branch, inView, userPaused, sysPaused, playBtn }
		const blobs = new Map(); // placeholder -> object URLs of its local files
		const files = new Map(); // URL -> promise of Blob
		const runtimes = {}; // branch -> promise of { spine, notice, release }
		const seen = new Map(); // placeholder -> last isIntersecting
		let sources, dialog, observer;

		function msg( key, args ) {
			const t = mw.messages.get( key );
			return spineHelpers.fillMsg( t === null || t === undefined ? EN[ key ] : t, args );
		}

		// Error with a translated message. retry: function that forgets what failed (FR-014c), or omitted for permanent errors.
		function err( key, args, retry ) {
			const e = new Error( msg( key, args ) );
			e.retry = retry;
			return e;
		}

		const fail = ( key, args ) => Promise.reject( err( key, args ) );

		function hostOf( url ) {
			try { return new URL( url ).hostname; } catch ( e ) { return url; }
		}

		function fileName( url ) {
			const f = url.split( /[?#]/ )[ 0 ].split( '/' ).pop();
			try { return decodeURIComponent( f ); } catch ( e ) { return f; }
		}

		// One request per URL, only after the allowlist check (FR-009). Resolves to a Blob.
		// 'manual' redirects: nothing is followed, and an opaque redirect response tells us it happened.
		function fetchFile( url, hosts ) {
			if ( files.has( url ) ) { return files.get( url ); }
			const name = fileName( url );
			const host = hostOf( url );
			const again = () => { files.delete( url ); };
			let p;
			if ( !spineHelpers.hostAllowed( url, hosts ) ) {
				p = fail( 'spine-host', [ host ] );
			} else {
				const ctl = new AbortController();
				const timer = setTimeout( () => ctl.abort(), TIMEOUT );
				p = fetch( url, { redirect: 'manual', credentials: 'omit', signal: ctl.signal } ).then( ( r ) => {
					if ( r.type === 'opaqueredirect' ) { throw err( 'spine-redirect', [ name ] ); }
					if ( r.status === 404 ) {
						const e = err( 'spine-not-found', [ name ] );
						e.status = 404;
						throw e;
					}
					if ( !r.ok ) { throw err( 'spine-store-error', [ r.status, name ], r.status >= 500 ? again : undefined ); }
					return r.blob();
				} ).catch( ( e ) => {
					if ( e.name === 'AbortError' ) { throw err( 'spine-timeout', [ name ], again ); }
					if ( e instanceof TypeError ) { throw err( 'spine-cors', [ host ], again ); }
					throw e;
				} ).then( ( b ) => { clearTimeout( timer ); return b; }, ( e ) => { clearTimeout( timer ); throw e; } );
			}
			files.set( url, p );
			return p;
		}

		// Store list from the home wiki, once per page view (contracts/sources.md).
		function loadSources() {
			const again = () => { sources = null; };
			const ctl = new AbortController();
			const timer = setTimeout( () => ctl.abort(), TIMEOUT );
			const done = ( x ) => { clearTimeout( timer ); return x; };
			sources = sources || fetch( `${ API }?action=query&prop=revisions&rvprop=content&rvslots=main&titles=MediaWiki:Gadget-spine-sources.json&format=json&formatversion=2&origin=*&maxage=300&smaxage=300`,
				{ credentials: 'omit', signal: ctl.signal } ).then( ( r ) => {
				if ( !r.ok ) { throw err( 'spine-unavailable', [], again ); }
				return r.json();
			} ).then( done, ( e ) => { done(); throw e; } ).then( ( j ) => {
				const p = j.query && j.query.pages && j.query.pages[ 0 ];
				const rev = p && p.revisions && p.revisions[ 0 ];
				return spineHelpers.parseSources( rev ? rev.slots.main.content : '' );
			}, ( e ) => { throw e.retry ? e : err( 'spine-unavailable', [], again ); } );
			return sources;
		}

		// Runtime pages are on the home wiki only, loaded by URL on every wiki (research E4). One load per branch.
		function loadRuntime( branch ) {
			mw.spine = mw.spine || {};
			mw.spine.runtimes = mw.spine.runtimes || {};
			const again = () => { delete runtimes[ branch ]; };
			runtimes[ branch ] = runtimes[ branch ] || Promise.race( [ mw.loader.getScript( `${ RAW }MediaWiki:Spine-runtime-${ branch }.js` ),
				new Promise( ( ok, no ) => { setTimeout( no, TIMEOUT ); } ) ] ).then( () => {
				const entry = mw.spine.runtimes[ branch ];
				if ( !entry || !entry.spine ) { throw err( 'spine-unavailable', [], again ); }
				if ( entry.notice ) { console.info( entry.notice ); }
				return entry;
			}, () => { throw err( 'spine-unavailable', [], again ); } );
			return runtimes[ branch ];
		}

		// FR-023/FR-018: licence link on the control bar of the player's branch; one shared <dialog>, made on first click.
		function licenseLink( bar, entry ) {
			const a = document.createElement( 'a' );
			const page = `MediaWiki:Spine-runtimes-license-${ entry.release }`;
			const url = home ? mw.util.getUrl( page ) : `https://${ HOME }/wiki/${ page }`;
			a.className = 'spine-license-link';
			a.textContent = msg( 'spine-license' );
			if ( entry.notice ) {
				a.href = '#';
				a.addEventListener( 'click', ( e ) => {
					e.preventDefault();
					if ( !dialog ) {
						const id = 'spine-license-title';
						const head = document.createElement( 'header' );
						const h = document.createElement( 'h2' );
						const x = document.createElement( 'button' );
						const body = document.createElement( 'div' );
						dialog = document.createElement( 'dialog' );
						dialog.className = 'cdx-dialog spine-license-dialog';
						dialog.setAttribute( 'aria-labelledby', id );
						head.className = 'cdx-dialog__header';
						h.className = 'cdx-dialog__header__title';
						h.id = id;
						h.textContent = msg( 'spine-license' );
						x.type = 'button';
						x.className = 'cdx-button cdx-button--weight-quiet cdx-button--icon-only';
						x.setAttribute( 'aria-label', msg( 'spine-close' ) );
						x.textContent = '×';
						x.addEventListener( 'click', () => dialog.close() );
						body.className = 'cdx-dialog__body';
						head.appendChild( h );
						head.appendChild( x );
						dialog.appendChild( head );
						dialog.appendChild( body );
						dialog.addEventListener( 'close', () => { if ( dialog.opener ) { dialog.opener.focus(); } } );
						document.body.appendChild( dialog );
					}
					const pre = document.createElement( 'pre' );
					const full = document.createElement( 'a' );
					pre.textContent = entry.notice; // the notice of the branch this link belongs to
					full.href = url;
					full.textContent = page;
					dialog.querySelector( '.cdx-dialog__body' ).replaceChildren( pre, full );
					dialog.opener = a;
					dialog.showModal();
				} );
			} else {
				a.href = url;
			}
			bar.appendChild( a );
		}

		function errorBox( message ) {
			const box = document.createElement( 'div' );
			const icon = document.createElement( 'span' );
			const content = document.createElement( 'div' );
			box.className = 'cdx-message cdx-message--block cdx-message--error spine-player-error';
			box.setAttribute( 'role', 'alert' );
			icon.className = 'cdx-message__icon';
			content.className = 'cdx-message__content';
			content.textContent = message;
			box.appendChild( icon );
			box.appendChild( content );
			return box;
		}

		// "Open files from computer": hidden file input + button (FR-020). Returns both, to append to a bar.
		function openButton( el ) {
			const frag = document.createDocumentFragment();
			const input = document.createElement( 'input' );
			const btn = document.createElement( 'button' );
			input.type = 'file';
			input.multiple = true;
			input.accept = '.skel,.json,.atlas,.png,.webp,.jpg';
			input.hidden = true;
			input.addEventListener( 'change', () => {
				if ( input.files.length ) { openLocal( el, Array.from( input.files ) ); }
				input.value = '';
			} );
			btn.type = 'button';
			btn.className = 'cdx-button';
			btn.textContent = msg( 'spine-open-local' );
			btn.addEventListener( 'click', () => input.click() );
			frag.appendChild( btn );
			frag.appendChild( input );
			return frag;
		}

		function openBar( el ) {
			const bar = document.createElement( 'div' );
			bar.className = 'spine-controls';
			bar.appendChild( openButton( el ) );
			return bar;
		}

		// A failed load leaves the open button so the tester can try other files; a temporary failure adds "Retry" (FR-014c).
		function showError( el, e ) {
			const bar = openBar( el );
			el.textContent = '';
			el.appendChild( errorBox( e.message || String( e ) ) );
			if ( e.retry ) {
				const btn = document.createElement( 'button' );
				btn.type = 'button';
				btn.className = 'cdx-button';
				btn.textContent = msg( 'spine-retry' );
				btn.addEventListener( 'click', () => {
					e.retry();
					states.delete( el );
					start( el, true );
				} );
				bar.insertBefore( btn, bar.firstChild );
			}
			el.appendChild( bar );
		}

		function newStage( el ) {
			const stage = document.createElement( 'div' );
			stage.className = 'spine-stage';
			el.textContent = '';
			el.appendChild( stage );
			el.classList.add( 'spine-started' );
			return stage;
		}

		function setPlaying( s, playing ) {
			s.playing = playing;
			if ( playing ) { s.player.play(); } else { s.player.pause(); }
			s.playBtn.textContent = msg( playing ? 'spine-pause' : 'spine-play' );
		}

		function systemPause( s ) {
			if ( !s.userPaused && !s.sysPaused ) { s.sysPaused = true; setPlaying( s, false ); }
		}

		function systemResume( s ) {
			if ( s.sysPaused ) { s.sysPaused = false; setPlaying( s, true ); }
		}

		function select( label, options, value, onchange ) {
			const sel = document.createElement( 'select' );
			sel.className = 'cdx-select';
			sel.setAttribute( 'aria-label', label );
			for ( const [ val, text ] of options ) {
				const opt = document.createElement( 'option' );
				opt.value = val;
				opt.textContent = text;
				sel.appendChild( opt );
			}
			sel.value = value;
			sel.addEventListener( 'change', () => onchange( sel.value ) );
			return sel;
		}

		// opts: { animation, animations, skin }, already checked against the skeleton (see play()).
		function buildControls( el, s, label, entry, forcePlay, opts ) {
			const player = s.player;
			const data = player.skeleton.data;
			const clips = opts.animations;
			const current = opts.animation;
			const bar = document.createElement( 'div' );
			const name = ( x ) => [ x.name, x.name ];

			bar.className = 'spine-controls';
			s.playBtn = document.createElement( 'button' );
			s.playBtn.type = 'button';
			s.playBtn.className = 'cdx-button';
			s.playBtn.addEventListener( 'click', () => {
				s.sysPaused = false;
				s.userPaused = s.playing; // pressed while playing = pause
				setPlaying( s, !s.userPaused );
			} );
			bar.appendChild( s.playBtn );
			bar.appendChild( select( msg( 'spine-animation' ), clips.length ? clips.map( ( c ) => [ c, c ] ) : data.animations.map( name ), current, ( v ) => {
				player.setAnimation( v, true );
				el.setAttribute( 'aria-label', `${ label } – ${ v }` );
			} ) );
			bar.appendChild( select( msg( 'spine-skin' ), data.skins.map( name ), opts.skin, ( v ) => {
				player.skeleton.setSkinByName( v );
				player.skeleton.setSlotsToSetupPose();
			} ) );
			bar.appendChild( select( msg( 'spine-speed' ), [ [ '0.25', '0.25×' ], [ '0.5', '0.5×' ], [ '1', '1×' ], [ '2', '2×' ] ], '1', ( v ) => {
				player.speed = parseFloat( v ); // private in TypeScript, plain property in the built player
			} ) );
			bar.appendChild( openButton( el ) );
			licenseLink( bar, entry );
			el.appendChild( bar );
			el.setAttribute( 'role', 'region' );
			el.setAttribute( 'aria-label', `${ label } – ${ current }` );
			// Reduced motion: start paused on frame 0, unless the reader pressed "Load SpineViewer".
			s.userPaused = reduced && !forcePlay;
			setPlaying( s, !s.userPaused );
			if ( s.userPaused ) { player.skeleton.setToSetupPose(); }
		}

		function hasWebGL() {
			try {
				const c = document.createElement( 'canvas' );
				return !!( c.getContext( 'webgl' ) || c.getContext( 'experimental-webgl' ) );
			} catch ( e ) { return false; }
		}

		const bytesOf = ( blob ) => blob.arrayBuffer().then( ( b ) => new Uint8Array( b ) );

		// Version -> adapter branch; unknown versions are an error, never another branch (constitution III).
		function branchOf( version ) {
			const branch = spineHelpers.branchFor( version );
			if ( !version ) { return fail( 'spine-not-spine' ); }
			return branch && ADAPTERS[ branch ] ? Promise.resolve( branch ) : fail( 'spine-version', [ version ] );
		}

		// Where the set lives: { skels: [ urls to try in order ], atlas } or throws the message to show.
		function addressOf( d, src ) {
			if ( d.skeleton || d.atlas ) { // URL form: both on an allowed host before any request
				if ( !d.skeleton || !d.atlas ) { throw err( 'spine-bad-name', [ d.skeleton || d.atlas ] ); }
				for ( const url of [ d.skeleton, d.atlas ] ) {
					if ( !spineHelpers.hostAllowed( url, src.hosts ) ) { throw err( 'spine-host', [ hostOf( url ) ] ); }
				}
				return { skels: [ d.skeleton ], atlas: d.atlas };
			}
			const game = d.game || src.default;
			if ( !d.game && !src.default ) { throw err( 'spine-no-default' ); }
			if ( !src.games[ game ] ) { throw err( 'spine-unknown-game', [ game ] ); }
			const u = spineHelpers.setUrls( src.games[ game ], { name: d.name, set: d.set, type: d.type } );
			if ( u.error ) { throw err( 'spine-bad-name', [ u.error.replace( /^Bad Spine name: /, '' ) ] ); } // setUrls error is English text
			return { skels: [ u.skel, u.json ], atlas: u.atlas };
		}

		// Skeleton: first URL, then the next one only on 404 (.skel, then .json).
		function fetchSkeleton( urls, hosts ) {
			return fetchFile( urls[ 0 ], hosts ).then( ( b ) => ( { url: urls[ 0 ], blob: b } ), ( e ) => {
				if ( e.status === 404 && urls.length > 1 ) { return fetchSkeleton( urls.slice( 1 ), hosts ).catch( ( e2 ) => { throw e2.status === 404 ? e : e2; } ); } // both missing: name the .skel
				throw e;
			} );
		}

		function start( el, forcePlay ) {
			if ( states.has( el ) ) { return; }
			states.set( el, null ); // started, player not ready yet
			if ( !hasWebGL() ) { return; } // keep the placeholder content (FR-004)
			const d = el.dataset;
			const label = spineHelpers.labelFor( d );
			const stage = newStage( el );
			let hosts, addr, skel, branch, entry;
			stage.textContent = msg( 'spine-loading' );

			loadSources().then( ( src ) => {
				if ( src.error ) { throw err( 'spine-sources-broken' ); }
				hosts = src.hosts;
				addr = addressOf( d, src );
				return fetchSkeleton( addr.skels, hosts );
			} ).then( ( r ) => {
				skel = r;
				return bytesOf( r.blob );
			} ).then( ( bytes ) => branchOf( spineHelpers.skeletonVersion( bytes, /\.json$/i.test( skel.url.split( /[?#]/ )[ 0 ] ) ) )
			).then( ( b ) => {
				branch = b;
				return loadRuntime( branch );
			} ).then( ( e ) => {
				entry = e;
				return fetchFile( addr.atlas, hosts );
			} ).then( ( blob ) => blob.text().then( ( text ) => {
				const raw = {};
				const pages = spineHelpers.atlasPages( text );
				const folder = addr.atlas.slice( 0, addr.atlas.lastIndexOf( '/' ) + 1 );
				const urls = pages.map( ( p ) => {
					const u = spineHelpers.textureUrl( addr.atlas, p );
					if ( !u ) { throw err( 'spine-bad-texture', [ p ] ); }
					return u;
				} );
				raw[ skel.url ] = URL.createObjectURL( skel.blob );
				raw[ addr.atlas ] = URL.createObjectURL( blob );
				return Promise.all( urls.map( ( u ) => fetchFile( u, hosts ) ) ).then( ( bl ) => {
					urls.forEach( ( u, i ) => { // also under the raw page name, the key the player builds (spaces)
						raw[ u ] = raw[ folder + pages[ i ] ] = URL.createObjectURL( bl[ i ] );
					} );
					play( el, stage, branch, entry, { skel: skel.url, atlas: addr.atlas }, raw, label, spineHelpers.atlasPma( text ), forcePlay );
				} );
			} ) ).catch( ( e ) => showError( el, e ) );
		}

		// Build the player in a fresh stage. urls: { skel, atlas }; raw: rawDataURIs keyed by those URLs.
		function play( el, stage, branch, entry, urls, raw, label, pma, forcePlay ) {
			const ad = ADAPTERS[ branch ];
			const cfg = {
				rawDataURIs: raw,
				showControls: false,
				alpha: true,
				backgroundColor: '#00000000',
				premultipliedAlpha: pma,
				success( player ) {
					const s = { player, branch, inView: seen.get( el ) !== false, userPaused: false, sysPaused: false };
					states.set( el, s );
					stage.querySelector( 'canvas' ).setAttribute( 'aria-hidden', 'true' );
					// Names not in the skeleton are dropped with a console warning; the set still plays.
					const data = player.skeleton.data;
					const bad = [];
					const list = spineHelpers.parseList( el.dataset.animations ).filter( ( a ) => {
						if ( data.findAnimation( a ) ) { return true; }
						bad.push( `animation ${ a }` );
						return false;
					} );
					let anim = el.dataset.animation;
					let skin = el.dataset.skin;
					if ( anim && !data.findAnimation( anim ) ) { bad.push( `animation ${ anim }` ); anim = ''; }
					if ( skin && !data.findSkin( skin ) ) { bad.push( `skin ${ skin }` ); skin = ''; }
					if ( bad.length ) { mw.log.warn( `Spine: not in skeleton: ${ bad.join( ', ' ) }` ); }
					if ( !anim ) {
						anim = data.findAnimation( 'idle' ) && ( !list.length || list.includes( 'idle' ) ) ? 'idle' :
							( list[ 0 ] || ( data.animations[ 0 ] && data.animations[ 0 ].name ) );
					}
					if ( skin ) { player.skeleton.setSkinByName( skin ); player.skeleton.setSlotsToSetupPose(); }
					if ( anim ) { player.setAnimation( anim, true ); }
					buildControls( el, s, label, entry, forcePlay, { animation: anim, animations: list, skin: skin || 'default' } );
					if ( !s.inView || document.hidden ) { systemPause( s ); } // finished while off-screen or in a hidden tab
				},
				error( p, m ) { showError( el, new Error( m ) ); }
			};
			stage.textContent = '';
			cfg[ ad.atlas ] = urls.atlas;
			cfg[ /\.json$/i.test( urls.skel ) ? ad.json : ad.skel ] = urls.skel;
			new entry.spine.SpinePlayer( stage, cfg );
		}

		// Local files: no store, nothing sent anywhere (FR-020); the version is read from the skeleton.
		// Missing parts leave the player as it was (FR-021).
		function openLocal( el, picked ) {
			const by = {};
			const names = picked.map( ( f ) => { by[ f.name ] = f; return f.name; } );
			const first = spineHelpers.localCheck( names );
			let r, atlasText, branch;
			Promise.resolve( first.atlas && by[ first.atlas ].text() ).then( ( text ) => {
				atlasText = text;
				r = spineHelpers.localCheck( names, text );
				if ( r.missing.length ) { throw err( 'spine-local-missing', [ r.missing.join( ', ' ) ] ); }
				return bytesOf( by[ r.skeleton ] );
			} ).then( ( bytes ) => branchOf( spineHelpers.skeletonVersion( bytes, /\.json$/i.test( r.skeleton ) ) )
			).then( ( b ) => {
				branch = b;
				return loadRuntime( branch );
			} ).then( ( entry ) => {
				const old = states.get( el );
				const raw = {};
				const blob = ( n ) => URL.createObjectURL( by[ n ] );
				if ( old ) { ADAPTERS[ old.branch ].stop( old.player ); } // stop its render loop before the stage is replaced
				( blobs.get( el ) || [] ).forEach( ( u ) => URL.revokeObjectURL( u ) );
				states.set( el, null );
				// The player asks for <atlas dir>/<page>; a fixed dir keeps every path in the map.
				raw[ `local/${ r.skeleton }` ] = blob( r.skeleton );
				raw[ `local/${ r.atlas }` ] = blob( r.atlas );
				r.pages.forEach( ( p ) => { raw[ `local/${ p }` ] = blob( p ); } );
				blobs.set( el, Object.values( raw ) );
				play( el, newStage( el ), branch, entry, { skel: `local/${ r.skeleton }`, atlas: `local/${ r.atlas }` }, raw,
					r.skeleton.replace( /\.[^.]+$/, '' ), spineHelpers.atlasPma( atlasText ), true );
			} ).catch( ( e ) => {
				const old = el.querySelector( '.spine-local-error' );
				const box = errorBox( e.message || String( e ) );
				box.classList.add( 'spine-local-error' );
				if ( old ) { old.remove(); }
				el.insertBefore( box, el.firstChild );
			} );
		}

		function init( root ) {
			const els = Array.from( root.querySelectorAll( '.spine-player-placeholder' ) )
				.filter( ( el ) => !el.dataset.spineInit && ( el.dataset.spineInit = '1' ) );
			observer = observer || new IntersectionObserver( ( entries ) => {
				for ( const e of entries ) {
					const s = states.get( e.target );
					seen.set( e.target, e.isIntersecting );
					if ( s ) {
						s.inView = e.isIntersecting;
						if ( !e.isIntersecting ) { systemPause( s ); } else if ( !document.hidden ) { systemResume( s ); }
					} else if ( e.target.dataset.preload === '1' && e.isIntersecting ) {
						start( e.target, false );
					}
				}
			}, { rootMargin: '200px' } );
			for ( const el of els ) {
				if ( !el.dataset.name && !el.dataset.skeleton ) { // empty {{Spine}}: only the open button, no store request
					el.textContent = '';
					el.classList.add( 'spine-started' );
					el.appendChild( openBar( el ) );
					continue;
				}
				observer.observe( el );
				if ( hasWebGL() ) { // without WebGL the fallback content stays alone (FR-004)
					const btn = document.createElement( 'button' );
					btn.type = 'button';
					btn.className = 'cdx-button spine-load';
					btn.textContent = msg( 'spine-load' );
					btn.addEventListener( 'click', () => start( el, true ) );
					el.querySelectorAll( '.spine-notice' ).forEach( ( n ) => { n.hidden = true; } );
					el.appendChild( btn );
				}
			}
		}

		document.addEventListener( 'visibilitychange', () => {
			states.forEach( ( s ) => {
				if ( !s ) { return; }
				if ( document.hidden ) { systemPause( s ); } else if ( s.inView ) { systemResume( s ); }
			} );
		} );

		mw.hook( 'wikipage.content' ).add( ( $c ) => init( $c[ 0 ] ) );
	}() );
}
} )();
