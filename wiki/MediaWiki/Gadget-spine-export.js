/* Spine gadget export page (wiki content licence): Save PNG and Save loop (APNG, WebP, GIF, WebM).
 * Loaded on demand by Gadget-spine-core.js from cookierun.wiki, only when a reader opens the export dialog.
 * Ported from spec 002's resources/ext.spineViewer.export/*; the SKeyDB-derived muxers and gifenc keep their
 * attribution headers below. Frames are drawn into an off-screen framebuffer on the player's own WebGL
 * context, read back and encoded in the reader's browser; nothing is uploaded.
 *
 * Map: timing (frame rates, delays), settings and scaledSize (006 defaults, validation, pixel size), gifenc
 * (vendored encoder), unionBox / padBox / alphaMask / ditherIndex (crop and GIF dithering, pure), gif.createGif
 * (palette per frame), apng and webp muxers, createScene (measure, draw), createOutput (multisampled target,
 * read-back), run (crop pass, encode), open (dialog). */
( () => {
	const timing = ( () => {
		/**
		 * Export timing and limits (research E12). Pure, so QUnit can test it.
		 */
		const MAX_SECONDS = 30;
		const MAX_BYTES = 96 * 1024 * 1024;
		const MAX_PENDING_BYTES = 16 * 1024 * 1024;
		const FRAME_RATES = [ 12, 24, 30, 50 ];

		// Length of the exported loop: the clip at the player's current speed.
		function outputDuration( clipDuration, speed ) {
			return clipDuration / speed;
		}

		// The nearest frame count avoids a last frame shorter than a tick, which decoders clamp.
		function frameCount( duration, fps ) {
			return Math.max( 1, Math.round( duration * fps ) );
		}

		/**
		 * Delay of frame i in ms. Delays are differences of rounded times and the last frame ends
		 * exactly at the clip end, so they add up to round( duration * 1000 ) and loops do not drift.
		 *
		 * @param {number} i
		 * @param {number} count
		 * @param {number} fps
		 * @param {number} duration Output duration in seconds
		 * @return {number}
		 */
		function frameDelay( i, count, fps, duration ) {
			const start = i / fps;
			const end = i === count - 1 ? duration : ( i + 1 ) / fps;
			return Math.max( 1, Math.round( end * 1000 ) - Math.round( start * 1000 ) );
		}

		/**
		 * Delay of frame i in GIF's 1/100 s. Same scheme as frameDelay with centiseconds, so 30 fps
		 * gives 3/4/3 and the loop adds up to round( duration * 100 ). Never below 1.
		 *
		 * @param {number} i
		 * @param {number} count
		 * @param {number} fps
		 * @param {number} duration Output duration in seconds
		 * @return {number}
		 */
		function frameDelayCs( i, count, fps, duration ) {
			const start = i / fps;
			const end = i === count - 1 ? duration : ( i + 1 ) / fps;
			return Math.max( 1, Math.round( end * 100 ) - Math.round( start * 100 ) );
		}

		// How many toBlob calls may be in flight: two when two frames fit in 16 MB of pixels.
		function batchSize( width, height ) {
			return width * height * 4 * 2 <= MAX_PENDING_BYTES ? 2 : 1;
		}

		return {
			MAX_SECONDS, MAX_BYTES, MAX_PENDING_BYTES, FRAME_RATES,
			outputDuration, frameCount, frameDelay, frameDelayCs, batchSize
		};
	} )();

	const settings = ( () => {
		/**
		 * Export settings (data-model.md): defaults, validation and the pixel size of a scale. Pure.
		 */
		const FORMATS = [ 'gif', 'apng', 'webp', 'webm', 'png' ];
		const SAMPLE_CHOICES = [ 8, 4, 2, 0 ]; // 0 = off

		function defaults() {
			return {
				format: 'gif', fps: 50, scale: 100, crop: true, samples: 8,
				colourDither: 50, alphaThreshold: 10, alphaDither: 40, background: 'transparent'
			};
		}

		// Integer in [min, max] rounded to step; anything that is not a number gives the default.
		function number( value, min, max, step, fallback ) {
			const n = typeof value === 'string' && value.trim() !== '' ? Number( value ) : value;
			if ( typeof n !== 'number' || !isFinite( n ) ) {
				return fallback;
			}
			return Math.min( max, Math.max( min, Math.round( n / step ) * step ) );
		}

		/**
		 * @param {Object} [s] Possibly partial or hand-edited settings
		 * @return {Object} A complete, valid settings object
		 */
		function clamp( s ) {
			const d = defaults();
			s = s && typeof s === 'object' ? s : {};
			return {
				format: FORMATS.includes( s.format ) ? s.format : d.format,
				fps: timing.FRAME_RATES.includes( s.fps ) ? s.fps : d.fps,
				scale: number( s.scale, 10, 200, 5, d.scale ),
				crop: typeof s.crop === 'boolean' ? s.crop : d.crop,
				samples: SAMPLE_CHOICES.includes( s.samples ) ? s.samples : d.samples,
				colourDither: number( s.colourDither, 0, 100, 1, d.colourDither ),
				alphaThreshold: number( s.alphaThreshold, 0, 255, 1, d.alphaThreshold ),
				alphaDither: number( s.alphaDither, 0, 100, 1, d.alphaDither ),
				background: typeof s.background === 'string' && s.background ? s.background : d.background
			};
		}

		return { defaults, clamp, SAMPLE_CHOICES };
	} )();

	/**
	 * Pixel size of a box in world units at a scale in percent (100 = one world unit per pixel). The
	 * long edge is capped at maxEdge, which lowers the scale.
	 *
	 * @param {{width: number, height: number}} box
	 * @param {number} scalePct
	 * @param {number} maxEdge
	 * @return {{width: number, height: number, scale: number}} scale is pixels per world unit
	 */
	function scaledSize( box, scalePct, maxEdge ) {
		const scale = Math.min( scalePct / 100, maxEdge / Math.max( box.width, box.height, 1e-9 ) );
		return {
			width: Math.min( maxEdge, Math.max( 1, Math.ceil( box.width * scale - 1e-9 ) ) ),
			height: Math.min( maxEdge, Math.max( 1, Math.ceil( box.height * scale - 1e-9 ) ) ),
			scale
		};
	}

	const gifenc = ( () => {
		/**
		 * Trimmed from gifenc 1.0.3 (https://github.com/mattdesl/gifenc), ported to CommonJS/ES2017:
		 * stream.js, lzwEncode.js, pnnquant2.js (RGB565 only), nearestColorIndexRGB from palettize.js and the GIFEncoder of index.js. The LZW code derives from GIFCOMPR.C and Kevin Weiner's
		 * Java encoder (authors listed in lzwEncode.js upstream); the quantizer is modified from
		 * mcychan/PnnQuant.js (Copyright (C) 2004-2019 Mark Tyler and Dmitry Groshev, (c) 2018-2021
		 * Miller Cy Chan). LZW authors: Kevin Weiner, Thibault Imbert, Johan Nordberg, Matt DesLauriers,
		 * Mathieu Henri, after GIFCOMPR.C by David Rowley and compress.c by Spencer W. Thomas, Jim McKie,
		 * Steve Davies, Ken Turkowski, James A. Woods and Joe Orost.
		 *
		 * The MIT License (MIT)
		 * Copyright (c) 2017 Matt DesLauriers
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
		 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
		 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
		 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
		 * IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
		 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
		 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
		 * OR OTHER DEALINGS IN THE SOFTWARE.
		 */

		/* eslint-disable */
		function createStream( initialCapacity = 256 ) {
			let cursor = 0;
			let contents = new Uint8Array( initialCapacity );

			return {
				get buffer() {
					return contents.buffer;
				},
				reset() {
					cursor = 0;
				},
				bytesView() {
					return contents.subarray( 0, cursor );
				},
				bytes() {
					return contents.slice( 0, cursor );
				},
				writeByte( byte ) {
					expand( cursor + 1 );
					contents[ cursor ] = byte;
					cursor++;
				},
				writeBytes( data, offset = 0, byteLength = data.length ) {
					expand( cursor + byteLength );
					for ( let i = 0; i < byteLength; i++ ) {
						contents[ cursor++ ] = data[ i + offset ];
					}
				},
				writeBytesView( data, offset = 0, byteLength = data.byteLength ) {
					expand( cursor + byteLength );
					contents.set( data.subarray( offset, offset + byteLength ), cursor );
					cursor += byteLength;
				}
			};

			function expand( newCapacity ) {
				var prevCapacity = contents.length;
				if ( prevCapacity >= newCapacity ) {
					return;
				} // No need to expand, the storage was already large enough.
				// Don't expand strictly to the given requested limit if it's only a very small increase, but instead geometrically grow capacity.
				// For small filesizes (<1MB), perform size*2 geometric increase, but for large sizes, do a much more conservative size*1.125 increase to
				// avoid overshooting the allocation cap by a very large margin.
				var CAPACITY_DOUBLING_MAX = 1024 * 1024;
				newCapacity = Math.max(
					newCapacity,
					( prevCapacity * ( prevCapacity < CAPACITY_DOUBLING_MAX ? 2.0 : 1.125 ) ) >>>
		        0
				);
				if ( prevCapacity != 0 ) {
					newCapacity = Math.max( newCapacity, 256 );
				} // At minimum allocate 256b for each file when expanding.
				const oldContents = contents;
				contents = new Uint8Array( newCapacity ); // Allocate new storage.
				if ( cursor > 0 ) {
					contents.set( oldContents.subarray( 0, cursor ), 0 );
				}
			}
		}

		const EOF = -1;
		const BITS = 12;
		const DEFAULT_HSIZE = 5003; // 80% occupancy
		const MASKS = [
			0x0000,
			0x0001,
			0x0003,
			0x0007,
			0x000f,
			0x001f,
			0x003f,
			0x007f,
			0x00ff,
			0x01ff,
			0x03ff,
			0x07ff,
			0x0fff,
			0x1fff,
			0x3fff,
			0x7fff,
			0xffff
		];

		function lzwEncode(
			width,
			height,
			pixels,
			colorDepth,
			outStream = createStream( 512 ),
			accum = new Uint8Array( 256 ),
			htab = new Int32Array( DEFAULT_HSIZE ),
			codetab = new Int32Array( DEFAULT_HSIZE )
		) {
			const hsize = htab.length;
			const initCodeSize = Math.max( 2, colorDepth );

			accum.fill( 0 );
			codetab.fill( 0 );
			htab.fill( -1 );

			let cur_accum = 0;
			let cur_bits = 0;

			// Algorithm: use open addressing double hashing (no chaining) on the
			// prefix code / next character combination. We do a variant of Knuth's
			// algorithm D (vol. 3, sec. 6.4) along with G. Knott's relatively-prime
			// secondary probe. Here, the modular division first probe is gives way
			// to a faster exclusive-or manipulation. Also do block compression with
			// an adaptive reset, whereby the code table is cleared when the compression
			// ratio decreases, but after the table fills. The variable-length output
			// codes are re-sized at this point, and a special CLEAR code is generated
			// for the decompressor. Late addition: construct the table according to
			// file size for noticeable speed improvement on small files. Please direct
			// questions about this implementation to ames!jaw.

			// compress and write the pixel data
			const init_bits = initCodeSize + 1;

			// Set up the globals: g_init_bits - initial number of bits
			const g_init_bits = init_bits;

			// Set up the necessary values

			// block compression parameters -- after all codes are used up,
			// and compression rate changes, start over.
			let clear_flg = false;
			let n_bits = g_init_bits;
			let maxcode = ( 1 << n_bits ) - 1;

			const ClearCode = 1 << ( init_bits - 1 );
			const EOFCode = ClearCode + 1;
			let free_ent = ClearCode + 2;
			let a_count = 0; // clear packet

			let ent = pixels[ 0 ];

			let hshift = 0;
			for ( let fcode = hsize; fcode < 65536; fcode *= 2 ) {
				++hshift;
			}
			hshift = 8 - hshift; // set hash code range bound

			outStream.writeByte( initCodeSize ); // write "initial code size" byte

			output( ClearCode );

			const length = pixels.length;
			for ( let idx = 1; idx < length; idx++ ) {
				next_block: {
					const c = pixels[ idx ];
					const fcode = ( c << BITS ) + ent;
					let i = ( c << hshift ) ^ ent; // xor hashing
					if ( htab[ i ] === fcode ) {
						ent = codetab[ i ];
						break next_block;
					}

					const disp = i === 0 ? 1 : hsize - i; // secondary hash (after G. Knott)
					while ( htab[ i ] >= 0 ) {
						// non-empty slot
						i -= disp;
						if ( i < 0 ) {
							i += hsize;
						}
						if ( htab[ i ] === fcode ) {
							ent = codetab[ i ];
							break next_block;
						}
					}
					output( ent );
					ent = c;
					if ( free_ent < 1 << BITS ) {
						codetab[ i ] = free_ent++; // code -> hashtable
						htab[ i ] = fcode;
					} else {
						// Clear out the hash table
						// table clear for block compress
						htab.fill( -1 );
						free_ent = ClearCode + 2;
						clear_flg = true;
						output( ClearCode );
					}
				}
			}

			// Put out the final code.
			output( ent );
			output( EOFCode );

			outStream.writeByte( 0 ); // write block terminator
			return outStream.bytesView();

			function output( code ) {
				cur_accum &= MASKS[ cur_bits ];

				if ( cur_bits > 0 ) {
					cur_accum |= code << cur_bits;
				} else {
					cur_accum = code;
				}

				cur_bits += n_bits;

				while ( cur_bits >= 8 ) {
					// Add a character to the end of the current packet, and if it is 254
					// characters, flush the packet to disk.
					accum[ a_count++ ] = cur_accum & 0xff;
					if ( a_count >= 254 ) {
						outStream.writeByte( a_count );
						outStream.writeBytesView( accum, 0, a_count );
						a_count = 0;
					}
					cur_accum >>= 8;
					cur_bits -= 8;
				}

				// If the next entry is going to be too big for the code size,
				// then increase it, if possible.
				if ( free_ent > maxcode || clear_flg ) {
					if ( clear_flg ) {
						n_bits = g_init_bits;
						maxcode = ( 1 << n_bits ) - 1;
						clear_flg = false;
					} else {
						++n_bits;
						maxcode = n_bits === BITS ? ( 1 << n_bits ) : ( 1 << n_bits ) - 1;
					}
				}

				if ( code == EOFCode ) {
					// At EOF, write the rest of the buffer.
					while ( cur_bits > 0 ) {
						// Add a character to the end of the current packet, and if it is 254
						// characters, flush the packet to disk.
						accum[ a_count++ ] = cur_accum & 0xff;
						if ( a_count >= 254 ) {
							outStream.writeByte( a_count );
							outStream.writeBytesView( accum, 0, a_count );
							a_count = 0;
						}
						cur_accum >>= 8;
						cur_bits -= 8;
					}
					// Flush the packet to disk, and reset the accumulator
					if ( a_count > 0 ) {
						outStream.writeByte( a_count );
						outStream.writeBytesView( accum, 0, a_count );
						a_count = 0;
					}
				}
			}
		}

		function clamp( value, min, max ) {
			return value < min ? min : value > max ? max : value;
		}

		function sqr( value ) {
			return value * value;
		}

		function find_nn( bins, idx, hasAlpha ) { // hasAlpha is always false here
			var nn = 0;
			var err = 1e100;

			const bin1 = bins[ idx ];
			const n1 = bin1.cnt;
			const wa = bin1.ac;
			const wr = bin1.rc;
			const wg = bin1.gc;
			const wb = bin1.bc;
			for ( var i = bin1.fw; i != 0; i = bins[ i ].fw ) {
				const bin = bins[ i ];
				const n2 = bin.cnt;
				const nerr2 = ( n1 * n2 ) / ( n1 + n2 );
				if ( nerr2 >= err ) {
					continue;
				}

				var nerr = 0;
				if ( hasAlpha ) {
					nerr += nerr2 * sqr( bin.ac - wa );
					if ( nerr >= err ) {
						continue;
					}
				}

				nerr += nerr2 * sqr( bin.rc - wr );
				if ( nerr >= err ) {
					continue;
				}

				nerr += nerr2 * sqr( bin.gc - wg );
				if ( nerr >= err ) {
					continue;
				}

				nerr += nerr2 * sqr( bin.bc - wb );
				if ( nerr >= err ) {
					continue;
				}
				err = nerr;
				nn = i;
			}
			bin1.err = err;
			bin1.nn = nn;
		}

		function create_bin() {
			return {
				ac: 0,
				rc: 0,
				gc: 0,
				bc: 0,
				cnt: 0,
				nn: 0,
				fw: 0,
				bk: 0,
				tm: 0,
				mtm: 0,
				err: 0
			};
		}

		function create_bin_list( data ) {
			const bins = new Array( 65536 );
			const size = data.length;
			for ( let i = 0; i < size; ++i ) {
				const color = data[ i ];
				const b = ( color >> 16 ) & 0xff;
				const g = ( color >> 8 ) & 0xff;
				const r = color & 0xff;
				// reduce to rgb565 16-bit uint
				const index = ( ( r << 8 ) & 0xf800 ) | ( ( g << 2 ) & 0x03e0 ) | ( b >> 3 );
				let bin = index in bins ? bins[ index ] : ( bins[ index ] = create_bin() );
				bin.rc += r;
				bin.gc += g;
				bin.bc += b;
				bin.cnt++;
			}
			return bins;
		}

		// rgba: Uint8Array of RGBA pixels with its own, 4-aligned buffer; alpha is ignored.
		function quantize( rgba, maxColors ) {
			const data = new Uint32Array( rgba.buffer, rgba.byteOffset, rgba.length / 4 );
			let useSqrt = true;
			const hasAlpha = false;
			const bins = create_bin_list( data );
			const bincount = bins.length;
			const bincountMinusOne = bincount - 1;
			const heap = new Uint32Array( bincount + 1 );

			/* Cluster nonempty bins at one end of array */
			var maxbins = 0;
			for ( var i = 0; i < bincount; ++i ) {
				const bin = bins[ i ];
				if ( bin != null ) {
					var d = 1.0 / bin.cnt;
					if ( hasAlpha ) {
						bin.ac *= d;
					}
					bin.rc *= d;
					bin.gc *= d;
					bin.bc *= d;
					bins[ maxbins++ ] = bin;
				}
			}

			if ( sqr( maxColors ) / maxbins < 0.022 ) {
				useSqrt = false;
			}

			var i = 0;
			for ( ; i < maxbins - 1; ++i ) {
				bins[ i ].fw = i + 1;
				bins[ i + 1 ].bk = i;
				if ( useSqrt ) {
					bins[ i ].cnt = Math.sqrt( bins[ i ].cnt );
				}
			}
			if ( useSqrt ) {
				bins[ i ].cnt = Math.sqrt( bins[ i ].cnt );
			}

			var h, l, l2;
			/* Initialize nearest neighbors and build heap of them */
			for ( i = 0; i < maxbins; ++i ) {
				find_nn( bins, i, false );
				/* Push slot on heap */
				var err = bins[ i ].err;
				for ( l = ++heap[ 0 ]; l > 1; l = l2 ) {
					l2 = l >> 1;
					if ( bins[ ( h = heap[ l2 ] ) ].err <= err ) {
						break;
					}
					heap[ l ] = h;
				}
				heap[ l ] = i;
			}

			/* Merge bins which increase error the least */
			var extbins = maxbins - maxColors;
			for ( i = 0; i < extbins; ) {
				var tb;
				/* Use heap to find which bins to merge */
				for ( ;; ) {
					var b1 = heap[ 1 ];
					tb = bins[ b1 ]; /* One with least error */
					/* Is stored error up to date? */
					if ( tb.tm >= tb.mtm && bins[ tb.nn ].mtm <= tb.tm ) {
						break;
					}
					if ( tb.mtm == bincountMinusOne )
					/* Deleted node */ {
						b1 = heap[ 1 ] = heap[ heap[ 0 ]-- ];
					}
					/* Too old error value */ else {
						find_nn( bins, b1, false );
						tb.tm = i;
					}
					/* Push slot down */
					var err = bins[ b1 ].err;
					for ( l = 1; ( l2 = l + l ) <= heap[ 0 ]; l = l2 ) {
						if ( l2 < heap[ 0 ] && bins[ heap[ l2 ] ].err > bins[ heap[ l2 + 1 ] ].err ) {
							l2++;
						}
						if ( err <= bins[ ( h = heap[ l2 ] ) ].err ) {
							break;
						}
						heap[ l ] = h;
					}
					heap[ l ] = b1;
				}

				/* Do a merge */
				var nb = bins[ tb.nn ];
				var n1 = tb.cnt;
				var n2 = nb.cnt;
				var d = 1.0 / ( n1 + n2 );
				if ( hasAlpha ) {
					tb.ac = d * ( n1 * tb.ac + n2 * nb.ac );
				}
				tb.rc = d * ( n1 * tb.rc + n2 * nb.rc );
				tb.gc = d * ( n1 * tb.gc + n2 * nb.gc );
				tb.bc = d * ( n1 * tb.bc + n2 * nb.bc );
				tb.cnt += nb.cnt;
				tb.mtm = ++i;

				/* Unchain deleted bin */
				bins[ nb.bk ].fw = nb.fw;
				bins[ nb.fw ].bk = nb.bk;
				nb.mtm = bincountMinusOne;
			}

			// let palette = new Uint32Array(maxColors);
			let palette = [];

			/* Fill palette */
			var k = 0;
			for ( i = 0; ; ++k ) {
				let r = clamp( Math.round( bins[ i ].rc ), 0, 0xff );
				let g = clamp( Math.round( bins[ i ].gc ), 0, 0xff );
				let b = clamp( Math.round( bins[ i ].bc ), 0, 0xff );

				const color = [ r, g, b ];
				const exists = existsInPalette( palette, color );
				if ( !exists ) {
					palette.push( color );
				}
				if ( ( i = bins[ i ].fw ) == 0 ) {
					break;
				}
			}

			return palette;
		}

		function existsInPalette( palette, color ) {
			for ( let i = 0; i < palette.length; i++ ) {
				const p = palette[ i ];
				let matchesRGB =
		      p[ 0 ] === color[ 0 ] && p[ 1 ] === color[ 1 ] && p[ 2 ] === color[ 2 ];
				let matchesAlpha =
		      p.length >= 4 && color.length >= 4 ? p[ 3 ] === color[ 3 ] : true;
				if ( matchesRGB && matchesAlpha ) {
					return true;
				}
			}
			return false;
		}

		// TODO: Further 'clean' palette by merging nearly-identical colors?

		function GIFEncoder( opt = {} ) {
			const { initialCapacity = 4096, auto = true } = opt;

			// Stream all encoded data into this buffer
			const stream = createStream( initialCapacity );

			// Shared array data across all frames
			const HSIZE = 5003; // 80% occupancy
			const accum = new Uint8Array( 256 );
			const htab = new Int32Array( HSIZE );
			const codetab = new Int32Array( HSIZE );

			let hasInit = false;

			return {
				reset() {
					stream.reset();
					hasInit = false;
				},
				finish() {
					stream.writeByte( 0x3b );
				},
				bytes() {
					return stream.bytes();
				},
				bytesView() {
					return stream.bytesView();
				},
				get buffer() {
					return stream.buffer;
				},
				get stream() {
					return stream;
				},
				writeHeader,
				writeFrame( index, width, height, opts = {} ) {
					const {
						transparent = false,
						transparentIndex = 0x00,
						delay = 0,
						palette = null,
						repeat = 0, // -1=once, 0=forever, >0=count
						colorDepth = 8,
						dispose = -1
					} = opts;

					let first = false;
					if ( auto ) {
						// In 'auto' mode, the first time we write a frame
						// we will write LSD/GCT/EXT
						if ( !hasInit ) {
							// have not yet init, we can consider this our first frame
							first = true;
							// in 'auto' mode, we also encode a header on first frame
							// this is different than manual mode where you must encode
							// header yoursef (or perhaps not write header altogether)
							writeHeader();
							hasInit = true;
						}
					} else {
						// in manual mode, the first frame is determined by the options only
						first = Boolean( opts.first );
					}

					width = Math.max( 0, Math.floor( width ) );
					height = Math.max( 0, Math.floor( height ) );

					// Write pre-frame details such as repeat count and global palette
					if ( first ) {
						if ( !palette ) {
							throw new Error( 'First frame must include a { palette } option' );
						}
						encodeLogicalScreenDescriptor(
							stream,
							width,
							height,
							palette,
							colorDepth
						);
						encodeColorTable( stream, palette );
						if ( repeat >= 0 ) {
							encodeNetscapeExt( stream, repeat );
						}
					}

					const delayTime = Math.round( delay / 10 );
					encodeGraphicControlExt(
						stream,
						dispose,
						delayTime,
						transparent,
						transparentIndex
					);

					const useLocalColorTable = Boolean( palette ) && !first;
					encodeImageDescriptor(
						stream,
						width,
						height,
						useLocalColorTable ? palette : null
					);
					if ( useLocalColorTable ) {
						encodeColorTable( stream, palette );
					}
					encodePixels(
						stream,
						index,
						width,
						height,
						colorDepth,
						accum,
						htab,
						codetab
					);
				}
			};

			function writeHeader() {
				writeUTFBytes( stream, 'GIF89a' );
			}
		}

		function encodeGraphicControlExt(
			stream,
			dispose,
			delay,
			transparent,
			transparentIndex
		) {
			stream.writeByte( 0x21 ); // extension introducer
			stream.writeByte( 0xf9 ); // GCE label
			stream.writeByte( 4 ); // data block size

			if ( transparentIndex < 0 ) {
				transparentIndex = 0x00;
				transparent = false;
			}

			var transp, disp;
			if ( !transparent ) {
				transp = 0;
				disp = 0; // dispose = no action
			} else {
				transp = 1;
				disp = 2; // force clear if using transparent color
			}

			if ( dispose >= 0 ) {
				disp = dispose & 7; // user override
			}

			disp <<= 2;

			const userInput = 0;

			// packed fields
			stream.writeByte(
				0 | // 1:3 reserved
		      disp | // 4:6 disposal
		      userInput | // 7 user input - 0 = none
		      transp // 8 transparency flag
			);

			writeUInt16( stream, delay ); // delay x 1/100 sec
			stream.writeByte( transparentIndex || 0x00 ); // transparent color index
			stream.writeByte( 0 ); // block terminator
		}

		function encodeLogicalScreenDescriptor(
			stream,
			width,
			height,
			palette,
			colorDepth = 8
		) {
			const globalColorTableFlag = 1;
			const sortFlag = 0;
			const globalColorTableSize = colorTableSize( palette.length ) - 1;
			const fields =
		    ( globalColorTableFlag << 7 ) |
		    ( ( colorDepth - 1 ) << 4 ) |
		    ( sortFlag << 3 ) |
		    globalColorTableSize;
			const backgroundColorIndex = 0;
			const pixelAspectRatio = 0;
			writeUInt16( stream, width );
			writeUInt16( stream, height );
			stream.writeBytes( [ fields, backgroundColorIndex, pixelAspectRatio ] );
		}

		function encodeNetscapeExt( stream, repeat ) {
			stream.writeByte( 0x21 ); // extension introducer
			stream.writeByte( 0xff ); // app extension label
			stream.writeByte( 11 ); // block size
			writeUTFBytes( stream, 'NETSCAPE2.0' ); // app id + auth code
			stream.writeByte( 3 ); // sub-block size
			stream.writeByte( 1 ); // loop sub-block id
			writeUInt16( stream, repeat ); // loop count (extra iterations, 0=repeat forever)
			stream.writeByte( 0 ); // block terminator
		}

		function encodeColorTable( stream, palette ) {
			const colorTableLength = 1 << colorTableSize( palette.length );
			for ( let i = 0; i < colorTableLength; i++ ) {
				let color = [ 0, 0, 0 ];
				if ( i < palette.length ) {
					color = palette[ i ];
				}
				stream.writeByte( color[ 0 ] );
				stream.writeByte( color[ 1 ] );
				stream.writeByte( color[ 2 ] );
			}
		}

		function encodeImageDescriptor( stream, width, height, localPalette ) {
			stream.writeByte( 0x2c ); // image separator

			writeUInt16( stream, 0 ); // x position
			writeUInt16( stream, 0 ); // y position
			writeUInt16( stream, width ); // image size
			writeUInt16( stream, height );

			if ( localPalette ) {
				const interlace = 0;
				const sorted = 0;
				const palSize = colorTableSize( localPalette.length ) - 1;
				// local palette
				stream.writeByte(
					0x80 | // 1 local color table 1=yes
		        interlace | // 2 interlace - 0=no
		        sorted | // 3 sorted - 0=no
		        0 | // 4-5 reserved
		        palSize // 6-8 size of color table
				);
			} else {
				// global palette
				stream.writeByte( 0 );
			}
		}

		function encodePixels(
			stream,
			index,
			width,
			height,
			colorDepth = 8,
			accum,
			htab,
			codetab
		) {
			lzwEncode( width, height, index, colorDepth, stream, accum, htab, codetab );
		}

		// Utilities

		function writeUInt16( stream, short ) {
			stream.writeByte( short & 0xff );
			stream.writeByte( ( short >> 8 ) & 0xff );
		}

		function writeUTFBytes( stream, text ) {
			for ( var i = 0; i < text.length; i++ ) {
				stream.writeByte( text.charCodeAt( i ) );
			}
		}

		function colorTableSize( length ) {
			return Math.max( Math.ceil( Math.log2( length ) ), 1 );
		}

		function nearestColorIndexRGB( r, g, b, palette ) {
			let k = 0;
			let mindist = 1e100;
			for ( let i = 0; i < palette.length; i++ ) {
				const px2 = palette[ i ];
				let curdist = sqr( px2[ 0 ] - r );
				if ( curdist > mindist ) {
					continue;
				}
				curdist += sqr( px2[ 1 ] - g );
				if ( curdist > mindist ) {
					continue;
				}
				curdist += sqr( px2[ 2 ] - b );
				if ( curdist > mindist ) {
					continue;
				}
				mindist = curdist;
				k = i;
			}
			return k;
		}

		return { GIFEncoder, quantize, nearestColorIndexRGB };
	} )();

	/**
	 * Union of pixel boxes { x0, y0, x1, y1 } (x1, y1 exclusive); null entries are frames without pixels.
	 *
	 * @param {Array<Object|null>} boxes
	 * @return {Object|null} null when every box is empty
	 */
	function unionBox( boxes ) {
		let out = null;
		boxes.forEach( ( b ) => {
			if ( b ) {
				out = out ? {
					x0: Math.min( out.x0, b.x0 ), y0: Math.min( out.y0, b.y0 ),
					x1: Math.max( out.x1, b.x1 ), y1: Math.max( out.y1, b.y1 )
				} : { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
			}
		} );
		return out;
	}

	/**
	 * Grow a pixel box by pad on every side; limits ({width, height}) caps the result's size.
	 *
	 * @param {Object|null} box
	 * @param {number} pad
	 * @param {{width: number, height: number}} [limits]
	 * @return {Object|null}
	 */
	function padBox( box, pad, limits ) {
		if ( !box ) {
			return null;
		}
		const out = { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad };
		if ( limits ) {
			out.x1 = Math.min( out.x1, out.x0 + limits.width );
			out.y1 = Math.min( out.y1, out.y0 + limits.height );
		}
		return out;
	}

	// 8x8 Bayer matrix, values 0..63, row-major.
	const BAYER = ( () => {
		let m = [ [ 0 ] ];
		for ( let k = 1; k < 8; k *= 2 ) {
			const next = [];
			for ( let y = 0; y < 2 * k; y++ ) {
				next[ y ] = [];
				for ( let x = 0; x < 2 * k; x++ ) {
					next[ y ][ x ] = 4 * m[ y % k ][ x % k ] + [ [ 0, 2 ], [ 3, 1 ] ][ Math.floor( y / k ) ][ Math.floor( x / k ) ];
				}
			}
			m = next;
		}
		return m.flat();
	} )();

	/**
	 * Does a pixel stay opaque in a GIF (research R5): alpha 255 always, alpha below the threshold
	 * never, in between by an ordered dither, so edges do not shimmer between frames.
	 *
	 * @param {number} a Alpha 0..255
	 * @param {number} x Column, in the frame the pattern is anchored to
	 * @param {number} y Row
	 * @param {number} threshold 0..255
	 * @param {number} strength 0..100; 0 = every pixel at or above the threshold is opaque
	 * @return {boolean}
	 */
	function alphaKeep( a, x, y, threshold, strength ) {
		const cut = Math.max( 1, threshold );
		if ( a >= 255 ) {
			return true;
		}
		return a >= cut && a >= cut + ( 255 - cut ) * ( BAYER[ ( y & 7 ) * 8 + ( x & 7 ) ] / 64 ) * strength / 100;
	}

	/**
	 * alphaKeep for every pixel of a frame. The pattern is anchored to the uncropped frame: ox, oy
	 * are the position of this frame's top-left pixel in it, so cropping does not move the pattern.
	 *
	 * @param {Uint8Array|Uint8ClampedArray} rgba
	 * @param {number} width
	 * @param {number} threshold
	 * @param {number} strength
	 * @param {number} [ox]
	 * @param {number} [oy]
	 * @return {Uint8Array} 1 = opaque, one per pixel
	 */
	function alphaMask( rgba, width, threshold, strength, ox = 0, oy = 0 ) {
		const count = rgba.length >> 2;
		const out = new Uint8Array( count );
		for ( let i = 0; i < count; i++ ) {
			out[ i ] = alphaKeep( rgba[ i * 4 + 3 ], ( i % width ) + ox, ( ( i / width ) | 0 ) + oy, threshold, strength ) ? 1 : 0;
		}
		return out;
	}

	/**
	 * Palette index of every pixel (research R4): nearest colour, with serpentine Floyd-Steinberg
	 * error diffusion scaled by strength. Only pixels in the mask take or pass on error.
	 *
	 * @param {Uint8Array|Uint8ClampedArray} rgba Not premultiplied; alpha is ignored
	 * @param {number} width
	 * @param {number[][]} palette [r, g, b] entries
	 * @param {number} strength 0..100; 0 = nearest colour only
	 * @param {Uint8Array|null} mask 1 = pixel is drawn; null = all pixels
	 * @return {Uint8Array} Index per pixel (0 where the mask is 0)
	 */
	function ditherIndex( rgba, width, palette, strength, mask ) {
		const count = rgba.length >> 2;
		const height = count / width;
		const index = new Uint8Array( count );
		const k = strength / 100;
		// Exact nearest colour, remembered per colour (a 565 bucket cache costs visible colour error).
		const cache = new Map();
		const nearest = ( r, g, b ) => {
			const key = ( r << 16 ) | ( g << 8 ) | b;
			let hit = cache.get( key );
			if ( hit === undefined ) {
				hit = gifenc.nearestColorIndexRGB( r, g, b, palette );
				cache.set( key, hit );
			}
			return hit;
		};
		// One row of pending error per row, with a spare cell at each end.
		let here = new Float32Array( ( width + 2 ) * 3 );
		let below = new Float32Array( ( width + 2 ) * 3 );
		const spread = ( buffer, x, y, weight, er, eg, eb ) => {
			if ( x < 0 || x >= width || y >= height || ( mask && !mask[ y * width + x ] ) ) {
				return;
			}
			const j = ( x + 1 ) * 3;
			buffer[ j ] += er * weight;
			buffer[ j + 1 ] += eg * weight;
			buffer[ j + 2 ] += eb * weight;
		};
		for ( let y = 0; y < height; y++ ) {
			const dir = y & 1 ? -1 : 1;
			below.fill( 0 );
			for ( let n = 0, x = dir > 0 ? 0 : width - 1; n < width; n++, x += dir ) {
				const i = y * width + x;
				if ( mask && !mask[ i ] ) {
					continue;
				}
				const j = ( x + 1 ) * 3;
				const r = Math.min( 255, Math.max( 0, Math.round( rgba[ i * 4 ] + here[ j ] ) ) );
				const g = Math.min( 255, Math.max( 0, Math.round( rgba[ i * 4 + 1 ] + here[ j + 1 ] ) ) );
				const b = Math.min( 255, Math.max( 0, Math.round( rgba[ i * 4 + 2 ] + here[ j + 2 ] ) ) );
				const p = nearest( r, g, b );
				index[ i ] = p;
				if ( k > 0 ) {
					const er = ( r - palette[ p ][ 0 ] ) * k;
					const eg = ( g - palette[ p ][ 1 ] ) * k;
					const eb = ( b - palette[ p ][ 2 ] ) * k;
					spread( here, x + dir, y, 7 / 16, er, eg, eb );
					spread( below, x - dir, y + 1, 3 / 16, er, eg, eb );
					spread( below, x, y + 1, 5 / 16, er, eg, eb );
					spread( below, x + dir, y + 1, 1 / 16, er, eg, eb );
				}
			}
			[ here, below ] = [ below, here ];
		}
		return index;
	}

	const gif = ( () => {
		/**
		 * Animated GIF writer on the vendored gifenc encoder. Each frame gets its own palette. GIF has
		 * 1-bit transparency, so with a transparent background an ordered alpha dither (alphaMask) picks
		 * the pixels that stay opaque and the rest become one reserved palette index; with a solid
		 * background there is no transparent index. Colours are mapped with error diffusion (ditherIndex).
		 */
		const { GIFEncoder, quantize } = gifenc;

		/**
		 * @param {number} width
		 * @param {number} height
		 * @param {boolean} transparent Frames may have transparent pixels
		 * @param {Object} s colourDither, alphaThreshold, alphaDither (settings); originX, originY place
		 *  the frame in the uncropped one for the alpha pattern
		 * @return {Object} add( rgba, delayCs ), size(), finish()
		 */
		function createGif( width, height, transparent, s ) {
			const encoder = GIFEncoder();
			return {
				/**
				 * @param {Uint8ClampedArray|Uint8Array} rgba width * height * 4 bytes, not premultiplied
				 * @param {number} delayCs Frame delay in 1/100 s
				 */
				add: ( rgba, delayCs ) => {
					let mask = null;
					let opaque = rgba;
					if ( transparent ) {
						// The palette is built from the pixels that stay opaque and are at least half
						// opaque, so faint edge colours do not take palette slots from the body (FR-007);
						// a frame of only faint pixels uses them all. At most 255 colours.
						mask = alphaMask( rgba, width, s.alphaThreshold, s.alphaDither, s.originX || 0, s.originY || 0 );
						let solid = false;
						for ( let i = 0; i < mask.length && !solid; i++ ) {
							solid = mask[ i ] === 1 && rgba[ i * 4 + 3 ] >= 128;
						}
						opaque = new Uint8Array( rgba.length );
						let n = 0;
						for ( let i = 0; i < mask.length; i++ ) {
							if ( mask[ i ] && ( !solid || rgba[ i * 4 + 3 ] >= 128 ) ) {
								opaque.set( rgba.subarray( i * 4, i * 4 + 4 ), n );
								n += 4;
							}
						}
						opaque = opaque.slice( 0, n || 4 );
					}
					const palette = quantize( opaque, transparent ? 255 : 256 );
					const index = ditherIndex( rgba, width, palette, s.colourDither, mask );
					let transparentIndex = -1;
					if ( transparent ) {
						transparentIndex = palette.length;
						palette.push( [ 0, 0, 0 ] );
						for ( let i = 0; i < index.length; i++ ) {
							if ( !mask[ i ] ) {
								index[ i ] = transparentIndex;
							}
						}
					}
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

		return { createGif };
	} )();

	const apng = ( () => {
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

		return { build };
	} )();

	const webp = ( () => {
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

		return { build };
	} )();

	/**
	 * Export of the player's current animation: PNG, APNG, WebP, GIF and WebM, modelled on SKeyDB
	 * (research E12). Frames are drawn into an off-screen framebuffer on the player's own GL
	 * context, read back, and encoded; the skeleton and atlas data are never written out.
	 */
	/* eslint-disable compat/compat -- MediaRecorder and AbortController are feature-detected or only used here */

	const MAX_EDGE = 4096;
	const WEBM_START_TIMEOUT_MS = 8000;
	const SAMPLES = 24;

	let translate; // the core's msg( key, args ), set by open()

	function msg( key, ...args ) {
		return translate( key, args );
	}

	// Errors the dialog shows by message key; anything else is reported with its own text.
	function keyed( key ) {
		const e = new Error( key );
		e.key = key;
		return e;
	}

	function abortError() {
		const e = new Error( 'Export cancelled' );
		e.name = 'AbortError';
		return e;
	}

	function check( signal ) {
		if ( signal.aborted ) {
			throw abortError();
		}
	}

	function getWebmMime() {
		if ( typeof MediaRecorder === 'undefined' || !( 'captureStream' in HTMLCanvasElement.prototype ) ) {
			return undefined;
		}
		return [ 'video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm' ]
			.find( ( type ) => MediaRecorder.isTypeSupported( type ) );
	}

	function encodeCanvas( canvas, type ) {
		return new Promise( ( resolve, reject ) => {
			canvas.toBlob( ( blob ) => {
				if ( blob && blob.type === type ) {
					resolve( blob );
				} else {
					reject( new Error( 'The browser could not encode ' + type ) );
				}
			}, type, 0.9 );
		} );
	}

	let webpSupport;

	function checkWebpEncoding() {
		if ( !webpSupport ) {
			const canvas = document.createElement( 'canvas' );
			canvas.width = 1;
			canvas.height = 1;
			webpSupport = encodeCanvas( canvas, 'image/webp' ).then( () => true, () => false );
		}
		return webpSupport;
	}

	/**
	 * The player's skeleton posed at any time, drawn through its own scene renderer. Only members
	 * that 3.8, 4.1 and 4.2 share are used (research E4).
	 *
	 * @param {Object} ctx From the player: player, spine, branch, premultipliedAlpha
	 * @return {Object}
	 */
	function createScene( ctx ) {
		const { player, spine } = ctx;
		ctx.suspendView = ctx.suspendView || ( () => {} );
		const skeleton = player.skeleton;
		const entry = player.animationState.getCurrent( 0 );
		const animation = entry.animation;
		const direction = spine.MixDirection.mixIn !== undefined ?
			spine.MixDirection.mixIn : spine.MixDirection.in;
		const gl = player.context.gl;
		// 4.2 wants a physics mode; the older builds ignore the argument.
		const physics = spine.Physics ? spine.Physics.pose : undefined;

		function poseAt( clipTime ) {
			skeleton.setToSetupPose();
			animation.apply( skeleton, -1, clipTime, entry.loop, null, 1, spine.MixBlend.setup, direction );
			skeleton.updateWorldTransform( physics );
		}

		return {
			gl,
			duration: animation.duration,
			currentTime: () => entry.getAnimationTime(),
			poseAt,
			// Bounds of the whole clip in world units.
			measure: () => {
				const offset = new spine.Vector2();
				const size = new spine.Vector2();
				let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
				for ( let i = 0; i < SAMPLES; i++ ) {
					poseAt( animation.duration * i / SAMPLES );
					skeleton.getBounds( offset, size, [] );
					if ( size.x > 0 && size.y > 0 ) {
						x0 = Math.min( x0, offset.x );
						y0 = Math.min( y0, offset.y );
						x1 = Math.max( x1, offset.x + size.x );
						y1 = Math.max( y1, offset.y + size.y );
					}
				}
				poseAt( entry.getAnimationTime() );
				if ( !isFinite( x0 ) ) {
					throw new Error( 'Nothing to draw' );
				}
				return { bounds: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } };
			},
			/**
			 * Draw the pose at clipTime into the currently bound framebuffer.
			 *
			 * @param {number} clipTime
			 * @param {{x: number, y: number, zoom: number}} cam Centre and world units per output pixel
			 * @param {number} width Framebuffer width (output width times factor)
			 * @param {number} height
			 * @param {number} [factor] Supersampling factor of the framebuffer
			 */
			draw: ( clipTime, cam, width, height, factor ) => {
				const renderer = player.sceneRenderer;
				const camera = renderer.camera;
				poseAt( clipTime );
				camera.viewportWidth = width;
				camera.viewportHeight = height;
				camera.position.x = cam.x;
				camera.position.y = cam.y;
				camera.zoom = cam.zoom / ( factor || 1 );
				camera.update();
				gl.clearColor( 0, 0, 0, 0 );
				gl.clear( gl.COLOR_BUFFER_BIT );
				// The stage's zoom and pan apply to begin(); the export uses the camera set above
				ctx.suspendView( true );
				try {
					renderer.begin();
				} finally {
					ctx.suspendView( false );
				}
				renderer.drawSkeleton( skeleton, !!ctx.premultipliedAlpha );
				renderer.end();
			}
		};
	}

	/**
	 * Picture of one part for the builder: only the attachments the part brings, in the setup pose, fitted to
	 * their own bounds. A second skeleton on the same data, so the stage's skin and pose are never touched.
	 *
	 * @param {Object} ctx From the player: player, spine, premultipliedAlpha, suspendView, wear( skeleton, skins )
	 * @param {string[]} skinNames Skins worn together: "default" first, then the part
	 * @param {number} size Edge in pixels
	 * @return {HTMLCanvasElement|null} null when the part draws nothing
	 */
	function snapshot( ctx, skinNames, size ) {
		const { player, spine } = ctx;
		const gl = player.context.gl;
		const skeleton = new spine.Skeleton( player.skeleton.data );
		skeleton.setToSetupPose();
		ctx.wear( skeleton, skinNames.slice( 0, 1 ) );
		const before = skeleton.slots.map( ( slot ) => slot.getAttachment() );
		ctx.wear( skeleton, skinNames );
		skeleton.slots.forEach( ( slot, i ) => {
			if ( slot.getAttachment() === before[ i ] ) {
				slot.setAttachment( null );
			}
		} );
		skeleton.updateWorldTransform( spine.Physics ? spine.Physics.pose : undefined );
		const offset = new spine.Vector2();
		const extent = new spine.Vector2();
		skeleton.getBounds( offset, extent, [] );
		if ( ![ offset.x, offset.y, extent.x, extent.y ].every( isFinite ) || extent.x <= 0 || extent.y <= 0 ) {
			return null;
		}
		const renderer = player.sceneRenderer;
		const camera = renderer.camera;
		const output = createOutput( gl, size, size, null );
		try {
			output.paint( () => {
				camera.viewportWidth = size;
				camera.viewportHeight = size;
				camera.position.x = offset.x + extent.x / 2;
				camera.position.y = offset.y + extent.y / 2;
				camera.zoom = Math.max( extent.x, extent.y ) / ( size * 0.92 );
				camera.update();
				gl.clearColor( 0, 0, 0, 0 );
				gl.clear( gl.COLOR_BUFFER_BIT );
				ctx.suspendView( true );
				try {
					renderer.begin();
				} finally {
					ctx.suspendView( false );
				}
				renderer.drawSkeleton( skeleton, !!ctx.premultipliedAlpha );
				renderer.end();
			} );
		} finally {
			output.dispose();
		}
		return output.canvas;
	}

	function isWebGL2( gl ) {
		return typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
	}

	// Longest export edge: 4096, the GL limits, and half of that when WebGL 1 has to supersample.
	function maxEdge( gl, samples ) {
		const edge = Math.min( MAX_EDGE, gl.getParameter( gl.MAX_TEXTURE_SIZE ), gl.getParameter( gl.MAX_RENDERBUFFER_SIZE ) );
		return samples > 0 && !isWebGL2( gl ) ? edge >> 1 : edge;
	}

	/**
	 * Off-screen target: a framebuffer on the player's GL context and a 2D canvas that receives
	 * the un-premultiplied pixels, over the background colour when there is one. With samples > 0 on
	 * WebGL 2 the frame is drawn into a multisampled renderbuffer and resolved into the texture; on
	 * WebGL 1 it is drawn at 2x and averaged (research R1).
	 *
	 * @param {WebGLRenderingContext} gl
	 * @param {number} width
	 * @param {number} height
	 * @param {string|null} background CSS colour or null for transparent
	 * @param {number} [samples] 0 = off
	 * @return {Object} canvas, samples (used), paint( draw ), box( draw, keep ), dispose()
	 */
	function createOutput( gl, width, height, background, samples ) {
		const webgl2 = isWebGL2( gl );
		const factor = samples > 0 && !webgl2 ? 2 : 1;
		const rw = width * factor;
		const rh = height * factor;
		const canvas = document.createElement( 'canvas' );
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext( '2d', { alpha: background === null } );
		const image = context.createImageData( width, height );
		const pixels = new Uint8Array( rw * rh * 4 );
		const sprite = background ? document.createElement( 'canvas' ).getContext( '2d' ) : context;
		if ( background ) {
			sprite.canvas.width = width;
			sprite.canvas.height = height;
		}
		const framebuffer = gl.createFramebuffer();
		const texture = gl.createTexture();
		let renderbuffer = null;
		let multisampled = null;
		let used = factor > 1 ? 4 : 0;

		function dispose() {
			gl.deleteFramebuffer( framebuffer );
			gl.deleteTexture( texture );
			if ( multisampled ) {
				gl.deleteFramebuffer( multisampled );
				gl.deleteRenderbuffer( renderbuffer );
			}
		}

		gl.bindTexture( gl.TEXTURE_2D, texture );
		gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
		gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
		gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
		gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
		gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null );
		gl.bindTexture( gl.TEXTURE_2D, null );
		gl.bindFramebuffer( gl.FRAMEBUFFER, framebuffer );
		gl.framebufferTexture2D( gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0 );
		const complete = gl.checkFramebufferStatus( gl.FRAMEBUFFER ) === gl.FRAMEBUFFER_COMPLETE;
		if ( complete && samples > 0 && webgl2 ) {
			// As many samples as the GPU gives, halving until the renderbuffer fits.
			for ( let n = Math.min( samples, gl.getParameter( gl.MAX_SAMPLES ) ); n >= 2 && !multisampled; n >>= 1 ) {
				while ( gl.getError() !== gl.NO_ERROR ) { /* clear old errors */ }
				renderbuffer = gl.createRenderbuffer();
				gl.bindRenderbuffer( gl.RENDERBUFFER, renderbuffer );
				gl.renderbufferStorageMultisample( gl.RENDERBUFFER, n, gl.RGBA8, rw, rh );
				const fb = gl.createFramebuffer();
				gl.bindFramebuffer( gl.FRAMEBUFFER, fb );
				gl.framebufferRenderbuffer( gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, renderbuffer );
				if ( gl.getError() === gl.NO_ERROR && gl.checkFramebufferStatus( gl.FRAMEBUFFER ) === gl.FRAMEBUFFER_COMPLETE ) {
					multisampled = fb;
					used = n;
				} else {
					gl.deleteFramebuffer( fb );
					gl.deleteRenderbuffer( renderbuffer );
					renderbuffer = null;
				}
			}
			gl.bindRenderbuffer( gl.RENDERBUFFER, null );
		}
		gl.bindFramebuffer( gl.FRAMEBUFFER, null );
		if ( !complete ) {
			dispose();
			throw new Error( 'The browser could not create an export target' );
		}

		// Draw into the target, resolve and read back the premultiplied pixels (bottom row first).
		function render( draw ) {
			gl.bindFramebuffer( gl.FRAMEBUFFER, multisampled || framebuffer );
			try {
				gl.viewport( 0, 0, rw, rh );
				draw( rw, rh, factor );
				if ( multisampled ) {
					gl.bindFramebuffer( gl.READ_FRAMEBUFFER, multisampled );
					gl.bindFramebuffer( gl.DRAW_FRAMEBUFFER, framebuffer );
					gl.blitFramebuffer( 0, 0, rw, rh, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.NEAREST );
					gl.bindFramebuffer( gl.FRAMEBUFFER, framebuffer );
				}
				gl.readPixels( 0, 0, rw, rh, gl.RGBA, gl.UNSIGNED_BYTE, pixels );
			} finally {
				gl.bindFramebuffer( gl.FRAMEBUFFER, null );
				gl.viewport( 0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight );
			}
		}

		// Sum of the factor x factor block for output pixel (x, y), top row first: [r, g, b, a].
		const block = [ 0, 0, 0, 0 ];
		function sum( x, y ) {
			block[ 0 ] = block[ 1 ] = block[ 2 ] = block[ 3 ] = 0;
			for ( let dy = 0; dy < factor; dy++ ) {
				const row = ( rh - 1 - ( y * factor + dy ) ) * rw * 4;
				for ( let dx = 0; dx < factor; dx++ ) {
					const from = row + ( x * factor + dx ) * 4;
					block[ 0 ] += pixels[ from ];
					block[ 1 ] += pixels[ from + 1 ];
					block[ 2 ] += pixels[ from + 2 ];
					block[ 3 ] += pixels[ from + 3 ];
				}
			}
			return block;
		}

		return {
			canvas,
			get samples() {
				return used;
			},
			dispose,
			/**
			 * Draw and find the pixels that keep( alpha, x, y ) accepts.
			 *
			 * @return {{x0: number, y0: number, x1: number, y1: number}|null} Box in image pixels, y down
			 */
			box: ( draw, keep ) => {
				render( draw );
				const n = factor * factor;
				let x0 = width, y0 = height, x1 = -1, y1 = -1;
				for ( let y = 0; y < height; y++ ) {
					for ( let x = 0; x < width; x++ ) {
						if ( keep( Math.round( sum( x, y )[ 3 ] / n ), x, y ) ) {
							x0 = Math.min( x0, x );
							x1 = Math.max( x1, x );
							y0 = Math.min( y0, y );
							y1 = y;
						}
					}
				}
				return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
			},
			paint: ( draw ) => {
				render( draw );
				// Blended RGB is premultiplied by alpha; average the block, then undo it.
				const n = factor * factor;
				for ( let y = 0; y < height; y++ ) {
					for ( let x = 0; x < width; x++ ) {
						const total = sum( x, y );
						const to = ( y * width + x ) * 4;
						const scale = total[ 3 ] ? 255 / total[ 3 ] : 0;
						image.data[ to ] = total[ 0 ] * scale;
						image.data[ to + 1 ] = total[ 1 ] * scale;
						image.data[ to + 2 ] = total[ 2 ] * scale;
						image.data[ to + 3 ] = Math.round( total[ 3 ] / n );
					}
				}
				sprite.putImageData( image, 0, 0 );
				if ( background ) {
					// The background can be translucent: every frame starts from the same matte.
					context.clearRect( 0, 0, width, height );
					context.fillStyle = background;
					context.fillRect( 0, 0, width, height );
					context.drawImage( sprite.canvas, 0, 0 );
				}
			}
		};
	}

	// GIF is encoded as frames arrive: raw pixels from the canvas, one palette per frame.
	async function exportGif( canvas, transparent, duration, fps, paint, signal, onProgress, gifSettings ) {
		const count = timing.frameCount( duration, fps );
		const context = canvas.getContext( '2d' );
		const encoder = gif.createGif( canvas.width, canvas.height, transparent, gifSettings );
		for ( let i = 0; i < count; i++ ) {
			check( signal );
			paint( i / fps );
			encoder.add(
				context.getImageData( 0, 0, canvas.width, canvas.height ).data,
				timing.frameDelayCs( i, count, fps, duration )
			);
			if ( encoder.size() > timing.MAX_BYTES ) {
				throw keyed( 'spine-export-too-large' );
			}
			onProgress( ( i + 1 ) / count );
			// Quantizing is slow; let the progress text and the cancel button update.
			await new Promise( ( resolve ) => {
				setTimeout( resolve );
			} );
		}
		return new Blob( [ encoder.finish() ], { type: 'image/gif' } );
	}

	async function exportAnimatedImage( canvas, format, duration, fps, paint, signal, onProgress ) {
		const count = timing.frameCount( duration, fps );
		const type = format === 'apng' ? 'image/png' : 'image/webp';
		const batch = timing.batchSize( canvas.width, canvas.height );
		const frames = [];
		let totalBytes = 0;

		async function capture( i ) {
			check( signal );
			paint( i / fps );
			// toBlob snapshots the canvas before encoding, so the next pose can reuse it.
			const blob = await encodeCanvas( canvas, type );
			check( signal );
			totalBytes += blob.size;
			if ( totalBytes > timing.MAX_BYTES ) {
				throw keyed( 'spine-export-too-large' );
			}
			return {
				bytes: new Uint8Array( await blob.arrayBuffer() ),
				delay: timing.frameDelay( i, count, fps, duration )
			};
		}

		for ( let first = 0; first < count; first += batch ) {
			const done = await Promise.all( Array.from(
				{ length: Math.min( batch, count - first ) }, ( _, offset ) => capture( first + offset )
			) );
			check( signal );
			frames.push( ...done );
			onProgress( frames.length / count );
		}
		return ( format === 'apng' ? apng : webp ).build( frames, canvas.width, canvas.height );
	}

	// Real-time MediaRecorder capture, sampled at fps. A cold encoder can start after a short clip
	// has ended; then it is warm and the clip is recorded again.
	async function recordWebm( canvas, mime, duration, fps, paint, signal, onProgress ) {
		const first = await capture();
		if ( first ) {
			return first;
		}
		onProgress( 0 );
		const retry = await capture();
		if ( !retry ) {
			throw new Error( 'Video recorder started after the clip' );
		}
		return retry;

		function capture() {
			return new Promise( ( resolve, reject ) => {
				check( signal );
				paint( 0 );
				const stream = canvas.captureStream( fps );
				let recorder;
				try {
					recorder = new MediaRecorder( stream, { mimeType: mime, videoBitsPerSecond: 5000000 } );
				} catch ( e ) {
					stream.getTracks().forEach( ( track ) => track.stop() );
					throw e;
				}
				const chunks = [];
				let frame = 0;
				let finished = false;
				let completed = false;
				let recorderStarted = false;
				let startedAfterClip = false;
				let startedAt;
				let lastFrame = -1;
				const startupTimer = setTimeout( () => {
					finish( new Error( 'Video recorder did not start' ) );
				}, WEBM_START_TIMEOUT_MS );

				function finish( error ) {
					if ( finished ) {
						return;
					}
					finished = true;
					clearTimeout( startupTimer );
					cancelAnimationFrame( frame );
					signal.removeEventListener( 'abort', cancel );
					document.removeEventListener( 'visibilitychange', onVisibility );
					if ( recorder.state !== 'inactive' ) {
						recorder.stop();
					}
					stream.getTracks().forEach( ( track ) => track.stop() );
					const blob = new Blob( chunks, { type: recorder.mimeType || mime } );
					if ( error ) {
						reject( error );
					} else if ( startedAfterClip ) {
						resolve( undefined );
					} else if ( !completed || !recorderStarted || blob.size === 0 ) {
						reject( new Error( 'The recording did not complete' ) );
					} else {
						resolve( blob );
					}
				}
				function cancel() {
					finish( abortError() );
				}
				function onVisibility() {
					if ( document.hidden ) {
						finish( keyed( 'spine-export-hidden-tab' ) );
					}
				}

				recorder.onstart = () => {
					if ( finished ) {
						return;
					}
					clearTimeout( startupTimer );
					recorderStarted = true;
					if ( completed ) {
						startedAfterClip = true;
						recorder.stop();
					}
				};
				recorder.ondataavailable = ( e ) => {
					if ( !finished && e.data.size ) {
						chunks.push( e.data );
					}
				};
				recorder.onstop = () => finish();
				recorder.onerror = () => finish( new Error( 'Video recording failed' ) );
				signal.addEventListener( 'abort', cancel );
				document.addEventListener( 'visibilitychange', onVisibility );
				try {
					recorder.start();
				} catch ( e ) {
					finish( e );
					return;
				}

				function tick( now ) {
					if ( startedAt === undefined ) {
						startedAt = now;
					}
					const time = ( now - startedAt ) / 1000;
					try {
						if ( time >= duration ) {
							completed = true;
							if ( recorderStarted ) {
								recorder.stop();
							}
							return;
						}
						const sample = Math.floor( time * fps );
						if ( sample !== lastFrame ) {
							lastFrame = sample;
							paint( sample / fps );
							onProgress( time / duration );
						}
						frame = requestAnimationFrame( tick );
					} catch ( e ) {
						finish( e );
					}
				}
				frame = requestAnimationFrame( tick );
			} );
		}
	}

	/**
	 * Run one export.
	 *
	 * @param {Object} ctx From the player
	 * @param {Object} scene createScene() result
	 * @param {Object} view measure() result
	 * @param {Object} opts The dialog's settings (settings.clamp) with background as a CSS colour or
	 *  null, format, and time (PNG only)
	 * @param {AbortSignal} signal
	 * @param {Function} onProgress Called with 0..1
	 * @return {Promise<{blob: Blob, samples: number}>} samples is the anti-aliasing actually used
	 */
	async function run( ctx, scene, view, opts, signal, onProgress ) {
		const gl = scene.gl;
		const duration = timing.outputDuration( scene.duration, ctx.speed );
		const still = opts.format === 'png';
		if ( !still && duration > timing.MAX_SECONDS ) {
			throw keyed( 'spine-export-too-long' );
		}
		const edge = maxEdge( gl, opts.samples );
		const count = still ? 1 : timing.frameCount( duration, opts.fps );
		// Output time of each frame; the player plays the clip at ctx.speed.
		const outTime = ( i ) => still ? opts.time / ctx.speed : i / opts.fps;
		const bounds = view.bounds;
		let cam = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
		let size = scaledSize( bounds, opts.scale, edge );
		let samples = 0;
		if ( opts.crop ) {
			// Measuring pass (research R3): draw every frame on the bounds plus a margin, keep the pixels
			// that show, and crop all frames to their union plus 2 px.
			const margin = 4 / ( opts.scale / 100 );
			const frame = {
				x: bounds.x - margin, y: bounds.y - margin,
				width: bounds.width + 2 * margin, height: bounds.height + 2 * margin
			};
			const grid = scaledSize( frame, opts.scale, edge );
			const zoom = 1 / grid.scale;
			const centre = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
			// A GIF with transparency keeps only the pixels its alpha dither keeps, so the margin is exact.
			const keep = still || opts.background !== null || opts.format !== 'gif' ?
				( a ) => a >= 1 :
				( a, x, y ) => alphaKeep( a, x, y, opts.alphaThreshold, opts.alphaDither );
			const probe = createOutput( gl, grid.width, grid.height, null, opts.samples );
			let boxes = [];
			try {
				samples = probe.samples;
				for ( let i = 0; i < count; i++ ) {
					check( signal );
					boxes.push( probe.box( ( w, h, f ) => scene.draw( outTime( i ) * ctx.speed, { x: centre.x, y: centre.y, zoom }, w, h, f ), keep ) );
					onProgress( 0.15 * ( i + 1 ) / count );
					await new Promise( ( resolve ) => {
						setTimeout( resolve );
					} );
				}
			} finally {
				probe.dispose();
				scene.poseAt( scene.currentTime() );
			}
			const box = padBox( unionBox( boxes ), 2, { width: edge, height: edge } );
			boxes = null;
			if ( !box ) {
				throw new Error( 'Nothing to draw' );
			}
			size = { width: box.x1 - box.x0, height: box.y1 - box.y0, scale: grid.scale, x0: box.x0, y0: box.y0 };
			cam = {
				x: centre.x + ( ( box.x0 + box.x1 ) / 2 - grid.width / 2 ) * zoom,
				y: centre.y - ( ( box.y0 + box.y1 ) / 2 - grid.height / 2 ) * zoom
			};
		}
		cam.zoom = 1 / size.scale;
		opts = Object.assign( {}, opts, { originX: size.x0 || 0, originY: size.y0 || 0 } );
		const done = ( p ) => onProgress( opts.crop ? 0.15 + 0.85 * p : p );
		const out = createOutput( gl, size.width, size.height, opts.background, opts.samples );
		samples = out.samples;
		const paint = ( time ) => out.paint( ( w, h, f ) => {
			scene.draw( time * ctx.speed, cam, w, h, f );
		} );
		try {
			let blob;
			if ( still ) {
				paint( outTime( 0 ) );
				blob = await encodeCanvas( out.canvas, 'image/png' );
			} else if ( opts.format === 'webm' ) {
				blob = await recordWebm( out.canvas, getWebmMime(), duration, opts.fps, paint, signal, done );
			} else if ( opts.format === 'gif' ) {
				blob = await exportGif( out.canvas, opts.background === null, duration, opts.fps, paint,
					signal, done, opts );
			} else {
				blob = await exportAnimatedImage( out.canvas, opts.format, duration, opts.fps, paint, signal, done );
			}
			return { blob, samples };
		} finally {
			out.dispose();
			scene.poseAt( scene.currentTime() );
		}
	}

	function make( tag, className, text ) {
		const node = document.createElement( tag );
		if ( className ) {
			node.className = className;
		}
		if ( text !== undefined ) {
			node.textContent = text;
		}
		return node;
	}

	// Codex CSS-only field: label above the control. "target" is the element the label names.
	function field( labelText, target, ...more ) {
		const id = 'spine-export-' + labelText.replace( /\W+/g, '-' ).toLowerCase();
		const label = make( 'label', 'cdx-label__label' );
		const wrap = make( 'div', 'cdx-field' );
		const control = make( 'div', 'cdx-field__control spine-export-control' );
		label.htmlFor = id;
		target.id = id;
		label.append( make( 'span', 'cdx-label__label__text', labelText ) );
		control.append( target, ...more );
		wrap.append( make( 'div', 'cdx-label' ), control );
		wrap.firstChild.append( label );
		return wrap;
	}

	function message( type, text ) {
		const box = make( 'div', 'cdx-message cdx-message--block cdx-message--' + type );
		box.setAttribute( 'role', type === 'error' ? 'alert' : 'status' );
		box.append( make( 'span', 'cdx-message__icon' ), make( 'div', 'cdx-message__content', text ) );
		return box;
	}

	function numberInput( min, max, step, value ) {
		const input = make( 'input', 'cdx-text-input__input spine-export-number' );
		input.type = 'number';
		input.min = min;
		input.max = max;
		input.step = step;
		input.value = value;
		input.inputMode = 'numeric';
		return input;
	}

	function select( options, value ) {
		const sel = make( 'select', 'cdx-select' );
		options.forEach( ( o ) => {
			const opt = make( 'option', '', o.label );
			opt.value = o.value;
			opt.disabled = !!o.disabled;
			sel.appendChild( opt );
		} );
		sel.value = value;
		return sel;
	}

	function download( blob, filename ) {
		const url = URL.createObjectURL( blob );
		const a = make( 'a' );
		a.href = url;
		a.download = filename.replace( /[\\/:*?"<>|]/g, '_' );
		document.body.appendChild( a );
		a.click();
		a.remove();
		setTimeout( () => URL.revokeObjectURL( url ), 60000 );
	}

	const extensions = { png: 'png', apng: 'png', webp: 'webp', gif: 'gif', webm: 'webm' };

	/**
	 * Open the export dialog.
	 *
	 * @param {Object} ctx msg, kind ("png" or "loop"), player, spine, branch, clip, speed, background,
	 *  backgrounds, premultipliedAlpha, name
	 */
	function open( ctx ) {
		let scene, view;
		translate = ctx.msg;
		try {
			scene = createScene( ctx );
			view = scene.measure();
		} catch ( e ) {
			mw.notify( msg( 'spine-export-failed', e.message ), { type: 'error' } );
			return;
		}
		const time = scene.currentTime();
		// Codex dialog markup (CSS only): the backdrop is the native <dialog>, so Esc and focus work.
		const dialog = make( 'dialog', 'cdx-dialog-backdrop spine-dialog' );
		const box = make( 'div', 'cdx-dialog cdx-dialog--dividers cdx-dialog--horizontal-actions' );
		const head = make( 'header', 'cdx-dialog__header cdx-dialog__header--default' );
		const close = make( 'button', 'cdx-button cdx-button--weight-quiet cdx-button--icon-only cdx-dialog__header__close-button', '×' );
		const body = make( 'div', 'cdx-dialog__body spine-export-body' );
		const footer = make( 'footer', 'cdx-dialog__footer cdx-dialog__footer--default' );
		const actions = make( 'div', 'cdx-dialog__footer__actions' );
		const notes = make( 'div', 'spine-export-notes' );
		const status = make( 'p', 'spine-export-status' );
		const progress = make( 'div', 'cdx-progress-bar cdx-progress-bar--block' );
		const start = make( 'button', 'cdx-button cdx-button--action-progressive cdx-button--weight-primary cdx-dialog__footer__primary-action', msg( 'spine-export-start' ) );
		const cancel = make( 'button', 'cdx-button cdx-dialog__footer__default-action', msg( 'spine-export-cancel' ) );
		let controller;

		const STORAGE_KEY = 'spine-export-settings';
		const readSaved = () => {
			try {
				return settings.clamp( JSON.parse( localStorage.getItem( STORAGE_KEY ) ) );
			} catch ( e ) {
				return settings.defaults();
			}
		};
		const saved = readSaved();
		const still = ctx.kind === 'png';
		const webmOk = !!getWebmMime();
		const format = select( [
			{ value: 'gif', label: 'GIF' },
			{ value: 'apng', label: 'APNG' },
			{ value: 'webp', label: 'WebP', disabled: true },
			{ value: 'webm', label: 'WebM', disabled: !webmOk }
		], saved.format === 'png' ? 'gif' : saved.format );
		checkWebpEncoding().then( ( ok ) => {
			format.options[ 2 ].disabled = !ok;
			note();
		} );
		const fps = select( timing.FRAME_RATES.map( ( n ) => ( { value: String( n ), label: n + ' fps' } ) ), String( saved.fps ) );
		const scale = numberInput( 10, 200, 5, saved.scale );
		const sizeText = make( 'span', 'spine-export-size' );
		sizeText.setAttribute( 'aria-live', 'polite' );
		const crop = make( 'input', 'spine-export-check' );
		crop.type = 'checkbox';
		crop.checked = saved.crop;
		const aa = select( settings.SAMPLE_CHOICES.map( ( n ) => ( {
			value: String( n ), label: n ? n + 'x' : msg( 'spine-export-aa-off' )
		} ) ), String( saved.samples ) );
		const colourDither = numberInput( 0, 100, 1, saved.colourDither );
		const alphaThreshold = numberInput( 0, 255, 1, saved.alphaThreshold );
		const alphaDither = numberInput( 0, 100, 1, saved.alphaDither );
		const bgOptions = [ 'transparent', 'light', 'dark', 'custom' ].map( ( k ) => ( {
			value: k, label: msg( 'spine-background-' + k )
		} ) );
		// The player's own background is not taken over: exports start transparent (FR-005).
		const bg = select( bgOptions, 'transparent' );
		const color = make( 'input', 'spine-color' );
		color.type = 'color';
		color.setAttribute( 'aria-label', msg( 'spine-background-custom' ) );
		color.value = /^#[0-9a-f]{6}$/i.test( ctx.background || '' ) ? ctx.background : '#ffffff';

		function backgroundValue() {
			return bg.value === 'custom' ? color.value : ctx.backgrounds[ bg.value ];
		}

		// WebM keeps alpha only in some browsers, so it needs a background (research E12).
		function note() {
			format.options[ 3 ].disabled = !webmOk || backgroundValue() === null;
			if ( format.options[ format.selectedIndex ].disabled ) {
				format.value = 'gif';
			}
			const reasons = [];
			if ( format.options[ 2 ].disabled ) {
				reasons.push( 'spine-export-webp-browser' );
			}
			if ( !webmOk ) {
				reasons.push( 'spine-export-webm-browser' );
			} else if ( format.options[ 3 ].disabled ) {
				reasons.push( 'spine-export-webm-background' );
			}
			notes.replaceChildren( ...( still ? [] : reasons ).map( ( k ) => message( 'warning', msg( k ) ) ) );
			const gifOnly = !still && format.value === 'gif';
			const solid = backgroundValue() !== null;
			fields.fps.hidden = still;
			fields.format.hidden = still;
			[ fields.colourDither, fields.alphaThreshold, fields.alphaDither ].forEach( ( f ) => {
				f.hidden = !gifOnly;
			} );
			alphaThreshold.disabled = alphaDither.disabled = solid;
			sizeText.textContent = msg( 'spine-export-scale-size', ...sizeNow() );
		}

		// The dialog's values, validated; background is a CSS colour or null.
		function current() {
			const v = settings.clamp( {
				format: still ? 'png' : format.value, fps: +fps.value, scale: scale.value, crop: crop.checked,
				samples: +aa.value, colourDither: colourDither.value, alphaThreshold: alphaThreshold.value,
				alphaDither: alphaDither.value
			} );
			v.background = backgroundValue();
			return v;
		}

		// Pixel size of the skeleton bounds at the chosen scale (the crop can only make it smaller).
		function sizeNow() {
			const v = current();
			const size = scaledSize( view.bounds, v.scale, maxEdge( scene.gl, v.samples ) );
			return [ size.width, size.height ];
		}

		function show( v ) {
			format.value = v.format === 'png' ? 'gif' : v.format;
			fps.value = String( v.fps );
			scale.value = v.scale;
			crop.checked = v.crop;
			aa.value = String( v.samples );
			colourDither.value = v.colourDither;
			alphaThreshold.value = v.alphaThreshold;
			alphaDither.value = v.alphaDither;
			note();
		}

		// Remember everything but the background; Save PNG leaves the loop format alone.
		function remember( v ) {
			try {
				const keep = still ? readSaved().format : v.format;
				const stored = Object.assign( {}, v, { format: keep } );
				delete stored.background;
				localStorage.setItem( STORAGE_KEY, JSON.stringify( stored ) );
			} catch ( e ) {
				// Storage may be blocked; the dialog works without it.
			}
		}

		function end() {
			dialog.close();
			dialog.remove();
		}

		close.type = 'button';
		close.setAttribute( 'aria-label', msg( 'spine-close' ) );
		close.addEventListener( 'click', () => {
			if ( controller ) {
				controller.abort();
			}
			end();
		} );
		const title = make( 'h2', 'cdx-dialog__header__title', msg( 'spine-export-title' ) );
		box.setAttribute( 'role', 'dialog' );
		box.setAttribute( 'aria-modal', 'true' );
		box.setAttribute( 'aria-labelledby', 'spine-export-title' );
		title.id = 'spine-export-title';
		head.append( make( 'div', 'cdx-dialog__header__title-group' ), close );
		head.firstChild.append( title );
		const fields = {
			format: field( msg( 'spine-export-format' ), format ),
			fps: field( msg( 'spine-export-fps' ), fps ),
			scale: field( msg( 'spine-export-scale' ), scale, sizeText ),
			crop: field( msg( 'spine-export-crop' ), crop ),
			aa: field( msg( 'spine-export-aa' ), aa ),
			colourDither: field( msg( 'spine-export-colour-dither' ), colourDither ),
			alphaThreshold: field( msg( 'spine-export-alpha-threshold' ), alphaThreshold ),
			alphaDither: field( msg( 'spine-export-alpha-dither' ), alphaDither ),
			background: field( msg( 'spine-export-background' ), bg, color )
		};
		fields.background.classList.add( 'spine-export-wide' );
		const reset = make( 'button', 'cdx-button spine-export-reset', msg( 'spine-export-reset' ) );
		reset.type = 'button';
		body.append( ...Object.values( fields ), reset );
		[ format, fps, scale, crop, aa, colourDither, alphaThreshold, alphaDither ].forEach( ( control ) => {
			control.addEventListener( 'change', () => {
				// Show what the export will use: out-of-range numbers snap into range.
				show( current() );
			} );
		} );
		reset.addEventListener( 'click', () => {
			try {
				localStorage.removeItem( STORAGE_KEY );
			} catch ( e ) {
				// ignore
			}
			bg.value = 'transparent';
			show( Object.assign( settings.defaults(), { format: still ? 'png' : 'gif' } ) );
		} );
		bg.addEventListener( 'change', note );
		color.addEventListener( 'input', () => {
			bg.value = 'custom';
			note();
		} );

		start.type = 'button';
		cancel.type = 'button';
		progress.hidden = true;
		start.addEventListener( 'click', () => {
			const opts = current();
			opts.time = time;
			remember( opts );
			controller = new AbortController();
			start.disabled = true;
			progress.hidden = false;
			status.textContent = '';
			status.removeAttribute( 'role' );
			run( ctx, scene, view, opts, controller.signal, ( p ) => {
				status.textContent = msg( 'spine-export-progress', Math.round( p * 100 ) );
			} ).then( ( result ) => {
				download( result.blob, ctx.name + '.' + extensions[ opts.format ] );
				if ( result.samples >= opts.samples ) {
					end();
					return;
				}
				// Fewer samples than asked: say so instead of closing (not an error).
				status.textContent = msg( 'spine-export-aa-used', result.samples );
				status.setAttribute( 'role', 'status' );
				start.disabled = false;
				progress.hidden = true;
			}, ( e ) => {
				status.textContent = e.name === 'AbortError' ? '' :
					msg( e.key || 'spine-export-failed', e.message );
				status.setAttribute( 'role', 'alert' );
				start.disabled = false;
				progress.hidden = true;
			} );
		} );
		// Cancel stops a save in progress; otherwise it closes the dialog.
		cancel.addEventListener( 'click', () => {
			if ( start.disabled ) {
				controller.abort();
			} else {
				end();
			}
		} );
		progress.append( make( 'div', 'cdx-progress-bar__bar' ) );
		progress.setAttribute( 'role', 'progressbar' );
		progress.setAttribute( 'aria-label', msg( 'spine-export-title' ) );
		actions.append( start, cancel );
		footer.append( actions );
		body.append( notes, progress, status );
		box.append( head, body, footer );
		dialog.append( box );
		dialog.addEventListener( 'click', ( e ) => {
			if ( e.target === dialog && !start.disabled ) {
				end();
			}
		} );
		dialog.addEventListener( 'close', () => {
			if ( controller ) {
				controller.abort();
			}
		} );
		document.body.appendChild( dialog );
		note();
		dialog.showModal();
	}

	if ( typeof module !== 'undefined' && module.exports ) {
		module.exports = { timing, settings, scaledSize, unionBox, padBox, alphaKeep, alphaMask, ditherIndex, open };
	}
	if ( typeof mw !== 'undefined' ) {
		mw.spine = mw.spine || {};
		mw.spine.exporter = { open, snapshot };
	}
} )();
