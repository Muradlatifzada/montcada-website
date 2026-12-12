<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'admin_menu', 'mc_admin_menu' );
function mc_admin_menu() {
	add_menu_page( 'MONTCADA', 'MONTCADA', 'edit_pages', 'montcada', 'mc_admin_page', 'dashicons-store', 2 );
}

function mc_admin_page() {
	echo '<div id="mc-admin" class="mc-admin"><p class="mc-loading">Yüklənir…</p></div>';
}

add_action( 'admin_enqueue_scripts', 'mc_admin_assets' );
function mc_admin_assets( $hook ) {
	if ( 'toplevel_page_montcada' !== $hook ) {
		return;
	}
	wp_enqueue_media();
	$ver = MC_VERSION . '-' . filemtime( MC_DIR . '/admin/app.js' );
	wp_enqueue_style( 'mc-fonts', 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Playfair+Display:wght@500;600&display=swap', array(), null );
	wp_enqueue_style( 'mc-admin', get_template_directory_uri() . '/admin/app.css', array(), $ver );
	wp_enqueue_script( 'mc-admin', get_template_directory_uri() . '/admin/app.js', array(), $ver, true );
	wp_localize_script(
		'mc-admin',
		'MC_ADMIN',
		array(
			'rest'  => esc_url_raw( rest_url( 'montcada/v1/' ) ),
			'nonce' => wp_create_nonce( 'wp_rest' ),
		)
	);
}

/** Admin panelə girəndə birbaşa MONTCADA paneli açılsın. */
add_filter(
	'login_redirect',
	function ( $to, $requested, $user ) {
		if ( ! is_wp_error( $user ) && user_can( $user, 'edit_pages' ) && ( ! $requested || admin_url() === $requested ) ) {
			return admin_url( 'admin.php?page=montcada' );
		}
		return $to;
	},
	10,
	3
);
