/**
 * Export of the player's current animation: PNG, APNG, WebP, GIF and WebM, modelled on SKeyDB
 * (research E12). Frames are drawn into an off-screen framebuffer on the player's own GL
 * context, read back, and encoded; the skeleton and atlas data are never written out.
 */
/* eslint-disable compat/compat -- MediaRecorder and AbortController are feature-detected or only used here */
const apng = require( './apng.js' );
const webp = require( './webp.js' );
const gif = require( './gif.js' );
const density = require( './density.js' );
const timing = require( './timing.js' );

const MAX_EDGE = 2048;
const WEBM_START_TIMEOUT_MS = 8000;
const SAMPLES = 24;

function msg( key, ...args ) {
	return mw.message( key, ...args ).text();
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
		// Bounds of the whole clip and the texel density of what is visible.
		measure: () => {
			const estimator = density.createDensityEstimator( { regionTakesBone: ctx.branch === '3.8' } );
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
				estimator.sample( skeleton );
			}
			poseAt( entry.getAnimationTime() );
			if ( !isFinite( x0 ) ) {
				throw new Error( 'Nothing to draw' );
			}
			const bounds = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
			const edge = Math.min( MAX_EDGE, gl.getParameter( gl.MAX_TEXTURE_SIZE ) );
			return {
				bounds,
				native: density.nativeSize( bounds.width, bounds.height, estimator.read(), edge )
			};
		},
		// Draw the pose at clipTime into the currently bound framebuffer.
		draw: ( clipTime, bounds, width, height ) => {
			const renderer = player.sceneRenderer;
			const camera = renderer.camera;
			poseAt( clipTime );
			camera.viewportWidth = width;
			camera.viewportHeight = height;
			camera.position.x = bounds.x + bounds.width / 2;
			camera.position.y = bounds.y + bounds.height / 2;
			camera.zoom = Math.max( bounds.width / width, bounds.height / height );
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
 * Off-screen target: a framebuffer on the player's GL context and a 2D canvas that receives
 * the un-premultiplied pixels, over the background colour when there is one.
 *
 * @param {WebGLRenderingContext} gl
 * @param {number} width
 * @param {number} height
 * @param {string|null} background CSS colour or null for transparent
 * @return {Object}
 */
function createOutput( gl, width, height, background ) {
	const canvas = document.createElement( 'canvas' );
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext( '2d', { alpha: background === null } );
	const image = context.createImageData( width, height );
	const pixels = new Uint8Array( image.data.length );
	const sprite = background ? document.createElement( 'canvas' ).getContext( '2d' ) : context;
	if ( background ) {
		sprite.canvas.width = width;
		sprite.canvas.height = height;
	}
	const framebuffer = gl.createFramebuffer();
	const texture = gl.createTexture();

	function dispose() {
		gl.deleteFramebuffer( framebuffer );
		gl.deleteTexture( texture );
	}

	gl.bindTexture( gl.TEXTURE_2D, texture );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
	gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
	gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null );
	gl.bindTexture( gl.TEXTURE_2D, null );
	gl.bindFramebuffer( gl.FRAMEBUFFER, framebuffer );
	gl.framebufferTexture2D( gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0 );
	const complete = gl.checkFramebufferStatus( gl.FRAMEBUFFER ) === gl.FRAMEBUFFER_COMPLETE;
	gl.bindFramebuffer( gl.FRAMEBUFFER, null );
	if ( !complete ) {
		dispose();
		throw new Error( 'The browser could not create an export target' );
	}

	return {
		canvas,
		dispose,
		paint: ( draw ) => {
			gl.bindFramebuffer( gl.FRAMEBUFFER, framebuffer );
			try {
				gl.viewport( 0, 0, width, height );
				draw();
				gl.readPixels( 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels );
			} finally {
				gl.bindFramebuffer( gl.FRAMEBUFFER, null );
				gl.viewport( 0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight );
			}
			// WebGL reads from the bottom and stores blended RGB premultiplied by alpha.
			const stride = width * 4;
			for ( let y = 0; y < height; y++ ) {
				const row = y * stride;
				const sourceRow = ( height - 1 - y ) * stride;
				for ( let x = 0; x < stride; x += 4 ) {
					const from = sourceRow + x;
					const alpha = pixels[ from + 3 ];
					const scale = alpha ? 255 / alpha : 0;
					image.data[ row + x ] = pixels[ from ] * scale;
					image.data[ row + x + 1 ] = pixels[ from + 1 ] * scale;
					image.data[ row + x + 2 ] = pixels[ from + 2 ] * scale;
					image.data[ row + x + 3 ] = alpha;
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
async function exportGif( canvas, transparent, duration, fps, paint, signal, onProgress ) {
	const count = timing.frameCount( duration, fps );
	const context = canvas.getContext( '2d' );
	const encoder = gif.createGif( canvas.width, canvas.height, transparent );
	for ( let i = 0; i < count; i++ ) {
		check( signal );
		paint( i / fps );
		encoder.add(
			context.getImageData( 0, 0, canvas.width, canvas.height ).data,
			timing.frameDelayCs( i, count, fps, duration )
		);
		if ( encoder.size() > timing.MAX_BYTES ) {
			throw keyed( 'spineviewer-export-too-large' );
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
			throw keyed( 'spineviewer-export-too-large' );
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
					finish( keyed( 'spineviewer-export-hidden-tab' ) );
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
 * @param {Object} opts format, width, height, fps, background, time (PNG only)
 * @param {AbortSignal} signal
 * @param {Function} onProgress Called with 0..1
 * @return {Promise<Blob>}
 */
async function run( ctx, scene, view, opts, signal, onProgress ) {
	const out = createOutput( scene.gl, opts.width, opts.height, opts.background );
	const duration = timing.outputDuration( scene.duration, ctx.speed );
	// Output time to pose: the player plays the clip at ctx.speed.
	const paint = ( outTime ) => out.paint( () => {
		scene.draw( outTime * ctx.speed, view.bounds, opts.width, opts.height );
	} );
	try {
		if ( opts.format === 'png' ) {
			paint( opts.time / ctx.speed );
			return await encodeCanvas( out.canvas, 'image/png' );
		}
		if ( duration > timing.MAX_SECONDS ) {
			throw keyed( 'spineviewer-export-too-long' );
		}
		if ( opts.format === 'webm' ) {
			return await recordWebm( out.canvas, getWebmMime(), duration, opts.fps, paint, signal, onProgress );
		}
		if ( opts.format === 'gif' ) {
			return await exportGif( out.canvas, opts.background === null, duration, opts.fps, paint,
				signal, onProgress );
		}
		return await exportAnimatedImage( out.canvas, opts.format, duration, opts.fps, paint, signal,
			onProgress );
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
 * @param {Object} ctx kind ("png" or "loop"), player, spine, branch, clip, speed, background,
 *  backgrounds, premultipliedAlpha, name
 */
function open( ctx ) {
	let scene, view;
	try {
		scene = createScene( ctx );
		view = scene.measure();
	} catch ( e ) {
		mw.notify( msg( 'spineviewer-export-failed', e.message ), { type: 'error' } );
		return;
	}
	const time = scene.currentTime();
	// Codex dialog markup (CSS only): the backdrop is the native <dialog>, so Esc and focus work.
	const dialog = make( 'dialog', 'cdx-dialog-backdrop spine-dialog' );
	const box = make( 'div', 'cdx-dialog cdx-dialog--dividers cdx-dialog--horizontal-actions' );
	const head = make( 'header', 'cdx-dialog__header cdx-dialog__header--default' );
	const close = make( 'button', 'cdx-button cdx-button--weight-quiet cdx-button--icon-only cdx-dialog__header__close-button', '×' );
	const body = make( 'div', 'cdx-dialog__body' );
	const footer = make( 'footer', 'cdx-dialog__footer cdx-dialog__footer--default' );
	const actions = make( 'div', 'cdx-dialog__footer__actions' );
	const notes = make( 'div', 'spine-export-notes' );
	const status = make( 'p', 'spine-export-status' );
	const progress = make( 'div', 'cdx-progress-bar cdx-progress-bar--block' );
	const start = make( 'button', 'cdx-button cdx-button--action-progressive cdx-button--weight-primary cdx-dialog__footer__primary-action', msg( 'spineviewer-export-start' ) );
	const cancel = make( 'button', 'cdx-button cdx-dialog__footer__default-action', msg( 'spineviewer-export-cancel' ) );
	let controller;

	const webmOk = !!getWebmMime();
	const format = select( [
		{ value: 'apng', label: 'APNG' },
		{ value: 'webp', label: 'WebP', disabled: true },
		{ value: 'gif', label: 'GIF' },
		{ value: 'webm', label: 'WebM', disabled: !webmOk }
	], 'apng' );
	checkWebpEncoding().then( ( ok ) => {
		format.options[ 1 ].disabled = !ok;
		note();
	} );
	const nativeLong = Math.max( view.native.width, view.native.height );
	const sizeOptions = [ {
		value: 'native',
		label: msg( 'spineviewer-export-size-native', view.native.width, view.native.height )
	} ].concat( [ 1024, 512, 256 ].filter( ( n ) => n < nativeLong ).map( ( n ) => ( {
		value: String( n ), label: n + ' px'
	} ) ) );
	const size = select( sizeOptions, 'native' );
	const fps = select( timing.FRAME_RATES.map( ( n ) => ( { value: String( n ), label: n + ' fps' } ) ), '30' );
	const bgOptions = [ 'transparent', 'light', 'dark', 'custom' ].map( ( k ) => ( {
		value: k, label: msg( 'spineviewer-background-' + k )
	} ) );
	const matching = Object.keys( ctx.backgrounds ).find( ( k ) => ctx.backgrounds[ k ] === ctx.background );
	const bg = select( bgOptions, matching || 'custom' );
	const color = make( 'input', 'spine-color' );
	color.type = 'color';
	color.setAttribute( 'aria-label', msg( 'spineviewer-background-custom' ) );
	color.value = /^#[0-9a-f]{6}$/i.test( ctx.background || '' ) ? ctx.background : '#ffffff';

	function backgroundValue() {
		return bg.value === 'custom' ? color.value : ctx.backgrounds[ bg.value ];
	}

	// WebM keeps alpha only in some browsers, so it needs a background (research E12).
	function note() {
		format.options[ 3 ].disabled = !webmOk || backgroundValue() === null;
		if ( format.options[ format.selectedIndex ].disabled ) {
			format.value = 'apng';
		}
		const reasons = [];
		if ( format.options[ 1 ].disabled ) {
			reasons.push( 'spineviewer-export-webp-browser' );
		}
		if ( !webmOk ) {
			reasons.push( 'spineviewer-export-webm-browser' );
		} else if ( format.options[ 3 ].disabled ) {
			reasons.push( 'spineviewer-export-webm-background' );
		}
		notes.replaceChildren( ...( ctx.kind === 'png' ? [] : reasons ).map( ( k ) => message( 'warning', msg( k ) ) ) );
	}

	function end() {
		dialog.close();
		dialog.remove();
	}

	close.type = 'button';
	close.setAttribute( 'aria-label', msg( 'spineviewer-close' ) );
	close.addEventListener( 'click', () => {
		if ( controller ) {
			controller.abort();
		}
		end();
	} );
	const title = make( 'h2', 'cdx-dialog__header__title', msg( 'spineviewer-export-title' ) );
	box.setAttribute( 'role', 'dialog' );
	box.setAttribute( 'aria-modal', 'true' );
	box.setAttribute( 'aria-labelledby', 'spine-export-title' );
	title.id = 'spine-export-title';
	head.append( make( 'div', 'cdx-dialog__header__title-group' ), close );
	head.firstChild.append( title );
	if ( ctx.kind !== 'png' ) {
		body.append( field( msg( 'spineviewer-export-format' ), format ), field( msg( 'spineviewer-export-fps' ), fps ) );
	}
	body.append( field( msg( 'spineviewer-export-size' ), size ), field( msg( 'spineviewer-export-background' ), bg, color ) );
	bg.addEventListener( 'change', note );
	color.addEventListener( 'input', () => {
		bg.value = 'custom';
		note();
	} );

	start.type = 'button';
	cancel.type = 'button';
	progress.hidden = true;
	start.addEventListener( 'click', () => {
		const f = ctx.kind === 'png' ? 'png' : format.value;
		const edge = size.value === 'native' ? nativeLong : +size.value;
		const scale = edge / nativeLong;
		const opts = {
			format: f,
			fps: +fps.value,
			background: backgroundValue(),
			time,
			width: Math.max( 1, Math.round( view.native.width * scale ) ),
			height: Math.max( 1, Math.round( view.native.height * scale ) )
		};
		controller = new AbortController();
		start.disabled = true;
		progress.hidden = false;
		status.textContent = '';
		status.removeAttribute( 'role' );
		run( ctx, scene, view, opts, controller.signal, ( p ) => {
			status.textContent = msg( 'spineviewer-export-progress', Math.round( p * 100 ) );
		} ).then( ( blob ) => {
			download( blob, ctx.name + '.' + extensions[ f ] );
			end();
		}, ( e ) => {
			status.textContent = e.name === 'AbortError' ? '' :
				msg( e.key || 'spineviewer-export-failed', e.message );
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
	progress.setAttribute( 'aria-label', msg( 'spineviewer-export-title' ) );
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

module.exports = { open };
