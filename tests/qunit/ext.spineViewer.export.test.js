/* eslint-disable no-bitwise */
const apng = require( '../../resources/ext.spineViewer.export/apng.js' );
const webp = require( '../../resources/ext.spineViewer.export/webp.js' );
const density = require( '../../resources/ext.spineViewer.export/density.js' );
const gif = require( '../../resources/ext.spineViewer.export/gif.js' );
const timing = require( '../../resources/ext.spineViewer.export/timing.js' );

// One-pixel frames as encoded by a browser (test fixtures of SKeyDB, MIT, see apng.js).
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWM4wSXSBAAD7QFpfI04DAAAAABJRU5ErkJggg==';
const WEBP = 'UklGRlYAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAglZQOCAuAAAAkAEAnQEqAQABAAFAJiWgAnS6AAOYAP71uH/8Buvi2mX/4E7/4E7/4E7/wAAAAA==';

function bytesOf( base64 ) {
	return Uint8Array.from( atob( base64 ), ( c ) => c.charCodeAt( 0 ) );
}

function readBlob( blob ) {
	return new Response( blob ).arrayBuffer().then( ( buffer ) => new Uint8Array( buffer ) );
}

function tag( bytes, offset ) {
	return String.fromCharCode( bytes[ offset ], bytes[ offset + 1 ], bytes[ offset + 2 ], bytes[ offset + 3 ] );
}

function crc32( bytes ) {
	let crc = 0xffffffff;
	bytes.forEach( ( byte ) => {
		crc ^= byte;
		for ( let k = 0; k < 8; k++ ) {
			crc = ( crc >>> 1 ) ^ ( crc & 1 ? 0xedb88320 : 0 );
		}
	} );
	return ( crc ^ 0xffffffff ) >>> 0;
}

// PNG chunks as { type, body, crcOk, at }.
function pngChunks( bytes ) {
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.length );
	const chunks = [];
	for ( let at = 8; at < bytes.length; ) {
		const size = view.getUint32( at );
		chunks.push( {
			type: tag( bytes, at + 4 ),
			body: bytes.subarray( at + 8, at + 8 + size ),
			crcOk: crc32( bytes.subarray( at + 4, at + 8 + size ) ) === view.getUint32( at + 8 + size )
		} );
		at += size + 12;
	}
	return chunks;
}

// The estimate is binned (16 per octave), so allow 5 %.
function near( assert, actual, expected, message ) {
	assert.true( Math.abs( actual - expected ) <= expected * 0.05, message + ' (got ' + actual + ')' );
}

QUnit.module( 'ext.spineViewer.export' );

QUnit.test( 'apng.build: two frames, chunk order, sequence numbers and CRCs', async ( assert ) => {
	const bytes = await readBlob( apng.build( [
		{ bytes: bytesOf( PNG ), delay: 83 },
		{ bytes: bytesOf( PNG ), delay: 84 }
	], 1, 1 ) );
	const chunks = pngChunks( bytes );
	const view = ( c ) => new DataView( c.body.buffer, c.body.byteOffset, c.body.length );

	assert.deepEqual( Array.from( bytes.subarray( 0, 8 ) ), [ 137, 80, 78, 71, 13, 10, 26, 10 ] );
	assert.deepEqual( chunks.map( ( c ) => c.type ),
		[ 'IHDR', 'acTL', 'fcTL', 'IDAT', 'fcTL', 'fdAT', 'IEND' ],
		'IHDR, acTL, then fcTL + IDAT and fcTL + fdAT' );
	assert.true( chunks.every( ( c ) => c.crcOk ), 'every CRC is right' );

	const actl = chunks.find( ( c ) => c.type === 'acTL' );
	assert.strictEqual( view( actl ).getUint32( 0 ), 2, 'frame count' );
	assert.strictEqual( view( actl ).getUint32( 4 ), 0, 'loops forever' );

	const fctl = chunks.filter( ( c ) => c.type === 'fcTL' );
	const fdat = chunks.find( ( c ) => c.type === 'fdAT' );
	assert.deepEqual( fctl.map( ( c ) => view( c ).getUint32( 0 ) ), [ 0, 1 ], 'fcTL sequence' );
	assert.strictEqual( view( fdat ).getUint32( 0 ), 2, 'fdAT continues the sequence' );
	assert.deepEqual( fctl.map( ( c ) => view( c ).getUint16( 20 ) ), [ 83, 84 ], 'delay numerators' );
	assert.deepEqual( fctl.map( ( c ) => view( c ).getUint16( 22 ) ), [ 1000, 1000 ], 'in ms' );
	assert.strictEqual( view( fctl[ 0 ] ).getUint32( 4 ), 1, 'width' );
	assert.strictEqual( view( fctl[ 0 ] ).getUint32( 8 ), 1, 'height' );
} );

