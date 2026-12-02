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
function readTag( bytes, offset ) {
	return String.fromCharCode( ...bytes.subarray( offset, offset + 4 ) );
}

function writeTag( bytes, offset, tag ) {
	for ( let i = 0; i < 4; i++ ) {
		bytes[ offset + i ] = tag.charCodeAt( i );
	}
}

function riffChunk( tag, size ) {
	const bytes = new Uint8Array( 8 );
	writeTag( bytes, 0, tag );
	new DataView( bytes.buffer ).setUint32( 4, size, true );
	return bytes;
}

function writeUint24( bytes, offset, value ) {
	bytes[ offset ] = value & 0xff;
	bytes[ offset + 1 ] = ( value >>> 8 ) & 0xff;
	bytes[ offset + 2 ] = value >>> 16;
}

function readWebp( bytes ) {
	if ( readTag( bytes, 0 ) !== 'RIFF' || readTag( bytes, 8 ) !== 'WEBP' ) {
		throw new Error( 'Invalid WebP frame' );
	}
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.length );
	const parts = [];
	let alpha = false;
	let hasImage = false;
	for ( let offset = 12; offset + 8 <= bytes.length; ) {
		const tag = readTag( bytes, offset );
		const size = view.getUint32( offset + 4, true );
		const end = offset + 8 + size + ( size % 2 );
		if ( end > bytes.length ) {
			throw new Error( 'Incomplete WebP chunk' );
		}
		if ( tag === 'VP8 ' || tag === 'VP8L' ) {
			hasImage = true;
		}
		if ( tag === 'ALPH' || ( tag === 'VP8L' && bytes[ offset + 12 ] & 0x10 ) ) {
			alpha = true;
		}
		if ( tag === 'ALPH' || tag === 'VP8 ' || tag === 'VP8L' ) {
			parts.push( bytes.subarray( offset, end ) );
		}
		offset = end;
	}
	if ( !hasImage ) {
		throw new Error( 'WebP frame has no image data' );
	}
	return { parts, alpha };
}

/**
 * Build an animated WebP from WebP frames: VP8X with the animation flag (and alpha when any
 * frame has it), one ANMF per frame that replaces all pixels.
 *
 * @param {Array<{bytes: Uint8Array, delay: number}>} frames WebP bytes and delay in ms
 * @param {number} width
 * @param {number} height
 * @return {Blob}
 */
function build( frames, width, height ) {
	const header = new Uint8Array( 10 );
	header[ 0 ] = 0x02; // Animation flag.
	writeUint24( header, 4, width - 1 );
	writeUint24( header, 7, height - 1 );
	const parts = [ riffChunk( 'VP8X', 10 ), header, riffChunk( 'ANIM', 6 ), new Uint8Array( 6 ) ];
	frames.forEach( ( frame ) => {
		const image = readWebp( frame.bytes );
		if ( image.alpha ) {
			header[ 0 ] |= 0x10;
		}
		const frameHeader = new Uint8Array( 16 );
		writeUint24( frameHeader, 6, width - 1 );
		writeUint24( frameHeader, 9, height - 1 );
		writeUint24( frameHeader, 12, frame.delay );
		frameHeader[ 15 ] = 0x02; // Replace all pixels, including alpha.
		const frameSize = image.parts.reduce( ( total, part ) => total + part.length, frameHeader.length );
		parts.push( riffChunk( 'ANMF', frameSize ), frameHeader, ...image.parts );
	} );
	const type = Uint8Array.of( 87, 69, 66, 80 );
	const size = parts.reduce( ( total, part ) => total + part.length, type.length );
	return new Blob( [ riffChunk( 'RIFF', size ), type, ...parts ], { type: 'image/webp' } );
}

module.exports = { build };
