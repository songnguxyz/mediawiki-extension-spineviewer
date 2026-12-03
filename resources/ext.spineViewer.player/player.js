/**
 * Spine player: lifecycle, controls and the license dialog. The Spine runtime itself comes from
 * the wiki's runtime pages through mw.spine.runtimes (never bundled here).
 */
const h = require( './helpers.js' );
const controls = require( './controls.js' );
const viewport = require( './viewport.js' );
const maxPlaying = require( './config.json' ).SpineViewerMaxPlaying;

const reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
const mobile = !!mw.config.get( 'wgMFMode' );
const cap = h.createCap( maxPlaying );
const states = new Map(); // placeholder -> state
const noticed = {}; // branches whose notice went to the console
let dialog, observer;

function msg( key, ...args ) {
	return mw.message( key, ...args ).text();
}

function make( tag, className, text ) {
	const node = document.createElement( tag );
	if ( className ) {
		node.className = className;
	}
	if ( text !== undefined ) {
		node.textContent = text;
	}
	return node;
}

function errorBox( text, type = 'error' ) {
	const box = make( 'div', 'cdx-message cdx-message--block cdx-message--' + type + ' spine-error' );
	box.setAttribute( 'role', type === 'error' ? 'alert' : 'status' );
	box.appendChild( make( 'span', 'cdx-message__icon' ) );
	box.appendChild( make( 'div', 'cdx-message__content', text ) );
	return box;
}

function button( label, onclick ) {
	const btn = make( 'button', 'cdx-button', label );
	btn.type = 'button';
	btn.addEventListener( 'click', onclick );
	return btn;
}

function dispose( player ) {
	if ( typeof player.dispose === 'function' ) {
		player.dispose();
	} else {
		player.stopRendering();
	}
}

// One shared <dialog> in Codex markup (CSS only), filled on each open. The <dialog> is the
// backdrop, so Esc and focus handling stay native.
function showLicense( opener, text, page ) {
	if ( !dialog ) {
		const id = 'spine-license-title';
		const box = make( 'div', 'cdx-dialog cdx-dialog--dividers' );
		const head = make( 'header', 'cdx-dialog__header cdx-dialog__header--default' );
		const group = make( 'div', 'cdx-dialog__header__title-group' );
		const title = make( 'h2', 'cdx-dialog__header__title', msg( 'spineviewer-license-link' ) );
		const close = make( 'button', 'cdx-button cdx-button--weight-quiet cdx-button--icon-only cdx-dialog__header__close-button', '×' );
		dialog = make( 'dialog', 'cdx-dialog-backdrop spine-dialog' );
		box.setAttribute( 'role', 'dialog' );
		box.setAttribute( 'aria-modal', 'true' );
		box.setAttribute( 'aria-labelledby', id );
		title.id = id;
		close.type = 'button';
		close.setAttribute( 'aria-label', msg( 'spineviewer-close' ) );
		close.addEventListener( 'click', () => dialog.close() );
		group.append( title );
		head.append( group, close );
		box.append( head, make( 'div', 'cdx-dialog__body' ) );
		dialog.append( box );
		dialog.addEventListener( 'click', ( e ) => {
			if ( e.target === dialog ) {
				dialog.close();
			}
		} );
		dialog.addEventListener( 'close', () => {
			if ( dialog.opener ) {
				dialog.opener.focus();
			}
		} );
		document.body.appendChild( dialog );
	}
	const body = dialog.querySelector( '.cdx-dialog__body' );
	body.replaceChildren( make( 'pre', '', text ) );
	if ( page ) {
		const link = make( 'a', '', msg( 'spineviewer-license-page' ) );
		link.href = page;
		body.append( make( 'p', 'spine-license-page' ) );
		body.lastChild.append( link );
	}
	dialog.opener = opener;
	dialog.showModal();
}

function licenseLink( runtime ) {
	const a = make( 'a', 'cdx-button cdx-button--weight-quiet spine-menu__item spine-license-link' );
	a.append( controls.icon( 'cdxIconInfo' ), make( 'span', '', msg( 'spineviewer-license-link' ) ) );
	if ( runtime.notice ) {
		a.href = '#';
		a.addEventListener( 'click', ( e ) => {
			e.preventDefault();
			// The link sits in a menu that closes, so focus returns to the menu's button
			showLicense( a.closest( 'details' ).querySelector( 'summary' ), runtime.notice,
				mw.util.getUrl( 'MediaWiki:Spine-runtimes-license-' + runtime.release ) );
		} );
	} else {
		a.href = mw.util.getUrl( 'MediaWiki:Spine-runtimes-license-' + runtime.release );
	}
	return a;
}

