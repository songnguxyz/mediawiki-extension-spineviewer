const h = require( '../../../resources/ext.spineViewer.player/helpers.js' );

QUnit.module( 'ext.spineViewer.player.helpers' );

QUnit.test( 'defaultClip: requested, else idle, else first', ( assert ) => {
	assert.strictEqual( h.defaultClip( [ 'run', 'idle' ], 'run' ), 'run' );
	assert.strictEqual( h.defaultClip( [ 'run', 'idle' ] ), 'idle' );
	assert.strictEqual( h.defaultClip( [ 'run', 'jump' ] ), 'run' );
	assert.strictEqual( h.defaultClip( [ 'run', 'idle' ], 'gone' ), 'idle', 'not offered' );
	assert.strictEqual( h.defaultClip( [] ), undefined );
} );

QUnit.test( 'groupClips: ungrouped first, then groups in first-seen order', ( assert ) => {
	assert.deepEqual(
		h.groupClips( [ 'b/two', 'idle', 'a/one', 'b/three', 'run', '/odd' ] ),
		[
			{ label: null, clips: [ 'idle', 'run', '/odd' ] },
			{ label: 'b', clips: [ 'b/two', 'b/three' ] },
			{ label: 'a', clips: [ 'a/one' ] }
		]
	);
	assert.deepEqual( h.groupClips( [ 'a/x' ] ), [ { label: 'a', clips: [ 'a/x' ] } ], 'no ungrouped' );
	assert.deepEqual( h.groupClips( [] ), [] );
} );

QUnit.test( 'visibleClips: hide patterns, animations= narrows and orders', ( assert ) => {
	const all = [ 'idle', 'run', 'backup/x', 'test1' ];
	assert.deepEqual( h.visibleClips( all, [ '^backup/', '^test' ] ), [ 'idle', 'run' ] );
	assert.deepEqual( h.visibleClips( all, [], [ 'run', 'idle' ] ), [ 'run', 'idle' ] );
	assert.deepEqual( h.visibleClips( all, [ '^run$' ], [ 'run', 'idle', 'nope' ] ), [ 'idle' ],
		'a hidden or unknown name in animations= is dropped' );
	assert.deepEqual( h.visibleClips( all, [ '(' ] ), all, 'an invalid pattern hides nothing' );
} );

QUnit.test( 'parseList', ( assert ) => {
	assert.deepEqual( h.parseList( ' a, b ,,c ' ), [ 'a', 'b', 'c' ] );
	assert.deepEqual( h.parseList( null ), [] );
} );

QUnit.test( 'setOptions: picker only for several sets, failed sets disabled', ( assert ) => {
	assert.deepEqual( h.setOptions( [ { name: 'one' } ] ), [] );
	assert.deepEqual(
		h.setOptions( [ { name: 'one' }, { name: 'two', error: 'missing' } ] ),
		[
			{ value: '0', label: 'one', title: 'one', disabled: false },
			{ value: '1', label: 'two', title: 'two', disabled: true }
		]
	);
	assert.deepEqual(
		h.setOptions( [ { name: 'Crk Bou default spine' }, { name: 'Crk Bou portrait spine' } ] )
			.map( ( o ) => o.label ),
		[ 'default', 'portrait' ],
		'shows only the set name'
	);
} );

QUnit.test( 'startsPaused: reduced motion waits for the reader', ( assert ) => {
	assert.true( h.startsPaused( true, false ) );
	assert.false( h.startsPaused( true, true ), '"Load animation" pressed' );
	assert.false( h.startsPaused( false, false ) );
} );

QUnit.test( 'buildConfig: names shared by all branches, textures keyed by atlas dir', ( assert ) => {
	const set = {
		skel: '/images/a/ab/Crk_X_default_spine.skel',
		atlas: '/images/c/cd/Crk_X_default_spine.atlas',
		textures: { 'cookie0.png': '/images/e/ef/T.png', 'cookie02.png': '/images/f/fa/T_2.png' },
		pma: true
	};
	const cfg = h.buildConfig( set, { skin: 'alt' } );
	assert.strictEqual( cfg.skelUrl, set.skel );
	assert.strictEqual( cfg.jsonUrl, undefined );
	assert.strictEqual( cfg.atlasUrl, set.atlas );
	assert.strictEqual( cfg.rawDataURIs[ '/images/c/cd/cookie0.png' ], '/images/e/ef/T.png' );
	assert.strictEqual( cfg.rawDataURIs[ '/images/c/cd/cookie02.png' ], '/images/f/fa/T_2.png' );
	assert.true( cfg.premultipliedAlpha );
	assert.false( cfg.showControls );
	assert.true( cfg.alpha );
	assert.strictEqual( cfg.skin, 'alt' );
	assert.false( 'animation' in cfg );

	set.skel = '/images/a/ab/Crk_X_default_spine.json';
	set.pma = false;
	const json = h.buildConfig( set );
	assert.strictEqual( json.jsonUrl, set.skel );
	assert.strictEqual( json.skelUrl, undefined );
	assert.false( json.premultipliedAlpha );
} );

