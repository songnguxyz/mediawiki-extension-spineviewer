/* Spine builder page (wiki content licence). Loaded by the core from the home wiki only for layout=builder, after
 * "Load SpineViewer". It reaches the player only through the core's api (mw.spine.builder.mount( s, api )). */
( function () {
	const TILE = 96; // CSS px of a part picture
	const PER_FRAME = 3; // pictures drawn per animation frame, so the stage keeps animating
	const STACK = 720; // stack stage and groups when the player's own box is narrower than this (plan.md)

	// Last combination of this player and set, in the reader's browser (FR-016). Storage may be refused.
	const key = ( s ) => `spine-builder:${ mw.config.get( 'wgPageName' ) }:${ s.n }:${ s.set || 'default' }`;

	function remembered( s ) {
		try { return localStorage.getItem( key( s ) ); } catch ( e ) { return null; }
	}

	function mount( s, api ) {
		const { make, msg, helpers } = api;
		const el = s.el;
		const main = make( 'div', 'spine-builder__main' );
		const side = make( 'div', 'spine-builder__side' );
		const live = make( 'div', 'spine-builder__live' ); // announces the pick (FR-004)
		live.setAttribute( 'role', 'status' );
		const grids = []; // { group, label, tiles }
		const queue = [];
		const px = Math.round( TILE * Math.min( 2, window.devicePixelRatio || 1 ) );
		let snap = null; // snapshot( skinNames, size ) once the export page is loaded
		let frame = 0;

		const labelOf = ( g ) => g.name || msg( 'spine-ungrouped' );
		const remember = () => {
			try { localStorage.setItem( key( s ), helpers.serialiseParts( s.groups, s.picks ) ); } catch ( e ) { /* works without */ }
		};

		// Selected tile of each group: checked, and the one in the tab order.
		function mark() {
			for ( const g of grids ) {
				const value = s.picks[ g.group.name ] || '';
				g.tiles.forEach( ( t ) => {
					const on = t.dataset.value === value;
					t.setAttribute( 'aria-checked', String( on ) );
					t.tabIndex = on ? 0 : -1;
				} );
			}
		}

		function pick( g, value ) {
			api.apply( s, Object.assign( {}, s.picks, { [ g.group.name ]: value } ) );
			mark();
			remember();
			live.textContent = msg( 'spine-control-current', [ g.label, value ? value.slice( value.lastIndexOf( '/' ) + 1 ) : msg( 'spine-builder-none' ) ] );
		}

		function drawTile( tile ) {
			let canvas = null;
			try { canvas = snap( helpers.skinCombo( s.skinNames, s.groups, { [ tile.group ]: tile.dataset.value } ), px ); } catch ( e ) { /* name stays */ }
			if ( canvas ) {
				tile.replaceChildren( canvas );
			}
		}

		function pump() {
			frame = 0;
			for ( let i = 0; i < PER_FRAME && queue.length; i++ ) { drawTile( queue.shift() ); }
			if ( queue.length ) { frame = requestAnimationFrame( pump ); }
		}

		const enqueue = ( tiles ) => {
			queue.push( ...tiles );
			if ( snap && !frame ) { frame = requestAnimationFrame( pump ); }
		};

		function tileOf( g, value ) {
			const t = make( 'button', 'spine-tile' );
			t.type = 'button';
			t.setAttribute( 'role', 'radio' );
			t.dataset.value = value;
			t.group = g.group.name;
			t.setAttribute( 'aria-label', value || msg( 'spine-builder-none' ) );
			t.title = value || msg( 'spine-builder-none' );
			t.textContent = value ? value.slice( value.lastIndexOf( '/' ) + 1 ) : msg( 'spine-builder-none' ); // replaced by the picture
			t.addEventListener( 'click', () => pick( g, value ) );
			return t;
		}

		// Arrow keys move within a group's grid; Enter and Space press the button (FR-004).
		function bindKeys( box, g ) {
			box.addEventListener( 'keydown', ( e ) => {
				const i = g.tiles.indexOf( document.activeElement );
				if ( i < 0 || e.ctrlKey || e.metaKey || e.altKey ) { return; }
				const row = g.tiles.filter( ( t ) => t.offsetTop === g.tiles[ 0 ].offsetTop ).length || 1;
				const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: g.tiles.length - 1 }[ e.key ];
				if ( to === undefined ) { return; }
				e.preventDefault();
				const next = g.tiles[ Math.max( 0, Math.min( g.tiles.length - 1, to ) ) ];
				g.tiles.forEach( ( t ) => { t.tabIndex = t === next ? 0 : -1; } );
				next.focus();
			} );
		}

		// Copy link / Copy wikitext (FR-010 to FR-012, FR-020): the clipboard, else the text shown selected for hand copying.
		const status = make( 'span', 'spine-builder__status' );
		status.setAttribute( 'role', 'status' );
		const manual = make( 'div', 'spine-builder__manual' );
		manual.hidden = true;
		let timer = 0;
		function copy( text ) {
			const say = ( words ) => {
				status.textContent = words;
				clearTimeout( timer );
				timer = setTimeout( () => { status.textContent = ''; }, 3000 );
			};
			const byHand = () => {
				const box = make( 'textarea', 'cdx-text-input__input' );
				const label = make( 'label', '', msg( 'spine-builder-copy-manual' ) );
				box.readOnly = true;
				box.rows = 3;
				box.value = text;
				box.id = `spine-builder-manual-${ s.n }`;
				label.htmlFor = box.id;
				manual.replaceChildren( label, box );
				manual.hidden = false;
				box.focus();
				box.select();
			};
			manual.hidden = true;
			if ( navigator.clipboard && navigator.clipboard.writeText ) {
				navigator.clipboard.writeText( text ).then( () => say( msg( 'spine-builder-copied' ) ), byHand );
			} else {
				byHand();
			}
		}
		const partsText = () => helpers.serialiseParts( s.groups, s.picks );
		const d = el.dataset;
		const linkText = () => location.href.split( '#' )[ 0 ] + helpers.linkFor( s.n, s.set || 'default', partsText() );
		const wikiText = () => `{{Spine|${ [ d.name, s.set || 'default', d.game && `game=${ d.game }`, d.type && `type=${ d.type }`,
			partsText() && `parts=${ partsText() }` ].filter( Boolean ).join( '|' ) }}}`;
		const bar = make( 'div', 'spine-builder__bar' );
		const button = ( key, onclick ) => {
			const b = make( 'button', 'cdx-button', msg( key ) );
			b.type = 'button';
			b.addEventListener( 'click', onclick );
			return b;
		};
		// Random: a part in every group; tried again (10 times at most) while the outfit draws nothing (R4).
		// Reset: the combination the player started with (FR-015).
		const set = ( picks ) => { api.apply( s, picks ); mark(); remember(); };
		bar.append( button( 'spine-builder-random', () => {
			for ( let i = 0; i < 10; i++ ) {
				if ( api.apply( s, helpers.randomPicks( s.groups, Math.random ) ) ) { break; }
			}
			mark();
			remember();
		} ), button( 'spine-builder-reset', () => set( Object.assign( {}, s.start ) ) ), button( 'spine-builder-copy-link', () => copy( linkText() ) ),
			button( 'spine-builder-copy-wikitext', () => copy( wikiText() ) ), status );

		const sections = new Map(); // section -> grid, for the observer
		const heading = make( 'h2', 'spine-builder__title', msg( 'spine-builder-groups' ) );
		side.append( heading, bar, manual );
		for ( const group of s.groups ) {
			// "default" is the base under every combination: no tile of its own
			const skins = group.skins.filter( ( k ) => k.value !== 'default' );
			if ( !skins.length ) { continue; }
			const g = { group, label: labelOf( group ), tiles: [] };
			const section = make( 'section', 'spine-builder__group' );
			const title = make( 'h3', 'spine-builder__group-title', g.label );
			const box = make( 'div', 'spine-builder__grid' );
			title.id = `spine-builder-${ s.n }-${ grids.length }`;
			box.setAttribute( 'role', 'radiogroup' );
			box.setAttribute( 'aria-labelledby', title.id );
			g.tiles = [ tileOf( g, '' ) ].concat( skins.map( ( k ) => tileOf( g, k.value ) ) );
			box.append( ...g.tiles );
			bindKeys( box, g );
			section.append( title, box );
			side.appendChild( section );
			sections.set( section, g );
			grids.push( g );
		}
		side.appendChild( live );
		mark();

		el.querySelectorAll( '.spine-menu--panel' ).forEach( ( m ) => m.remove() ); // the drop-downs of a builder that loaded late
		main.append( s.stage, el.querySelector( '.spine-tools' ) );
		el.append( main, side );
		el.classList.add( 'spine-builder' );

		// Pictures only for groups the reader can see (FR-005); the viewport is the root, so a clipped panel counts as hidden.
		const io = new IntersectionObserver( ( entries ) => {
			for ( const e of entries ) {
				if ( e.isIntersecting ) {
					io.unobserve( e.target );
					enqueue( sections.get( e.target ).tiles.slice( 1 ) );
				}
			}
		}, { rootMargin: '100px' } );
		sections.forEach( ( g, section ) => io.observe( section ) );
		api.snapshotter( s ).then( ( fn ) => {
			snap = fn;
			if ( queue.length ) { frame = requestAnimationFrame( pump ); }
		}, () => { queue.length = 0; } ); // no export page: the names stay

		const ro = new ResizeObserver( () => { el.toggleAttribute( 'data-stacked', el.clientWidth < STACK ); } );
		ro.observe( el );

		s.dispose = () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame( frame ); };
	}

	mw.spine = mw.spine || {};
	mw.spine.builder = { mount, remembered };
}() );