function noRuntime() {
	const e = new Error( msg( 'spineviewer-error-noruntime-client' ) );
	e.noRuntime = true;
	return e;
}

function loadRuntime( branch ) {
	const name = 'ext.spineViewer.runtime.' + branch.replace( '.', '' );
	return mw.loader.using( name ).then( () => {
		const runtime = mw.spine.runtimes[ branch ];
		if ( !runtime ) {
			throw noRuntime();
		}
		if ( runtime.notice && !noticed[ branch ] ) {
			noticed[ branch ] = true;
			// eslint-disable-next-line no-console
			console.info( runtime.notice );
		}
		return runtime;
	}, () => {
		throw noRuntime();
	} );
}

// Pose the skeleton at a time of the current clip. A paused player does not redraw by itself.
function poseAt( s, time ) {
	const p = s.player;
	p.skeleton.setToSetupPose();
	p.animationState.getCurrent( 0 ).trackTime = time;
	p.animationState.update( 0 );
	p.animationState.apply( p.skeleton );
	p.skeleton.updateWorldTransform( s.runtime.spine.Physics ? s.runtime.spine.Physics.pose : undefined );
}

// Play or pause to match the reader's intent and the system's reasons (FR-017 to FR-019).
function refresh( s ) {
	if ( !s.player ) {
		return;
	}
	const play = !s.userPaused && !s.capped && s.inView && !document.hidden;
	if ( play ) {
		if ( !s.running ) {
			s.running = true;
			cap.start( s ).forEach( ( other ) => {
				other.capped = true;
				refresh( other );
			} );
		}
		if ( s.ended ) {
			s.ended = false;
			showClip( s, s.clip );
		}
		s.player.play();
	} else {
		if ( s.running ) {
			s.running = false;
			cap.stop( s );
			if ( s.capped ) {
				// Evicted by the playing cap: show the first frame (US4/AC3)
				poseAt( s, 0 );
			}
		}
		s.player.pause();
	}
	if ( s.playButton ) {
		controls.showPlaying( s, !s.userPaused && !s.capped );
	}
}

function openExport( s, kind ) {
	mw.loader.using( 'ext.spineViewer.export' ).then( () => {
		mw.loader.require( 'ext.spineViewer.export' ).open( {
			kind: kind,
			player: s.player,
			spine: s.runtime.spine,
			branch: s.branch,
			clip: s.clip,
			speed: s.speed,
			background: s.bg,
			backgrounds: h.BACKGROUNDS,
			premultipliedAlpha: !!s.set.pma,
			name: s.character + ' ' + s.clip,
			// The export draws on the player's renderer without the stage's zoom and pan
			suspendView: ( on ) => {
				s.exporting = on;
			}
		} );
	} );
}

/**
 * Play a clip and fit the stage to it. SpinePlayer measures the clip's bounds on every
 * setAnimation. A skin that draws nothing (a dress-up rig before any pick) has infinite bounds:
 * 4.x calls showError, which throws, and 3.8 returns a viewport of nonsense. So the call runs
 * with showError muted, and when the viewport came out unusable the clip is set again with the
 * skeleton's own box as an explicit viewport, which none of the three builds measures.
 *
 * @param {Object} s Player state
 * @param {string} clip
 * @param {boolean} [keepTime] Carry the clip's time over (a skin change)
 */
function showClip( s, clip, keepTime ) {
	const p = s.player;
	const view = p.config.viewport;
	const entry = p.animationState.getCurrent( 0 );
	const time = entry ? entry.trackTime : 0;
	const run = () => {
		p.showError = () => {};
		try {
			p.setAnimation( clip, s.loop );
		} finally {
			delete p.showError;
		}
	};
	const usable = ( v ) => [ v.x, v.y, v.width, v.height ].every( Number.isFinite ) && v.width > 0 && v.height > 0;
	run();
	s.empty = !usable( p.currentViewport );
	if ( s.empty ) {
		if ( p.skeleton.data.skins.length < 2 ) {
			showError( s, loadError( s, 'Animation bounds are invalid: ' + clip ) );
			return;
		}
		const d = p.skeleton.data;
		const box = d.width > 0 && d.height > 0 ? d : { x: -256, y: -256, width: 512, height: 512 };
		Object.assign( view, { x: box.x, y: box.y, width: box.width, height: box.height } );
		run();
		[ 'x', 'y', 'width', 'height' ].forEach( ( k ) => delete view[ k ] );
	}
	if ( s.hint ) {
		s.hint.hidden = !s.empty;
	}
	if ( keepTime ) {
		poseAt( s, time );
	}
}