QUnit.test( 'createCap: starting one beyond the cap evicts the least recently started', ( assert ) => {
	const cap = h.createCap( 2 );
	assert.deepEqual( cap.start( 'a' ), [] );
	assert.deepEqual( cap.start( 'b' ), [] );
	assert.deepEqual( cap.start( 'c' ), [ 'a' ] );
	cap.stop( 'b' );
	assert.deepEqual( cap.start( 'd' ), [], 'room again after a stop' );
	assert.deepEqual( cap.start( 'c' ), [], 'restarting a running one only refreshes it' );
	assert.deepEqual( cap.start( 'e' ), [ 'd' ], 'c was started more recently than d' );
} );

QUnit.test( 'clampZoom and transformView: zoom range 0.5 to 8, pointer stays put', ( assert ) => {
	assert.strictEqual( h.clampZoom( 100 ), 8 );
	assert.strictEqual( h.clampZoom( 0.01 ), 0.5 );
	const view = { zoom: 1, x: 0, y: 0 };
	const at = { x: 50, y: -20 };
	const zoomed = h.transformView( view, 2, at, at );
	assert.deepEqual( zoomed, { zoom: 2, x: -50, y: 20 }, 'the point under the pointer stays' );
	assert.strictEqual( h.transformView( zoomed, 100, at, at ).zoom, 8, 'clamped' );
	assert.deepEqual( h.transformView( view, 1, { x: 0, y: 0 }, { x: 10, y: 5 } ), { zoom: 1, x: 10, y: 5 }, 'drag' );
} );

QUnit.test( 'groupSkins: one group per text before the last slash, plain skins first', ( assert ) => {
	const groups = h.groupSkins( [ 'eye/a', 'default', 'dough/x', 'eye/b', 'hair/long/red', 'hair/long/blue' ] );
	assert.deepEqual( groups.map( ( g ) => g.name ), [ '', 'eye', 'dough', 'hair/long' ] );
	assert.deepEqual( groups[ 1 ].skins, [ { value: 'eye/a', label: 'a' }, { value: 'eye/b', label: 'b' } ] );
	assert.deepEqual( groups[ 3 ].skins.map( ( s ) => s.label ), [ 'red', 'blue' ], 'label is after the last slash' );
	assert.deepEqual( h.groupSkins( [ 'default', 'tr01', 'tr02' ] ), [], 'no slash anywhere: plain picker' );
	assert.deepEqual( h.groupSkins( [] ), [] );
	assert.deepEqual( h.groupSkins( [ '/odd', 'a/' ] ).map( ( g ) => g.name ), [ '', 'a' ], 'a leading slash is no group' );
} );

QUnit.test( 'skinCombo: default first, then one pick per group in group order', ( assert ) => {
	const names = [ 'default', 'dough/x', 'eye/a', 'eye/b', 'mouth/m' ];
	const groups = h.groupSkins( names );
	assert.deepEqual( h.skinCombo( names, groups, {} ), [ 'default' ], 'initial: default alone' );
	assert.deepEqual( h.skinCombo( names, groups, { mouth: 'mouth/m', eye: 'eye/b', dough: '' } ),
		[ 'default', 'eye/b', 'mouth/m' ], 'group order, not pick order; empty pick is none' );
	assert.deepEqual( h.skinCombo( names, groups, { eye: 'nope/zz' } ), [ 'default' ], 'unknown names are ignored' );
	assert.deepEqual( h.skinCombo( [ 'eye/a' ], h.groupSkins( [ 'eye/a' ] ), { eye: 'eye/a' } ), [ 'eye/a' ], 'no default skin' );
	assert.deepEqual( h.skinCombo( [ 'default', 'tr1' ], [ { name: '' } ], { '': 'default' } ), [ 'default' ], 'no duplicate' );
} );
