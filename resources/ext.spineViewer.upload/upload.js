/**
 * Special:UploadSpine: stash the files, ask action=spineupload to check them, preview the set
 * with the normal player, then save. Enhances the form inside #spineviewer-upload.
 */
const names = require( './names.js' );

const root = document.getElementById( 'spineviewer-upload' );
const form = root && root.querySelector( 'form' );

function msg( key, ...args ) {
	return mw.message( key, ...args ).text();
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

// Form field by its plain name; HTMLForm may prefix it with "wp".
function field( name ) {
	return Array.prototype.find.call( form.elements, ( el ) => {
		const n = ( el.name || '' ).toLowerCase();
		return n === name || n === 'wp' + name;
	} );
}

// jQuery promise of mw.Api to a native one that rejects with an Error carrying the API's text.
// A stash upload that succeeded with warnings (a duplicate of a file already on the wiki) is
// rejected by mw.Api, but the file is stashed: that is what re-uploading the same set looks like.
function native( promise ) {
	return new Promise( ( resolve, reject ) => {
		promise.then( resolve, ( code, result ) => {
			if ( result && result.upload && result.upload.result === 'Success' && result.upload.filekey ) {
				resolve( result );
				return;
			}
			reject( new Error( ( result && result.error && result.error.info ) || String( code ) ) );
		} );
	} );
}

function main() {
	const api = new mw.Api();
	const tracker = names.createNameTracker();
	const suffixes = mw.config.get( 'wgSpineViewerDropSuffix' ) || {};
	const input = make( 'input' );
	const cls = 'cdx-button cdx-button--action-progressive';
	const checkBtn = make( 'button', cls + ' cdx-button--weight-primary', msg( 'spineviewer-upload-check' ) );
	const saveBtn = make( 'button', cls, msg( 'spineviewer-upload-save' ) );
	const out = make( 'div', 'spineviewer-upload-out' );
	let keys = null; // stash keys of the set; null until the picked files are stashed
	let filenames = []; // original names, in the order of keys (the stash does not keep them)

	input.type = 'file';
	input.multiple = true;
	input.accept = '.skel,.json,.atlas,.png';
	checkBtn.type = 'button';
	saveBtn.type = 'button';
	saveBtn.disabled = true;

	// Codex field: the native input is visually hidden inside a button-looking label.
	const pick = make( 'label', 'cdx-button spineviewer-upload-pick' );
	const count = make( 'span', 'spineviewer-upload-count', msg( 'spineviewer-upload-nofiles' ) );
	const label = make( 'div', 'cdx-field spineviewer-upload-files' );
	const caption = make( 'label', 'cdx-label__label' );
	const control = make( 'div', 'cdx-field__control' );
	input.id = 'spineviewer-upload-input';
	input.className = 'spineviewer-upload-input';
	caption.htmlFor = input.id;
	caption.append( make( 'span', 'cdx-label__label__text', msg( 'spineviewer-upload-files' ) ) );
	pick.append( input, make( 'span', '', msg( 'spineviewer-upload-choose' ) ) );
	count.setAttribute( 'aria-live', 'polite' );
	control.append( pick, count );
	label.append( make( 'div', 'cdx-label' ), control );
	label.firstChild.append( caption );
	// HTMLForm's License field has no Codex class of its own
	if ( field( 'license' ) ) {
		field( 'license' ).classList.add( 'cdx-select' );
	}
	const actions = make( 'div', 'spineviewer-upload-actions' );
	actions.append( checkBtn, saveBtn );
	form.append( label, actions );
	root.appendChild( out );

	function syncName() {
		const nameField = field( 'name' );
		if ( nameField ) {
			nameField.value = tracker.setCharacter(
				( field( 'character' ) || {} ).value,
				names.suffixFor( suffixes, ( field( 'game' ) || {} ).value )
			);
		}
	}

	[ 'game', 'character' ].forEach( ( n ) => {
		const el = field( n );
		if ( el ) {
			el.addEventListener( n === 'game' ? 'change' : 'input', syncName );
		}
	} );
	if ( field( 'name' ) ) {
		field( 'name' ).addEventListener( 'input', ( e ) => {
			tracker.edit( e.target.value );
		} );
	}

	input.addEventListener( 'change', () => {
		count.textContent = input.files.length ?
			mw.msg( 'spineviewer-upload-chosen', input.files.length ) : msg( 'spineviewer-upload-nofiles' );
		keys = null;
		filenames = [];
		saveBtn.disabled = true;
	} );

	function params( step ) {
		const p = { action: 'spineupload', step: step, filekeys: keys, format: 'json' };
		if ( filenames.length ) {
			p.filenames = filenames;
		}
		[ 'game', 'character', 'set', 'name', 'license' ].forEach( ( n ) => {
			const el = field( n );
			if ( el && el.value ) {
				p[ n ] = el.value;
			}
		} );
		return p;
	}

	function busy( text ) {
		checkBtn.disabled = true;
		saveBtn.disabled = true;
		out.replaceChildren( make( 'p', '', text ) );
	}

	function stash() {
		if ( keys ) {
			return Promise.resolve( keys );
		}
		const found = [];
		filenames = Array.from( input.files ).map( ( f ) => f.name );
		// One at a time: chunked uploads are already parallel inside the browser's limits.
		return Array.from( input.files ).reduce( ( chain, file ) => chain.then( () => native(
			api.chunkedUpload( file, { stash: true, filename: file.name, ignorewarnings: true } )
		).then( ( r ) => {
			found.push( r.upload.filekey );
		} ) ), Promise.resolve() ).then( () => found );
	}

	function fail( e ) {
		out.replaceChildren(
			make( 'div', 'cdx-message cdx-message--block cdx-message--error', e.message )
		);
		checkBtn.disabled = false;
	}

	function preview( result ) {
		// Play the picked files from the browser: Special:UploadStash serves at most 1 MiB.
		const local = result.files.map( ( f ) => {
			const file = input.files[ keys.indexOf( f.filekey ) ];
			return Object.assign( {}, f, { previewUrl: file ? URL.createObjectURL( file ) : f.previewUrl } );
		} );
		const atlas = local.find( ( f ) => /\.atlas$/i.test( f.name ) );
		return fetch( atlas.previewUrl ).then( ( r ) => r.text() ).then( ( text ) => {
			// Textures the atlas needs that are already on the wiki come as "existing".
			const parts = local.concat( ( result.existing || [] ).map( ( f ) => ( {
				name: f.name, previewUrl: f.url
			} ) ) );
			const set = names.previewSet( parts, names.atlasPages( text ), atlas.previewUrl );
			const character = ( field( 'character' ) || {} ).value || set.name;
			const box = make( 'div', 'spine-player spineviewer-upload-preview' );
			Object.assign( set, { branch: result.branch, hide: [], pma: false, character: character } );
			box.style.cssText = 'width:400px;max-width:100%;aspect-ratio:1';
			box.dataset.spine = JSON.stringify( { sets: [ set ] } );
			out.appendChild( box );
			mw.hook( 'wikipage.content' ).fire( $( out ) );
		} );
	}

	function showCheck( result ) {
		out.textContent = '';
		if ( result.result !== 'ok' ) {
			const list = make( 'ul', 'spineviewer-upload-refused' );
			result.reasons.forEach( ( r ) => list.appendChild( make( 'li', '', r ) ) );
			const box = make( 'div', 'cdx-message cdx-message--block cdx-message--error' );
			const content = make( 'div', 'cdx-message__content' );
			content.append( make( 'p', '', msg( 'spineviewer-upload-refused' ) ), list );
			box.append( make( 'span', 'cdx-message__icon' ), content );
			out.append( box );
			return Promise.resolve();
		}
		const wrapper = make( 'div', 'cdx-table__table-wrapper' );
		const table = make( 'table', 'cdx-table__table spineviewer-upload-table' );
		result.files.forEach( ( f ) => {
			const row = table.insertRow();
			row.insertCell().textContent = f.name;
			row.insertCell().textContent = msg( 'spineviewer-upload-action-' + f.action );
		} );
		wrapper.appendChild( table );
		out.append( make( 'p', '', msg( 'spineviewer-upload-planned' ) ), wrapper );
		saveBtn.disabled = false;
		return preview( result );
	}

	function showSaved( files ) {
		const list = make( 'ul' );
		files.forEach( ( f ) => {
			const li = make( 'li', f.result === 'failed' ? 'spineviewer-upload-failed' : '' );
			li.textContent = f.name + ': ' + msg( 'spineviewer-upload-result-' + f.result ) +
				( f.error ? ' (' + f.error + ')' : '' );
			list.appendChild( li );
		} );
		out.replaceChildren( list, make( 'p', '', msg( 'spineviewer-upload-done' ) ) );
	}

	function check() {
		busy( msg( 'spineviewer-upload-checking' ) );
		if ( !keys && !input.files.length ) {
			out.textContent = '';
			checkBtn.disabled = false;
			return;
		}
		stash().then( ( found ) => {
			keys = found;
			return native( api.postWithToken( 'csrf', params( 'check' ) ) );
		} ).then( ( data ) => {
			const result = data.spineupload;
			checkBtn.disabled = false;
			return showCheck( result );
		} ).catch( fail );
	}

	function save() {
		busy( msg( 'spineviewer-upload-saving' ) );
		native( api.postWithToken( 'csrf', params( 'save' ) ) ).then( ( data ) => {
			const r = data.spineupload;
			showSaved( r.files || r.results || r );
		} ).catch( fail );
	}

	checkBtn.addEventListener( 'click', check );
	saveBtn.addEventListener( 'click', save );
	form.addEventListener( 'submit', ( e ) => {
		e.preventDefault();
		check();
	} );
	syncName();
}

if ( form ) {
	main();
}
