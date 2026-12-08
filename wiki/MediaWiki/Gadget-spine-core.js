/* Spine gadget wrapper (wiki content licence). Reaches the Spine runtime only through window.spine. */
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
	parseList: function ( str ) {
		return ( str || '' ).split( ',' ).map( function ( s ) { return s.trim(); } ).filter( Boolean );
	}
};

if ( typeof module !== 'undefined' && module.exports ) {
	module.exports = spineHelpers;
}

if ( typeof mw !== 'undefined' ) {
	( function () {
		var reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches,
			mobile = !!mw.config.get( 'wgMFMode' ),
			states = new Map(), // placeholder -> { player, inView, userPaused, sysPaused, playBtn }
			blobs = new Map(), // placeholder -> object URLs of its local files
			runtime, runtimeReady, dialog, observer;

		// FR-023: licence link on every control bar once the runtime is loaded; one shared <dialog>, made on first click.
		function licenseLink( bar ) {
			if ( !runtimeReady || bar.querySelector( '.spine-license-link' ) ) { return; }
			var a = document.createElement( 'a' ), text = window.spine && window.spine.LICENSE_NOTICE;
			a.className = 'spine-license-link';
			a.textContent = 'Spine Runtimes License';
			if ( text ) {
				a.href = '#';
				a.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					if ( !dialog ) {
						var id = 'spine-license-title', head = document.createElement( 'header' ), h = document.createElement( 'h2' ),
							x = document.createElement( 'button' ), body = document.createElement( 'div' ), pre = document.createElement( 'pre' );
						dialog = document.createElement( 'dialog' );
						dialog.className = 'cdx-dialog spine-license-dialog';
						dialog.setAttribute( 'aria-labelledby', id );
						head.className = 'cdx-dialog__header';
						h.className = 'cdx-dialog__header__title';
						h.id = id;
						h.textContent = 'Spine Runtimes License';
						x.type = 'button';
						x.className = 'cdx-button cdx-button--weight-quiet cdx-button--icon-only';
						x.setAttribute( 'aria-label', 'Close' );
						x.textContent = '\u00d7';
						x.addEventListener( 'click', function () { dialog.close(); } );
						body.className = 'cdx-dialog__body';
						pre.textContent = text;
						body.appendChild( pre );
						head.appendChild( h );
						head.appendChild( x );
						dialog.appendChild( head );
						dialog.appendChild( body );
						dialog.addEventListener( 'close', function () { if ( dialog.opener ) { dialog.opener.focus(); } } );
						document.body.appendChild( dialog );
					}
					dialog.opener = a;
					dialog.showModal();
				} );
			} else {
				a.href = mw.util.getUrl( 'MediaWiki:Spine-runtimes-license-3.8-8b4844b' );
			}
			bar.appendChild( a );
		}

		function loadRuntime() {
			runtime = runtime || mw.loader.using( 'ext.gadget.spine-runtime-38' ).then( function () {
				runtimeReady = true;
				if ( window.spine && window.spine.LICENSE_NOTICE ) { console.info( window.spine.LICENSE_NOTICE ); }
				Array.prototype.forEach.call( document.querySelectorAll( '.spine-controls' ), licenseLink );
			} );
			return runtime;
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
			btn.textContent = 'Open files from computer';
			btn.addEventListener( 'click', function () { input.click(); } );
			frag.appendChild( btn );
			frag.appendChild( input );
			return frag;
		}

		function openBar( el ) {
			var bar = document.createElement( 'div' );
			bar.className = 'spine-controls';
			bar.appendChild( openButton( el ) );
			licenseLink( bar );
			return bar;
		}

		// A failed load leaves the open button so the tester can try other files.
		function showError( el, msg ) {
			el.textContent = '';
			el.appendChild( errorBox( msg ) );
			el.appendChild( openBar( el ) );
		}

		function newStage( el ) {
			var stage = document.createElement( 'div' );
			stage.className = 'spine-stage';
			el.textContent = '';
			el.appendChild( stage );
			el.classList.add( 'spine-started' );
			return stage;
		}

		function norm( name ) { return 'File:' + name.replace( /_/g, ' ' ); }

		function lookup( titles, withContent ) {
			var params = { action: 'query', titles: titles.map( norm ).join( '|' ), prop: 'imageinfo', iiprop: 'url', formatversion: 2 };
			if ( withContent ) {
				params.prop += '|revisions';
				params.rvprop = 'content';
				params.rvslots = 'main';
			}
			return new mw.Api().get( params ).then( function ( r ) {
				var map = {};
				( r.query.pages || [] ).forEach( function ( p ) { map[ p.title ] = p; } );
				return function ( name ) {
					var p = map[ norm( name ) ];
					return p && !p.missing && p.imageinfo ? p : null;
				};
			} );
		}

		function setPlaying( s, playing ) {
			if ( playing ) { s.player.play(); } else { s.player.pause(); }
			s.playBtn.textContent = playing ? 'Pause' : 'Play';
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

		function buildControls( el, s, character, forcePlay ) {
			var player = s.player,
				data = player.skeleton.data,
				clips = spineHelpers.parseList( el.dataset.animations ),
				current = el.dataset.animation || ( data.findAnimation( 'idle' ) ? 'idle' : data.animations[ 0 ].name ),
				bar = document.createElement( 'div' ),
				name = function ( x ) { return [ x.name, x.name ]; };

			if ( clips.length && clips.indexOf( current ) < 0 ) { current = clips[ 0 ]; }
			bar.className = 'spine-controls';
			s.playBtn = document.createElement( 'button' );
			s.playBtn.type = 'button';
			s.playBtn.className = 'cdx-button';
			s.playBtn.addEventListener( 'click', function () {
				s.sysPaused = false;
				s.userPaused = s.playBtn.textContent === 'Pause';
				setPlaying( s, !s.userPaused );
			} );
			bar.appendChild( s.playBtn );
			bar.appendChild( select( 'Animation', ( clips.length ? clips.map( function ( c ) { return [ c, c ]; } ) : data.animations.map( name ) ), current, function ( v ) {
				player.setAnimation( v, true );
				el.setAttribute( 'aria-label', character + ' – ' + v );
			} ) );
			bar.appendChild( select( 'Skin', data.skins.map( name ), el.dataset.skin || 'default', function ( v ) {
				player.skeleton.setSkinByName( v );
				player.skeleton.setSlotsToSetupPose();
			} ) );
			bar.appendChild( select( 'Speed', [ [ '0.25', '0.25×' ], [ '0.5', '0.5×' ], [ '1', '1×' ], [ '2', '2×' ] ], '1', function ( v ) {
				player.speed = parseFloat( v ); // private in TypeScript, plain property in the pinned build
			} ) );
			bar.appendChild( openButton( el ) );
			licenseLink( bar );
			el.appendChild( bar );
			el.setAttribute( 'role', 'region' );
			el.setAttribute( 'aria-label', character + ' – ' + current );
			// Reduced motion: start paused on frame 0, unless the reader pressed "Load animation".
			s.userPaused = reduced && !forcePlay;
			setPlaying( s, !s.userPaused );
			if ( s.userPaused ) { player.skeleton.setToSetupPose(); }
		}

		function start( el, forcePlay ) {
			if ( states.has( el ) ) { return; }
			states.set( el, null ); // started, player not ready yet
			var files = spineHelpers.filesFor( el.dataset );
			if ( files.error ) { showError( el, files.error ); return; }
			var stage = newStage( el ), character, urls;

			Promise.all( [ loadRuntime(), lookup( [ files.skeleton, files.atlas ], true ) ] ).then( function ( r ) {
				var skel = r[ 1 ]( files.skeleton ), atlas = r[ 1 ]( files.atlas );
				if ( !skel || !atlas ) {
					throw new Error( 'File not found: ' + [ !skel && files.skeleton, !atlas && files.atlas ].filter( Boolean ).join( ', ' ) );
				}
				character = spineHelpers.characterFrom( skel.revisions && skel.revisions[ 0 ].slots.main.content,
					files.skeleton.replace( /^Crk_/, '' ).replace( /\.[^.]+$/, '' ) );
				urls = { skel: skel.imageinfo[ 0 ].url, atlas: atlas.imageinfo[ 0 ].url };
				return fetch( urls.atlas );
			} ).then( function ( resp ) {
				if ( !resp.ok ) { throw new Error( 'Cannot read atlas ' + files.atlas ); }
				return resp.text();
			} ).then( function ( text ) {
				var pages = spineHelpers.atlasPages( text );
				return lookup( [].concat.apply( [], pages.map( spineHelpers.textureCandidates ) ) ).then( function ( find ) {
					var raw = {}, dir = urls.atlas.slice( 0, urls.atlas.lastIndexOf( '/' ) );
					pages.forEach( function ( page ) {
						var hit = spineHelpers.textureCandidates( page ).map( function ( n ) { return find( n ); } ).filter( Boolean )[ 0 ];
						if ( !hit ) {
							throw new Error( 'Texture not found, tried: ' + spineHelpers.textureCandidates( page ).join( ', ' ) );
						}
						raw[ dir + '/' + page ] = hit.imageinfo[ 0 ].url;
					} );
					return raw;
				} );
			} ).then( function ( raw ) {
				play( el, stage, { skel: urls.skel, skelName: files.skeleton, atlas: urls.atlas }, raw, character, forcePlay );
			} ).catch( function ( e ) { showError( el, e.message || String( e ) ); } );
		}

		// Build the player in a fresh stage. urls: { skel, skelName, atlas }; raw: rawDataURIs.
		function play( el, stage, urls, raw, character, forcePlay ) {
			var cfg = {
				atlasUrl: urls.atlas,
				rawDataURIs: raw,
				showControls: false,
				alpha: true,
				backgroundColor: '#00000000',
				premultipliedAlpha: false, // Crk_ textures are straight alpha (R11)
				success: function ( player ) {
					var s = { player: player, inView: true, userPaused: false, sysPaused: false };
					states.set( el, s );
					stage.querySelector( 'canvas' ).setAttribute( 'aria-hidden', 'true' );
					var list = spineHelpers.parseList( el.dataset.animations );
					if ( !el.dataset.animation && player.skeleton.data.findAnimation( 'idle' ) && ( !list.length || list.indexOf( 'idle' ) >= 0 ) ) {
						player.setAnimation( 'idle', true );
					}
					buildControls( el, s, character, forcePlay );
				},
				error: function ( p, msg ) { showError( el, msg ); }
			};
			cfg[ /\.json$/i.test( urls.skelName ) ? 'jsonUrl' : 'skelUrl' ] = urls.skel;
			if ( el.dataset.animation ) { cfg.animation = el.dataset.animation; }
			if ( el.dataset.animations ) { cfg.animations = spineHelpers.parseList( el.dataset.animations ); }
			if ( el.dataset.skin ) { cfg.skin = el.dataset.skin; }
			new window.spine.SpinePlayer( stage, cfg );
		}

		// Local files: no Crk_ rule, no file-page lookup, nothing sent to the wiki (FR-020).
		// Missing parts leave the player as it was (FR-021).
		function openLocal( el, files ) {
			var by = {}, names = files.map( function ( f ) { by[ f.name ] = f; return f.name; } ),
				first = spineHelpers.localCheck( names );
			Promise.resolve( first.atlas && by[ first.atlas ].text() ).then( function ( text ) {
				var r = spineHelpers.localCheck( names, text );
				if ( r.missing.length ) { throw new Error( 'Cannot open these files, missing: ' + r.missing.join( ', ' ) ); }
				return loadRuntime().then( function () { return r; } );
			} ).then( function ( r ) {
				var old = states.get( el ), raw = {}, blob = function ( n ) { return URL.createObjectURL( by[ n ] ); };
				// 3.8 SpinePlayer has no dispose(); stop its render loop before the stage is replaced.
				if ( old ) { old.player.stopRendering(); }
				( blobs.get( el ) || [] ).forEach( function ( u ) { URL.revokeObjectURL( u ); } );
				states.set( el, null );
				// The player asks for <atlas dir>/<page>; a fixed dir keeps every path in the map.
				raw[ 'local/' + r.skeleton ] = blob( r.skeleton );
				raw[ 'local/' + r.atlas ] = blob( r.atlas );
				r.pages.forEach( function ( p ) { raw[ 'local/' + p ] = blob( p ); } );
				blobs.set( el, Object.keys( raw ).map( function ( k ) { return raw[ k ]; } ) );
				play( el, newStage( el ), { skel: 'local/' + r.skeleton, skelName: r.skeleton, atlas: 'local/' + r.atlas }, raw,
					r.skeleton.replace( /\.[^.]+$/, '' ), true );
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
					if ( s ) {
						s.inView = e.isIntersecting;
						if ( !e.isIntersecting ) { systemPause( s ); } else if ( !document.hidden ) { systemResume( s ); }
					} else if ( !mobile && e.isIntersecting ) {
						start( e.target, false );
					}
				} );
			} );
			els.forEach( function ( el ) {
				if ( !el.dataset.skeleton ) { // empty {{Spine}}: only the open button, no runtime load (FR-004)
					el.textContent = '';
					el.classList.add( 'spine-started' );
					el.appendChild( openBar( el ) );
					return;
				}
				observer.observe( el );
				if ( mobile ) {
					var btn = document.createElement( 'button' );
					btn.type = 'button';
					btn.className = 'cdx-button';
					btn.textContent = 'Load animation';
					btn.addEventListener( 'click', function () { start( el, true ); } );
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
