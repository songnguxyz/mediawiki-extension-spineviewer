/**
 * Pure helpers of the Spine player: no DOM, no runtime, so QUnit can test them.
 *
 * clampZoom() and transformView() are adapted from SKeyDB (https://github.com/dansa/SKeyDB),
 * src/features/database/sprite/useSpriteViewport.ts, ported from TypeScript to ES2017.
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
( function () {
	'use strict';

	/** Background choices of the picker; null is transparent. Custom takes the picked colour. */
	const BACKGROUNDS = { transparent: null, light: '#ffffff', dark: '#202122' };

	function parseList( str ) {
		return String( str || '' ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
	}

	/**
	 * Clips the pickers offer: not hidden by the map's regexes, narrowed and ordered by
	 * animations= when given.
	 *
	 * @param {string[]} all Clip names of the skeleton
	 * @param {string[]} [hide] Regex sources
	 * @param {string[]} [list] animations= entries
	 * @return {string[]}
	 */
	function visibleClips( all, hide, list ) {
		const res = ( hide || [] ).map( ( h ) => {
			try {
				return new RegExp( h );
			} catch ( e ) {
				return null;
			}
		} ).filter( Boolean );
		const shown = all.filter( ( n ) => !res.some( ( re ) => re.test( n ) ) );
		return list && list.length ? list.filter( ( n ) => shown.includes( n ) ) : shown;
	}

	/**
	 * Clip on load: the requested one if offered, else idle, else the first offered.
	 *
	 * @param {string[]} clips Offered clips
	 * @param {string} [wanted] animation=
	 * @return {string|undefined}
	 */
	function defaultClip( clips, wanted ) {
		if ( wanted && clips.includes( wanted ) ) {
			return wanted;
		}
		return clips.includes( 'idle' ) ? 'idle' : clips[ 0 ];
	}

	/**
	 * Group clips by the text before the first "/", ungrouped first, groups in first-seen order.
	 *
	 * @param {string[]} clips
	 * @return {Array<{label: ?string, clips: string[]}>}
	 */
	function groupClips( clips ) {
		const ungrouped = [];
		const groups = [];
		const byLabel = {};
		clips.forEach( ( name ) => {
			const slash = name.indexOf( '/' );
			if ( slash <= 0 ) {
				ungrouped.push( name );
				return;
			}
			const label = name.slice( 0, slash );
			if ( !Object.prototype.hasOwnProperty.call( byLabel, label ) ) {
				byLabel[ label ] = { label: label, clips: [] };
				groups.push( byLabel[ label ] );
			}
			byLabel[ label ].clips.push( name );
		} );
		return ( ungrouped.length ? [ { label: null, clips: ungrouped } ] : [] ).concat( groups );
	}

	/**
	 * Entries of the set picker; empty when there is nothing to pick.
	 *
	 * @param {Object[]} sets data-spine sets
	 * @return {Array<{value: string, label: string, title: string, disabled: boolean}>}
	 */
	function setOptions( sets ) {
		if ( !sets || sets.length < 2 ) {
			return [];
		}
		const words = sets.map( ( s ) => s.name.split( ' ' ) );
		// How many words all names share at the start, then at the end (without overlapping).
		const shared = ( lists ) => {
			const first = lists[ 0 ];
			const i = first.findIndex( ( word, n ) => lists.some( ( w ) => w[ n ] !== word ) );
			return i < 0 ? first.length : i;
		};
		const head = shared( words );
		const tail = shared( words.map( ( w ) => w.slice( head ).reverse() ) );
		// Only what differs between the sets ("default", "portrait"); the full name is the tooltip.
		return sets.map( ( s, i ) => ( {
			value: String( i ),
			label: words[ i ].slice( head, words[ i ].length - tail ).join( ' ' ) || s.name,
			title: s.name,
			disabled: !!s.error
		} ) );
	}

	/**
	 * Skins of a dress-up rig: "group/name" skins grouped by what comes before the last "/".
	 * Skins without a slash form the group named "" (e.g. "default"). Groups keep first-seen
	 * order, plain skins first. Empty when no skin has a group, so such rigs keep a plain picker.
	 *
	 * @param {string[]} names Skin names of the skeleton
	 * @return {Array<{name: string, skins: Array<{value: string, label: string}>}>}
	 */
	function groupSkins( names ) {
		const groups = [];
		const byName = {};
		names.forEach( ( value ) => {
			const slash = value.lastIndexOf( '/' );
			const name = slash > 0 ? value.slice( 0, slash ) : '';
			if ( !Object.prototype.hasOwnProperty.call( byName, name ) ) {
				byName[ name ] = { name: name, skins: [] };
				groups.push( byName[ name ] );
			}
			byName[ name ].skins.push( { value: value, label: slash > 0 ? value.slice( slash + 1 ) : value } );
		} );
		groups.sort( ( a, b ) => ( a.name === '' ? 0 : 1 ) - ( b.name === '' ? 0 : 1 ) );
		return groups.some( ( g ) => g.name !== '' ) ? groups : [];
	}

	/**
	 * Skins to merge, in order: "default" if the skeleton has it, then the pick of each group in
	 * group order (later skins win). Picks are skin names by group name; '' or missing is none.
	 *
	 * @param {string[]} names Skin names of the skeleton
	 * @param {Array<{name: string}>} groups From groupSkins()
	 * @param {Object} picks
	 * @return {string[]}
	 */
	function skinCombo( names, groups, picks ) {
		const out = names.includes( 'default' ) ? [ 'default' ] : [];
		groups.forEach( ( g ) => {
			const pick = picks[ g.name ];
			if ( pick && names.includes( pick ) && !out.includes( pick ) ) {
				out.push( pick );
			}
		} );
		return out;
	}

	const MIN_ZOOM = 0.5;
	const MAX_ZOOM = 8;

	function clampZoom( zoom ) {
		return Math.min( MAX_ZOOM, Math.max( MIN_ZOOM, zoom ) );
	}

	/**
	 * Zoom by a factor while a point of the stage follows the pointer (wheel, pinch, drag).
	 *
	 * @param {{zoom: number, x: number, y: number}} view x and y are screen pixels from the center
	 * @param {number} multiplier Zoom factor, clamped to the zoom range
	 * @param {{x: number, y: number}} from Point before, in pixels from the center
	 * @param {{x: number, y: number}} to Point after
	 * @return {{zoom: number, x: number, y: number}}
	 */
	function transformView( view, multiplier, from, to ) {
		const zoom = clampZoom( view.zoom * multiplier );
		const ratio = zoom / view.zoom;
		return {
			zoom: zoom,
			x: to.x - ( from.x - view.x ) * ratio,
			y: to.y - ( from.y - view.y ) * ratio
		};
	}

	function accessibleName( character, clip ) {
		return character + ' – ' + clip;
	}

	// Reduced motion starts on the first frame unless the reader pressed "Load animation".
	function startsPaused( reduced, forced ) {
		return !!reduced && !forced;
	}

	/**
	 * Config for new spine.SpinePlayer(), with the names all three runtime branches share.
	 * The player asks for <atlas dir>/<page>; rawDataURIs maps that to the texture URL.
	 *
	 * @param {Object} set A data-spine set
	 * @param {Object} [opts] animation, animations, skin, success, error
	 * @return {Object}
	 */
	function buildConfig( set, opts ) {
		opts = opts || {};
		const dir = set.atlas.slice( 0, set.atlas.lastIndexOf( '/' ) );
		const raw = {};
		Object.keys( set.textures || {} ).forEach( ( page ) => {
			raw[ dir + '/' + page ] = set.textures[ page ];
			raw[ page ] = set.textures[ page ];
		} );
		const cfg = {
			atlasUrl: set.atlas,
			rawDataURIs: raw,
			showControls: false,
			alpha: true,
			backgroundColor: '#00000000',
			premultipliedAlpha: !!set.pma,
			success: opts.success,
			error: opts.error
		};
		cfg[ /\.json$/i.test( set.skel.split( '?' )[ 0 ] ) ? 'jsonUrl' : 'skelUrl' ] = set.skel;
		[ 'animation', 'animations', 'skin' ].forEach( ( k ) => {
			if ( opts[ k ] && ( k !== 'animations' || opts[ k ].length ) ) {
				cfg[ k ] = opts[ k ];
			}
		} );
		return cfg;
	}

	/**
	 * Page-level list of running players (FR-018). start() returns the ids that must wait
	 * because the cap is reached: the least recently started ones.
	 *
	 * @param {number} max
	 * @return {Object}
	 */
	function createCap( max ) {
		let running = [];
		return {
			start: ( id ) => {
				running = running.filter( ( r ) => r !== id );
				running.push( id );
				const evicted = running.slice( 0, Math.max( 0, running.length - max ) );
				running = running.slice( evicted.length );
				return evicted;
			},
			stop: ( id ) => {
				running = running.filter( ( r ) => r !== id );
			}
		};
	}

	module.exports = {
		BACKGROUNDS, parseList, visibleClips, defaultClip, groupClips, setOptions, groupSkins, skinCombo,
		accessibleName, startsPaused, buildConfig, createCap, clampZoom, transformView,
		MIN_ZOOM, MAX_ZOOM
	};
}() );