QUnit.test( 'apng.build: refuses what is not a PNG', ( assert ) => {
	assert.throws( () => apng.build( [ { bytes: new Uint8Array( 20 ), delay: 1 } ], 1, 1 ), /Invalid PNG/ );
} );

QUnit.test( 'webp.build: VP8X animation and alpha flags, ANMF replaces all pixels', async ( assert ) => {
	const bytes = await readBlob( webp.build( [
		{ bytes: bytesOf( WEBP ), delay: 42 },
		{ bytes: bytesOf( WEBP ), delay: 28 }
	], 1, 1 ) );
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.length );
	const anmf = [];
	for ( let i = 12; i + 8 <= bytes.length; i++ ) {
		if ( tag( bytes, i ) === 'ANMF' ) {
			anmf.push( i + 8 );
		}
	}

	assert.strictEqual( tag( bytes, 0 ), 'RIFF' );
	assert.strictEqual( tag( bytes, 8 ), 'WEBP' );
	assert.strictEqual( view.getUint32( 4, true ), bytes.length - 8, 'RIFF size' );
	assert.strictEqual( tag( bytes, 12 ), 'VP8X' );
	assert.strictEqual( bytes[ 20 ], 0x12, 'animation and alpha flags' );
	assert.strictEqual( tag( bytes, 30 ), 'ANIM' );
	assert.strictEqual( anmf.length, 2, 'one ANMF per frame' );
	assert.deepEqual( anmf.map( ( at ) => bytes[ at + 12 ] | bytes[ at + 13 ] << 8 | bytes[ at + 14 ] << 16 ), [ 42, 28 ], 'durations' );
	assert.deepEqual( anmf.map( ( at ) => bytes[ at + 15 ] ), [ 2, 2 ], 'no blend' );
} );

QUnit.test( 'webp.build: refuses what is not a WebP', ( assert ) => {
	assert.throws( () => webp.build( [ { bytes: new Uint8Array( 20 ), delay: 1 } ], 1, 1 ), /Invalid WebP/ );
} );

QUnit.test( 'timing: frame delays end exactly at the clip end', ( assert ) => {
	[ [ 0.22, 12 ], [ 0.07, 24 ], [ 1.0333, 30 ], [ 2.5, 12 ], [ 0.01, 30 ] ].forEach( ( [ duration, fps ] ) => {
		const count = timing.frameCount( duration, fps );
		let total = 0;
		for ( let i = 0; i < count; i++ ) {
			total += timing.frameDelay( i, count, fps, duration );
		}
		assert.strictEqual( total, Math.max( count, Math.round( duration * 1000 ) ),
			duration + ' s at ' + fps + ' fps' );
	} );
	assert.deepEqual(
		[ 0, 1, 2 ].map( ( i ) => timing.frameDelay( i, 3, 12, 0.22 ) ), [ 83, 84, 53 ],
		'the same delays as SKeyDB for 0.22 s at 12 fps' );
	assert.strictEqual( timing.frameCount( 0, 12 ), 1, 'at least one frame' );
} );

QUnit.test( 'timing: speed, batches and limits', ( assert ) => {
	assert.strictEqual( timing.outputDuration( 2, 2 ), 1, 'twice as fast, half as long' );
	assert.strictEqual( timing.outputDuration( 2, 0.5 ), 4 );
	assert.strictEqual( timing.batchSize( 512, 512 ), 2 );
	assert.strictEqual( timing.batchSize( 2048, 2048 ), 1 );
	assert.strictEqual( timing.MAX_SECONDS, 30 );
	assert.strictEqual( timing.MAX_BYTES, 96 * 1024 * 1024 );
	assert.deepEqual( timing.FRAME_RATES, [ 12, 24, 30 ] );
} );

