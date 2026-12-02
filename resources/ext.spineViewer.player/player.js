/**
 * Spine player: lifecycle, controls and the license dialog. The Spine runtime itself comes from
 * the wiki's runtime pages through mw.spine.runtimes (never bundled here).
 */
const h = require( './helpers.js' );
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

function select( label, options, value, onchange ) {
	const sel = make( 'select', 'cdx-select' );
	sel.setAttribute( 'aria-label', label );
	options.forEach( ( o ) => {
		const opt = make( 'option', '', o.label );
		opt.value = o.value;
		opt.disabled = !!o.disabled;
		if ( o.title ) {
			opt.title = o.title;
		}
		sel.appendChild( opt );
	} );
	sel.value = value;
	sel.addEventListener( 'change', () => onchange( sel.value ) );
	return sel;
}

// Native <select> with an <optgroup> per clip prefix (FR-004b).
function clipSelect( clips, value, onchange ) {
	const sel = make( 'select', 'cdx-select' );
	const groups = h.groupClips( clips );
	sel.setAttribute( 'aria-label', msg( 'spineviewer-animation' ) );
	groups.forEach( ( g ) => {
		let parent = sel;
		if ( groups.length > 1 ) {
			parent = make( 'optgroup' );
			parent.label = g.label === null ? msg( 'spineviewer-ungrouped' ) : g.label;
			sel.appendChild( parent );
		}
		g.clips.forEach( ( name ) => {
			const opt = make( 'option', '', name );
			opt.value = name;
			parent.appendChild( opt );
		} );
	} );
	sel.value = value;
	sel.addEventListener( 'change', () => onchange( sel.value ) );
	return sel;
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
function showLicense( opener, text ) {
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
	const pre = make( 'pre', '', text );
	dialog.querySelector( '.cdx-dialog__body' ).replaceChildren( pre );
	dialog.opener = opener;
	dialog.showModal();
}

function licenseLink( runtime ) {
	const a = make( 'a', 'spine-license-link', msg( 'spineviewer-license-link' ) );
	if ( runtime.notice ) {
		a.href = '#';
		a.addEventListener( 'click', ( e ) => {
			e.preventDefault();
			showLicense( a, runtime.notice );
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
			s.player.setAnimation( s.clip, s.loop );
		}
		s.player.play();
	} else {
		if ( s.running ) {
			s.running = false;
			cap.stop( s );
		}
		s.player.pause();
	}
	if ( s.playButton ) {
		s.playButton.textContent = msg( !s.userPaused && !s.capped ? 'spineviewer-pause' : 'spineviewer-play' );
	}
}

function normalizeColor( css ) {
	const ctx = document.createElement( 'canvas' ).getContext( '2d' );
	ctx.fillStyle = '#ffffff';
	ctx.fillStyle = css;
	return /^#[0-9a-f]{6}$/.test( ctx.fillStyle ) ? ctx.fillStyle : '#ffffff';
}

function backgroundControls( s ) {
	const wrap = make( 'span', 'spine-background' );
	const color = make( 'input', 'spine-color' );
	const initial = s.data.background ? 'custom' : 'transparent';
	const apply = ( pick ) => {
		s.bg = pick === 'custom' ? color.value : h.BACKGROUNDS[ pick ];
		s.stage.style.backgroundColor = s.bg || '';
		color.hidden = pick !== 'custom';
	};
	color.type = 'color';
	color.value = normalizeColor( s.data.background || '#ffffff' );
	color.setAttribute( 'aria-label', msg( 'spineviewer-background-custom' ) );
	const options = [ 'transparent', 'light', 'dark', 'custom' ].map( ( k ) => ( {
		value: k, label: msg( 'spineviewer-background-' + k )
	} ) );
	const sel = select( msg( 'spineviewer-background' ), options, initial, apply );
	color.addEventListener( 'input', () => apply( 'custom' ) );
	wrap.append( sel, color );
	apply( initial );
	return wrap;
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
			name: s.character + ' ' + s.clip
		} );
	} );
}