/**
 * Wear the merge of the named skins (Skin.addSkin: later ones win) and refit the stage.
 *
 * @param {Object} s Player state
 * @param {string[]} names
 * @param {boolean} [refit] Fit the stage to the new look, keeping the clip's time
 */
function setSkin( s, names, refit ) {
	const skeleton = s.player.skeleton;
	const data = skeleton.data;
	let skin;
	if ( names.length === 1 ) {
		skin = data.findSkin( names[ 0 ] );
	} else {
		skin = new s.runtime.spine.Skin( 'combined' );
		names.forEach( ( name ) => skin.addSkin( data.findSkin( name ) ) );
	}
	skeleton.setSkin( skin );
	skeleton.setSlotsToSetupPose();
	if ( refit ) {
		showClip( s, s.clip, true );
	}
}

function onViewChange( s ) {
	if ( s.zoomReset ) {
		controls.showZoom( s );
	}
}

function onReady( s, player, first ) {
	const data = player.skeleton.data;
	const wanted = first ? s.data.animation : undefined;
	s.player = player;
	s.stage.querySelector( 'canvas' ).setAttribute( 'aria-hidden', 'true' );
	s.clips = h.visibleClips( data.animations.map( ( a ) => a.name ), s.set.hide,
		first ? listOf( s.data.animations ) : [] );
	s.clip = h.defaultClip( s.clips, wanted );
	if ( !s.clip ) {
		showError( s, msg( 'spineviewer-error-unknownclip', wanted || '' ) );
		return;
	}
	s.skinNames = data.skins.map( ( x ) => x.name );
	s.groups = h.groupSkins( s.skinNames );
	s.picks = {};
	const pickedSkin = first && s.data.skin && data.findSkin( s.data.skin ) ? s.data.skin : 'default';
	let names;
	if ( s.groups.length ) {
		// Dress-up rig: the skin= value is the pick of its group; "default" alone is the start
		const group = s.groups.find( ( g ) => g.skins.some( ( k ) => k.value === pickedSkin ) );
		if ( group && pickedSkin !== 'default' ) {
			s.picks[ group.name ] = pickedSkin;
		}
		names = h.skinCombo( s.skinNames, s.groups, s.picks );
	} else {
		names = s.skinNames.length ? [ data.findSkin( pickedSkin ) ? pickedSkin : s.skinNames[ 0 ] ] : [];
	}
	s.skin = names[ 0 ];
	s.hint = make( 'div', 'spine-hint', msg( 'spineviewer-skin-empty' ) );
	s.hint.setAttribute( 'role', 'status' );
	s.hint.hidden = true;
	s.stage.appendChild( s.hint );
	setSkin( s, names );
	showClip( s, s.clip );
	if ( !s.player ) {
		return;
	}
	player.speed = s.speed;
	player.animationState.addListener( {
		complete: () => {
			if ( !s.loop ) {
				s.ended = true;
				s.userPaused = true;
				refresh( s );
			}
		}
	} );
	s.character = s.set.character || s.set.name;
	s.el.setAttribute( 'role', 'region' );
	s.el.setAttribute( 'aria-label', msg( 'spineviewer-label', s.character, s.clip ) );
	if ( s.data.controls !== 'no' && s.data.controls !== false ) {
		const tools = controls.build( s, {
			refresh, loadSet, openExport, licenseLink, setClip: showClip,
			setSkin: ( state, skinNames ) => setSkin( state, skinNames, true ),
			onViewChange: () => onViewChange( s )
		} );
		s.el.appendChild( tools );
		// The skeleton fits between the two control rows
		new ResizeObserver( () => {
			s.pad = { top: tools.firstChild.offsetHeight, bottom: tools.lastChild.offsetHeight };
			// The skin panel and the empty-stage hint stay between the rows
			s.el.style.setProperty( '--spine-pad-top', s.pad.top + 'px' );
			s.el.style.setProperty( '--spine-pad-bottom', s.pad.bottom + 'px' );
		} ).observe( tools );
		onViewChange( s );
	}
	viewport.install( s, player );
	// Reduced motion: start on the first frame unless the reader pressed "Load animation".
	s.userPaused = h.startsPaused( reduced, s.forced );
	if ( s.userPaused ) {
		poseAt( s, 0 );
	}
	refresh( s );
}

