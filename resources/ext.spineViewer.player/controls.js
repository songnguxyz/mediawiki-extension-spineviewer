/**
 * The player's controls: icon buttons and menus floating over the stage, in Codex classes.
 * Icons come from Codex (icons.json is made by CodexModule::getIcons).
 */
const h = require( './helpers.js' );
const icons = require( './icons.json' );
const viewport = require( './viewport.js' );

const SVG = 'http://www.w3.org/2000/svg';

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

function icon( name ) {
	const def = icons[ name ];
	const svg = document.createElementNS( SVG, 'svg' );
	svg.setAttribute( 'class', 'spine-icon' );
	svg.setAttribute( 'viewBox', '0 0 20 20' );
	svg.setAttribute( 'aria-hidden', 'true' );
	// Codex gives a path string, or an object with the path for left-to-right text
	svg.innerHTML = typeof def === 'string' ? def : def.ltr || def.default;
	return svg;
}

function setIcon( btn, name ) {
	btn.querySelector( 'svg' ).replaceWith( icon( name ) );
}

function iconButton( name, label, onclick ) {
	const btn = make( 'button', 'cdx-button cdx-button--icon-only' );
	btn.type = 'button';
	btn.setAttribute( 'aria-label', label );
	btn.title = label;
	btn.append( icon( name ) );
	btn.addEventListener( 'click', onclick );
	return btn;
}

function closeMenu( details ) {
	details.querySelector( 'summary' ).focus();
	details.open = false;
}

// Close menus on a click or focus elsewhere
document.addEventListener( 'pointerdown', ( e ) => {
	Array.from( document.querySelectorAll( '.spine-menu[open]' ) ).forEach( ( d ) => {
		if ( !d.contains( e.target ) ) {
			d.open = false;
		}
	} );
} );

/**
 * A menu in a <details>: a button showing the current value, and a list of choices.
 *
 * @param {Object} o title (what it sets), current (text), items: {value, label, title, disabled,
 *  heading}, selected (value), onPick, chip (class for a background swatch instead of text)
 * @return {Object} node, update( selected, current )
 */
function menu( o ) {
	const details = make( 'details', 'spine-menu' );
	const summary = make( 'summary', 'cdx-button spine-menu__summary' );
	const value = make( 'span', 'spine-menu__value' );
	const list = make( 'div', 'spine-menu__list' );
	const buttons = [];

	summary.title = o.title;
	if ( o.panel ) {
		details.classList.add( 'spine-menu--panel' );
	}
	if ( o.icon ) {
		// A menu of actions: just an icon
		summary.className = 'cdx-button cdx-button--icon-only spine-menu__summary';
		summary.setAttribute( 'aria-label', o.title );
		summary.append( icon( o.icon ) );
	} else if ( o.caption ) {
		// A small caption over the value tells the menus apart without hovering
		const text = make( 'span', 'spine-menu__text' );
		text.append( make( 'span', 'spine-menu__caption', o.title ), value );
		summary.append( text, icon( 'cdxIconExpand' ) );
	} else {
		summary.append( value );
		if ( !o.noChevron ) {
			summary.append( icon( 'cdxIconExpand' ) );
		}
	}
	list.setAttribute( 'role', 'group' );
	list.setAttribute( 'aria-label', o.title );
	list.append( make( 'div', 'spine-menu__title', o.title ) );
	( o.items || [] ).forEach( ( item ) => {
		if ( item.heading ) {
			list.append( make( 'div', 'spine-menu__heading', item.heading ) );
			return;
		}
		const btn = make( 'button', 'cdx-button cdx-button--weight-quiet spine-menu__item' );
		btn.type = 'button';
		btn.disabled = !!item.disabled;
		if ( item.title ) {
			btn.title = item.title;
		}
		if ( o.swatch ) {
			btn.append( o.swatch( item.value ) );
		}
		btn.append( make( 'span', '', item.label ) );
		btn.addEventListener( 'click', () => {
			if ( !item.keepOpen ) {
				closeMenu( details );
			}
			o.onPick( item.value );
		} );
		btn.dataset.value = item.value;
		buttons.push( btn );
		list.append( btn );
	} );
	if ( o.extra ) {
		list.append( o.extra );
	}

	function update( selected, current ) {
		if ( o.icon ) {
			return;
		}
		buttons.forEach( ( b ) => b.setAttribute( 'aria-pressed', String( b.dataset.value === selected ) ) );
		summary.setAttribute( 'aria-label', msg( 'spineviewer-control-current', o.title, current ) );
		if ( o.swatch ) {
			value.replaceChildren( o.swatch( selected ) );
		} else {
			value.textContent = current;
		}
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
		if ( e.relatedTarget && !details.contains( e.relatedTarget ) ) {
			details.open = false;
		}
	} );
	details.addEventListener( 'toggle', () => {
		if ( details.open ) {
			// One menu at a time within a player
			Array.from( details.closest( '.spine-player' ).querySelectorAll( '.spine-menu[open]' ) ).forEach( ( d ) => {
				if ( d !== details ) {
					d.open = false;
				}
			} );
		}
	} );
	update( o.selected, o.current );
	return { node: details, update };
}