function buildBar( s ) {
	const bar = make( 'div', 'spine-controls' );
	const skeleton = s.player.skeleton;
	const skins = skeleton.data.skins.map( ( x ) => x.name );
	const setOptions = h.setOptions( s.data.sets );

	s.playButton = button( '', () => {
		if ( !s.userPaused && !s.capped ) {
			s.userPaused = true;
		} else {
			s.userPaused = false;
			s.capped = false;
		}
		refresh( s );
	} );
	s.playButton.classList.add( 'cdx-button--action-progressive', 'cdx-button--weight-primary' );
	bar.appendChild( s.playButton );
	if ( setOptions.length ) {
		bar.appendChild( select( msg( 'spineviewer-set' ), setOptions, String( s.idx ), ( v ) => loadSet( s, +v ) ) );
	}
	bar.appendChild( clipSelect( s.clips, s.clip, ( v ) => {
		s.clip = v;
		s.ended = false;
		s.player.setAnimation( v, s.loop );
		s.el.setAttribute( 'aria-label', msg( 'spineviewer-label', s.character, v ) );
	} ) );
	if ( skins.length > 1 ) {
		bar.appendChild( select( msg( 'spineviewer-skin' ), skins.map( ( n ) => ( { value: n, label: n } ) ), s.skin, ( v ) => {
			skeleton.setSkinByName( v );
			skeleton.setSlotsToSetupPose();
		} ) );
	}
	bar.appendChild( select( msg( 'spineviewer-speed' ), [ '0.25', '0.5', '1', '2' ].map( ( v ) => ( { value: v, label: v + '×' } ) ), '1', ( v ) => {
		s.speed = parseFloat( v );
		s.player.speed = s.speed;
	} ) );
	const loop = button( msg( 'spineviewer-loop' ), () => {
		s.loop = !s.loop;
		s.ended = false;
		loop.setAttribute( 'aria-pressed', String( s.loop ) );
		loop.classList.toggle( 'cdx-toggle-button--toggled-on', s.loop );
		s.player.animationState.getCurrent( 0 ).loop = s.loop;
	} );
	loop.className = 'cdx-toggle-button cdx-toggle-button--framed cdx-toggle-button--toggled-on';
	loop.setAttribute( 'aria-pressed', 'true' );
	bar.appendChild( loop );
	bar.appendChild( backgroundControls( s ) );
	if ( document.fullscreenEnabled ) {
		bar.appendChild( button( msg( 'spineviewer-fullscreen' ), () => {
			if ( document.fullscreenElement === s.el ) {
				document.exitFullscreen();
			} else {
				s.el.requestFullscreen();
			}
		} ) );
	}
	bar.appendChild( button( msg( 'spineviewer-save-png' ), () => openExport( s, 'png' ) ) );
	bar.appendChild( button( msg( 'spineviewer-save-loop' ), () => openExport( s, 'loop' ) ) );
	bar.appendChild( licenseLink( s.runtime ) );
	return bar;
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
	s.skin = first && s.data.skin && data.findSkin( s.data.skin ) ? s.data.skin : 'default';
	player.skeleton.setSkinByName( s.skin );
	player.skeleton.setSlotsToSetupPose();
	player.setAnimation( s.clip, s.loop );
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
		s.el.appendChild( buildBar( s ) );
	}
	// Reduced motion: start on the first frame unless the reader pressed "Load animation".
	s.userPaused = h.startsPaused( reduced, s.forced );
	if ( s.userPaused ) {
		player.skeleton.setToSetupPose();
	}
	refresh( s );
}

function listOf( value ) {
	return Array.isArray( value ) ? value : h.parseList( value );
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
					showError( s, msg( 'spineviewer-error-load', text ) );
				}
			}
		} );
		// eslint-disable-next-line no-new
		new runtime.spine.SpinePlayer( s.stage, cfg );
	} ).catch( ( e ) => {
		if ( s.token === token ) {
			showError( s, e.noRuntime ? e.message : msg( 'spineviewer-error-load', e.message ) );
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
