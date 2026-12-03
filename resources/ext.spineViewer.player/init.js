const player = require( './player.js' );

mw.hook( 'wikipage.content' ).add( ( $content ) => {
	player.init( $content[ 0 ] );
} );