// A slot with a mesh of one triangle, 8x8 atlas pixels stretched to `scale` world units each.
function triangleSkeleton( scale, overrides ) {
	const attachment = Object.assign( {
		color: { a: 1 },
		triangles: [ 0, 1, 2 ],
		worldVerticesLength: 6,
		uvs: [ 0, 0, 1, 0, 0, 1 ],
		region: { page: { width: 8, height: 8 } },
		computeWorldVertices: ( slot, start, count, out ) => {
			[ 0, 0, 8 * scale, 0, 0, 8 * scale ].forEach( ( v, i ) => {
				out[ i ] = v;
			} );
		}
	}, overrides );
	return {
		drawOrder: [ { attachment, bone: {}, color: { a: 1 }, data: { blendMode: 0 } } ]
	};
}

QUnit.test( 'density: texel density of a mesh triangle', ( assert ) => {
	[ 1, 0.5, 2 ].forEach( ( scale ) => {
		const estimator = density.createDensityEstimator();
		estimator.sample( triangleSkeleton( scale ) );
		near( assert, estimator.read(), 1 / scale, 'stretch ' + scale + ' gives ' + 1 / scale + ' px per unit' );
	} );
	assert.strictEqual( density.createDensityEstimator().read(), 1, 'nothing sampled' );
} );

QUnit.test( 'density: skips hidden, additive and invisible slots', ( assert ) => {
	const estimator = density.createDensityEstimator();
	const skeleton = triangleSkeleton( 1 );
	skeleton.drawOrder[ 0 ].data.blendMode = 1;
	estimator.sample( skeleton );
	skeleton.drawOrder[ 0 ].data.blendMode = 0;
	skeleton.drawOrder[ 0 ].color.a = 0;
	estimator.sample( skeleton );
	skeleton.drawOrder[ 0 ].color.a = 1;
	skeleton.drawOrder[ 0 ].bone.active = false;
	estimator.sample( skeleton );
	assert.strictEqual( estimator.read(), 1, 'nothing counted' );
} );

QUnit.test( 'density: region attachments take the slot, or the bone in 3.8', ( assert ) => {
	const region = ( seen ) => ( {
		offset: [ 0, 0, 0, 0, 0, 0, 0, 0 ],
		uvs: [ 0, 1, 0, 0, 1, 0, 1, 1 ],
		computeWorldVertices: ( target, out ) => {
			seen.push( target );
			[ 0, 0, 0, 8, 8, 8, 8, 0 ].forEach( ( v, i ) => {
				out[ i ] = v;
			} );
		}
	} );
	[ false, true ].forEach( ( takesBone ) => {
		const seen = [];
		const skeleton = triangleSkeleton( 1, region( seen ) );
		delete skeleton.drawOrder[ 0 ].attachment.triangles;
		const estimator = density.createDensityEstimator( { regionTakesBone: takesBone } );
		estimator.sample( skeleton );
		assert.strictEqual( seen[ 0 ], takesBone ? skeleton.drawOrder[ 0 ].bone : skeleton.drawOrder[ 0 ] );
		near( assert, estimator.read(), 1, 'one atlas pixel per unit' );
	} );
} );

QUnit.test( 'density.nativeSize: bounds times density, long edge capped', ( assert ) => {
	assert.deepEqual( density.nativeSize( 100, 50, 2, 2048 ), { width: 200, height: 100 } );
	assert.deepEqual( density.nativeSize( 4000, 2000, 1, 2048 ), { width: 2048, height: 1024 } );
	assert.deepEqual( density.nativeSize( 0, 0, 1, 2048 ), { width: 1, height: 1 } );
} );

