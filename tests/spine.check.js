const assert = require( 'assert' );
const h = require( '../wiki/MediaWiki/Gadget-spine-core.js' );

// checkName / checkGame: case tables of contracts/template.md
[ 'GingerBrave', 'Pure Vanilla', 'acquire 05', 'v1.2' ].forEach( ( n ) => assert.ok( h.checkName( n ), n ) );
[ '', '..', '.hidden', 'a/b', 'x?y', 'x#y', 'x\\y', 'http:' ].forEach( ( n ) => assert.ok( !h.checkName( n ), n ) );
assert.ok( h.checkName( '', true ) && !h.checkName( 'a/b', true ) );
assert.ok( h.checkGame( 'Crk' ) );
[ 'crk', 'CRK', 'Crk1', '' ].forEach( ( g ) => assert.ok( !h.checkGame( g ), g ) );

// parseSources: drops bad entries, keeps hosts; broken JSON or non-object is an error
const good = JSON.stringify( { default: 'Crk', games: {
	Crk: { base: 'https://A.example.org/cookierun/' }, Crob: { base: 'https://b.example.org/ob/' },
	Bad1: { base: 'https://c.example.org/x/' }, Http: { base: 'http://d.example.org/x/' }, NoSlash: { base: 'https://e.example.org/x' },
	Port: { base: 'https://f.example.org:8443/x/' }, Empty: {}, crk: { base: 'https://g.example.org/' } } } );
assert.deepStrictEqual( h.parseSources( good ), { default: 'Crk', games: { Crk: 'https://A.example.org/cookierun/', Crob: 'https://b.example.org/ob/' }, hosts: [ 'a.example.org', 'b.example.org' ] } );
assert.strictEqual( h.parseSources( JSON.stringify( { default: 'Nope', games: { Crk: { base: 'https://a.example/' } } } ) ).default, '' );
assert.ok( h.parseSources( '{nope' ).error );
assert.ok( h.parseSources( '[]' ).error );
assert.ok( h.parseSources( 'null' ).error );
assert.deepStrictEqual( h.parseSources( '{}' ).hosts, [] );

// hostAllowed
assert.ok( h.hostAllowed( 'https://a.example/x.skel', [ 'a.example' ] ) );
assert.ok( h.hostAllowed( 'https://A.Example:443/x', [ 'A.EXAMPLE' ] ) );
assert.ok( !h.hostAllowed( 'http://a.example/x', [ 'a.example' ] ) );
assert.ok( !h.hostAllowed( 'https://a.example:8443/x', [ 'a.example' ] ) );
assert.ok( !h.hostAllowed( 'https://b.example/x', [ 'a.example' ] ) );
assert.ok( !h.hostAllowed( 'https://sub.a.example/x', [ 'a.example' ] ) );
assert.ok( !h.hostAllowed( 'https://u:p@a.example/x', [ 'a.example' ] ) );
assert.ok( !h.hostAllowed( 'not a url', [ 'a.example' ] ) );

// setUrls
assert.deepStrictEqual( h.setUrls( 'https://s.example/crk/', { name: 'Pure Vanilla', type: 'cookies' } ), {
	skel: 'https://s.example/crk/cookies/Pure%20Vanilla/default/default.skel',
	json: 'https://s.example/crk/cookies/Pure%20Vanilla/default/default.json',
	atlas: 'https://s.example/crk/cookies/Pure%20Vanilla/default/default.atlas' } );
assert.strictEqual( h.setUrls( 'https://s.example/crk/', { name: 'A', set: 'v1.2' } ).atlas, 'https://s.example/crk/A/v1.2/v1.2.atlas' );
assert.strictEqual( h.setUrls( 'https://s.example/', { name: 'a/b' } ).error, 'Bad Spine name: a/b' );
assert.strictEqual( h.setUrls( 'https://s.example/', { name: '' } ).error, 'Bad Spine name: (empty)' );
assert.strictEqual( h.setUrls( 'https://s.example/', { name: 'A', set: '..' } ).error, 'Bad Spine name: ..' );
assert.strictEqual( h.setUrls( 'https://s.example/', { name: 'A', type: 'x?y' } ).error, 'Bad Spine name: x?y' );