let fieldId = 0;

// Skin picker of a dress-up rig: one Codex select per group, at most one skin each, in a panel.
function skinPanel( s, api ) {
	const panel = make( 'div', 'spine-skin-panel' );
	const combo = () => h.skinCombo( s.skinNames, s.groups, s.picks );
	const current = () => combo().map( ( n ) => n.slice( n.lastIndexOf( '/' ) + 1 ) ).join( ', ' ) || msg( 'spineviewer-skin-none' );
	const m = menu( { title: msg( 'spineviewer-skin' ), caption: true, panel: true, extra: panel, current: current() } );
	const hasDefault = s.skinNames.includes( 'default' );
	s.groups.forEach( ( g ) => {
		// "default" is always worn first, so it is the empty choice of the ungrouped skins
		const skins = g.name === '' ? g.skins.filter( ( k ) => k.value !== 'default' ) : g.skins;
		if ( !skins.length ) {
			return;
		}
		const field = make( 'div', 'spine-skin-field' );
		const label = make( 'label', 'cdx-label__label__text', g.name || msg( 'spineviewer-ungrouped' ) );
		const select = make( 'select', 'cdx-select' );
		const none = make( 'option', '', g.name === '' && hasDefault ? 'default' : msg( 'spineviewer-skin-none' ) );
		none.value = '';
		select.append( none );
		skins.forEach( ( k ) => {
			const opt = make( 'option', '', k.label );
			opt.value = k.value;
			select.append( opt );
		} );
		select.id = 'spine-skin-' + ( ++fieldId );
		label.htmlFor = select.id;
		select.value = s.picks[ g.name ] || '';
		select.addEventListener( 'change', () => {
			s.picks[ g.name ] = select.value;
			api.setSkin( s, combo() );
			m.update( undefined, current() );
		} );
		field.append( label, select );
		panel.append( field );
	} );
	return m.node;
}

function swatch( color ) {
	const chip = make( 'span', 'spine-chip' );
	chip.setAttribute( 'aria-hidden', 'true' );
	if ( color ) {
		chip.style.backgroundColor = color;
	} else {
		chip.dataset.transparent = '';
	}
	return chip;
}

function normalizeColor( css ) {
	const ctx = document.createElement( 'canvas' ).getContext( '2d' );
	ctx.fillStyle = '#ffffff';
	ctx.fillStyle = css;
	return /^#[0-9a-f]{6}$/.test( ctx.fillStyle ) ? ctx.fillStyle : '#ffffff';
}

