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
// export settings (006): defaults, clamp, scaled size
const st = ex.settings;
assert.deepStrictEqual( st.defaults(), { format: 'gif', fps: 50, scale: 100, crop: true, samples: 8,
	colourDither: 50, alphaThreshold: 10, alphaDither: 40, background: 'transparent' } );
assert.deepStrictEqual( st.clamp( {} ), st.defaults() );
assert.deepStrictEqual( st.clamp( null ), st.defaults() );
assert.deepStrictEqual( st.clamp( { fps: 'x', scale: 'big', crop: 'yes', samples: 3, format: 'bmp', colourDither: NaN, alphaThreshold: null, alphaDither: {}, background: 5 } ), st.defaults() );
assert.strictEqual( st.clamp( { scale: 5 } ).scale, 10 );
assert.strictEqual( st.clamp( { scale: 500 } ).scale, 200 );
assert.strictEqual( st.clamp( { scale: 52 } ).scale, 50 ); // step 5
assert.strictEqual( st.clamp( { scale: '75' } ).scale, 75 );
assert.strictEqual( st.clamp( { colourDither: 120 } ).colourDither, 100 );
assert.strictEqual( st.clamp( { colourDither: -3 } ).colourDither, 0 );
assert.strictEqual( st.clamp( { colourDither: 33.6 } ).colourDither, 34 );
assert.strictEqual( st.clamp( { alphaThreshold: 999 } ).alphaThreshold, 255 );
assert.strictEqual( st.clamp( { alphaDither: 101 } ).alphaDither, 100 );
assert.strictEqual( st.clamp( { fps: 24 } ).fps, 24 );
assert.strictEqual( st.clamp( { fps: 60 } ).fps, 50 );
assert.strictEqual( st.clamp( { samples: 0 } ).samples, 0 );
assert.strictEqual( st.clamp( { samples: 2 } ).samples, 2 );
assert.strictEqual( st.clamp( { crop: false } ).crop, false );
assert.strictEqual( st.clamp( { format: 'webm' } ).format, 'webm' );
assert.strictEqual( st.clamp( { background: '#ff0000' } ).background, '#ff0000' );
assert.deepStrictEqual( ex.scaledSize( { width: 100.2, height: 50 }, 100, 4096 ), { width: 101, height: 50, scale: 1 } );
assert.deepStrictEqual( ex.scaledSize( { width: 100, height: 50 }, 50, 4096 ), { width: 50, height: 25, scale: 0.5 } );
assert.deepStrictEqual( ex.scaledSize( { width: 8000, height: 4000 }, 100, 4096 ), { width: 4096, height: 2048, scale: 0.512 } );
assert.deepStrictEqual( ex.scaledSize( { width: 0.2, height: 0.2 }, 10, 4096 ), { width: 1, height: 1, scale: 0.1 } );

// crop box (R3): boxes are { x0, y0, x1, y1 } with x1, y1 exclusive
assert.strictEqual( ex.unionBox( [] ), null );
assert.strictEqual( ex.unionBox( [ null, null ] ), null );
assert.deepStrictEqual( ex.unionBox( [ null, { x0: 5, y0: 6, x1: 10, y1: 12 }, { x0: 2, y0: 8, x1: 7, y1: 20 } ] ), { x0: 2, y0: 6, x1: 10, y1: 20 } );
assert.deepStrictEqual( ex.padBox( { x0: 5, y0: 6, x1: 10, y1: 12 }, 2 ), { x0: 3, y0: 4, x1: 12, y1: 14 } );
assert.deepStrictEqual( ex.padBox( { x0: 5, y0: 6, x1: 10, y1: 12 }, 2, { width: 6, height: 100 } ), { x0: 3, y0: 4, x1: 9, y1: 14 } ); // long edge cap
assert.strictEqual( ex.padBox( null, 2 ), null );

