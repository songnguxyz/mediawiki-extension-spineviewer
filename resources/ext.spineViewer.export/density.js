/**
 * Texel density of the visible artwork, ported from SKeyDB sprite-density.ts (MIT, see apng.js
 * for the notice). The runtime classes are not imported: attachments are told apart by shape,
 * so one file serves the 3.8, 4.1 and 4.2 builds.
 */
const regionTriangles = [ 0, 1, 2, 2, 3, 0 ];
const BINS_PER_OCTAVE = 16;

/**
 * Estimate how densely the visible artwork can be sampled, in atlas pixels per world unit.
 *
 * @param {Object} [options]
 * @param {boolean} [options.regionTakesBone] 3.8 RegionAttachment.computeWorldVertices
 *  wants the bone; 4.x wants the slot
 * @return {{sample: Function, read: Function}}
 */
function createDensityEstimator( options ) {
	const regionTakesBone = !!( options && options.regionTakesBone );
	const bins = new Map();
	const vertices = [];
	let totalWeight = 0;

	function sample( skeleton ) {
		skeleton.drawOrder.forEach( ( slot ) => {
			const attachment = slot.attachment;
			// 3.8 bones have no "active"; blend mode 0 is Normal in every branch.
			if ( !attachment || slot.bone.active === false || slot.color.a <= 0 ||
				slot.data.blendMode !== 0 || !( attachment.color.a > 0 ) ) {
				return;
			}
			let triangles;
			if ( attachment.triangles ) {
				attachment.computeWorldVertices( slot, 0, attachment.worldVerticesLength, vertices, 0, 2 );
				triangles = attachment.triangles;
			} else if ( attachment.offset ) {
				attachment.computeWorldVertices( regionTakesBone ? slot.bone : slot, vertices, 0, 2 );
				triangles = regionTriangles;
			} else {
				return;
			}
			if ( !attachment.region || !attachment.region.page ) {
				return;
			}
			const { width, height } = attachment.region.page;
			const uvs = attachment.uvs;
			for ( let i = 0; i < triangles.length; i += 3 ) {
				const a = 2 * triangles[ i ];
				const b = 2 * triangles[ i + 1 ];
				const c = 2 * triangles[ i + 2 ];
				const u1 = ( uvs[ b ] - uvs[ a ] ) * width;
				const v1 = ( uvs[ b + 1 ] - uvs[ a + 1 ] ) * height;
				const u2 = ( uvs[ c ] - uvs[ a ] ) * width;
				const v2 = ( uvs[ c + 1 ] - uvs[ a + 1 ] ) * height;
				const determinant = u1 * v2 - u2 * v1;
				if ( Math.abs( determinant ) < 1 ) {
					continue;
				}
				const x1 = vertices[ b ] - vertices[ a ];
				const y1 = vertices[ b + 1 ] - vertices[ a + 1 ];
				const x2 = vertices[ c ] - vertices[ a ];
				const y2 = vertices[ c + 1 ] - vertices[ a + 1 ];
				// Largest stretch of the affine mapping from atlas pixels to the posed triangle.
				const xx = ( x1 * v2 - x2 * v1 ) / determinant;
				const yx = ( y1 * v2 - y2 * v1 ) / determinant;
				const xy = ( x2 * u1 - x1 * u2 ) / determinant;
				const yy = ( y2 * u1 - y1 * u2 ) / determinant;
				const stretch = ( Math.hypot( xx + yy, yx - xy ) + Math.hypot( xx - yy, yx + xy ) ) / 2;
				if ( !( stretch > 0 ) || !Number.isFinite( stretch ) ) {
					continue;
				}
				const bin = Math.floor( -Math.log2( stretch ) * BINS_PER_OCTAVE );
				// Weight by source area so a tiny patch stretched across the stage counts little.
				const weight = Math.abs( determinant ) * slot.color.a * attachment.color.a;
				bins.set( bin, ( bins.get( bin ) || 0 ) + weight );
				totalWeight += weight;
			}
		} );
	}

	return {
		sample,
		read: () => {
			// The lower fifth of the distribution can include small or briefly stretched details.
			let remaining = totalWeight * 0.2;
			const sorted = Array.from( bins ).sort( ( x, y ) => x[ 0 ] - y[ 0 ] );
			for ( const [ bin, weight ] of sorted ) {
				remaining -= weight;
				if ( remaining <= 0 ) {
					return Math.pow( 2, bin / BINS_PER_OCTAVE );
				}
			}
			return 1;
		}
	};
}

/**
 * Native export size: framed bounds times density, long edge capped.
 *
 * @param {number} width Bounds width in world units
 * @param {number} height Bounds height in world units
 * @param {number} density Pixels per world unit
 * @param {number} maxEdge Longest edge allowed
 * @return {{width: number, height: number}}
 */
function nativeSize( width, height, density, maxEdge ) {
	const w = Math.max( 1, width * density );
	const h = Math.max( 1, height * density );
	const scale = Math.min( 1, maxEdge / Math.max( w, h ) );
	return { width: Math.max( 1, Math.round( w * scale ) ), height: Math.max( 1, Math.round( h * scale ) ) };
}

module.exports = { createDensityEstimator, nativeSize };
