/**
 * Pure helpers of the upload page: name derivation and the preview set. No DOM, QUnit-testable.
 */

// Character name minus the game's suffix (" Cookie"); the whole name when nothing would be left.
function deriveName( character, dropSuffix ) {
	const name = String( character || '' ).trim();
	const suffix = dropSuffix || '';
	if ( suffix && name.length > suffix.length && name.endsWith( suffix ) ) {
		return name.slice( 0, -suffix.length ).trim();
	}
	return name;
}

// The map keys are DB prefixes ("Crk_"); the form may carry either that or "Crk".
function suffixFor( dropSuffixes, game ) {
	const key = String( game || '' ).replace( /_$/, '' );
	return ( dropSuffixes && ( dropSuffixes[ key ] || dropSuffixes[ key + '_' ] ) ) || '';
}

/**
 * Name field that follows the character until the uploader edits it; clearing it
 * follows the character again.
 *
 * @return {Object}
 */
function createNameTracker() {
	let override = '';
	let derived = '';
	return {
		setCharacter: ( character, dropSuffix ) => {
			derived = deriveName( character, dropSuffix );
			return override || derived;
		},
		edit: ( value ) => {
			override = String( value ).trim();
			return override || derived;
		}
	};
}

// Atlas pages: the first non-blank line and every non-blank line after a blank line.
function atlasPages( text ) {
	const pages = [];
	let first = true;
	text.split( /\r?\n/ ).forEach( ( line ) => {
		if ( !line.trim() ) {
			first = true;
		} else if ( first ) {
			pages.push( line.trim() );
			first = false;
		}
	} );
	return pages;
}

function pageNumber( name ) {
	const m = /\s(\d+)\.png$/i.exec( name );
	return m ? +m[ 1 ] : 1;
}

/**
 * Player data for the preview from the check step's files; textures follow atlas page order.
 *
 * @param {Array<{name: string, previewUrl: string}>} files
 * @param {string[]} pages Atlas page names
 * @param {string} atlasUrl
 * @return {Object} A data-spine set, or one with error when a part is missing
 */
function previewSet( files, pages, atlasUrl ) {
	const skel = files.find( ( f ) => /\.(skel|json)$/i.test( f.name ) );
	const pngs = files.filter( ( f ) => /\.png$/i.test( f.name ) )
		.sort( ( a, b ) => pageNumber( a.name ) - pageNumber( b.name ) );
	const textures = {};
	pages.forEach( ( page, i ) => {
		if ( pngs[ i ] ) {
			textures[ page ] = pngs[ i ].previewUrl;
		}
	} );
	return {
		name: skel ? skel.name : '',
		skel: skel && skel.previewUrl,
		atlas: atlasUrl,
		textures: textures,
		error: skel && Object.keys( textures ).length === pages.length ? undefined : 'incomplete'
	};
}

module.exports = { deriveName, suffixFor, createNameTracker, atlasPages, previewSet };