function listOf( value ) {
	return Array.isArray( value ) ? value : h.parseList( value );
}

// The load error names the Spine release (or branch) the set was loaded with
function loadError( s, text ) {
	return msg( 'spineviewer-error-load', text, ( s.runtime && s.runtime.release ) || s.set.branch || '?' );
}

function showError( s, text ) {
	teardown( s );
	s.el.textContent = '';
	s.el.append( errorBox( text ), ...s.fallback );
}

function teardown( s ) {
	if ( s.running ) {
		s.running = false;
		cap.stop( s );
	}
	if ( s.player ) {
		dispose( s.player );
		s.player = null;
	}
}

// Build a player for one set: the first at start, others when picked (FR-001a).
function loadSet( s, idx ) {
	const first = idx === s.firstIdx;
	teardown( s );
	s.idx = idx;
	s.set = s.data.sets[ idx ];
	s.ended = false;
	s.capped = false;
	s.el.textContent = '';
	if ( first && s.data.warning ) {
		s.el.appendChild( errorBox( s.data.warning, 'warning' ) );
	}
	s.stage = make( 'div', 'spine-stage' );
	s.stage.tabIndex = 0;
	s.stage.setAttribute( 'role', 'group' );
	s.stage.setAttribute( 'aria-label', msg( 'spineviewer-stage-hint' ) );
	s.zoomReset = null;
	s.pad = null;
	s.view = viewport.FITTED;
	viewport.bind( s, () => onViewChange( s ) );
	s.el.appendChild( s.stage );
	if ( s.set.error ) {
		showError( s, s.set.error );
		return;
	}
	const token = ( s.token = {} );
	loadRuntime( s.set.branch ).then( ( runtime ) => {
		if ( s.token !== token ) {
			return;
		}
		s.runtime = runtime;
		s.branch = s.set.branch;
		const cfg = h.buildConfig( s.set, {
			skin: first ? s.data.skin : undefined,
			success: ( player ) => {
				if ( s.token === token ) {
					onReady( s, player, first );
				} else {
					dispose( player );
				}
			},
			error: ( p, text ) => {
				if ( s.token === token ) {
					showError( s, loadError( s, text ) );
				}
			}
		} );
		// eslint-disable-next-line no-new
		new runtime.spine.SpinePlayer( s.stage, cfg );
	} ).catch( ( e ) => {
		if ( s.token === token ) {
			showError( s, e.noRuntime ? e.message : loadError( s, e.message ) );
		}
	} );
}

function start( el, forced ) {
	const s = states.get( el );
	if ( s.started ) {
		return;
	}
	s.started = true;
	s.forced = forced;
	const load = el.querySelector( '.spine-load' );
	if ( load ) {
		load.remove();
	}
	s.fallback = Array.from( el.childNodes );
	s.firstIdx = Math.max( 0, s.data.sets.findIndex( ( x ) => !x.error ) );
	if ( s.data.sets.length && !s.data.sets[ s.firstIdx ].error ) {
		loadSet( s, s.firstIdx );
	}
}

function init( root ) {
	// eslint-disable-next-line compat/compat
	observer = observer || new IntersectionObserver( ( entries ) => {
		entries.forEach( ( e ) => {
			const s = states.get( e.target );
			s.inView = e.isIntersecting;
			if ( !s.started && !mobile && e.isIntersecting ) {
				start( e.target, false );
			}
			refresh( s );
		} );
	} );
	Array.prototype.forEach.call( root.querySelectorAll( '.spine-player[data-spine]' ), ( el ) => {
		if ( states.has( el ) ) {
			return;
		}
		let data;
		try {
			data = JSON.parse( el.dataset.spine );
		} catch ( e ) {
			return;
		}
		states.set( el, { el, data, inView: false, userPaused: false, speed: 1, loop: true, started: false } );
		observer.observe( el );
		if ( mobile ) {
			const load = button( msg( 'spineviewer-load' ), () => start( el, true ) );
			load.classList.add( 'spine-load' );
			el.appendChild( load );
		}
	} );
}

document.addEventListener( 'visibilitychange', () => {
	states.forEach( refresh );
} );

module.exports = { init };
