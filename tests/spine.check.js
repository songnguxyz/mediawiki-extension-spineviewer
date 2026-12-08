const assert = require( 'assert' );
const h = require( '../wiki/MediaWiki/Gadget-spine-core.js' );

// filesFor: names pass through; non-Crk_ is rejected (FR-002)
assert.deepStrictEqual( h.filesFor( { skeleton: 'Crk_cookie0679.skel', atlas: 'Crk_cookie0679.atlas' } ),
	{ skeleton: 'Crk_cookie0679.skel', atlas: 'Crk_cookie0679.atlas' } );
assert.deepStrictEqual( h.filesFor( { skeleton: 'Crk_cookie0679.json', atlas: 'Crk_x.atlas' } ).skeleton, 'Crk_cookie0679.json' );
assert.ok( h.filesFor( { skeleton: 'Crob_x.skel', atlas: 'Crk_x.atlas' } ).error );
assert.ok( h.filesFor( { skeleton: 'Crk_x.skel', atlas: '' } ).error );

// atlasPages: real 3.8 header shape, one page; and a two-page atlas
assert.deepStrictEqual( h.atlasPages( '\ncookie0679.png\nsize: 1940,588\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\nbody\n  rotate: false\n' ), [ 'cookie0679.png' ] );
assert.deepStrictEqual( h.atlasPages( 'a.png\nsize: 1,1\nx\n  rotate: false\n\nb.png\nsize: 1,1\n' ), [ 'a.png', 'b.png' ] );

// textureCandidates: Crk_ first, then bare
assert.deepStrictEqual( h.textureCandidates( 'cookie0679.png' ), [ 'Crk_cookie0679.png', 'cookie0679.png' ] );

// characterFrom
assert.strictEqual( h.characterFrom( '{{Spine file|game=Cookie Run: Kingdom|character=Bouchéael Cookie|source=datamine}}', 'cookie0679' ), 'Bouchéael Cookie' );
assert.strictEqual( h.characterFrom( '{{Spine file|game=X}}', 'cookie0679' ), 'cookie0679' );
assert.strictEqual( h.characterFrom( undefined, 'f' ), 'f' );

// parseList
assert.deepStrictEqual( h.parseList( 'idle, walk ,skill1' ), [ 'idle', 'walk', 'skill1' ] );
assert.deepStrictEqual( h.parseList( '' ), [] );

// localCheck: pick by extension, textures by atlas page names, report what is missing (FR-021)
const atlas = 'a.png\nsize: 1,1\nx\n  rotate: false\n\nb.png\nsize: 1,1\n';
assert.deepStrictEqual( h.localCheck( [ 'c.skel', 'c.atlas', 'a.png', 'b.png' ], atlas ),
	{ skeleton: 'c.skel', atlas: 'c.atlas', pages: [ 'a.png', 'b.png' ], missing: [] } );
assert.strictEqual( h.localCheck( [ 'c.JSON', 'c.atlas' ] ).skeleton, 'c.JSON' );
assert.deepStrictEqual( h.localCheck( [ 'c.skel', 'c.atlas', 'a.png' ], atlas ).missing, [ 'texture b.png' ] );
assert.deepStrictEqual( h.localCheck( [ 'a.png' ] ).missing, [ 'skeleton (.skel or .json)', 'atlas (.atlas)' ] );

console.log( 'ok' );
