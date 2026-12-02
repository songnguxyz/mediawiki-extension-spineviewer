/**
 * Zoom and pan of the player's stage, applied through the runtime's scene camera so the
 * picture stays sharp. Wheel, mouse drag, touch pinch and drag, as in SKeyDB
 * (https://github.com/dansa/SKeyDB), src/features/database/sprite/useSpriteViewport.ts,
 * ported from React and TypeScript to plain DOM and ES2017.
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
const h = require( './helpers.js' );

const FITTED = { zoom: 1, x: 0, y: 0 };

function touchGesture( event ) {
	const [ first, second ] = Array.from( event.touches );
	if ( !first ) {
		return undefined;
	}
	if ( !second ) {
		return { ids: String( first.identifier ), x: first.clientX, y: first.clientY, distance: 0 };
	}
	return {
		ids: first.identifier + ',' + second.identifier,
		x: ( first.clientX + second.clientX ) / 2,
		y: ( first.clientY + second.clientY ) / 2,
		distance: Math.hypot( first.clientX - second.clientX, first.clientY - second.clientY )
	};
}

/**
 * Make the runtime draw the skeleton through the stage's view. Every frame the player sets
 * the camera to fit the skeleton and then calls begin(), so the view is applied there.
 * Export draws on the same renderer: it sets s.exporting to get the unzoomed camera.
 *
 * @param {Object} s Player state: view, exporting
 * @param {Object} player A runtime SpinePlayer
 */
function install( s, player ) {
	const renderer = player.sceneRenderer;
	const begin = renderer.begin;
	renderer.begin = function () {
		const v = s.view;
		if ( !s.exporting ) {
			const camera = this.camera;
			// Canvas pixels per CSS pixel, since the camera works in canvas pixels
			const k = player.canvas.width / ( player.canvas.clientWidth || 1 );
			// At 100% the skeleton fits between the control rows (s.pad: their heights in CSS pixels)
			const pad = s.pad || { top: 0, bottom: 0 };
			const height = player.canvas.clientHeight || 1;
			camera.zoom /= v.zoom * Math.max( 0.3, ( height - pad.top - pad.bottom ) / height );
			camera.position.x -= v.x * k * camera.zoom;
			camera.position.y += ( v.y + ( pad.top - pad.bottom ) / 2 ) * k * camera.zoom;
		}
		return begin.apply( this, arguments );
	};
}

/**
 * Wheel (only once the stage has focus, so the page still scrolls), mouse drag, touch,
 * double click and keys on the stage element.
 *
 * @param {Object} s Player state with stage and view
 * @param {Function} onChange Called after s.view changed
 */
function bind( s, onChange ) {
	const stage = s.stage;
	let drag = null;
	let touch;

	const set = ( view ) => {
		s.view = view;
		onChange();
	};
	const center = () => {
		const b = stage.getBoundingClientRect();
		return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
	};

	stage.addEventListener( 'pointerdown', ( e ) => {
		if ( e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary ) {
			return;
		}
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
		stage.setPointerCapture( e.pointerId );
	} );
	stage.addEventListener( 'pointermove', ( e ) => {
		if ( drag && drag.id === e.pointerId ) {
			set( { zoom: s.view.zoom, x: s.view.x + e.clientX - drag.x, y: s.view.y + e.clientY - drag.y } );
			drag.x = e.clientX;
			drag.y = e.clientY;
		}
	} );
	const end = ( e ) => {
		if ( drag && drag.id === e.pointerId ) {
			drag = null;
		}
	};
	stage.addEventListener( 'pointerup', end );
	stage.addEventListener( 'pointercancel', end );
	stage.addEventListener( 'dblclick', () => set( FITTED ) );

	stage.addEventListener( 'wheel', ( e ) => {
		if ( document.activeElement !== stage || e.ctrlKey || e.metaKey || e.shiftKey ||
			!e.deltaY || Math.abs( e.deltaX ) > Math.abs( e.deltaY ) ) {
			return;
		}
		e.preventDefault();
		const c = center();
		const at = { x: e.clientX - c.x, y: e.clientY - c.y };
		const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
		set( h.transformView( s.view, Math.exp( -e.deltaY * unit * 0.0015 ), at, at ) );
	}, { passive: false } );

	// One finger scrolls the page while the view is fitted; two fingers always zoom and move.
	const track = ( e ) => {
		touch = touchGesture( e );
	};
	stage.addEventListener( 'touchstart', track, { passive: true } );
	stage.addEventListener( 'touchend', track, { passive: true } );
	stage.addEventListener( 'touchcancel', track, { passive: true } );
	stage.addEventListener( 'touchmove', ( e ) => {
		const previous = touch;
		const next = touchGesture( e );
		touch = next;
		if ( !previous || !next || previous.ids !== next.ids || !e.cancelable ) {
			return;
		}
		const pinch = previous.distance > 0 && next.distance > 0;
		if ( !pinch && s.view.zoom <= 1 ) {
			return;
		}
		e.preventDefault();
		const c = center();
		set( h.transformView(
			s.view,
			pinch ? next.distance / previous.distance : 1,
			{ x: previous.x - c.x, y: previous.y - c.y },
			{ x: next.x - c.x, y: next.y - c.y }
		) );
	}, { passive: false } );

	stage.addEventListener( 'keydown', ( e ) => {
		if ( e.target !== stage || e.ctrlKey || e.metaKey || e.altKey ) {
			return;
		}
		const pan = { ArrowLeft: [ 24, 0 ], ArrowRight: [ -24, 0 ], ArrowUp: [ 0, 24 ], ArrowDown: [ 0, -24 ] }[ e.key ];
		if ( pan ) {
			set( { zoom: s.view.zoom, x: s.view.x + pan[ 0 ], y: s.view.y + pan[ 1 ] } );
		} else if ( e.key === '+' || e.key === '=' || e.key === '-' ) {
			set( Object.assign( {}, s.view, { zoom: h.clampZoom( s.view.zoom * ( e.key === '-' ? 0.8 : 1.25 ) ) } ) );
		} else if ( e.key === '0' ) {
			set( FITTED );
		} else {
			return;
		}
		e.preventDefault();
	} );
}

module.exports = { FITTED, install, bind };
