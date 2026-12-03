/**
 * Animated GIF writer on the vendored gifenc encoder. Each frame gets its own palette. GIF has
 * 1-bit transparency, so with a transparent background pixels at alpha < 50% become one reserved
 * palette index; with a solid background there is no transparent index.
 */
const { GIFEncoder, quantize, applyPalette } = require( './gifenc.js' );

const ALPHA_CUTOFF = 128;

/**
 * @param {number} width
 * @param {number} height
 * @param {boolean} transparent Frames may have transparent pixels
 * @return {Object} add( rgba, delayCs ), size(), finish()
 */
function createGif( width, height, transparent ) {
	const encoder = GIFEncoder();
	return {
		/**
		 * @param {Uint8ClampedArray|Uint8Array} rgba width * height * 4 bytes, not premultiplied
		 * @param {number} delayCs Frame delay in 1/100 s
		 */
		add: ( rgba, delayCs ) => {
			let pixels = new Uint8Array( rgba );
			let opaque = pixels;
			if ( transparent ) {
				// The palette is built from visible pixels only; at most 255 colours, one slot is free.
				opaque = new Uint8Array( pixels.length );
				let n = 0;
				for ( let i = 0; i < pixels.length; i += 4 ) {
					if ( pixels[ i + 3 ] >= ALPHA_CUTOFF ) {
						opaque.set( pixels.subarray( i, i + 4 ), n );
						n += 4;
					}
				}
				opaque = opaque.slice( 0, n || 4 );
			}
			const palette = quantize( opaque, transparent ? 255 : 256 );
			const index = applyPalette( pixels, palette );
			let transparentIndex = -1;
			if ( transparent ) {
				transparentIndex = palette.length;
				palette.push( [ 0, 0, 0 ] );
				for ( let i = 0; i < index.length; i++ ) {
					if ( pixels[ i * 4 + 3 ] < ALPHA_CUTOFF ) {
						index[ i ] = transparentIndex;
					}
				}
			}
			pixels = null;
			// gifenc takes ms and rounds to 1/100 s; repeat 0 loops forever (NETSCAPE2.0)
			encoder.writeFrame( index, width, height, {
				palette,
				delay: delayCs * 10,
				repeat: 0,
				transparent: transparent,
				transparentIndex: transparentIndex < 0 ? 0 : transparentIndex
			} );
		},
		size: () => encoder.bytesView().length,
		finish: () => {
			encoder.finish();
			return encoder.bytes();
		}
	};
}

module.exports = { createGif };