// alpha mask (R5): 1 = opaque. Pixels are RGBA, 8 wide in these tests
function row( alphas ) {
	return Uint8Array.from( alphas.flatMap( ( a ) => [ 10, 20, 30, a ] ) );
}
assert.deepStrictEqual( Array.from( ex.alphaMask( row( [ 0, 9, 10, 11, 128, 254, 255, 255 ] ), 8, 10, 0 ) ), [ 0, 0, 1, 1, 1, 1, 1, 1 ] );
assert.deepStrictEqual( Array.from( ex.alphaMask( row( [ 0, 9, 10, 11, 128, 254, 255, 255 ] ), 8, 10, 100 ) ).filter( ( v, i ) => i < 3 || i > 5 ), [ 0, 0, 0, 1, 1 ] ); // below, at threshold with B>0, full alpha
const dm = ex.alphaMask( row( Array( 8 ).fill( 128 ) ), 8, 10, 100 );
assert.ok( dm.some( ( v ) => v ) && dm.some( ( v ) => !v ) ); // half alpha: stippled
assert.deepStrictEqual( Array.from( ex.alphaMask( row( Array( 8 ).fill( 128 ) ), 8, 10, 100 ) ), Array.from( dm ) ); // stable between frames
// the pattern follows the position in the uncropped frame: shifting the origin shifts the pattern
assert.deepStrictEqual( Array.from( ex.alphaMask( row( Array( 8 ).fill( 128 ) ), 8, 10, 100, 1, 0 ) ), Array.from( ex.alphaMask( row( Array( 9 ).fill( 128 ) ), 9, 10, 100 ) ).slice( 1, 9 ) );
assert.strictEqual( ex.alphaKeep( 128, 3, 0, 10, 100 ), dm[ 3 ] === 1 );
assert.ok( ex.alphaMask( row( Array( 8 ).fill( 255 ) ), 8, 0, 100 ).every( ( v ) => v === 1 ) );
assert.ok( ex.alphaMask( row( Array( 8 ).fill( 0 ) ), 8, 0, 0 ).every( ( v ) => v === 0 ) ); // alpha 0 is never opaque
assert.ok( ex.alphaMask( row( Array( 8 ).fill( 200 ) ), 8, 10, 0 ).every( ( v ) => v === 1 ) );

// colour dither (R4)
const pal = [ [ 0, 0, 0 ], [ 255, 255, 255 ] ];
function grey( values ) {
	return Uint8Array.from( values.flatMap( ( g ) => [ g, g, g, 255 ] ) );
}
assert.deepStrictEqual( Array.from( ex.ditherIndex( grey( [ 0, 100, 200, 255 ] ), 4, pal, 0, null ) ), [ 0, 0, 1, 1 ] ); // nearest colour
const ramp = grey( Array( 64 ).fill( 128 ) );
const flat = ex.ditherIndex( ramp, 8, pal, 0, null );
const diff = ex.ditherIndex( ramp, 8, pal, 100, null );
assert.ok( flat.every( ( v ) => v === flat[ 0 ] ) );
assert.ok( diff.some( ( v ) => v === 0 ) && diff.some( ( v ) => v === 1 ) ); // grey becomes black and white pixels
const ones = diff.reduce( ( x, y ) => x + y, 0 );
assert.ok( ones > 24 && ones < 40 ); // about half
// error never goes to or from a transparent pixel
const m2 = Uint8Array.from( [ 1, 0, 1, 1, 1, 0, 1, 1 ] );
const g2 = ex.ditherIndex( grey( [ 128, 255, 128, 128, 128, 255, 128, 128 ] ), 4, pal, 100, m2 );
const g2solo = ex.ditherIndex( grey( [ 128, 0, 128, 128, 128, 0, 128, 128 ] ), 4, pal, 100, m2 );
assert.deepStrictEqual( Array.from( g2 ), Array.from( g2solo ) ); // masked-out colours do not matter
assert.strictEqual( g2[ 1 ], 0 );
assert.deepStrictEqual( Array.from( ex.ditherIndex( grey( [ 128, 128 ] ), 2, pal, 100, Uint8Array.from( [ 1, 0 ] ) ) ), [ 1, 0 ] ); // nothing to spread into
assert.deepStrictEqual( ex.timing.FRAME_RATES, [ 12, 24, 30, 50 ] );
assert.strictEqual( ex.timing.frameCount( 1.0, 30 ), 30 );
assert.deepStrictEqual( [ 0, 1, 2, 3, 4 ].map( ( i ) => ex.timing.frameDelayCs( i, 5, 50, 0.1 ) ), [ 2, 2, 2, 2, 2 ] );
assert.strictEqual( [ 0, 1, 2 ].map( ( i ) => ex.timing.frameDelayCs( i, 150, 50, 3 ) ).reduce( ( x, y ) => x + y ), 6 );
assert.strictEqual( [ 0, 1, 2 ].map( ( i ) => ex.timing.frameDelayCs( i, 3, 30, 0.1 ) ).reduce( ( x, y ) => x + y ), 10 );

// formatTime: slider text
assert.strictEqual( h.formatTime( 0 ), '0.00' );
assert.strictEqual( h.formatTime( 1.234 ), '1.23' );
assert.strictEqual( h.formatTime( -1 ), '0.00' );
assert.strictEqual( h.formatTime( 2 ), '2.00' );

console.log( 'ok' );