// textureUrl: stays in the atlas folder; bad names refused
assert.strictEqual( h.textureUrl( 'https://s.example/a/b/default.atlas', 'cookie 1.png' ), 'https://s.example/a/b/cookie%201.png' );
[ '../x.png', 'a/b.png', 'http:', '', 'bánh.png', '쿠키.png' ].forEach( ( n ) => assert.strictEqual( h.textureUrl( 'https://s.example/a.atlas', n ), null, n ) );

// atlasPma
assert.strictEqual( h.atlasPma( 'a.png\nsize: 1,1\nformat: RGBA8888\npma: true\nx\n  rotate: false\n' ), true );
assert.strictEqual( h.atlasPma( 'a.png\nsize: 1,1\nformat: RGBA8888\nx\n  rotate: false\n' ), false );
assert.strictEqual( h.atlasPma( 'a.png\npma: false\n' ), false );
assert.strictEqual( h.atlasPma( '' ), false );

// skeletonVersion: synthetic headers
const enc = new TextEncoder();
const lenStr = ( s ) => [ s.length + 1, ...enc.encode( s ) ];
const bin38 = Uint8Array.from( [ ...lenStr( 'abcDEF12345' ), ...lenStr( '3.8.99' ), 0, 0, 0, 0 ] );
const bin41 = Uint8Array.from( [ 1, 2, 3, 4, 5, 6, 7, 8, ...lenStr( '4.1.24' ), 0, 0 ] );
const bin42 = Uint8Array.from( [ 0xff, 0xff, 0xff, 0xff, 0x80, 0x01, 0x02, 0x03, ...lenStr( '4.2.18' ), 0 ] );
assert.strictEqual( h.skeletonVersion( bin38, false ), '3.8.99' );
assert.strictEqual( h.skeletonVersion( bin41, false ), '4.1.24' );
assert.strictEqual( h.skeletonVersion( bin42, false ), '4.2.18' );
assert.strictEqual( h.skeletonVersion( enc.encode( '{"skeleton":{"hash":"x","spine":"4.2.18"},"bones":[]}' ), true ), '4.2.18' );
assert.strictEqual( h.skeletonVersion( enc.encode( '{"bones":[]}' ), true ), null );
assert.strictEqual( h.skeletonVersion( enc.encode( 'nope' ), true ), null );
assert.strictEqual( h.skeletonVersion( new Uint8Array( [ 1, 2 ] ), false ), null );
assert.strictEqual( h.skeletonVersion( new Uint8Array( 0 ), false ), null );

// branchFor
assert.strictEqual( h.branchFor( '3.8.99' ), '3.8' );
assert.strictEqual( h.branchFor( '4.1.24' ), '4.1' );
assert.strictEqual( h.branchFor( '4.2.18' ), '4.2' );
[ '4.0.64', '3.7.1', '4.3.0', '4.10.1', '', null ].forEach( ( v ) => assert.strictEqual( h.branchFor( v ), null, String( v ) ) );

// labelFor
assert.strictEqual( h.labelFor( { name: 'GingerBrave', set: 'default' } ), 'GingerBrave – default' );
assert.strictEqual( h.labelFor( { name: 'GingerBrave' } ), 'GingerBrave – default' );
assert.strictEqual( h.labelFor( { skeleton: 'https://s.example/a/Ginger%20Brave.skel', atlas: 'x' } ), 'Ginger Brave' );

// atlasPages: real 3.8 header shape, one page; and a two-page atlas
assert.deepStrictEqual( h.atlasPages( '\ncookie0679.png\nsize: 1940,588\nformat: RGBA8888\nfilter: Linear,Linear\nrepeat: none\nbody\n  rotate: false\n' ), [ 'cookie0679.png' ] );
assert.deepStrictEqual( h.atlasPages( 'a.png\nsize: 1,1\nx\n  rotate: false\n\nb.png\nsize: 1,1\n' ), [ 'a.png', 'b.png' ] );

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

