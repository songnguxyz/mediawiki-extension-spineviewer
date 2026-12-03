/**
 * Export timing and limits (research E12). Pure, so QUnit can test it.
 */
const MAX_SECONDS = 30;
const MAX_BYTES = 96 * 1024 * 1024;
const MAX_PENDING_BYTES = 16 * 1024 * 1024;
const FRAME_RATES = [ 12, 24, 30 ];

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

module.exports = {
	MAX_SECONDS, MAX_BYTES, MAX_PENDING_BYTES, FRAME_RATES,
	outputDuration, frameCount, frameDelay, frameDelayCs, batchSize
};