// Walk the blocks of a GIF: frames with delay, local palette size and transparent index.
function parseGif( bytes ) {
	const info = { header: String.fromCharCode( ...bytes.subarray( 0, 6 ) ), frames: [], loops: null };
	const skip = ( at ) => {
		while ( bytes[ at ] ) {
			at += bytes[ at ] + 1;
		}
		return at + 1;
	};
	let at = 13 + ( bytes[ 10 ] & 0x80 ? 3 << ( ( bytes[ 10 ] & 7 ) + 1 ) : 0 );
	let gce = null;
	while ( bytes[ at ] !== 0x3b ) {
		if ( bytes[ at ] === 0x21 && bytes[ at + 1 ] === 0xf9 ) {
			gce = {
				delay: bytes[ at + 4 ] | ( bytes[ at + 5 ] << 8 ),
				transparent: !!( bytes[ at + 3 ] & 1 ),
				index: bytes[ at + 6 ]
			};
			at += 8;
		} else if ( bytes[ at ] === 0x21 ) {
			if ( bytes[ at + 1 ] === 0xff ) {
				info.app = String.fromCharCode( ...bytes.subarray( at + 3, at + 14 ) );
				info.loops = bytes[ at + 16 ] | ( bytes[ at + 17 ] << 8 );
			}
			at = skip( at + 2 );
		} else {
			info.frames.push( Object.assign( { }, gce ) );
			const flags = bytes[ at + 9 ];
			at += 10 + ( flags & 0x80 ? 3 << ( ( flags & 7 ) + 1 ) : 0 ) + 1;
			at = skip( at );
		}
	}
	info.end = at;
	info.length = bytes.length;
	return info;
}

function solid( n, rgba ) {
	const px = new Uint8Array( n * 4 );
	for ( let i = 0; i < n; i++ ) {
		px.set( rgba, i * 4 );
	}
	return px;
}

QUnit.test( 'gif: header, loop forever, frame count, delays and trailer', ( assert ) => {
	const g = gif.createGif( 4, 4, false );
	g.add( solid( 16, [ 255, 0, 0, 255 ] ), 3 );
	g.add( solid( 16, [ 0, 255, 0, 255 ] ), 4 );
	g.add( solid( 16, [ 0, 0, 255, 255 ] ), 3 );
	const bytes = g.finish();
	const info = parseGif( bytes );
	assert.strictEqual( info.header, 'GIF89a' );
	assert.strictEqual( info.app, 'NETSCAPE2.0' );
	assert.strictEqual( info.loops, 0, 'loops forever' );
	assert.strictEqual( bytes[ 6 ] | ( bytes[ 7 ] << 8 ), 4, 'width' );
	assert.deepEqual( info.frames.map( ( f ) => f.delay ), [ 3, 4, 3 ] );
	assert.true( info.frames.every( ( f ) => !f.transparent ), 'no transparency on a solid background' );
	assert.strictEqual( bytes[ bytes.length - 1 ], 0x3b, 'trailer' );
	assert.strictEqual( info.end, info.length - 1, 'blocks end at the trailer' );
} );

QUnit.test( 'gif: transparent index is reserved and used for alpha below 50%', ( assert ) => {
	const px = solid( 16, [ 200, 10, 10, 255 ] );
	px.set( [ 0, 0, 0, 0 ], 0 );
	px.set( [ 200, 10, 10, 127 ], 4 );
	px.set( [ 200, 10, 10, 128 ], 8 );
	const g = gif.createGif( 4, 4, true );
	g.add( px, 5 );
	g.add( solid( 16, [ 0, 0, 0, 0 ] ), 5 );
	const info = parseGif( g.finish() );
	assert.strictEqual( info.frames.length, 2 );
	assert.true( info.frames.every( ( f ) => f.transparent ), 'transparency flag set' );
	assert.strictEqual( info.frames[ 0 ].index, 1, 'one visible colour, so the transparent slot is 1' );
} );

QUnit.test( 'timing.frameDelayCs: centiseconds add up to the loop length', ( assert ) => {
	assert.deepEqual(
		[ 0, 1, 2 ].map( ( i ) => timing.frameDelayCs( i, 3, 30, 0.1 ) ), [ 3, 4, 3 ], '30 fps'
	);
	[ 12, 24, 30 ].forEach( ( fps ) => {
		[ 0.5, 1.37, 2.04, 7.7 ].forEach( ( duration ) => {
			const count = timing.frameCount( duration, fps );
			let total = 0;
			for ( let i = 0; i < count; i++ ) {
				total += timing.frameDelayCs( i, count, fps, duration );
			}
			assert.strictEqual( total, Math.round( duration * 100 ), fps + ' fps, ' + duration + ' s' );
		} );
	} );
} );
