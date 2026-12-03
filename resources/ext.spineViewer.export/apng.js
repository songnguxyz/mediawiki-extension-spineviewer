/**
 * Adapted from SKeyDB (https://github.com/dansa/SKeyDB, commit b632b05),
 * src/features/database/sprite/runtime/animated-image-export.ts, ported from TypeScript to ES2017.
 *
 * MIT License
 *
 * Copyright (c) 2026 dansa and SKeyDB contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/* eslint-disable no-bitwise */
const pngSignature = Uint8Array.of( 137, 80, 78, 71, 13, 10, 26, 10 );
const colorChunks = [ 'cHRM', 'gAMA', 'iCCP', 'sRGB', 'cICP' ];
const crcTable = Uint32Array.from( { length: 256 }, ( _, index ) => {
	let crc = index;
	for ( let bit = 0; bit < 8; bit++ ) {
		crc = ( crc & 1 ? 0xedb88320 : 0 ) ^ ( crc >>> 1 );
	}
	return crc >>> 0;
} );

function readTag( bytes, offset ) {
	return String.fromCharCode( ...bytes.subarray( offset, offset + 4 ) );
}

function writeTag( bytes, offset, tag ) {
	for ( let i = 0; i < 4; i++ ) {
		bytes[ offset + i ] = tag.charCodeAt( i );
	}
}

// A chunk as [ length+tag, ...body, crc ] so large bodies are not copied.
function pngChunk( tag, ...body ) {
	const header = new Uint8Array( 8 );
	const checksum = new Uint8Array( 4 );
	new DataView( header.buffer ).setUint32( 0, body.reduce( ( size, part ) => size + part.length, 0 ) );
	writeTag( header, 4, tag );
	let crc = 0xffffffff;
	[ header.subarray( 4 ) ].concat( body ).forEach( ( part ) => {
		for ( let i = 0; i < part.length; i++ ) {
			crc = crcTable[ ( crc ^ part[ i ] ) & 0xff ] ^ ( crc >>> 8 );
		}
	} );
	new DataView( checksum.buffer ).setUint32( 0, ( crc ^ 0xffffffff ) >>> 0 );
	return [ header, ...body, checksum ];
}

function readPng( bytes ) {
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.length );
	if ( !pngSignature.every( ( byte, i ) => bytes[ i ] === byte ) ) {
		throw new Error( 'Invalid PNG frame' );
	}
	let header;
	const colors = [];
	const image = [];
	for ( let offset = 8; offset + 12 <= bytes.length; ) {
		const size = view.getUint32( offset );
		const end = offset + size + 12;
		if ( end > bytes.length ) {
			throw new Error( 'Incomplete PNG chunk' );
		}
		const tag = readTag( bytes, offset + 4 );
		const body = bytes.subarray( offset + 8, end - 4 );
		if ( tag === 'IHDR' ) {
			header = body;
		}
		if ( colorChunks.includes( tag ) ) {
			colors.push( bytes.subarray( offset, end ) );
		}
		if ( tag === 'IDAT' ) {
			image.push( body );
		}
		if ( tag === 'IEND' ) {
			break;
		}
		offset = end;
	}
	if ( !header || header.length !== 13 || ( header[ 9 ] !== 2 && header[ 9 ] !== 6 ) || !image.length ) {
		throw new Error( 'Unsupported PNG frame layout' );
	}
	return { header, colors, image };
}

/**
 * Build an APNG from PNG frames: the first frame's IDAT stays, later frames' IDAT become fdAT.
 *
 * @param {Array<{bytes: Uint8Array, delay: number}>} frames PNG bytes and delay in ms
 * @param {number} width
 * @param {number} height
 * @return {Blob}
 */
function build( frames, width, height ) {
	const control = new Uint8Array( 8 );
	new DataView( control.buffer ).setUint32( 0, frames.length );
	const first = readPng( frames[ 0 ].bytes );
	const parts = [
		pngSignature,
		...pngChunk( 'IHDR', first.header ),
		...first.colors,
		...pngChunk( 'acTL', control )
	];
	let sequence = 0;

	frames.forEach( ( frame, i ) => {
		const { header, image } = i === 0 ? first : readPng( frame.bytes );
		if ( !first.header.every( ( byte, index ) => byte === header[ index ] ) ) {
			throw new Error( 'PNG frame layouts do not match' );
		}
		const frameControl = new Uint8Array( 26 );
		const view = new DataView( frameControl.buffer );
		view.setUint32( 0, sequence++ );
		view.setUint32( 4, width );
		view.setUint32( 8, height );
		view.setUint16( 20, frame.delay );
		view.setUint16( 22, 1000 );
		parts.push( ...pngChunk( 'fcTL', frameControl ) );
		image.forEach( ( data ) => {
			if ( i === 0 ) {
				parts.push( ...pngChunk( 'IDAT', data ) );
			} else {
				const sequenceNumber = new Uint8Array( 4 );
				new DataView( sequenceNumber.buffer ).setUint32( 0, sequence++ );
				parts.push( ...pngChunk( 'fdAT', sequenceNumber, data ) );
			}
		} );
	} );
	parts.push( ...pngChunk( 'IEND' ) );
	return new Blob( parts, { type: 'image/apng' } );
}

module.exports = { build };
