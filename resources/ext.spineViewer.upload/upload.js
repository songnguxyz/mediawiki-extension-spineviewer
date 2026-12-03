/**
 * Special:UploadSpine: stash the files, ask action=spineupload to check them, preview the set
 * with the normal player, then save. Enhances the form inside #spineviewer-upload.
 */
const names = require( './names.js' );
const icons = require( './icons.json' );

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

// Codex icon-only quiet button; the icon comes from icons.json (CodexModule::getIcons)
function iconButton( iconName, label, onclick ) {
	const btn = make( 'button', 'cdx-button cdx-button--weight-quiet cdx-button--icon-only' );
	const def = icons[ iconName ];
	const svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
	svg.setAttribute( 'class', 'spineviewer-upload-icon' );
	svg.setAttribute( 'viewBox', '0 0 20 20' );
	svg.setAttribute( 'aria-hidden', 'true' );
	svg.innerHTML = typeof def === 'string' ? def : def.ltr || def.default;
	btn.type = 'button';
	btn.title = label;
	btn.setAttribute( 'aria-label', label );
	btn.append( svg );
	btn.addEventListener( 'click', onclick );
	return btn;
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
	// The queue of picked files, as { file, key }: key is the stash key, null until stashed.
	// The native input cannot drop single files, so the queue is ours; the stash does not keep names.
	let queue = [];
	const keysOf = () => queue.map( ( e ) => e.key );
	const filenames = () => queue.map( ( e ) => e.file.name );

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
	const list = make( 'ul', 'spineviewer-upload-queue' );
	const clearAll = iconButton( 'cdxIconTrash', msg( 'spineviewer-upload-clear' ), () => {
		discard( keysOf() );
		queue = [];
		resetResult();
	} );
	control.append( pick, count, clearAll );
	label.append( make( 'div', 'cdx-label' ), control, list );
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

	// Fire and forget: the stash expires anyway, a failed discard is not worth telling the user.
	function discard( found ) {
		const list = ( found || [] ).filter( Boolean );
		if ( list.length ) {
			api.postWithToken( 'csrf', {
				action: 'spineupload', step: 'discard', filekeys: list, format: 'json'
			} ).then( null, () => {} );
		}
	}

	// The plan and preview no longer match the queue: drop them and re-render the list
	function resetResult() {
		saveBtn.disabled = true;
		checkBtn.disabled = false;
		out.textContent = '';
		count.textContent = queue.length ?
			mw.msg( 'spineviewer-upload-chosen', queue.length ) : msg( 'spineviewer-upload-nofiles' );
		clearAll.hidden = !queue.length;
		list.replaceChildren( ...queue.map( ( entry ) => {
			const li = make( 'li' );
			li.append( make( 'span', '', entry.file.name ), iconButton(
				'cdxIconTrash', msg( 'spineviewer-upload-remove', entry.file.name ), () => {
					discard( [ entry.key ] );
					queue = queue.filter( ( e ) => e !== entry );
					resetResult();
					if ( queue.length ) {
						check();
					}
				}
			) );
			return li;
		} ) );
	}

	// Picking adds to the queue; the same file picked twice stays once
	input.addEventListener( 'change', () => {
		Array.from( input.files ).forEach( ( file ) => {
			if ( !queue.some( ( e ) => e.file.name === file.name && e.file.size === file.size ) ) {
				queue.push( { file, key: null } );
			}
		} );
		input.value = '';
		resetResult();
	} );
	clearAll.hidden = true;

	// License preview: the parsed template under the field, as Special:Upload does
	const licenseField = field( 'license' );
	if ( licenseField ) {
		const previewApi = new mw.Api();
		const box = make( 'div', 'cdx-message cdx-message--block cdx-message--notice spineviewer-upload-license' );
		let timer;
		box.hidden = true;
		box.setAttribute( 'aria-live', 'polite' );
		licenseField.parentNode.append( box );
		licenseField.addEventListener( 'change', () => {
			clearTimeout( timer );
			previewApi.abort();
			// The empty entry and group headers have no template to show
			if ( !licenseField.value ) {
				box.hidden = true;
				return;
			}
			timer = setTimeout( () => {
				const game = ( field( 'game' ) || {} ).value || '';
				const character = ( field( 'character' ) || {} ).value || '';
				const name = ( field( 'name' ) || {} ).value ||
					names.deriveName( character, names.suffixFor( suffixes, game ) );
				const set = ( field( 'set' ) || {} ).value || 'default';
				const title = 'File:' + msg( 'spineviewer-upload-basename', game, name, set ) + '.png';
				previewApi.get( {
					action: 'parse', text: '{{' + licenseField.value + '}}', title: title,
					pst: true, prop: 'text', contentmodel: 'wikitext', disablelimitreport: true,
					formatversion: 2
				} ).then( ( data ) => {
					box.innerHTML = '<div class="cdx-message__content">' + data.parse.text + '</div>';
					box.setAttribute( 'aria-label', msg( 'spineviewer-upload-license-preview' ) );
					box.hidden = false;
				}, ( code ) => {
					// An aborted request is a newer pick; anything else just shows no preview
					if ( code !== 'http' ) {
						box.hidden = true;
					}
				} );
			}, 300 );
		} );
	}

	function params( step ) {
		const p = { action: 'spineupload', step: step, filekeys: keysOf(), format: 'json' };
		p.filenames = filenames();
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
		// One at a time: chunked uploads are already parallel inside the browser's limits.
		return queue.filter( ( e ) => !e.key ).reduce( ( chain, entry ) => chain.then( () => native(
			api.chunkedUpload( entry.file, { stash: true, filename: entry.file.name, ignorewarnings: true } )
		).then( ( r ) => {
			entry.key = r.upload.filekey;
		} ) ), Promise.resolve() );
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
			const entry = queue.find( ( e ) => e.key === f.filekey );
			const file = entry && entry.file;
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
		if ( result.warnings && result.warnings.length ) {
			const warn = make( 'ul' );
			result.warnings.forEach( ( w ) => warn.appendChild( make( 'li', '', w ) ) );
			const wbox = make( 'div', 'cdx-message cdx-message--block cdx-message--warning' );
			const content = make( 'div', 'cdx-message__content' );
			content.append( make( 'p', '', msg( 'spineviewer-upload-warnings' ) ), warn );
			wbox.append( make( 'span', 'cdx-message__icon' ), content );
			out.append( wbox );
		}
		out.append( make( 'p', '', msg( 'spineviewer-upload-planned' ) ), wrapper );
		saveBtn.disabled = false;
		return preview( result );
	}

	function showSaved( files, unused ) {
		const list = make( 'ul' );
		files.forEach( ( f ) => {
			const li = make( 'li', f.result === 'failed' ? 'spineviewer-upload-failed' : '' );
			li.textContent = f.name + ': ' + msg( 'spineviewer-upload-result-' + f.result ) +
				( f.error ? ' (' + f.error + ')' : '' );
			list.appendChild( li );
		} );
		out.replaceChildren( list, make( 'p', '', msg( 'spineviewer-upload-done' ) ) );
		if ( unused && unused.length ) {
			const old = make( 'ul' );
			unused.forEach( ( n ) => old.appendChild( make( 'li', '', n ) ) );
			out.append( make( 'p', '', msg( 'spineviewer-upload-unused' ) ), old );
		}
	}

	function check() {
		busy( msg( 'spineviewer-upload-checking' ) );
		if ( !queue.length ) {
			out.textContent = '';
			checkBtn.disabled = false;
			return;
		}
		stash().then( () => {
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
			showSaved( r.files || r.results || r, r.unused );
			// Saved files left the stash by themselves; unchanged ones did not
			// Failed files keep their key for a retry; the others are gone from the stash
			const failed = ( r.files || [] ).filter( ( f ) => f.result === 'failed' ).map( ( f ) => f.filekey );
			discard( ( r.files || [] ).filter( ( f ) => f.result === 'skipped' ).map( ( f ) => f.filekey ) );
			queue.forEach( ( e ) => {
				if ( !failed.includes( e.key ) ) {
					e.key = null;
				}
			} );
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