// fillMsg: $1/$2 filled, missing args left as written, replacement is literal
assert.strictEqual( h.fillMsg( 'Store error $1: $2', [ 503, 'a.skel' ] ), 'Store error 503: a.skel' );
assert.strictEqual( h.fillMsg( '$1 and $1', [ 'x' ] ), 'x and x' );
assert.strictEqual( h.fillMsg( 'Unknown game: $1' ), 'Unknown game: $1' );
assert.strictEqual( h.fillMsg( 'Retry' , [ 'x' ] ), 'Retry' );
assert.strictEqual( h.fillMsg( 'Bad: $1', [ '$&' ] ), 'Bad: $&' );
assert.strictEqual( h.fillMsg( '$1 $2', [ 'a' ] ), 'a $2' );

// groupClips: ungrouped first, then prefixes in first-seen order
assert.deepStrictEqual( h.groupClips( [ 'skill/a', 'idle', 'win/b', 'skill/c', '/odd', 'run' ] ), [
	{ label: null, clips: [ 'idle', '/odd', 'run' ] }, { label: 'skill', clips: [ 'skill/a', 'skill/c' ] }, { label: 'win', clips: [ 'win/b' ] } ] );
assert.deepStrictEqual( h.groupClips( [] ), [] );
assert.deepStrictEqual( h.groupClips( [ 'a/b/c' ] ), [ { label: 'a', clips: [ 'a/b/c' ] } ] );

// groupSkins / skinCombo: group = text before the last "/"; plain skins first; no groups -> plain picker
assert.deepStrictEqual( h.groupSkins( [ 'default', 'eye/blue', 'hair/red', 'eye/green', 'extra' ] ), [
	{ name: '', skins: [ { value: 'default', label: 'default' }, { value: 'extra', label: 'extra' } ] },
	{ name: 'eye', skins: [ { value: 'eye/blue', label: 'blue' }, { value: 'eye/green', label: 'green' } ] },
	{ name: 'hair', skins: [ { value: 'hair/red', label: 'red' } ] } ] );
assert.deepStrictEqual( h.groupSkins( [ 'default', 'b' ] ), [] );
assert.strictEqual( h.groupSkins( [ 'a/b/c' ] )[ 0 ].name, 'a/b' );
const names = [ 'default', 'eye/blue', 'hair/red', 'hair/black' ];
const groups = h.groupSkins( names );
assert.deepStrictEqual( h.skinCombo( names, groups, {} ), [ 'default' ] );
assert.deepStrictEqual( h.skinCombo( names, groups, { eye: 'eye/blue', hair: 'hair/black', '': 'default' } ), [ 'default', 'eye/blue', 'hair/black' ] );
assert.deepStrictEqual( h.skinCombo( names, groups, { eye: 'nope', hair: '' } ), [ 'default' ] );
assert.deepStrictEqual( h.skinCombo( [ 'a/x' ], h.groupSkins( [ 'a/x' ] ), { a: 'a/x' } ), [ 'a/x' ] );

// parseParts / serialiseParts (005 data-model Combination): unknown dropped, last of a group wins, default ignored
const pn = [ 'default', 'eye/blue', 'eye/green', 'hair/red', 'hair/black', 'extra', 'x/hair 03' ];
const pg = h.groupSkins( pn );
assert.deepStrictEqual( h.parseParts( 'hair/red, eye/blue,hair/black,nope/x,default', pn, pg ),
	{ picks: { hair: 'hair/black', eye: 'eye/blue' }, dropped: [ 'nope/x' ] } );
assert.deepStrictEqual( h.parseParts( 'extra,x/hair 03', pn, pg ), { picks: { '': 'extra', x: 'x/hair 03' }, dropped: [] } );
assert.deepStrictEqual( h.parseParts( '', pn, pg ), { picks: {}, dropped: [] } );
assert.deepStrictEqual( h.parseParts( 'hair//x,eye/../blue', [ 'hair//x', 'eye/../blue' ], [] ).dropped, [ 'hair//x', 'eye/../blue' ] );
assert.strictEqual( h.parseParts( Array.from( { length: 33 }, ( _, i ) => `eye/b${ i }` ).join( ',' ), pn, pg ).dropped.length, 33 );
assert.strictEqual( h.serialiseParts( pg, { hair: 'hair/black', eye: 'eye/blue', '': 'default' } ), 'eye/blue,hair/black' );
assert.strictEqual( h.serialiseParts( pg, { eye: '', hair: 'hair/red', '': 'extra' } ), 'extra,hair/red' );
assert.strictEqual( h.serialiseParts( pg, {} ), '' );

