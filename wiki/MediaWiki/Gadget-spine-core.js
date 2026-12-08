/* Spine gadget core (wiki content licence). Reaches a Spine runtime only through mw.spine.runtimes[branch]. */
var spineHelpers = {
	// Folder name rule (data-model.md): same as Module:Spine. optional: empty is fine (type).
	checkName: function ( value, optional ) {
		if ( !value ) { return !!optional; }
		return /^[A-Za-z0-9_\- ][A-Za-z0-9_\-. ]*$/.test( value );
	},
	checkGame: function ( code ) { return /^[A-Z][a-z]+$/.test( code || '' ); },
	// Store list text -> { default, games: { code: base }, hosts } or { error } (FR-011, FR-012).
	parseSources: function ( text ) {
		var data, games = {}, hosts = [];
		try { data = JSON.parse( text ); } catch ( e ) { return { error: 'invalid JSON' }; }
		if ( !data || typeof data !== 'object' || Array.isArray( data ) ) { return { error: 'not an object' }; }
		Object.keys( data.games && typeof data.games === 'object' ? data.games : {} ).forEach( function ( code ) {
			var base = data.games[ code ] && data.games[ code ].base, u;
			if ( !spineHelpers.checkGame( code ) || typeof base !== 'string' || !/\/$/.test( base ) ) { return; }
			try { u = new URL( base ); } catch ( e ) { return; }
			if ( u.protocol !== 'https:' || u.port || u.username || u.password ) { return; }
			games[ code ] = base;
			if ( hosts.indexOf( u.hostname ) < 0 ) { hosts.push( u.hostname ); }
		} );
		return { default: games[ data.default ] ? data.default : '', games: games, hosts: hosts };
	},
	// HTTPS, port 443 only, exact case-insensitive host on the list, no credentials in the URL.
	hostAllowed: function ( url, hosts ) {
		var u;
		try { u = new URL( url ); } catch ( e ) { return false; }
		return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
			hosts.map( function ( h ) { return h.toLowerCase(); } ).indexOf( u.hostname ) >= 0;
	},
	// Name form -> { skel, json, atlas } or { error }. base ends in '/'.
	setUrls: function ( base, a ) {
		var set = a.set || 'default', bad = [ [ a.name ], [ set ], [ a.type, true ] ].filter( function ( p, i ) {
			return !spineHelpers.checkName( p[ 0 ], p[ 1 ] );
		} )[ 0 ], enc = encodeURIComponent, folder;
		if ( bad ) { return { error: 'Bad Spine name: ' + ( bad[ 0 ] || '(empty)' ) }; }
		folder = base + ( a.type ? enc( a.type ) + '/' : '' ) + enc( a.name ) + '/' + enc( set ) + '/';
		return { skel: folder + enc( set ) + '.skel', json: folder + enc( set ) + '.json', atlas: folder + enc( set ) + '.atlas' };
	},
	// Texture next to the atlas (FR-008); null when the page name breaks the rule.
	textureUrl: function ( atlasUrl, page ) {
		return spineHelpers.checkName( page ) ? atlasUrl.slice( 0, atlasUrl.lastIndexOf( '/' ) + 1 ) + encodeURIComponent( page ) : null;
	},
	// A `pma: true` header line means premultiplied alpha; anything else is straight alpha (research E5a).
	atlasPma: function ( text ) { return /^pma:\s*true\s*$/m.test( text || '' ); },
	// Spine version string from a skeleton file, or null (research E3).
	skeletonVersion: function ( bytes, isJson ) {
		function str( pos ) { // varint length n (0 = null), then n-1 UTF-8 bytes
			var n = 0, shift = 0, b;
			do {
				if ( pos >= bytes.length ) { return null; }
				b = bytes[ pos++ ];
				n |= ( b & 0x7f ) << shift;
				shift += 7;
			} while ( b & 0x80 && shift < 35 );
			if ( n < 1 || pos + n - 1 > bytes.length ) { return null; }
			return { s: new TextDecoder().decode( bytes.subarray( pos, pos + n - 1 ) ), pos: pos + n - 1 };
		}
		var ok = function ( r ) { return r && /^\d+\.\d+/.test( r.s ) ? r.s : null; }, hash;
		if ( isJson ) {
			try { return JSON.parse( new TextDecoder().decode( bytes ) ).skeleton.spine || null; } catch ( e ) { return null; }
		}
		hash = str( 0 ); // 3.8: hash string, then version string
		return ( hash && ok( str( hash.pos ) ) ) || ok( str( 8 ) ); // 4.x: two int32, then version
	},
	branchFor: function ( version ) {
		var m = /^(3\.8|4\.1|4\.2)(\.|$)/.exec( version || '' );
		return m ? m[ 1 ] : null;
	},
	// Accessible name base: "<name> – <set>", or the skeleton file name for the URL form (research E10).
	labelFor: function ( d ) {
		if ( d.skeleton ) {
			var file = d.skeleton.split( /[?#]/ )[ 0 ].split( '/' ).pop();
			try { file = decodeURIComponent( file ); } catch ( e ) { /* keep raw */ }
			return file.replace( /\.[^.]+$/, '' );
		}
		return d.name + ' – ' + ( d.set || 'default' );
	},
	// Atlas pages: the first non-blank line and every non-blank line after a blank line.
	atlasPages: function ( text ) {
		var pages = [], first = true;
		text.split( /\r?\n/ ).forEach( function ( line ) {
			if ( !line.trim() ) { first = true; } else if ( first ) { pages.push( line.trim() ); first = false; }
		} );
		return pages;
	},
	// Local files (FR-020/021): skeleton and atlas by extension; textures are the atlas page names, matched exactly.
	// atlasText may be left out to find the atlas first.
	localCheck: function ( names, atlasText ) {
		var skeleton = names.filter( function ( n ) { return /\.(skel|json)$/i.test( n ); } )[ 0 ],
			atlas = names.filter( function ( n ) { return /\.atlas$/i.test( n ); } )[ 0 ],
			pages = atlasText ? spineHelpers.atlasPages( atlasText ) : [],
			missing = [];
		if ( !skeleton ) { missing.push( 'skeleton (.skel or .json)' ); }
		if ( !atlas ) { missing.push( 'atlas (.atlas)' ); }
		pages.forEach( function ( p ) { if ( names.indexOf( p ) < 0 ) { missing.push( 'texture ' + p ); } } );
		return { skeleton: skeleton, atlas: atlas, pages: pages, missing: missing };
	},
	// "$1", "$2" -> args; a placeholder with no argument stays as written (research E13).
	fillMsg: function ( text, args ) {
		return text.replace( /\$(\d)/g, function ( m, n ) { return args && args[ n - 1 ] !== undefined ? String( args[ n - 1 ] ) : m; } );
	},
	parseList: function ( str ) {
		return ( str || '' ).split( ',' ).map( function ( s ) { return s.trim(); } ).filter( Boolean );
	}
};

if ( typeof module !== 'undefined' && module.exports ) {
	module.exports = spineHelpers;
}

if ( typeof mw !== 'undefined' ) {
	( function () {
		var HOME = 'cookierun.wiki',
			home = location.hostname === HOME,
			API = 'https://' + HOME + '/mw/api.php',
			RAW = 'https://' + HOME + '/mw/index.php?action=raw&ctype=text/javascript&maxage=3600&smaxage=3600&title=',
			TIMEOUT = 20000,
			// English text of every key (contracts/messages.md); a wiki's message pack may translate any of them.
			EN = {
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
			},
			// Per-branch player differences (research E5); one row per supported branch (constitution III).
			ADAPTERS = {
				'3.8': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop: function ( p ) { p.stopRendering(); } },
				'4.1': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop: function ( p ) { p.dispose(); } },
				'4.2': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop: function ( p ) { p.dispose(); } }
			},
			reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches,
			states = new Map(), // placeholder -> { player, branch, inView, userPaused, sysPaused, playBtn }
			blobs = new Map(), // placeholder -> object URLs of its local files
			files = new Map(), // URL -> promise of Blob
			runtimes = {}, // branch -> promise of { spine, notice, release }
			seen = new Map(), // placeholder -> last isIntersecting
			sources, dialog, observer;

		function msg( key, args ) {
			var t = mw.messages.get( key );
			return spineHelpers.fillMsg( t === null || t === undefined ? EN[ key ] : t, args );
		}

		// Error with a translated message. retry: function that forgets what failed (FR-014c), or omitted for permanent errors.
		function err( key, args, retry ) {
			var e = new Error( msg( key, args ) );
			e.retry = retry;
			return e;
		}

		function fail( key, args ) { return Promise.reject( err( key, args ) ); }

		function hostOf( url ) {
			try { return new URL( url ).hostname; } catch ( e ) { return url; }
		}

		function fileName( url ) {
			var f = url.split( /[?#]/ )[ 0 ].split( '/' ).pop();
			try { return decodeURIComponent( f ); } catch ( e ) { return f; }
		}

		// One request per URL, only after the allowlist check (FR-009). Resolves to a Blob.
		// 'manual' redirects: nothing is followed, and an opaque redirect response tells us it happened.
		function fetchFile( url, hosts ) {
			if ( files.has( url ) ) { return files.get( url ); }
			var name = fileName( url ), host = hostOf( url ), ctl, timer, p,
				again = function () { files.delete( url ); };
			if ( !spineHelpers.hostAllowed( url, hosts ) ) {
				p = fail( 'spine-host', [ host ] );
			} else {
				ctl = new AbortController();
				timer = setTimeout( function () { ctl.abort(); }, TIMEOUT );
				p = fetch( url, { redirect: 'manual', credentials: 'omit', signal: ctl.signal } ).then( function ( r ) {
					var e;
					if ( r.type === 'opaqueredirect' ) { throw err( 'spine-redirect', [ name ] ); }
					if ( r.status === 404 ) {
						e = err( 'spine-not-found', [ name ] );
						e.status = 404;
						throw e;
					}
					if ( !r.ok ) { throw err( 'spine-store-error', [ r.status, name ], r.status >= 500 ? again : undefined ); }
					return r.blob();
				} ).catch( function ( e ) {
					if ( e.name === 'AbortError' ) { throw err( 'spine-timeout', [ name ], again ); }
					if ( e instanceof TypeError ) { throw err( 'spine-cors', [ host ], again ); }
					throw e;
				} ).then( function ( b ) { clearTimeout( timer ); return b; }, function ( e ) { clearTimeout( timer ); throw e; } );
			}
			files.set( url, p );
			return p;
		}

		// Store list from the home wiki, once per page view (contracts/sources.md).
		function loadSources() {
			var again = function () { sources = null; };
			var ctl = new AbortController(), timer = setTimeout( function () { ctl.abort(); }, TIMEOUT ),
				done = function ( x ) { clearTimeout( timer ); return x; };
			sources = sources || fetch( API + '?action=query&prop=revisions&rvprop=content&rvslots=main&titles=MediaWiki:Gadget-spine-sources.json&format=json&formatversion=2&origin=*&maxage=300&smaxage=300',
				{ credentials: 'omit', signal: ctl.signal } ).then( function ( r ) {
				if ( !r.ok ) { throw err( 'spine-unavailable', [], again ); }
				return r.json();
			} ).then( done, function ( e ) { done(); throw e; } ).then( function ( j ) {
				var p = j.query && j.query.pages && j.query.pages[ 0 ], rev = p && p.revisions && p.revisions[ 0 ];
				return spineHelpers.parseSources( rev ? rev.slots.main.content : '' );
			}, function ( e ) { throw e.retry ? e : err( 'spine-unavailable', [], again ); } );
			return sources;
		}

		// Runtime pages are on the home wiki only, loaded by URL on every wiki (research E4). One load per branch.
		function loadRuntime( branch ) {
			mw.spine = mw.spine || {};
			mw.spine.runtimes = mw.spine.runtimes || {};
			var again = function () { delete runtimes[ branch ]; };
			runtimes[ branch ] = runtimes[ branch ] || Promise.race( [ mw.loader.getScript( RAW + 'MediaWiki:Spine-runtime-' + branch + '.js' ),
				new Promise( function ( ok, no ) { setTimeout( no, TIMEOUT ); } ) ] ).then( function () {
				var entry = mw.spine.runtimes[ branch ];
				if ( !entry || !entry.spine ) { throw err( 'spine-unavailable', [], again ); }
				if ( entry.notice ) { console.info( entry.notice ); }
				return entry;
			}, function () { throw err( 'spine-unavailable', [], again ); } );
			return runtimes[ branch ];
		}

		// FR-023/FR-018: licence link on the control bar of the player's branch; one shared <dialog>, made on first click.
		function licenseLink( bar, entry ) {
			var a = document.createElement( 'a' ), page = 'MediaWiki:Spine-runtimes-license-' + entry.release,
				url = home ? mw.util.getUrl( page ) : 'https://' + HOME + '/wiki/' + page;
			a.className = 'spine-license-link';
			a.textContent = msg( 'spine-license' );
			if ( entry.notice ) {
				a.href = '#';
				a.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					if ( !dialog ) {
						var id = 'spine-license-title', head = document.createElement( 'header' ), h = document.createElement( 'h2' ),
							x = document.createElement( 'button' ), body = document.createElement( 'div' );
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
						x.addEventListener( 'click', function () { dialog.close(); } );
						body.className = 'cdx-dialog__body';
						head.appendChild( h );
						head.appendChild( x );
						dialog.appendChild( head );
						dialog.appendChild( body );
						dialog.addEventListener( 'close', function () { if ( dialog.opener ) { dialog.opener.focus(); } } );
						document.body.appendChild( dialog );
					}
					var pre = document.createElement( 'pre' );
					var full = document.createElement( 'a' );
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

		function errorBox( msg ) {
			var box = document.createElement( 'div' ), icon = document.createElement( 'span' ), content = document.createElement( 'div' );
			box.className = 'cdx-message cdx-message--block cdx-message--error spine-player-error';
			box.setAttribute( 'role', 'alert' );
			icon.className = 'cdx-message__icon';
			content.className = 'cdx-message__content';
			content.textContent = msg;
			box.appendChild( icon );
			box.appendChild( content );
			return box;
		}

		// "Open files from computer": hidden file input + button (FR-020). Returns both, to append to a bar.
		function openButton( el ) {
			var frag = document.createDocumentFragment(), input = document.createElement( 'input' ), btn = document.createElement( 'button' );
			input.type = 'file';
			input.multiple = true;
			input.accept = '.skel,.json,.atlas,.png,.webp,.jpg';
			input.hidden = true;
			input.addEventListener( 'change', function () {
				if ( input.files.length ) { openLocal( el, Array.prototype.slice.call( input.files ) ); }
				input.value = '';
			} );
			btn.type = 'button';
			btn.className = 'cdx-button';
			btn.textContent = msg( 'spine-open-local' );
			btn.addEventListener( 'click', function () { input.click(); } );
			frag.appendChild( btn );
			frag.appendChild( input );
			return frag;
		}

		function openBar( el ) {
			var bar = document.createElement( 'div' );
			bar.className = 'spine-controls';
			bar.appendChild( openButton( el ) );
			return bar;
		}

		// A failed load leaves the open button so the tester can try other files; a temporary failure adds "Retry" (FR-014c).
		function showError( el, e ) {
			var bar = openBar( el ), btn;
			el.textContent = '';
			el.appendChild( errorBox( e.message || String( e ) ) );
			if ( e.retry ) {
				btn = document.createElement( 'button' );
				btn.type = 'button';
				btn.className = 'cdx-button';
				btn.textContent = msg( 'spine-retry' );
				btn.addEventListener( 'click', function () {
					e.retry();
					states.delete( el );
					start( el, true );
				} );
				bar.insertBefore( btn, bar.firstChild );
			}
			el.appendChild( bar );
		}

		function newStage( el ) {
			var stage = document.createElement( 'div' );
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
			var sel = document.createElement( 'select' );
			sel.className = 'cdx-select';
			sel.setAttribute( 'aria-label', label );
			options.forEach( function ( o ) {
				var opt = document.createElement( 'option' );
				opt.value = o[ 0 ];
				opt.textContent = o[ 1 ];
				sel.appendChild( opt );
			} );
			sel.value = value;
			sel.addEventListener( 'change', function () { onchange( sel.value ); } );
			return sel;
		}

		// opts: { animation, animations, skin }, already checked against the skeleton (see play()).
		function buildControls( el, s, label, entry, forcePlay, opts ) {
			var player = s.player,
				data = player.skeleton.data,
				clips = opts.animations,
				current = opts.animation,
				bar = document.createElement( 'div' ),
				name = function ( x ) { return [ x.name, x.name ]; };

			bar.className = 'spine-controls';
			s.playBtn = document.createElement( 'button' );
			s.playBtn.type = 'button';
			s.playBtn.className = 'cdx-button';
			s.playBtn.addEventListener( 'click', function () {
				s.sysPaused = false;
				s.userPaused = s.playing; // pressed while playing = pause
				setPlaying( s, !s.userPaused );
			} );
			bar.appendChild( s.playBtn );
			bar.appendChild( select( msg( 'spine-animation' ), ( clips.length ? clips.map( function ( c ) { return [ c, c ]; } ) : data.animations.map( name ) ), current, function ( v ) {
				player.setAnimation( v, true );
				el.setAttribute( 'aria-label', label + ' – ' + v );
			} ) );
			bar.appendChild( select( msg( 'spine-skin' ), data.skins.map( name ), opts.skin, function ( v ) {
				player.skeleton.setSkinByName( v );
				player.skeleton.setSlotsToSetupPose();
			} ) );
			bar.appendChild( select( msg( 'spine-speed' ), [ [ '0.25', '0.25×' ], [ '0.5', '0.5×' ], [ '1', '1×' ], [ '2', '2×' ] ], '1', function ( v ) {
				player.speed = parseFloat( v ); // private in TypeScript, plain property in the built player
			} ) );
			bar.appendChild( openButton( el ) );
			licenseLink( bar, entry );
			el.appendChild( bar );
			el.setAttribute( 'role', 'region' );
			el.setAttribute( 'aria-label', label + ' – ' + current );
			// Reduced motion: start paused on frame 0, unless the reader pressed "Load SpineViewer".
			s.userPaused = reduced && !forcePlay;
			setPlaying( s, !s.userPaused );
			if ( s.userPaused ) { player.skeleton.setToSetupPose(); }
		}

		function hasWebGL() {
			try {
				var c = document.createElement( 'canvas' );
				return !!( c.getContext( 'webgl' ) || c.getContext( 'experimental-webgl' ) );
			} catch ( e ) { return false; }
		}

		function bytesOf( blob ) { return blob.arrayBuffer().then( function ( b ) { return new Uint8Array( b ); } ); }

		// Version -> adapter branch; unknown versions are an error, never another branch (constitution III).
		function branchOf( version ) {
			var branch = spineHelpers.branchFor( version );
			if ( !version ) { return fail( 'spine-not-spine' ); }
			return branch && ADAPTERS[ branch ] ? Promise.resolve( branch ) : fail( 'spine-version', [ version ] );
		}

		// Where the set lives: { skels: [ urls to try in order ], atlas } or throws the message to show.
		function addressOf( d, src ) {
			var game, u;
			if ( d.skeleton || d.atlas ) { // URL form: both on an allowed host before any request
				if ( !d.skeleton || !d.atlas ) { throw err( 'spine-bad-name', [ d.skeleton || d.atlas ] ); }
				[ d.skeleton, d.atlas ].forEach( function ( url ) {
					if ( !spineHelpers.hostAllowed( url, src.hosts ) ) { throw err( 'spine-host', [ hostOf( url ) ] ); }
				} );
				return { skels: [ d.skeleton ], atlas: d.atlas };
			}
			game = d.game || src.default;
			if ( !d.game && !src.default ) { throw err( 'spine-no-default' ); }
			if ( !src.games[ game ] ) { throw err( 'spine-unknown-game', [ game ] ); }
			u = spineHelpers.setUrls( src.games[ game ], { name: d.name, set: d.set, type: d.type } );
			if ( u.error ) { throw err( 'spine-bad-name', [ u.error.replace( /^Bad Spine name: /, '' ) ] ); } // setUrls error is English text
			return { skels: [ u.skel, u.json ], atlas: u.atlas };
		}

		// Skeleton: first URL, then the next one only on 404 (.skel, then .json).
		function fetchSkeleton( urls, hosts ) {
			return fetchFile( urls[ 0 ], hosts ).then( function ( b ) { return { url: urls[ 0 ], blob: b }; }, function ( e ) {
				if ( e.status === 404 && urls.length > 1 ) { return fetchSkeleton( urls.slice( 1 ), hosts ).catch( function ( e2 ) { throw e2.status === 404 ? e : e2; } ); } // both missing: name the .skel
				throw e;
			} );
		}

		function start( el, forcePlay ) {
			if ( states.has( el ) ) { return; }
			states.set( el, null ); // started, player not ready yet
			if ( !hasWebGL() ) { return; } // keep the placeholder content (FR-004)
			var d = el.dataset, label = spineHelpers.labelFor( d ), stage = newStage( el ), hosts, addr, skel, branch, entry;
			stage.textContent = msg( 'spine-loading' );

			loadSources().then( function ( src ) {
				if ( src.error ) { throw err( 'spine-sources-broken' ); }
				hosts = src.hosts;
				addr = addressOf( d, src );
				return fetchSkeleton( addr.skels, hosts );
			} ).then( function ( r ) {
				skel = r;
				return bytesOf( r.blob );
			} ).then( function ( bytes ) {
				return branchOf( spineHelpers.skeletonVersion( bytes, /\.json$/i.test( skel.url.split( /[?#]/ )[ 0 ] ) ) );
			} ).then( function ( b ) {
				branch = b;
				return loadRuntime( branch );
			} ).then( function ( e ) {
				entry = e;
				return fetchFile( addr.atlas, hosts );
			} ).then( function ( blob ) {
				return blob.text().then( function ( text ) {
					var raw = {}, pages = spineHelpers.atlasPages( text ), folder = addr.atlas.slice( 0, addr.atlas.lastIndexOf( '/' ) + 1 ), urls = pages.map( function ( p ) {
						var u = spineHelpers.textureUrl( addr.atlas, p );
						if ( !u ) { throw err( 'spine-bad-texture', [ p ] ); }
						return u;
					} );
					raw[ skel.url ] = URL.createObjectURL( skel.blob );
					raw[ addr.atlas ] = URL.createObjectURL( blob );
					return Promise.all( urls.map( function ( u ) { return fetchFile( u, hosts ); } ) ).then( function ( bl ) {
						urls.forEach( function ( u, i ) { // also under the raw page name, the key the player builds (spaces)
								raw[ u ] = raw[ folder + pages[ i ] ] = URL.createObjectURL( bl[ i ] );
							} );
						play( el, stage, branch, entry, { skel: skel.url, atlas: addr.atlas }, raw, label, spineHelpers.atlasPma( text ), forcePlay );
					} );
				} );
			} ).catch( function ( e ) { showError( el, e ); } );
		}

		// Build the player in a fresh stage. urls: { skel, atlas }; raw: rawDataURIs keyed by those URLs.
		function play( el, stage, branch, entry, urls, raw, label, pma, forcePlay ) {
			var ad = ADAPTERS[ branch ], cfg = {
				rawDataURIs: raw,
				showControls: false,
				alpha: true,
				backgroundColor: '#00000000',
				premultipliedAlpha: pma,
				success: function ( player ) {
					var s = { player: player, branch: branch, inView: seen.get( el ) !== false, userPaused: false, sysPaused: false };
					states.set( el, s );
					stage.querySelector( 'canvas' ).setAttribute( 'aria-hidden', 'true' );
					// Names not in the skeleton are dropped with a console warning; the set still plays.
					var data = player.skeleton.data, bad = [],
						list = spineHelpers.parseList( el.dataset.animations ).filter( function ( a ) {
							return data.findAnimation( a ) ? true : ( bad.push( 'animation ' + a ), false );
						} ),
						anim = el.dataset.animation, skin = el.dataset.skin;
					if ( anim && !data.findAnimation( anim ) ) { bad.push( 'animation ' + anim ); anim = ''; }
					if ( skin && !data.findSkin( skin ) ) { bad.push( 'skin ' + skin ); skin = ''; }
					if ( bad.length ) { mw.log.warn( 'Spine: not in skeleton: ' + bad.join( ', ' ) ); }
					if ( !anim ) {
						anim = data.findAnimation( 'idle' ) && ( !list.length || list.indexOf( 'idle' ) >= 0 ) ? 'idle' :
							( list[ 0 ] || ( data.animations[ 0 ] && data.animations[ 0 ].name ) );
					}
					if ( skin ) { player.skeleton.setSkinByName( skin ); player.skeleton.setSlotsToSetupPose(); }
					if ( anim ) { player.setAnimation( anim, true ); }
					buildControls( el, s, label, entry, forcePlay, { animation: anim, animations: list, skin: skin || 'default' } );
						if ( !s.inView || document.hidden ) { systemPause( s ); } // finished while off-screen or in a hidden tab
				},
				error: function ( p, m ) { showError( el, new Error( m ) ); }
			};
			stage.textContent = '';
			cfg[ ad.atlas ] = urls.atlas;
			cfg[ /\.json$/i.test( urls.skel ) ? ad.json : ad.skel ] = urls.skel;
			new entry.spine.SpinePlayer( stage, cfg );
		}

		// Local files: no store, nothing sent anywhere (FR-020); the version is read from the skeleton.
		// Missing parts leave the player as it was (FR-021).
		function openLocal( el, picked ) {
			var by = {}, names = picked.map( function ( f ) { by[ f.name ] = f; return f.name; } ),
				first = spineHelpers.localCheck( names ), r, atlasText, branch;
			Promise.resolve( first.atlas && by[ first.atlas ].text() ).then( function ( text ) {
				atlasText = text;
				r = spineHelpers.localCheck( names, text );
				if ( r.missing.length ) { throw err( 'spine-local-missing', [ r.missing.join( ', ' ) ] ); }
				return bytesOf( by[ r.skeleton ] );
			} ).then( function ( bytes ) {
				return branchOf( spineHelpers.skeletonVersion( bytes, /\.json$/i.test( r.skeleton ) ) );
			} ).then( function ( b ) {
				branch = b;
				return loadRuntime( branch );
			} ).then( function ( entry ) {
				var old = states.get( el ), raw = {}, blob = function ( n ) { return URL.createObjectURL( by[ n ] ); };
				if ( old ) { ADAPTERS[ old.branch ].stop( old.player ); } // stop its render loop before the stage is replaced
				( blobs.get( el ) || [] ).forEach( function ( u ) { URL.revokeObjectURL( u ); } );
				states.set( el, null );
				// The player asks for <atlas dir>/<page>; a fixed dir keeps every path in the map.
				raw[ 'local/' + r.skeleton ] = blob( r.skeleton );
				raw[ 'local/' + r.atlas ] = blob( r.atlas );
				r.pages.forEach( function ( p ) { raw[ 'local/' + p ] = blob( p ); } );
				blobs.set( el, Object.keys( raw ).map( function ( k ) { return raw[ k ]; } ) );
				play( el, newStage( el ), branch, entry, { skel: 'local/' + r.skeleton, atlas: 'local/' + r.atlas }, raw,
					r.skeleton.replace( /\.[^.]+$/, '' ), spineHelpers.atlasPma( atlasText ), true );
			} ).catch( function ( e ) {
				var old = el.querySelector( '.spine-local-error' ), box = errorBox( e.message || String( e ) );
				box.classList.add( 'spine-local-error' );
				if ( old ) { old.remove(); }
				el.insertBefore( box, el.firstChild );
			} );
		}

		function init( root ) {
			var els = Array.prototype.filter.call( root.querySelectorAll( '.spine-player-placeholder' ), function ( el ) {
				return !el.dataset.spineInit && ( el.dataset.spineInit = '1' );
			} );
			observer = observer || new IntersectionObserver( function ( entries ) {
				entries.forEach( function ( e ) {
					var s = states.get( e.target );
					seen.set( e.target, e.isIntersecting );
					if ( s ) {
						s.inView = e.isIntersecting;
						if ( !e.isIntersecting ) { systemPause( s ); } else if ( !document.hidden ) { systemResume( s ); }
					} else if ( e.target.dataset.preload === '1' && e.isIntersecting ) {
						start( e.target, false );
					}
				} );
			}, { rootMargin: '200px' } );
			els.forEach( function ( el ) {
				if ( !el.dataset.name && !el.dataset.skeleton ) { // empty {{Spine}}: only the open button, no store request
					el.textContent = '';
					el.classList.add( 'spine-started' );
					el.appendChild( openBar( el ) );
					return;
				}
				observer.observe( el );
				if ( hasWebGL() ) { // without WebGL the fallback content stays alone (FR-004)
					var btn = document.createElement( 'button' );
					btn.type = 'button';
					btn.className = 'cdx-button spine-load';
					btn.textContent = msg( 'spine-load' );
					btn.addEventListener( 'click', function () { start( el, true ); } );
					Array.prototype.forEach.call( el.querySelectorAll( '.spine-notice' ), function ( n ) { n.hidden = true; } );
					el.appendChild( btn );
				}
			} );
		}

		document.addEventListener( 'visibilitychange', function () {
			states.forEach( function ( s ) {
				if ( !s ) { return; }
				if ( document.hidden ) { systemPause( s ); } else if ( s.inView ) { systemResume( s ); }
			} );
		} );

		mw.hook( 'wikipage.content' ).add( function ( $c ) { init( $c[ 0 ] ); } );
	}() );
}
