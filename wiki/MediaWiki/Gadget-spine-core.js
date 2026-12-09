/* Spine gadget core (wiki content licence). Reaches a Spine runtime only through mw.spine.runtimes[branch].
 *
 * The zoom, pan and Save PNG code is adapted from SKeyDB (https://github.com/dansa/SKeyDB),
 * src/features/database/sprite/, ported from React and TypeScript to plain DOM and ES2017.
 *
 * MIT License
 *
 * Copyright (c) 2026 dansa and SKeyDB contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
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
	},
	// Background choices of the picker; null is transparent. Custom takes the picked colour.
	BACKGROUNDS: { transparent: null, light: '#ffffff', dark: '#202122' },
	// Clips grouped by the text before the first "/": ungrouped first, groups in first-seen order (FR-020a).
	groupClips( clips ) {
		const ungrouped = [];
		const groups = new Map();
		for ( const name of clips ) {
			const slash = name.indexOf( '/' );
			if ( slash <= 0 ) { ungrouped.push( name ); continue; }
			const label = name.slice( 0, slash );
			if ( !groups.has( label ) ) { groups.set( label, { label, clips: [] } ); }
			groups.get( label ).clips.push( name );
		}
		return ( ungrouped.length ? [ { label: null, clips: ungrouped } ] : [] ).concat( Array.from( groups.values() ) );
	},
	// "group/name" skins grouped by what comes before the last "/"; plain skins form the group "" and come first.
	// Empty when no skin has a group, so such skeletons keep a plain picker.
	groupSkins( names ) {
		const groups = new Map();
		for ( const value of names ) {
			const slash = value.lastIndexOf( '/' );
			const name = slash > 0 ? value.slice( 0, slash ) : '';
			if ( !groups.has( name ) ) { groups.set( name, { name, skins: [] } ); }
			groups.get( name ).skins.push( { value, label: slash > 0 ? value.slice( slash + 1 ) : value } );
		}
		const list = Array.from( groups.values() ).sort( ( a, b ) => ( a.name === '' ? 0 : 1 ) - ( b.name === '' ? 0 : 1 ) );
		return list.some( ( g ) => g.name !== '' ) ? list : [];
	},
	// Skins to merge in order: "default" if present, then each group's pick (later wins). picks: group name -> skin name.
	skinCombo( names, groups, picks ) {
		const out = names.includes( 'default' ) ? [ 'default' ] : [];
		for ( const g of groups ) {
			const pick = picks[ g.name ];
			if ( pick && names.includes( pick ) && !out.includes( pick ) ) { out.push( pick ); }
		}
		return out;
	},
	// "group/name,..." -> { picks: group name -> skin, dropped: entries ignored }. Unknown, badly named, over 32 or
	// "default" entries are dropped (default is always the base, so it is dropped silently); the last of a group wins.
	parseParts( text, skinNames, groups ) {
		const picks = {};
		const dropped = [];
		spineHelpers.parseList( text ).forEach( ( part, i ) => {
			if ( part === 'default' ) { return; }
			const group = groups.find( ( g ) => g.skins.some( ( k ) => k.value === part ) );
			if ( i >= 32 || !skinNames.includes( part ) || !part.split( '/' ).every( ( x ) => spineHelpers.checkName( x ) ) || !group ) {
				dropped.push( part );
			} else {
				picks[ group.name ] = part;
			}
		} );
		return { picks, dropped };
	},
	// Combination -> "a/b,c/d" in group order; empty groups and "default" left out.
	serialiseParts( groups, picks ) {
		return groups.map( ( g ) => picks[ g.name ] ).filter( ( v ) => v && v !== 'default' ).join( ',' );
	},
	// "#spine-<n>=<set>:<p1>,<p2>&spine-<m>=..." -> [ { n, set, parts } ] with parts as the plain comma text (R3).
	parseLink( hash ) {
		const out = [];
		for ( const item of String( hash || '' ).replace( /^#/, '' ).split( '&' ) ) {
			const m = /^spine-([1-9]\d*)=([^:]*):(.*)$/.exec( item );
			if ( !m ) { continue; }
			try {
				out.push( { n: Number( m[ 1 ] ), set: decodeURIComponent( m[ 2 ] ), parts: m[ 3 ].split( ',' ).map( decodeURIComponent ).join( ',' ) } );
			} catch ( e ) { /* bad percent-escape: ignore this entry */ }
		}
		return out;
	},
	// Inverse of parseLink for one player: partsText is the comma text of the combination.
	linkFor( n, set, partsText ) {
		return `#spine-${ n }=${ encodeURIComponent( set ) }:${ spineHelpers.parseList( partsText ).map( encodeURIComponent ).join( ',' ) }`;
	},
	// One part in every group, never "None" and never "default"; rand() is in [ 0, 1 ).
	randomPicks( groups, rand ) {
		const picks = {};
		for ( const g of groups ) {
			const skins = g.skins.filter( ( k ) => k.value !== 'default' );
			if ( skins.length ) { picks[ g.name ] = skins[ Math.floor( rand() * skins.length ) ].value; }
		}
		return picks;
	},
	// Seconds as text for the position slider: two decimals, never negative.
	formatTime( t ) { return ( Math.round( Math.max( 0, t || 0 ) * 100 ) / 100 ).toFixed( 2 ); },
	clampZoom( zoom ) { return Math.min( 8, Math.max( 0.5, zoom ) ); },
	// Zoom by a factor while a point of the stage follows the pointer (wheel, pinch, drag). Points are pixels from the centre.
	transformView( view, multiplier, from, to ) {
		const zoom = spineHelpers.clampZoom( view.zoom * multiplier );
		const ratio = zoom / view.zoom;
		return { zoom, x: to.x - ( from.x - view.x ) * ratio, y: to.y - ( from.y - view.y ) * ratio };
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
			'spine-local-missing': 'Can\'t open these files. Missing: $1',
			'spine-zoom-in': 'Zoom in', 'spine-zoom-out': 'Zoom out', 'spine-zoom-reset': 'Reset view',
			'spine-position': 'Position', 'spine-position-value': '$1 / $2 s',
			'spine-background': 'Background', 'spine-background-transparent': 'Transparent',
			'spine-background-light': 'Light', 'spine-background-dark': 'Dark', 'spine-background-custom': 'Custom color',
			'spine-fullscreen': 'Full screen', 'spine-loop': 'Loop', 'spine-more': 'More', 'spine-save-png': 'Save PNG',
			'spine-ungrouped': 'Other', 'spine-skin-none': 'None', 'spine-control-current': '$1: $2',
			'spine-set': 'Set', 'spine-builder-groups': 'Parts', 'spine-builder-none': 'None',
			'spine-builder-unavailable': 'The builder could not be loaded.', 'spine-builder-copy-link': 'Copy link',
			'spine-builder-copy-wikitext': 'Copy wikitext', 'spine-builder-copied': 'Copied.', 'spine-builder-copy-manual': 'Copy this text by hand:',
			'spine-builder-random': 'Random', 'spine-builder-reset': 'Reset',
			'spine-skin-empty': 'Nothing to show yet. Pick skins to dress the character.',
			'spine-stage-hint': 'Animation view. Press the pointer on it, then scroll to zoom and drag to move. Double-click to reset.',
			'spine-save-loop': 'Save loop', 'spine-export-title': 'Save animation', 'spine-export-format': 'Format',
			'spine-export-scale': 'Scale', 'spine-export-scale-size': '$1 × $2 px', 'spine-export-crop': 'Crop to the image',
			'spine-export-aa': 'Anti-aliasing', 'spine-export-aa-off': 'Off', 'spine-export-aa-used': 'Anti-aliasing: $1x used',
			'spine-export-colour-dither': 'Colour dither', 'spine-export-alpha-threshold': 'Alpha threshold',
			'spine-export-alpha-dither': 'Alpha dither', 'spine-export-reset': 'Reset to defaults',
			'spine-export-fps': 'Frames per second',
			'spine-export-background': 'Background', 'spine-export-start': 'Save', 'spine-export-cancel': 'Cancel',
			'spine-export-progress': 'Saving… $1%', 'spine-export-failed': 'Saving failed: $1',
			'spine-export-webp-browser': 'This browser cannot save WebP. Use APNG instead.',
			'spine-export-webm-browser': 'This browser cannot record WebM. Use APNG instead.',
			'spine-export-webm-background': 'WebM needs a background that is not transparent. Pick a light, dark, or custom background to save WebM.',
			'spine-export-too-long': 'The animation is too long to save (30 seconds at most).',
			'spine-export-too-large': 'The result would be too large to save. Pick a smaller scale.',
			'spine-export-hidden-tab': 'Saving stopped because the tab was hidden.'
		};
		// Per-branch player differences (research E5); one row per supported branch (constitution III).
		const ADAPTERS = {
			'3.8': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop( p ) { p.stopRendering(); } },
			// 4.1 reads every rawDataURIs entry of a skeleton or atlas as a data: URI (no blob: URLs); textures may stay blob:.
			'4.1': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', inline: true, stop( p ) { p.dispose(); } },
			'4.2': { skel: 'skelUrl', json: 'jsonUrl', atlas: 'atlasUrl', stop( p ) { p.dispose(); } }
		};
		const reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
		const states = new Map(); // placeholder -> { player, branch, inView, userPaused, sysPaused, playBtn }
		const blobs = new Map(); // placeholder -> object URLs of its local files
		const files = new Map(); // URL -> promise of Blob
		const runtimes = {}; // branch -> promise of { spine, notice, release }
		const seen = new Map(); // placeholder -> last isIntersecting
		const loads = new Map(); // placeholder -> counter of its latest start; an older load that ends later is dropped
		const lastPick = new Map(); // placeholder -> { set, link } of its latest start, for Retry
		const carries = new Map(); // placeholder -> controls kept across a set switch
		const FITTED = { zoom: 1, x: 0, y: 0 };
		let sources, dialog, observer, exporter, builder;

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
		let runtimeQueue = Promise.resolve();
		function loadRuntime( branch ) {
			mw.spine = mw.spine || {};
			mw.spine.runtimes = mw.spine.runtimes || {};
			const again = () => { delete runtimes[ branch ]; };
			if ( runtimes[ branch ] ) { return runtimes[ branch ]; }
			// Every runtime page declares a global `var spine`, and 3.8 extends one that already exists, so a
			// 3.8 page run after a 4.x page mixes the two. Run the pages one at a time, each on a cleared global.
			const run = () => {
				window.spine = undefined;
				return Promise.race( [ mw.loader.getScript( `${ RAW }MediaWiki:Spine-runtime-${ branch }.js` ),
					new Promise( ( ok, no ) => { setTimeout( no, TIMEOUT ); } ) ] );
			};
			runtimeQueue = runtimeQueue.then( run, run );
			runtimes[ branch ] = runtimeQueue.then( () => {
				const entry = mw.spine.runtimes[ branch ];
				if ( !entry || !entry.spine ) { throw err( 'spine-unavailable', [], again ); }
				if ( entry.notice ) { console.info( entry.notice ); }
				return entry;
			}, () => { throw err( 'spine-unavailable', [], again ); } );
			return runtimes[ branch ];
		}

		// Raw page of the home wiki, run as a script, with the same timeout as the runtimes.
		const loadPage = ( title ) => Promise.race( [ mw.loader.getScript( `${ RAW }${ title }` ),
			new Promise( ( ok, no ) => { setTimeout( no, TIMEOUT ); } ) ] );

		// FR-023/FR-018: licence link in the "⋯" menu of the player's branch; one shared <dialog>, made on first click.
		function licenseLink( entry ) {
			const a = document.createElement( 'a' );
			const page = `MediaWiki:Spine-runtimes-license-${ entry.release }`;
			const url = home ? mw.util.getUrl( page ) : `https://${ HOME }/wiki/${ page }`;
			a.className = 'cdx-button cdx-button--weight-quiet spine-menu__item spine-license-link';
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
					dialog.opener = a.closest( 'details' ).querySelector( 'summary' ); // the menu closes, so focus returns to its button
					dialog.showModal();
				} );
			} else {
				a.href = url;
			}
			return a;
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
		function openButton( el, className ) {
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
			btn.className = className || 'cdx-button';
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
			el.classList.remove( 'spine-ready', 'spine-builder' );
			if ( setList( el ).length > 1 ) { el.appendChild( setBar( el ) ); } // the Set menu stays usable
			el.appendChild( errorBox( e.message || String( e ) ) );
			if ( e.retry ) {
				const btn = document.createElement( 'button' );
				btn.type = 'button';
				btn.className = 'cdx-button';
				btn.textContent = msg( 'spine-retry' );
				btn.addEventListener( 'click', () => {
					e.retry();
					states.delete( el );
					start( el, true, lastPick.get( el ) );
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
			el.classList.remove( 'spine-ready', 'spine-builder' );
			return stage;
		}

		function make( tag, className, text ) {
			const node = document.createElement( tag );
			if ( className ) { node.className = className; }
			if ( text !== undefined ) { node.textContent = text; }
			return node;
		}

		// Plain 20x20 icons (paths drawn here, no icon library on the wiki).
		const ICONS = {
			play: 'M5 3l12 7-12 7z', pause: 'M4 3h4v14H4zM12 3h4v14h-4z', expand: 'M16 7l-6 6-6-6z',
			zoomOut: 'M4 9h12v2H4z', zoomIn: 'M9 4h2v5h5v2h-5v5H9v-5H4V9h5z',
			full: 'M3 3h6v2H5v4H3zM11 3h6v6h-2V5h-4zM3 11h2v4h4v2H3zM15 11h2v6h-6v-2h4z',
			exitFull: 'M7 3h2v6H3V7h4zM11 3h2v4h4v2h-6zM3 11h6v6H7v-4H3zM11 11h6v2h-4v4h-2z',
			more: 'M2 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
		};

		function icon( name ) {
			const svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
			const path = document.createElementNS( 'http://www.w3.org/2000/svg', 'path' );
			svg.setAttribute( 'class', 'spine-icon' );
			svg.setAttribute( 'viewBox', '0 0 20 20' );
			svg.setAttribute( 'aria-hidden', 'true' );
			path.setAttribute( 'd', ICONS[ name ] );
			svg.appendChild( path );
			return svg;
		}

		function setIcon( btn, name ) { btn.querySelector( 'svg' ).replaceWith( icon( name ) ); }

		function iconButton( name, label, onclick ) {
			const btn = make( 'button', 'cdx-button cdx-button--icon-only' );
			btn.type = 'button';
			btn.setAttribute( 'aria-label', label );
			btn.title = label;
			btn.appendChild( icon( name ) );
			btn.addEventListener( 'click', onclick );
			return btn;
		}

		function showPlaying( s, playing ) {
			const label = msg( playing ? 'spine-pause' : 'spine-play' );
			setIcon( s.playBtn, playing ? 'pause' : 'play' );
			s.playBtn.setAttribute( 'aria-label', label );
			s.playBtn.title = label;
		}

		function setPlaying( s, playing ) {
			s.playing = playing;
			if ( playing ) { s.player.play(); } else { s.player.pause(); }
			showPlaying( s, playing );
		}

		function systemPause( s ) {
			if ( !s.userPaused && !s.sysPaused ) { s.sysPaused = true; setPlaying( s, false ); }
		}

		function systemResume( s ) {
			if ( s.sysPaused ) { s.sysPaused = false; setPlaying( s, true ); }
		}

		// Stop the render loop (and the builder's observers) before the stage is replaced.
		function stopState( s ) {
			ADAPTERS[ s.branch ].stop( s.player );
			if ( s.dispose ) { s.dispose(); }
		}

		// Stop the render loop and show the failure (the open button stays, FR-021).
		function stopWith( s, text ) {
			stopState( s );
			states.delete( s.el );
			showError( s.el, new Error( text ) );
		}

		// Pose the skeleton at a time of the current clip. A paused player does not redraw by itself.
		function poseAt( s, time ) {
			const p = s.player;
			p.skeleton.setToSetupPose();
			p.animationState.getCurrent( 0 ).trackTime = time;
			p.animationState.update( 0 );
			p.animationState.apply( p.skeleton );
			p.skeleton.updateWorldTransform( s.entry.spine.Physics ? s.entry.spine.Physics.pose : undefined );
		}

		// Play a clip and fit the stage to it. SpinePlayer measures the clip's bounds on every setAnimation. A skin
		// that draws nothing (a dress-up rig before any pick) has infinite bounds: 4.x calls showError, which throws,
		// and 3.8 returns nonsense. So the call runs with showError muted, and when the viewport is unusable the clip
		// is set again with the skeleton's own box as an explicit viewport, which none of the three builds measures.
		function showClip( s, clip, keepTime ) {
			const p = s.player;
			const view = p.config.viewport;
			const cur = p.animationState.getCurrent( 0 );
			const time = cur ? cur.trackTime : 0;
			const run = () => {
				p.showError = () => {};
				try { p.setAnimation( clip, s.loop ); } finally { delete p.showError; }
			};
			const usable = ( v ) => [ v.x, v.y, v.width, v.height ].every( Number.isFinite ) && v.width > 0 && v.height > 0;
			run();
			s.empty = !usable( p.currentViewport );
			if ( s.empty ) {
				if ( p.skeleton.data.skins.length < 2 ) { stopWith( s, `Animation bounds are invalid: ${ clip }` ); return; }
				const d = p.skeleton.data;
				const box = d.width > 0 && d.height > 0 ? d : { x: -256, y: -256, width: 512, height: 512 };
				Object.assign( view, { x: box.x, y: box.y, width: box.width, height: box.height } );
				run();
				[ 'x', 'y', 'width', 'height' ].forEach( ( k ) => delete view[ k ] );
			}
			s.hint.hidden = !s.empty;
			if ( keepTime ) { poseAt( s, time ); }
		}

		// Dress a skeleton in the merge of the named skins (Skin.addSkin: later ones win).
		function wear( entry, skeleton, names ) {
			let skin;
			if ( names.length === 1 ) {
				skin = skeleton.data.findSkin( names[ 0 ] );
			} else {
				skin = new entry.spine.Skin( 'combined' );
				names.forEach( ( name ) => skin.addSkin( skeleton.data.findSkin( name ) ) );
			}
			skeleton.setSkin( skin );
			skeleton.setSlotsToSetupPose();
		}

		// Wear the merge of the named skins on the stage and refit it.
		function setSkin( s, names, refit ) {
			wear( s.entry, s.player.skeleton, names );
			if ( refit ) { showClip( s, s.clip, true ); }
		}

		// Zoom and pan go through the scene camera, so the picture stays sharp. Every frame the player fits the
		// camera to the skeleton and calls begin(), so the view is applied there. Save PNG sets s.exporting.
		function installView( s ) {
			const renderer = s.player.sceneRenderer;
			const begin = renderer.begin;
			renderer.begin = function () {
				if ( !s.exporting ) {
					const canvas = s.player.canvas;
					const k = canvas.width / ( canvas.clientWidth || 1 ); // canvas pixels per CSS pixel
					const height = canvas.clientHeight || 1;
					const pad = s.pad || { top: 0, bottom: 0 }; // at 100% the skeleton fits between the control rows
					this.camera.zoom /= s.view.zoom * Math.max( 0.3, ( height - pad.top - pad.bottom ) / height );
					this.camera.position.x -= s.view.x * k * this.camera.zoom;
					this.camera.position.y += ( s.view.y + ( pad.top - pad.bottom ) / 2 ) * k * this.camera.zoom;
				}
				return begin.apply( this, arguments );
			};
		}

		function showZoom( s ) {
			const text = `${ Math.round( s.view.zoom * 100 ) }%`;
			s.zoomReset.textContent = text;
			s.zoomReset.setAttribute( 'aria-label', msg( 'spine-control-current', [ msg( 'spine-zoom-reset' ), text ] ) );
			s.stage.toggleAttribute( 'data-zoomed', s.view.zoom !== 1 || !!s.view.x || !!s.view.y );
		}

		// Wheel (only once the stage has focus, so the page still scrolls), mouse drag, touch, double click and keys.
		function bindView( s ) {
			const stage = s.stage;
			let drag = null;
			let touch;
			const set = ( view ) => { s.view = view; showZoom( s ); };
			const center = () => {
				const b = stage.getBoundingClientRect();
				return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
			};
			const gesture = ( e ) => {
				const [ a, b ] = Array.from( e.touches );
				if ( !a ) { return undefined; }
				if ( !b ) { return { ids: String( a.identifier ), x: a.clientX, y: a.clientY, distance: 0 }; }
				return { ids: `${ a.identifier },${ b.identifier }`, x: ( a.clientX + b.clientX ) / 2, y: ( a.clientY + b.clientY ) / 2,
					distance: Math.hypot( a.clientX - b.clientX, a.clientY - b.clientY ) };
			};
			const track = ( e ) => { touch = gesture( e ); };
			const end = ( e ) => { if ( drag && drag.id === e.pointerId ) { drag = null; } };
			stage.addEventListener( 'pointerdown', ( e ) => {
				if ( e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary ) { return; }
				drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
				stage.setPointerCapture( e.pointerId );
			} );
			stage.addEventListener( 'pointermove', ( e ) => {
				if ( drag && drag.id === e.pointerId ) {
					set( { zoom: s.view.zoom, x: s.view.x + e.clientX - drag.x, y: s.view.y + e.clientY - drag.y } );
					drag.x = e.clientX;
					drag.y = e.clientY;
				}
			} );
			stage.addEventListener( 'pointerup', end );
			stage.addEventListener( 'pointercancel', end );
			stage.addEventListener( 'dblclick', () => set( FITTED ) );
			stage.addEventListener( 'wheel', ( e ) => {
				if ( document.activeElement !== stage || e.ctrlKey || e.metaKey || e.shiftKey ||
					!e.deltaY || Math.abs( e.deltaX ) > Math.abs( e.deltaY ) ) { return; }
				e.preventDefault();
				const c = center();
				const at = { x: e.clientX - c.x, y: e.clientY - c.y };
				const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
				set( spineHelpers.transformView( s.view, Math.exp( -e.deltaY * unit * 0.0015 ), at, at ) );
			}, { passive: false } );
			// One finger scrolls the page while the view is fitted; two fingers always zoom and move.
			stage.addEventListener( 'touchstart', track, { passive: true } );
			stage.addEventListener( 'touchend', track, { passive: true } );
			stage.addEventListener( 'touchcancel', track, { passive: true } );
			stage.addEventListener( 'touchmove', ( e ) => {
				const prev = touch;
				const next = gesture( e );
				touch = next;
				if ( !prev || !next || prev.ids !== next.ids || !e.cancelable ) { return; }
				const pinch = prev.distance > 0 && next.distance > 0;
				if ( !pinch && s.view.zoom <= 1 ) { return; }
				e.preventDefault();
				const c = center();
				set( spineHelpers.transformView( s.view, pinch ? next.distance / prev.distance : 1,
					{ x: prev.x - c.x, y: prev.y - c.y }, { x: next.x - c.x, y: next.y - c.y } ) );
			}, { passive: false } );
			stage.addEventListener( 'keydown', ( e ) => {
				if ( e.target !== stage || e.ctrlKey || e.metaKey || e.altKey ) { return; }
				const pan = { ArrowLeft: [ 24, 0 ], ArrowRight: [ -24, 0 ], ArrowUp: [ 0, 24 ], ArrowDown: [ 0, -24 ] }[ e.key ];
				if ( pan ) {
					set( { zoom: s.view.zoom, x: s.view.x + pan[ 0 ], y: s.view.y + pan[ 1 ] } );
				} else if ( e.key === '+' || e.key === '=' || e.key === '-' ) {
					set( Object.assign( {}, s.view, { zoom: spineHelpers.clampZoom( s.view.zoom * ( e.key === '-' ? 0.8 : 1.25 ) ) } ) );
				} else if ( e.key === '0' ) {
					set( FITTED );
				} else {
					return;
				}
				e.preventDefault();
			} );
		}

		function closeMenu( details ) {
			details.querySelector( 'summary' ).focus();
			details.open = false;
		}

		// o: title, current (text), items [ { value, label, heading, keepOpen } ], selected, onPick, caption, panel,
		// noChevron, icon (menu of actions: just an icon), swatch( value ) (colour chip), extra (node appended to the list).
		// Returns { node, update( selected, current ) }. A <details>, so it opens without script.
		function menu( o ) {
			const details = make( 'details', 'spine-menu' );
			const summary = make( 'summary', 'cdx-button spine-menu__summary' );
			const value = make( 'span', 'spine-menu__value' );
			const list = make( 'div', 'spine-menu__list' );
			const buttons = [];
			summary.title = o.title;
			if ( o.panel ) { details.classList.add( 'spine-menu--panel' ); }
			if ( o.icon ) {
				summary.className = 'cdx-button cdx-button--icon-only spine-menu__summary';
				summary.setAttribute( 'aria-label', o.title );
				summary.appendChild( icon( o.icon ) );
			} else if ( o.caption ) { // a small caption over the value tells the menus apart without hovering
				const text = make( 'span', 'spine-menu__text' );
				text.append( make( 'span', 'spine-menu__caption', o.title ), value );
				summary.append( text, icon( 'expand' ) );
			} else {
				summary.appendChild( value );
				if ( !o.noChevron ) { summary.appendChild( icon( 'expand' ) ); }
			}
			list.setAttribute( 'role', 'group' );
			list.setAttribute( 'aria-label', o.title );
			list.appendChild( make( 'div', 'spine-menu__title', o.title ) );
			for ( const item of o.items || [] ) {
				if ( item.heading ) { list.appendChild( make( 'div', 'spine-menu__heading', item.heading ) ); continue; }
				const btn = make( 'button', 'cdx-button cdx-button--weight-quiet spine-menu__item' );
				btn.type = 'button';
				if ( o.swatch ) { btn.appendChild( o.swatch( item.value ) ); }
				btn.appendChild( make( 'span', '', item.label ) );
				btn.dataset.value = item.value;
				btn.addEventListener( 'click', () => {
					if ( !item.keepOpen ) { closeMenu( details ); }
					o.onPick( item.value );
				} );
				buttons.push( btn );
				list.appendChild( btn );
			}
			if ( o.extra ) { list.appendChild( o.extra ); }
			function update( selected, current ) {
				if ( o.icon ) { return; }
				buttons.forEach( ( b ) => b.setAttribute( 'aria-pressed', String( b.dataset.value === selected ) ) );
				summary.setAttribute( 'aria-label', msg( 'spine-control-current', [ o.title, current ] ) );
				if ( o.swatch ) { value.replaceChildren( o.swatch( selected ) ); } else { value.textContent = current; }
			}
			details.append( summary, list );
			details.addEventListener( 'keydown', ( e ) => {
				if ( e.key === 'Escape' && details.open ) {
					e.preventDefault();
					e.stopPropagation();
					closeMenu( details );
				}
			} );
			details.addEventListener( 'focusout', ( e ) => {
				if ( e.relatedTarget && !details.contains( e.relatedTarget ) ) { details.open = false; }
			} );
			details.addEventListener( 'toggle', () => { // one menu at a time within a player
				if ( details.open ) {
					details.closest( '.spine-player-placeholder' ).querySelectorAll( '.spine-menu[open]' ).forEach( ( d ) => {
						if ( d !== details ) { d.open = false; }
					} );
				}
			} );
			update( o.selected, o.current );
			return { node: details, update };
		}

		let fieldId = 0;

		// Skin picker of a dress-up rig: one select per group, at most one skin each, in a panel.
		function skinPanel( s ) {
			const panel = make( 'div', 'spine-skin-panel' );
			const combo = () => spineHelpers.skinCombo( s.skinNames, s.groups, s.picks );
			const current = () => combo().map( ( n ) => n.slice( n.lastIndexOf( '/' ) + 1 ) ).join( ', ' ) || msg( 'spine-skin-none' );
			const m = menu( { title: msg( 'spine-skin' ), caption: true, panel: true, extra: panel, current: current() } );
			const hasDefault = s.skinNames.includes( 'default' );
			for ( const g of s.groups ) {
				// "default" is always worn first, so it is the empty choice of the ungrouped skins
				const skins = g.name === '' ? g.skins.filter( ( k ) => k.value !== 'default' ) : g.skins;
				if ( !skins.length ) { continue; }
				const field = make( 'div', 'spine-skin-field' );
				const label = make( 'label', 'cdx-label__label__text', g.name || msg( 'spine-ungrouped' ) );
				const select = make( 'select', 'cdx-select' );
				const none = make( 'option', '', g.name === '' && hasDefault ? 'default' : msg( 'spine-skin-none' ) );
				none.value = '';
				select.appendChild( none );
				for ( const k of skins ) {
					const opt = make( 'option', '', k.label );
					opt.value = k.value;
					select.appendChild( opt );
				}
				select.id = `spine-skin-${ ++fieldId }`;
				label.htmlFor = select.id;
				select.value = s.picks[ g.name ] || '';
				select.addEventListener( 'change', () => {
					s.picks[ g.name ] = select.value;
					setSkin( s, combo(), true );
					m.update( undefined, current() );
				} );
				field.append( label, select );
				panel.appendChild( field );
			}
			return m.node;
		}

		function swatch( color ) {
			const chip = make( 'span', 'spine-chip' );
			chip.setAttribute( 'aria-hidden', 'true' );
			if ( color ) { chip.style.backgroundColor = color; } else { chip.dataset.transparent = ''; }
			return chip;
		}

		function backgroundMenu( s ) {
			const color = make( 'input', 'spine-color' );
			let pick = s.bgPick || 'transparent';
			const colorOf = ( k ) => ( k === 'custom' ? color.value : spineHelpers.BACKGROUNDS[ k ] );
			const label = ( k ) => msg( `spine-background-${ k }` );
			const m = menu( {
				title: msg( 'spine-background' ), noChevron: true,
				items: [ 'transparent', 'light', 'dark', 'custom' ].map( ( k ) => ( { value: k, label: label( k ), keepOpen: k === 'custom' } ) ),
				selected: pick, current: label( pick ), swatch: ( k ) => swatch( colorOf( k ) ), extra: color,
				onPick: ( k ) => apply( k )
			} );
			function apply( k ) {
				pick = s.bgPick = k;
				s.bgColor = color.value;
				s.bg = colorOf( k ) || null;
				s.stage.style.backgroundColor = s.bg || '';
				color.hidden = k !== 'custom';
				m.update( k, label( k ) );
			}
			color.type = 'color';
			color.value = s.bgColor || '#ffffff';
			color.setAttribute( 'aria-label', label( 'custom' ) );
			color.addEventListener( 'input', () => apply( 'custom' ) );
			apply( pick );
			return m.node;
		}

		// Menu of clips, with a heading per clip prefix (FR-004b).
		function clipMenu( s ) {
			const groups = spineHelpers.groupClips( s.clips );
			const items = [];
			for ( const g of groups ) {
				if ( groups.length > 1 ) { items.push( { heading: g.label === null ? msg( 'spine-ungrouped' ) : g.label } ); }
				g.clips.forEach( ( name ) => items.push( { value: name, label: name } ) );
			}
			const m = menu( { title: msg( 'spine-animation' ), caption: true, items, selected: s.clip, current: s.clip,
				onPick: ( v ) => {
					const restart = s.ended; // a clip that played once and stopped starts again
					s.clip = v;
					s.ended = false;
					showClip( s, v );
					s.el.setAttribute( 'aria-label', `${ s.label } – ${ v }` );
					m.update( v, v );
					if ( restart ) { s.userPaused = false; setPlaying( s, true ); }
				} } );
			return m.node;
		}

		// Loop, Save PNG, Open files from computer and the license: the actions not needed while watching.
		function moreMenu( s ) {
			const box = make( 'div', 'spine-menu__actions' );
			const m = menu( { title: msg( 'spine-more' ), icon: 'more', extra: box } );
			const item = ( text ) => make( 'button', 'cdx-button cdx-button--weight-quiet spine-menu__item', text );
			const loop = item( msg( 'spine-loop' ) );
			const png = item( msg( 'spine-save-png' ) );
			const gif = item( msg( 'spine-save-loop' ) );
			const link = licenseLink( s.entry );
			loop.type = png.type = gif.type = 'button';
			loop.setAttribute( 'aria-pressed', String( s.loop ) );
			loop.addEventListener( 'click', () => {
				s.loop = !s.loop;
				s.ended = false;
				loop.setAttribute( 'aria-pressed', String( s.loop ) );
				s.player.animationState.getCurrent( 0 ).loop = s.loop;
			} );
			png.addEventListener( 'click', () => { closeMenu( m.node ); openExport( s, 'png' ); } );
			gif.addEventListener( 'click', () => { closeMenu( m.node ); openExport( s, 'loop' ); } );
			link.addEventListener( 'click', () => closeMenu( m.node ) );
			box.append( loop, png, gif, openButton( s.el, 'cdx-button cdx-button--weight-quiet spine-menu__item' ), link );
			return m.node;
		}

		// The main set, then sets= without duplicates (FR-018).
		function setList( el ) {
			const main = el.dataset.set || 'default';
			return [ main ].concat( spineHelpers.parseList( el.dataset.sets ).filter( ( v, i, all ) => v !== main && all.indexOf( v ) === i ) );
		}

		// Set menu (FR-018): picking a set replaces the stage in place.
		function setMenu( el, current ) {
			const m = menu( { title: msg( 'spine-set' ), caption: true, items: setList( el ).map( ( v ) => ( { value: v, label: v } ) ),
				selected: current, current, onPick: ( v ) => { if ( v !== current ) { switchSet( el, v ); } } } );
			return m.node;
		}

		// A bar holding only the Set menu, for the stage while it loads or failed.
		function setBar( el ) {
			const bar = make( 'div', 'spine-controls spine-setbar' );
			const pick = lastPick.get( el );
			bar.appendChild( setMenu( el, ( pick && pick.set ) || setList( el )[ 0 ] ) );
			return bar;
		}

		// FR-019: stop this set's player, keep speed, loop, zoom and background, and start the picked set.
		function switchSet( el, set ) {
			const old = states.get( el );
			if ( old ) {
				carries.set( el, { speed: old.speed, loop: old.loop, view: old.view, bgPick: old.bgPick, bgColor: old.bgColor } );
				stopState( old );
			}
			states.delete( el );
			start( el, true, { set } );
		}

		// FR-024: slider over the current clip. Scrubbing poses the clip (paused while dragging, resumed after);
		// while it plays, a throttled frame loop moves the thumb. 3.8, 4.1 and 4.2 all have getCurrent(0), animation.duration
		// and getAnimationTime(), which is all this uses.
		function positionSlider( s ) {
			const box = make( 'div', 'spine-position' );
			const range = make( 'input', 'spine-position__range' );
			const text = make( 'span', 'spine-position__time' );
			range.type = 'range';
			range.min = '0';
			range.step = '0.01';
			range.value = '0';
			range.setAttribute( 'aria-label', msg( 'spine-position' ) );
			box.append( range, text );
			let wasPlaying = false;
			let dragging = false;
			const show = ( time, length ) => {
				const t = spineHelpers.formatTime( time );
				const l = spineHelpers.formatTime( length );
				range.max = String( length );
				range.value = String( time );
				text.textContent = msg( 'spine-position-value', [ t, l ] );
				range.setAttribute( 'aria-valuetext', text.textContent );
			};
			const sync = () => {
				const cur = s.player.animationState.getCurrent( 0 );
				if ( !cur ) { return; }
				const length = cur.animation.duration;
				show( Math.min( length, cur.getAnimationTime() ), length );
			};
			range.addEventListener( 'input', () => {
				const cur = s.player.animationState.getCurrent( 0 );
				if ( !cur ) { return; }
				if ( !dragging ) { dragging = true; wasPlaying = s.playing; if ( wasPlaying ) { setPlaying( s, false ); } }
				s.ended = false;
				const time = parseFloat( range.value );
				poseAt( s, time );
				show( time, cur.animation.duration );
			} );
			range.addEventListener( 'change', () => {
				dragging = false;
				if ( wasPlaying && !s.userPaused && !s.sysPaused ) { setPlaying( s, true ); }
				wasPlaying = false;
			} );
			let last = 0;
			const tick = ( now ) => {
				if ( states.get( s.el ) !== s ) { return; } // this player was replaced or stopped
				if ( now - last > 100 && !dragging && s.inView && !document.hidden ) { last = now; sync(); }
				requestAnimationFrame( tick );
			};
			sync();
			requestAnimationFrame( tick );
			return box;
		}

		// Two rows floating over the stage: Animation and Skin on top; play, speed | zoom, background, full screen, more below.
		function buildControls( s ) {
			const tools = make( 'div', 'spine-tools' );
			const top = make( 'div', 'spine-tools__row' );
			const bottom = make( 'div', 'spine-tools__row' );
			const left = make( 'div', 'spine-tools__group' );
			const right = make( 'div', 'spine-tools__group' );
			const skins = s.skinNames;
			const zoomBy = ( k ) => { s.view = Object.assign( {}, s.view, { zoom: spineHelpers.clampZoom( s.view.zoom * k ) } ); showZoom( s ); };

			s.playBtn = iconButton( 'pause', '', () => {
				s.sysPaused = false;
				s.userPaused = s.playing; // pressed while playing = pause
				if ( !s.userPaused && s.ended ) { s.ended = false; showClip( s, s.clip ); } // after a clip played once, play restarts it
				setPlaying( s, !s.userPaused );
			} );
			if ( setList( s.el ).length > 1 ) { top.appendChild( setMenu( s.el, s.set ) ); }
			top.appendChild( clipMenu( s ) );
			if ( s.groups.length && s.builder ) {
				// the builder's picture grids replace the drop-downs
			} else if ( s.groups.length ) {
				top.appendChild( skinPanel( s ) );
			} else if ( skins.length > 1 ) {
				const m = menu( { title: msg( 'spine-skin' ), caption: true, items: skins.map( ( n ) => ( { value: n, label: n } ) ),
					selected: s.skin, current: s.skin,
					onPick: ( v ) => { setSkin( s, [ v ], true ); m.update( v, v ); } } );
				top.appendChild( m.node );
			}
			s.zoomReset = make( 'button', 'cdx-button spine-zoom-reset' );
			s.zoomReset.type = 'button';
			s.zoomReset.title = msg( 'spine-zoom-reset' );
			s.zoomReset.addEventListener( 'click', () => { s.view = FITTED; showZoom( s ); } );
			const speed = menu( { title: msg( 'spine-speed' ), noChevron: true,
				items: [ '0.25', '0.5', '1', '2' ].map( ( v ) => ( { value: v, label: `${ v }×` } ) ), selected: String( s.speed ), current: `${ s.speed }×`,
				onPick: ( v ) => {
					s.speed = parseFloat( v );
					s.player.speed = s.speed; // private in TypeScript, plain property in the built player
					speed.update( v, `${ v }×` );
				} } );
			s.player.speed = s.speed;
			left.append( s.playBtn, speed.node );
			right.append( iconButton( 'zoomOut', msg( 'spine-zoom-out' ), () => zoomBy( 0.8 ) ), s.zoomReset,
				iconButton( 'zoomIn', msg( 'spine-zoom-in' ), () => zoomBy( 1.25 ) ), backgroundMenu( s ) );
			if ( document.fullscreenEnabled ) {
				s.fullBtn = iconButton( 'full', msg( 'spine-fullscreen' ), () => {
					if ( document.fullscreenElement === s.el ) { document.exitFullscreen(); } else { s.el.requestFullscreen(); }
				} );
				right.appendChild( s.fullBtn );
			}
			right.appendChild( moreMenu( s ) );
			bottom.append( left, positionSlider( s ), right );
			tools.append( top, bottom );
			s.el.appendChild( tools );
			showZoom( s );
			// The skeleton fits between the two rows; the skin panel and the empty-stage hint stay between them too.
			new ResizeObserver( () => {
				s.pad = { top: top.offsetHeight, bottom: bottom.offsetHeight };
				s.el.style.setProperty( '--spine-pad-top', `${ s.pad.top }px` );
				s.el.style.setProperty( '--spine-pad-bottom', `${ s.pad.bottom }px` );
			} ).observe( tools );
		}

		// Save PNG / Save loop: the export page (APNG, WebP, GIF, WebM muxers) is loaded when first needed, once.
		function openExport( s, kind ) {
			getExporter().then( ( ex ) => ex.open( {
				msg, kind, player: s.player, spine: s.entry.spine, branch: s.branch, clip: s.clip, speed: s.player.speed || 1,
				background: s.bg, backgrounds: spineHelpers.BACKGROUNDS, premultipliedAlpha: s.pma, name: `${ s.label } ${ s.clip }`,
				suspendView: ( on ) => { s.exporting = on; } // the export draws on the player's renderer without the stage's zoom and pan
			} ), () => mw.notify( msg( 'spine-unavailable' ), { type: 'error' } ) );
		}

		function getExporter() {
			exporter = exporter || loadPage( 'MediaWiki:Gadget-spine-export.js' ).then( () => {
				if ( !mw.spine.exporter ) { throw new Error( 'no export page' ); }
				return mw.spine.exporter;
			} ).catch( ( e ) => { exporter = null; throw e; } );
			return exporter;
		}

		// Builder page (layout=builder only): loaded after "Load SpineViewer", once; resolves to mw.spine.builder.
		function getBuilder() {
			builder = builder || loadPage( 'MediaWiki:Gadget-spine-builder.js' ).then( () => {
				if ( !mw.spine.builder ) { throw new Error( 'no builder page' ); }
				return mw.spine.builder;
			} ).catch( ( e ) => { builder = null; throw e; } );
			return builder;
		}

		// URL the runtime reads a skeleton or atlas from: blob: URL, or a data: URI where the branch needs one.
		// Text goes unencoded after "data:," (4.1 returns it as is); binary as base64.
		function assetUri( branch, blob, isText ) {
			if ( !ADAPTERS[ branch ].inline ) { return Promise.resolve( URL.createObjectURL( blob ) ); }
			if ( isText ) { return blob.text().then( ( t ) => `data:,${ t }` ); }
			return blob.arrayBuffer().then( ( buf ) => {
				const u = new Uint8Array( buf );
				let bin = '';
				for ( let i = 0; i < u.length; i += 0x8000 ) { bin += String.fromCharCode.apply( null, u.subarray( i, i + 0x8000 ) ); }
				return `data:application/octet-stream;base64,${ btoa( bin ) }`;
			} );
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

		// pick: { set, link } from the Set menu or a repeated start; without it the page's link fragment is read.
		function start( el, forcePlay, pick ) {
			if ( states.has( el ) ) { return; }
			states.set( el, null ); // started, player not ready yet
			if ( !hasWebGL() ) { return; } // keep the placeholder content (FR-004)
			const token = ( loads.get( el ) || 0 ) + 1;
			const stale = () => loads.get( el ) !== token; // the reader picked another set meanwhile
			const n = Array.from( document.querySelectorAll( '.spine-player-placeholder' ) ).indexOf( el ) + 1;
			if ( !pick ) {
				const hit = spineHelpers.parseLink( location.hash ).find( ( x ) => x.n === n );
				if ( hit && setList( el ).includes( hit.set ) ) {
					pick = { set: hit.set, link: hit.parts };
				} else if ( hit ) {
					mw.log.warn( `Spine: link names a set this player does not have: ${ hit.set }` );
				}
			}
			pick = pick || {};
			const d = Object.assign( {}, el.dataset );
			if ( pick.set !== undefined ) { d.set = pick.set; }
			const label = spineHelpers.labelFor( d );
			loads.set( el, token );
			lastPick.set( el, pick );
			const stage = newStage( el );
			let hosts, addr, skel, branch, entry;
			const wantsBuilder = d.layout === 'builder';
			const builderLoad = wantsBuilder ? getBuilder().catch( () => null ) : null; // in parallel with the store; null when it did not load
			if ( setList( el ).length > 1 ) { el.insertBefore( setBar( el ), stage ); }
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
				return Promise.all( [
					assetUri( branch, skel.blob, /\.json$/i.test( skel.url.split( /[?#]/ )[ 0 ] ) ),
					assetUri( branch, blob, true ),
					Promise.all( urls.map( ( u ) => fetchFile( u, hosts ) ) )
				] ).then( ( [ skelUri, atlasUri, bl ] ) => {
					raw[ skel.url ] = skelUri;
					raw[ addr.atlas ] = atlasUri;
					urls.forEach( ( u, i ) => { // also under the raw page name, the key the player builds (spaces)
						raw[ u ] = raw[ folder + pages[ i ] ] = URL.createObjectURL( bl[ i ] );
					} );
					return Promise.resolve( builderLoad ).then( ( b ) => {
						if ( stale() ) { return; }
						play( el, stage, branch, entry, { skel: skel.url, atlas: addr.atlas }, raw, label, spineHelpers.atlasPma( text ), forcePlay,
							{ n, set: d.set, other: d.set !== el.dataset.set, link: pick.link, wantsBuilder, builder: b } );
					} );
				} );
			} ) ).catch( ( e ) => { if ( !stale() ) { showError( el, e ); } } );
		}

		// Build the player in a fresh stage. urls: { skel, atlas }; raw: rawDataURIs keyed by those URLs.
		// ctx: { n (player number on the page), set, other (not the main set), link (parts text from a link), wantsBuilder, builder }.
		function play( el, stage, branch, entry, urls, raw, label, pma, forcePlay, ctx ) {
			const ad = ADAPTERS[ branch ];
			ctx = ctx || {};
			const cfg = {
				rawDataURIs: raw,
				showControls: false,
				alpha: true,
				backgroundColor: '#00000000',
				premultipliedAlpha: true, // what is drawn: straight textures are premultiplied at upload below
				success( player ) {
					// Straight-alpha sets blend with (SRC_ALPHA, ONE_MINUS_SRC_ALPHA) for alpha too, which leaves a²
					// in the canvas; the page composites it as premultiplied, so soft edges turn into a light halo.
					// Blend alpha with (ONE, ONE_MINUS_SRC_ALPHA) in every mode: right for straight and PMA sets alike.
					const gl = player.context.gl;
					gl.blendFunc = ( src, dst ) => gl.blendFuncSeparate( src, dst, gl.ONE, gl.ONE_MINUS_SRC_ALPHA );
					const carry = carries.get( el ) || {}; // controls kept across a set switch
					carries.delete( el );
					const s = { el, stage, player, branch, entry, label, pma: true, loop: carry.loop !== false, speed: carry.speed || 1,
						view: carry.view || FITTED, bgPick: carry.bgPick, bgColor: carry.bgColor, n: ctx.n, set: ctx.set,
						inView: seen.get( el ) !== false, userPaused: false, sysPaused: false };
					const data = player.skeleton.data;
					const bad = [];
					const list = spineHelpers.parseList( el.dataset.animations ).filter( ( a ) => {
						if ( data.findAnimation( a ) ) { return true; }
						bad.push( `animation ${ a }` );
						return false;
					} );
					// animation=, skin= and parts= belong to the main set (FR-019)
					let anim = ctx.other ? '' : el.dataset.animation;
					let skin = ctx.other ? '' : el.dataset.skin;
					states.set( el, s );
					el.querySelectorAll( '.spine-setbar' ).forEach( ( bar ) => bar.remove() ); // the Set menu is in the controls now
					stage.querySelector( 'canvas' ).setAttribute( 'aria-hidden', 'true' );
					// Names not in the skeleton are dropped with a console warning; the set still plays.
					if ( anim && !data.findAnimation( anim ) ) { bad.push( `animation ${ anim }` ); anim = ''; }
					if ( skin && !data.findSkin( skin ) ) { bad.push( `skin ${ skin }` ); skin = ''; }
					if ( !anim ) {
						anim = data.findAnimation( 'idle' ) && ( !list.length || list.includes( 'idle' ) ) ? 'idle' :
							( list[ 0 ] || ( data.animations[ 0 ] && data.animations[ 0 ].name ) );
					}
					s.clips = list.length ? list : data.animations.map( ( a ) => a.name );
					s.clip = anim;
					s.skinNames = data.skins.map( ( x ) => x.name );
					s.groups = spineHelpers.groupSkins( s.skinNames );
					s.picks = {};
					skin = skin || 'default';
					let names;
					if ( s.groups.length ) { // dress-up rig: skin= is the pick of its group, otherwise "default" alone
						const group = s.groups.find( ( g ) => g.skins.some( ( k ) => k.value === skin ) );
						if ( group && skin !== 'default' ) { s.picks[ group.name ] = skin; }
						const parts = spineHelpers.parseParts( ctx.other ? '' : el.dataset.parts, s.skinNames, s.groups );
						Object.assign( s.picks, parts.picks );
						bad.push( ...parts.dropped.map( ( x ) => `part ${ x }` ) );
						s.start = Object.assign( {}, s.picks ); // what Reset returns to
						// link > remembered > parts= and skin= (FR-016)
						const text = ctx.link !== undefined ? ctx.link : ctx.builder && ctx.builder.remembered && ctx.builder.remembered( s );
						if ( typeof text === 'string' ) {
							const chosen = spineHelpers.parseParts( text, s.skinNames, s.groups );
							s.picks = chosen.picks;
							bad.push( ...chosen.dropped.map( ( x ) => `part ${ x }` ) );
						}
						names = spineHelpers.skinCombo( s.skinNames, s.groups, s.picks );
					} else {
						names = s.skinNames.length ? [ data.findSkin( skin ) ? skin : s.skinNames[ 0 ] ] : [];
					}
					s.skin = names[ 0 ];
					if ( bad.length ) { mw.log.warn( `Spine: not in skeleton: ${ bad.join( ', ' ) }` ); }
					s.hint = make( 'div', 'spine-hint', msg( 'spine-skin-empty' ) );
					s.hint.setAttribute( 'role', 'status' );
					s.hint.hidden = true;
					stage.appendChild( s.hint );
					stage.tabIndex = 0;
					stage.setAttribute( 'role', 'group' );
					stage.setAttribute( 'aria-label', msg( 'spine-stage-hint' ) );
					if ( !anim ) { return stopWith( s, 'Spine: the skeleton has no animation' ); }
					setSkin( s, names );
					showClip( s, anim );
					if ( !states.has( el ) ) { return; } // showClip gave up
					player.animationState.addListener( { complete: () => {
						if ( !s.loop ) { s.ended = true; s.userPaused = true; setPlaying( s, false ); }
					} } );
					el.classList.add( 'spine-ready' );
					el.setAttribute( 'role', 'region' );
					el.setAttribute( 'aria-label', `${ label } – ${ anim }` );
					bindView( s );
					s.builder = !!( ctx.wantsBuilder && s.groups.length && ctx.builder );
					buildControls( s );
					installView( s );
					if ( ctx.wantsBuilder && s.groups.length ) { mountBuilder( s, ctx.builder ); }
					// Reduced motion: start paused on frame 0, unless the reader pressed "Load SpineViewer".
					s.userPaused = reduced && !forcePlay;
					setPlaying( s, !s.userPaused );
					if ( s.userPaused ) { poseAt( s, 0 ); }
					if ( !s.inView || document.hidden ) { systemPause( s ); } // finished while off-screen or in a hidden tab
				},
				error( p, m ) { showError( el, new Error( m ) ); }
			};
			stage.textContent = '';
			cfg[ ad.atlas ] = urls.atlas;
			cfg[ /\.json$/i.test( urls.skel ) ? ad.json : ad.skel ] = urls.skel;
			const player = new entry.spine.SpinePlayer( stage, cfg );
			// Linear filtering on straight-alpha texels bleeds the colour of transparent texels into edges (fringes
			// when magnified). The context exists after the constructor and textures upload later (asset loads are
			// async in 3.8, 4.1 and 4.2), so premultiply straight atlases at upload; a pma: true atlas is left alone.
			if ( !pma && player.context ) { player.context.gl.pixelStorei( player.context.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true ); }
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
				if ( old ) { stopState( old ); }
				( blobs.get( el ) || [] ).forEach( ( u ) => URL.revokeObjectURL( u ) );
				states.set( el, null );
				// The player asks for <atlas dir>/<page>; a fixed dir keeps every path in the map.
				r.pages.forEach( ( p ) => { raw[ `local/${ p }` ] = blob( p ); } );
				return Promise.all( [
					assetUri( branch, by[ r.skeleton ], /\.json$/i.test( r.skeleton ) ),
					assetUri( branch, by[ r.atlas ], true )
				] ).then( ( [ skelUri, atlasUri ] ) => {
					raw[ `local/${ r.skeleton }` ] = skelUri;
					raw[ `local/${ r.atlas }` ] = atlasUri;
					blobs.set( el, Object.values( raw ).filter( ( u ) => u.startsWith( 'blob:' ) ) );
					play( el, newStage( el ), branch, entry, { skel: `local/${ r.skeleton }`, atlas: `local/${ r.atlas }` }, raw,
					r.skeleton.replace( /\.[^.]+$/, '' ), spineHelpers.atlasPma( atlasText ), true );
				} );
			} ).catch( ( e ) => {
				const old = el.querySelector( '.spine-local-error' );
				const box = errorBox( e.message || String( e ) );
				box.classList.add( 'spine-local-error' );
				if ( old ) { old.remove(); }
				el.insertBefore( box, el.firstChild );
			} );
		}

		// What the builder page may use of the core.
		const CORE_API = {
			msg, make, helpers: spineHelpers,
			// Wear a combination (group -> part) and refit; true when it draws something.
			apply( s, picks ) {
				s.picks = picks;
				setSkin( s, spineHelpers.skinCombo( s.skinNames, s.groups, picks ), true );
				return !s.empty;
			},
			// Promise of snapshot( skinNames, size ) -> canvas or null, drawn on this player's context.
			snapshotter( s ) {
				return getExporter().then( ( ex ) => {
					const ctx = { player: s.player, spine: s.entry.spine, premultipliedAlpha: s.pma,
						suspendView: ( on ) => { s.exporting = on; }, wear: ( skeleton, names ) => wear( s.entry, skeleton, names ) };
					return ( names, size ) => ex.snapshot( ctx, names, size );
				} );
			}
		};

		// The builder page lays out the player and fills the groups; when it did not load, a message with Retry.
		function mountBuilder( s, b ) {
			if ( b ) { b.mount( s, CORE_API ); return; }
			const box = errorBox( msg( 'spine-builder-unavailable' ) );
			const btn = make( 'button', 'cdx-button', msg( 'spine-retry' ) );
			btn.type = 'button';
			btn.addEventListener( 'click', () => getBuilder().then( ( loaded ) => {
				box.remove();
				s.builder = true;
				loaded.mount( s, CORE_API );
			}, () => {} ) );
			box.appendChild( btn );
			s.el.appendChild( box );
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
				if ( el.dataset.layout === 'builder' ) { // narrow builder: fixed portrait box from page load (CSS keys off data-stacked)
					new ResizeObserver( () => { el.toggleAttribute( 'data-stacked', el.clientWidth < 720 ); } ).observe( el );
				}
				if ( hasWebGL() ) { // without WebGL the fallback content stays alone (FR-004)
					const btn = document.createElement( 'button' );
					btn.type = 'button';
					btn.className = 'cdx-button spine-load';
					btn.textContent = msg( 'spine-load' );
					btn.addEventListener( 'click', () => start( el, true ) );
					el.querySelectorAll( '.spine-notice' ).forEach( ( n ) => { n.hidden = true; } );
					const wrap = document.createElement( 'div' ); // FR-023: centred in the box, name above the button
					wrap.className = 'spine-load-wrap';
					const label = document.createElement( 'span' );
					label.className = 'spine-load-name';
					label.textContent = el.dataset.skeleton ? spineHelpers.labelFor( el.dataset ) : el.dataset.name;
					wrap.append( label, btn );
					el.appendChild( wrap );
				}
			}
		}

		// Close menus on a click elsewhere; full screen button shows the state of its own player.
		document.addEventListener( 'pointerdown', ( e ) => {
			document.querySelectorAll( '.spine-menu[open]' ).forEach( ( d ) => { if ( !d.contains( e.target ) ) { d.open = false; } } );
		} );
		document.addEventListener( 'fullscreenchange', () => {
			states.forEach( ( s ) => { if ( s && s.fullBtn ) { setIcon( s.fullBtn, document.fullscreenElement === s.el ? 'exitFull' : 'full' ); } } );
		} );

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