// parseLink / linkFor: round trip, several players, bad entries ignored
assert.strictEqual( h.linkFor( 2, 'acquire 05', 'hair/hair 03,eye/b' ), '#spine-2=acquire%2005:hair%2Fhair%2003,eye%2Fb' );
assert.deepStrictEqual( h.parseLink( h.linkFor( 2, 'acquire 05', 'hair/hair 03,eye/b' ) ), [ { n: 2, set: 'acquire 05', parts: 'hair/hair 03,eye/b' } ] );
assert.deepStrictEqual( h.parseLink( '#spine-1=lobby:&spine-3=a:x%2Fy' ), [ { n: 1, set: 'lobby', parts: '' }, { n: 3, set: 'a', parts: 'x/y' } ] );
assert.deepStrictEqual( h.parseLink( '#spine-0=a:b&spine-1=a&spine-x=a:b&foo&spine-2=%E0%A4%A:b' ), [] );
assert.deepStrictEqual( h.parseLink( '' ), [] );
assert.strictEqual( h.parseParts( h.parseLink( h.linkFor( 1, 'lobby', 'hair/red,eye/blue' ) )[ 0 ].parts, pn, pg ).picks.hair, 'hair/red' );

// randomPicks: one part per group, never "None" or "default"; the same seed gives the same outfit
let seed = 7;
const lcg = () => { seed = ( seed * 16807 ) % 2147483647; return ( seed - 1 ) / 2147483646; };
for ( let i = 0; i < 50; i++ ) {
	const r = h.randomPicks( pg, lcg );
	assert.deepStrictEqual( Object.keys( r ).sort(), [ '', 'eye', 'hair', 'x' ] );
	assert.ok( pg.every( ( g ) => g.skins.some( ( k ) => k.value === r[ g.name ] ) ) && !Object.values( r ).includes( 'default' ) );
}
assert.deepStrictEqual( h.randomPicks( pg, () => 0 ), { '': 'extra', eye: 'eye/blue', hair: 'hair/red', x: 'x/hair 03' } );
assert.deepStrictEqual( h.randomPicks( pg, () => 0.999 ), { '': 'extra', eye: 'eye/green', hair: 'hair/black', x: 'x/hair 03' } );
assert.deepStrictEqual( h.randomPicks( h.groupSkins( [ 'default', 'a/x' ] ), lcg ), { a: 'a/x' } ); // no plain skin but default: group skipped
assert.deepStrictEqual( h.randomPicks( [], lcg ), {} );

// zoom, Save PNG size (export page) and loop timing
assert.strictEqual( h.clampZoom( 100 ), 8 );
assert.strictEqual( h.clampZoom( 0.01 ), 0.5 );
const v1 = h.transformView( { zoom: 1, x: 0, y: 0 }, 2, { x: 10, y: 0 }, { x: 10, y: 0 } );
assert.deepStrictEqual( v1, { zoom: 2, x: -10, y: 0 } ); // the point under the pointer stays put
assert.strictEqual( h.transformView( { zoom: 8, x: 0, y: 0 }, 2, { x: 0, y: 0 }, { x: 0, y: 0 } ).zoom, 8 );
const ex = require( '../wiki/MediaWiki/Gadget-spine-export.js' );
assert.deepStrictEqual( ex.density.nativeSize( 100, 50, 2, 2048 ), { width: 200, height: 100 } );
assert.deepStrictEqual( ex.density.nativeSize( 1000, 500, 4, 2048 ), { width: 2048, height: 1024 } );
assert.strictEqual( ex.timing.frameCount( 1.0, 30 ), 30 );
assert.strictEqual( [ 0, 1, 2 ].map( ( i ) => ex.timing.frameDelayCs( i, 3, 30, 0.1 ) ).reduce( ( x, y ) => x + y ), 10 );

// formatTime: slider text
assert.strictEqual( h.formatTime( 0 ), '0.00' );
assert.strictEqual( h.formatTime( 1.234 ), '1.23' );
assert.strictEqual( h.formatTime( -1 ), '0.00' );
assert.strictEqual( h.formatTime( 2 ), '2.00' );

console.log( 'ok' );