function backgroundMenu( s ) {
	const color = make( 'input', 'spine-color' );
	let pick = s.data.background ? 'custom' : 'transparent';
	const colorOf = ( k ) => ( k === 'custom' ? color.value : h.BACKGROUNDS[ k ] );
	const m = menu( {
		title: msg( 'spineviewer-background' ), noChevron: true,
		items: [ 'transparent', 'light', 'dark', 'custom' ].map( ( k ) => ( {
			value: k, label: msg( 'spineviewer-background-' + k ), keepOpen: k === 'custom'
		} ) ),
		selected: pick,
		current: msg( 'spineviewer-background-' + pick ),
		swatch: ( k ) => swatch( colorOf( k ) ),
		extra: color,
		onPick: ( k ) => apply( k )
	} );
	function apply( k ) {
		pick = k;
		s.bg = colorOf( k ) || null;
		s.stage.style.backgroundColor = s.bg || '';
		color.hidden = k !== 'custom';
		m.update( k, msg( 'spineviewer-background-' + k ) );
	}
	color.type = 'color';
	color.value = normalizeColor( s.data.background || '#ffffff' );
	color.setAttribute( 'aria-label', msg( 'spineviewer-background-custom' ) );
	color.addEventListener( 'input', () => apply( 'custom' ) );
	apply( pick );
	return m.node;
}

// Menu of clips, with a heading per clip prefix (FR-004b).
function clipMenu( s, onPick ) {
	const groups = h.groupClips( s.clips );
	const items = [];
	groups.forEach( ( g ) => {
		if ( groups.length > 1 ) {
			items.push( { heading: g.label === null ? msg( 'spineviewer-ungrouped' ) : g.label } );
		}
		g.clips.forEach( ( name ) => items.push( { value: name, label: name } ) );
	} );
	const m = menu( {
		title: msg( 'spineviewer-animation' ), caption: true, items, selected: s.clip, current: s.clip,
		onPick: ( v ) => {
			onPick( v );
			m.update( v, v );
		}
	} );
	return m.node;
}

function actionItem( iconName, label, tag ) {
	const el = make( tag || 'button', 'cdx-button cdx-button--weight-quiet spine-menu__item' );
	if ( !tag ) {
		el.type = 'button';
	}
	el.append( icon( iconName ), make( 'span', '', label ) );
	return el;
}

// Loop, the two exports and the license: the actions that are not needed while watching.
function moreMenu( s, api ) {
	const box = make( 'div', 'spine-menu__actions' );
	const loop = actionItem( 'cdxIconReload', msg( 'spineviewer-loop' ) );
	const m = menu( { title: msg( 'spineviewer-more' ), icon: 'cdxIconEllipsis', extra: box } );
	const run = ( fn ) => () => {
		closeMenu( m.node );
		fn();
	};
	loop.setAttribute( 'aria-pressed', 'true' );
	loop.addEventListener( 'click', () => {
		s.loop = !s.loop;
		s.ended = false;
		loop.setAttribute( 'aria-pressed', String( s.loop ) );
		s.player.animationState.getCurrent( 0 ).loop = s.loop;
	} );
	const png = actionItem( 'cdxIconImage', msg( 'spineviewer-save-png' ) );
	png.addEventListener( 'click', run( () => api.openExport( s, 'png' ) ) );
	const gif = actionItem( 'cdxIconDownload', msg( 'spineviewer-save-loop' ) );
	gif.addEventListener( 'click', run( () => api.openExport( s, 'loop' ) ) );
	const info = api.licenseLink( s.runtime );
	info.addEventListener( 'click', () => closeMenu( m.node ) );
	box.append( loop, png, gif, info );
	return m.node;
}

/**
 * Build the controls of a ready player.
 *
 * @param {Object} s Player state
 * @param {Object} api refresh, loadSet, openExport, licenseLink( runtime ), setSkin( s, names ),
 *  setClip( s, clip ), onViewChange
 * @return {HTMLElement}
 */
