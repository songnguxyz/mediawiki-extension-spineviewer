const n = require( '../../resources/ext.spineViewer.upload/names.js' );

QUnit.module( 'ext.spineViewer.upload.names' );

QUnit.test( 'deriveName: drops the map\'s suffix only at the end', ( assert ) => {
	assert.strictEqual( n.deriveName( 'Pure Vanilla Cookie', ' Cookie' ), 'Pure Vanilla' );
	assert.strictEqual( n.deriveName( 'GingerBrave', ' Cookie' ), 'GingerBrave' );
	assert.strictEqual( n.deriveName( 'Cookie Monster', ' Cookie' ), 'Cookie Monster' );
	assert.strictEqual( n.deriveName( ' Cookie', ' Cookie' ), 'Cookie', 'nothing left: keep' );
	assert.strictEqual( n.deriveName( ' Pure Vanilla Cookie ', '' ), 'Pure Vanilla Cookie', 'no suffix' );
	assert.strictEqual( n.deriveName( '', ' Cookie' ), '' );
} );

QUnit.test( 'suffixFor: key with or without the trailing underscore', ( assert ) => {
	const map = { Crk: ' Cookie', Crob_: ' Cookie', Other: '' };
	assert.strictEqual( n.suffixFor( map, 'Crk' ), ' Cookie' );
	assert.strictEqual( n.suffixFor( map, 'Crk_' ), ' Cookie' );
	assert.strictEqual( n.suffixFor( map, 'Crob' ), ' Cookie' );
	assert.strictEqual( n.suffixFor( map, 'Other' ), '' );
	assert.strictEqual( n.suffixFor( map, 'Nope' ), '' );
	assert.strictEqual( n.suffixFor( undefined, 'Crk' ), '' );
} );

QUnit.test( 'createNameTracker: follows the character, an edit is kept', ( assert ) => {
	const t = n.createNameTracker();
	assert.strictEqual( t.setCharacter( 'Pure Vanilla Cookie', ' Cookie' ), 'Pure Vanilla' );
	assert.strictEqual( t.setCharacter( 'Hollyberry Cookie', ' Cookie' ), 'Hollyberry' );
	assert.strictEqual( t.edit( 'Holly' ), 'Holly' );
	assert.strictEqual( t.setCharacter( 'Other Cookie', ' Cookie' ), 'Holly', 'override kept' );
	assert.strictEqual( t.edit( '  ' ), 'Other', 'clearing it follows the character again' );
} );

QUnit.test( 'atlasPages: first line and the line after each blank line', ( assert ) => {
	const atlas = 'cookie0.png\nsize: 8,8\nfilter: Linear,Linear\nhead\n  rotate: false\n\ncookie02.png\r\nsize: 4,4\n';
	assert.deepEqual( n.atlasPages( atlas ), [ 'cookie0.png', 'cookie02.png' ] );
	assert.deepEqual( n.atlasPages( '' ), [] );
} );

QUnit.test( 'previewSet: textures follow atlas page order, not file order', ( assert ) => {
	const files = [
		{ name: 'Crk X default spine 2.png', previewUrl: '/p2' },
		{ name: 'Crk X default spine.atlas', previewUrl: '/a' },
		{ name: 'Crk X default spine.png', previewUrl: '/p1' },
		{ name: 'Crk X default spine.skel', previewUrl: '/s' }
	];
	const set = n.previewSet( files, [ 'cookie0.png', 'cookie02.png' ], '/a' );
	assert.deepEqual( set.textures, { 'cookie0.png': '/p1', 'cookie02.png': '/p2' } );
	assert.strictEqual( set.skel, '/s' );
	assert.strictEqual( set.atlas, '/a' );
	assert.strictEqual( set.error, undefined );

	const short = n.previewSet( files.slice( 0, 3 ), [ 'cookie0.png', 'cookie02.png' ], '/a' );
	assert.strictEqual( short.error, 'incomplete', 'no skeleton' );
} );
