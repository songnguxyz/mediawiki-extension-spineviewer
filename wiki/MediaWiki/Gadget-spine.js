/* Spine gadget wrapper (wiki content licence). Reaches the Spine runtime only through window.spine. */
var spineHelpers = {
	// Names come from the template's data- attributes; both must start with Crk_ (FR-002).
	filesFor: function ( d ) {
		var bad = [ d.skeleton, d.atlas ].filter( function ( n ) { return !/^Crk_/.test( n || '' ); } );
		if ( bad.length ) {
			return { error: 'Spine files must be named Crk_…: ' + bad.map( function ( n ) { return n || '(empty)'; } ).join( ', ' ) };
		}
		return { skeleton: d.skeleton, atlas: d.atlas };
	},
	// Atlas pages: the first non-blank line and every non-blank line after a blank line.
	atlasPages: function ( text ) {
		var pages = [], first = true;
		text.split( /\r?\n/ ).forEach( function ( line ) {
			if ( !line.trim() ) { first = true; } else if ( first ) { pages.push( line.trim() ); first = false; }
		} );
		return pages;
	},
	textureCandidates: function ( page ) { return [ 'Crk_' + page, page ]; },
	characterFrom: function ( wikitext, fallback ) {
		var m = /\|\s*character\s*=\s*([^|}]*)/.exec( wikitext || '' );
		return ( m && m[ 1 ].trim() ) || fallback;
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
			runtime, observer;

		function loadRuntime() {
			runtime = runtime || mw.loader.using( 'ext.gadget.spine-runtime-38' );
			return runtime;
		}

		function showError( el, msg ) {
			var p = document.createElement( 'p' );
			p.className = 'spine-player-error';
			p.setAttribute( 'role', 'alert' );
			p.textContent = msg;
			el.textContent = '';
			el.appendChild( p );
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
			el.textContent = '';
			var stage = document.createElement( 'div' ), character, urls;
			stage.className = 'spine-stage';
			el.appendChild( stage );
			el.classList.add( 'spine-started' );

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
				cfg[ /\.json$/i.test( files.skeleton ) ? 'jsonUrl' : 'skelUrl' ] = urls.skel;
				if ( el.dataset.animation ) { cfg.animation = el.dataset.animation; }
				if ( el.dataset.animations ) { cfg.animations = spineHelpers.parseList( el.dataset.animations ); }
				if ( el.dataset.skin ) { cfg.skin = el.dataset.skin; }
				new window.spine.SpinePlayer( stage, cfg );
			} ).catch( function ( e ) { showError( el, e.message || String( e ) ); } );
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
				observer.observe( el );
				if ( mobile ) {
					var btn = document.createElement( 'button' );
					btn.type = 'button';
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