function build( s, api ) {
	const tools = make( 'div', 'spine-tools' );
	const top = make( 'div', 'spine-tools__row' );
	const bottom = make( 'div', 'spine-tools__row' );
	const left = make( 'div', 'spine-tools__group' );
	const right = make( 'div', 'spine-tools__group' );
	const skins = s.player.skeleton.data.skins.map( ( x ) => x.name );
	const setOptions = h.setOptions( s.data.sets );
	const setLabel = ( idx ) => setOptions[ idx ].label;

	s.playButton = iconButton( 'cdxIconPause', '', () => {
		if ( !s.userPaused && !s.capped ) {
			s.userPaused = true;
		} else {
			s.userPaused = false;
			s.capped = false;
		}
		api.refresh( s );
	} );
	s.playIcon = 'cdxIconPause';

	if ( setOptions.length ) {
		top.append( menu( {
			title: msg( 'spineviewer-set' ), caption: true, items: setOptions, selected: String( s.idx ),
			current: setLabel( s.idx ), onPick: ( v ) => api.loadSet( s, +v )
		} ).node );
	}
	top.append( clipMenu( s, ( v ) => {
		s.clip = v;
		s.ended = false;
		api.setClip( s, v );
		s.el.setAttribute( 'aria-label', msg( 'spineviewer-label', s.character, v ) );
	} ) );
	if ( s.groups.length ) {
		top.append( skinPanel( s, api ) );
	} else if ( skins.length > 1 ) {
		const m = menu( {
			title: msg( 'spineviewer-skin' ), caption: true, items: skins.map( ( n ) => ( { value: n, label: n } ) ),
			selected: s.skin, current: s.skin,
			onPick: ( v ) => {
				api.setSkin( s, [ v ] );
				m.update( v, v );
			}
		} );
		top.append( m.node );
	}

	const zoomBy = ( k ) => {
		s.view = Object.assign( {}, s.view, { zoom: h.clampZoom( s.view.zoom * k ) } );
		api.onViewChange();
	};
	s.zoomReset = make( 'button', 'cdx-button spine-zoom-reset' );
	s.zoomReset.type = 'button';
	s.zoomReset.title = msg( 'spineviewer-zoom-reset' );
	s.zoomReset.addEventListener( 'click', () => {
		s.view = viewport.FITTED;
		api.onViewChange();
	} );
	const speed = menu( {
		title: msg( 'spineviewer-speed' ), noChevron: true,
		items: [ '0.25', '0.5', '1', '2' ].map( ( v ) => ( { value: v, label: v + '×' } ) ),
		selected: '1', current: '1×',
		onPick: ( v ) => {
			s.speed = parseFloat( v );
			s.player.speed = s.speed;
			speed.update( v, v + '×' );
		}
	} );
	left.append( s.playButton, speed.node );
	right.append(
		iconButton( 'cdxIconZoomOut', msg( 'spineviewer-zoom-out' ), () => zoomBy( 0.8 ) ),
		s.zoomReset,
		iconButton( 'cdxIconZoomIn', msg( 'spineviewer-zoom-in' ), () => zoomBy( 1.25 ) ),
		backgroundMenu( s )
	);
	if ( document.fullscreenEnabled ) {
		const full = iconButton( 'cdxIconFullscreen', msg( 'spineviewer-fullscreen' ), () => {
			if ( document.fullscreenElement === s.el ) {
				document.exitFullscreen();
			} else {
				s.el.requestFullscreen();
			}
		} );
		document.addEventListener( 'fullscreenchange', () => {
			setIcon( full, document.fullscreenElement === s.el ? 'cdxIconExitFullscreen' : 'cdxIconFullscreen' );
		} );
		right.append( full );
	}
	right.append( moreMenu( s, api ) );

	bottom.append( left, right );
	tools.append( top, bottom );
	return tools;
}

/**
 * Show the play or pause icon and its label.
 *
 * @param {Object} s Player state
 * @param {boolean} playing
 */
function showPlaying( s, playing ) {
	const name = playing ? 'cdxIconPause' : 'cdxIconPlay';
	const label = msg( playing ? 'spineviewer-pause' : 'spineviewer-play' );
	if ( s.playIcon !== name ) {
		setIcon( s.playButton, name );
		s.playIcon = name;
	}
	s.playButton.setAttribute( 'aria-label', label );
	s.playButton.title = label;
}

function showZoom( s ) {
	const text = Math.round( s.view.zoom * 100 ) + '%';
	s.zoomReset.textContent = text;
	s.zoomReset.setAttribute( 'aria-label', msg( 'spineviewer-control-current', msg( 'spineviewer-zoom-reset' ), text ) );
	s.stage.toggleAttribute( 'data-zoomed', s.view.zoom !== 1 || !!s.view.x || !!s.view.y );
}

module.exports = { build, showPlaying, showZoom, icon, iconButton, make };
