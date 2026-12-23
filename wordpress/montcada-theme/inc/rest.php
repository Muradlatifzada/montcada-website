<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'rest_api_init', 'mc_register_routes' );
function mc_register_routes() {
	$ns    = 'montcada/v1';
	$admin = function () {
		return current_user_can( 'edit_pages' );
	};
	$route = function ( $path, $methods, $cb ) use ( $ns, $admin ) {
		register_rest_route(
			$ns,
			$path,
			array(
				'methods'             => $methods,
				'callback'            => $cb,
				'permission_callback' => $admin,
			)
		);
	};

	$route( '/bootstrap', 'GET', 'mc_rest_bootstrap' );
	$route( '/products', 'POST', 'mc_rest_save_product' );
	$route( '/products/(?P<id>\d+)', 'DELETE', 'mc_rest_delete_product' );
	$route( '/order', 'POST', 'mc_rest_order' );
	$route( '/texts', 'POST', 'mc_rest_texts' );
	$route( '/images', 'POST', 'mc_rest_images' );
	$route( '/slides', 'POST', 'mc_rest_slides' );
	$route( '/import', 'POST', 'mc_rest_import' );
	$route( '/webp', 'POST', 'mc_rest_webp' );
	$route( '/projects', 'POST', 'mc_rest_projects' );
	$route( '/colors', 'POST', 'mc_rest_colors' );
	$route( '/cards', 'POST', 'mc_rest_cards' );
	$route( '/settings', 'POST', 'mc_rest_settings' );
	$route( '/translate-test', 'POST', 'mc_rest_translate_test' );
}

function mc_public_settings() {
	$s              = mc_settings();
	$s['deepl_set'] = '' !== trim( $s['deepl_key'] );
	$s['deepl_key'] = $s['deepl_set'] ? str_repeat( '•', 8 ) . substr( $s['deepl_key'], -4 ) : '';
	$s['site_icon']     = (int) get_option( 'site_icon', 0 );
	$s['site_icon_url'] = $s['site_icon'] ? (string) get_site_icon_url( 192 ) : '';
	return $s;
}

function mc_projects_for_admin() {
	$p = get_option( 'mc_projects' );
	if ( is_array( $p ) ) {
		return array_values( $p );
	}
	// İlk dəfə: saytdakı nümunə layihələr.
	$src = (string) @file_get_contents( MC_SITE_DIR . '/decking-projects.js' );
	$pos = strpos( $src, 'window.MONTCADA_DECKING_PROJECTS' );
	$src = false === $pos ? '' : substr( $src, $pos );
	$out = array();
	if ( preg_match_all( '~type:\s*"(image|video)",\s*src:\s*"([^"]+)"(?:,\s*poster:\s*"([^"]*)")?,\s*title:\s*"([^"]*)"~', $src, $m, PREG_SET_ORDER ) ) {
		foreach ( $m as $row ) {
			$out[] = array(
				'type'   => $row[1],
				'src'    => $row[2],
				'poster' => $row[3] ?? '',
				'title'  => array( 'az' => $row[4], 'ru' => $row[4], 'en' => $row[4] ),
			);
		}
	}
	return $out;
}

function mc_rest_bootstrap() {
	$cfg = mc_base_config();
	return array(
		'sections'  => $cfg['sections'],
		'colors'    => mc_colors(),
		'products'  => mc_get_products(),
		'orderAuto' => mc_order_auto(),
		'texts'     => mc_texts_for_admin(),
		'images'    => mc_scan_images(),
		'slides'    => mc_slides_for_admin(),
		'import'    => mc_import_status(),
		'webpLeft'  => count( mc_webp_pending() ),
		'projects'  => mc_projects_for_admin(),
		'cards'     => mc_cards_for_admin(),
		'settings'  => mc_public_settings(),
		'siteUrl'   => home_url( '/' ),
	);
}

function mc_rest_error( $e ) {
	return new WP_REST_Response( array( 'message' => $e->get_error_message() ), (int) ( $e->get_error_data() ?: 400 ) );
}

function mc_rest_save_product( WP_REST_Request $r ) {
	$res = mc_save_product( (array) $r->get_json_params() );
	if ( is_wp_error( $res ) ) {
		return mc_rest_error( $res );
	}
	$res['products'] = mc_get_products();
	return $res;
}

function mc_rest_delete_product( WP_REST_Request $r ) {
	$id = (int) $r['id'];
	if ( 'mc_product' !== get_post_type( $id ) ) {
		return new WP_REST_Response( array( 'message' => 'Məhsul tapılmadı.' ), 404 );
	}
	wp_delete_post( $id, true );
	mc_bump_version();
	return array( 'products' => mc_get_products() );
}

function mc_rest_order( WP_REST_Request $r ) {
	$p = (array) $r->get_json_params();
	mc_save_order( ! empty( $p['auto'] ), isset( $p['ids'] ) && is_array( $p['ids'] ) ? $p['ids'] : null );
	return array( 'orderAuto' => mc_order_auto(), 'products' => mc_get_products() );
}

function mc_rest_texts( WP_REST_Request $r ) {
	$p = (array) $r->get_json_params();
	return mc_save_texts( isset( $p['changes'] ) && is_array( $p['changes'] ) ? $p['changes'] : array() );
}

function mc_rest_images( WP_REST_Request $r ) {
	$p   = (array) $r->get_json_params();
	$key = (string) ( $p['key'] ?? '' );
	if ( false === strpos( $key, '|' ) ) {
		return new WP_REST_Response( array( 'message' => 'Səhv şəkil.' ), 400 );
	}
	mc_save_image_override( $key, (string) ( $p['url'] ?? '' ) );
	return array( 'images' => mc_scan_images() );
}

function mc_rest_slides( WP_REST_Request $r ) {
	$p   = (array) $r->get_json_params();
	$res = mc_save_slides( (string) ( $p['file'] ?? '' ), (array) ( $p['slots'] ?? array() ) );
	if ( is_wp_error( $res ) ) {
		return new WP_REST_Response( array( 'message' => $res->get_error_message() ), 400 );
	}
	return array( 'slides' => mc_slides_for_admin() );
}

function mc_rest_projects( WP_REST_Request $r ) {
	$p     = (array) $r->get_json_params();
	$items = array();
	foreach ( (array) ( $p['items'] ?? array() ) as $it ) {
		$src = esc_url_raw( $it['src'] ?? '' );
		if ( ! $src ) {
			continue;
		}
		$items[] = array(
			'type'   => ( 'video' === ( $it['type'] ?? '' ) ) ? 'video' : 'image',
			'src'    => $src,
			'poster' => esc_url_raw( $it['poster'] ?? '' ),
			'title'  => mc_clean_i18n( $it['title'] ?? array() ),
			// Bu layihədə istifadə olunan məhsullar (ID-lər).
			'products' => array_values( array_unique( array_filter( array_map( 'intval', (array) ( $it['products'] ?? array() ) ) ) ) ),
			// Layihənin əlavə şəkilləri (albom): örtük şəkli + bunlar.
			'gallery'  => array_values( array_filter( array_map( 'esc_url_raw', (array) ( $it['gallery'] ?? array() ) ) ) ),
			// Layihənin bölməsi (decking, mebel, parket...).
			'section'  => sanitize_key( $it['section'] ?? 'decking' ) ?: 'decking',
		);
	}
	update_option( 'mc_projects', $items, false );
	mc_bump_version();
	return array( 'projects' => $items );
}

function mc_rest_colors( WP_REST_Request $r ) {
	$p    = (array) $r->get_json_params();
	$base = wp_list_pluck( mc_base_config()['colors'], 'id' );
	$out  = array();
	$over = array();
	foreach ( (array) ( $p['colors'] ?? array() ) as $c ) {
		$id  = sanitize_key( $c['id'] ?? '' );
		$hex = sanitize_hex_color( $c['hex'] ?? '' );
		if ( ! $id || ! $hex ) {
			continue;
		}
		if ( in_array( $id, $base, true ) ) {
			// Əsas rəng: yalnız rəngi və adı dəyişdirilir.
			$over[ $id ] = array( 'hex' => $hex, 'label' => mc_clean_i18n( $c['label'] ?? array() ) );
			continue;
		}
		$out[] = array( 'id' => $id, 'hex' => $hex, 'label' => mc_clean_i18n( $c['label'] ?? array() ) );
	}
	update_option( 'mc_colors', $out, false );
	update_option( 'mc_color_overrides', $over, false );
	// Siyahıda olmayan əsas rənglər silinib (gizlədilir).
	$sent = array_map( function ( $c ) { return sanitize_key( $c['id'] ?? '' ); }, (array) ( $p['colors'] ?? array() ) );
	update_option( 'mc_colors_hidden', array_values( array_diff( $base, $sent ) ), false );
	mc_bump_version();
	return array( 'colors' => mc_colors() );
}

function mc_rest_settings( WP_REST_Request $r ) {
	$p     = (array) $r->get_json_params();
	$saved = get_option( 'mc_settings', array() );
	$saved = is_array( $saved ) ? $saved : array();
	foreach ( array( 'whatsapp', 'phone1', 'phone2', 'email' ) as $k ) {
		if ( isset( $p[ $k ] ) ) {
			$saved[ $k ] = sanitize_text_field( $p[ $k ] );
		}
	}
	foreach ( array( 'hero_speed' => array( 2, 60 ), 'project_speed' => array( 0, 60 ), 'products_speed' => array( 1, 60 ) ) as $k => $lim ) {
		if ( isset( $p[ $k ] ) && '' !== $p[ $k ] ) {
			$saved[ $k ] = max( $lim[0], min( $lim[1], (float) $p[ $k ] ) );
		}
	}
	if ( isset( $p['site_theme'] ) ) {
		$saved['site_theme'] = 'dark' === $p['site_theme'] ? 'dark' : 'light';
	}
	if ( isset( $p['map_url'] ) ) {
		$saved['map_url'] = esc_url_raw( $p['map_url'] );
	}
	foreach ( array( 'instagram', 'facebook', 'tiktok', 'linkedin' ) as $k ) {
		if ( isset( $p[ $k ] ) ) {
			$saved[ $k ] = esc_url_raw( trim( (string) $p[ $k ] ) ) ?: 'https://montcada.az';
		}
	}
	// Açar yalnız yeni yazılıbsa dəyişir (gizli göstərilən dəyər geri gəlirsə toxunma).
	if ( isset( $p['deepl_key'] ) && false === strpos( $p['deepl_key'], '•' ) ) {
		$saved['deepl_key'] = sanitize_text_field( $p['deepl_key'] );
	}
	unset( $saved['site_icon'], $saved['site_icon_url'] );
	update_option( 'mc_settings', $saved, false );
	// Sayt ikonu WordPress-in öz "site_icon" ayarına yazılır (favicon.ico da ona yönəlir).
	if ( isset( $p['site_icon'] ) ) {
		$id = absint( $p['site_icon'] );
		if ( ! $id || wp_attachment_is_image( $id ) ) {
			update_option( 'site_icon', $id );
		}
	}
	mc_bump_version();
	return array( 'settings' => mc_public_settings() );
}

function mc_rest_translate_test() {
	$res = mc_translate( array( 'Premium divar panelləri' ), 'ru' );
	if ( is_wp_error( $res ) ) {
		return new WP_REST_Response( array( 'message' => $res->get_error_message() ), 400 );
	}
	return array( 'ok' => true, 'sample' => $res[0] );
}

/** Səhifə kartlarının adı, təsviri, sırası və görünməsi. */
function mc_rest_cards( WP_REST_Request $r ) {
	$p     = $r->get_json_params();
	$page  = sanitize_file_name( $p['page'] ?? '' );
	if ( ! in_array( $page, mc_card_pages(), true ) ) {
		return new WP_Error( 'mc_bad_page', 'Səhifə tapılmadı.', array( 'status' => 400 ) );
	}
	$list = array();
	foreach ( (array) ( $p['cards'] ?? array() ) as $c ) {
		$href = sanitize_text_field( $c['href'] ?? '' );
		if ( '' === $href ) {
			continue;
		}
		$list[] = array(
			'href'   => $href,
			'title'  => mc_clean_i18n( $c['title'] ?? array() ),
			'desc'   => mc_clean_i18n( $c['desc'] ?? array() ),
			'state'  => in_array( $c['state'] ?? '', array( 'open', 'soon', 'hidden' ), true ) ? $c['state'] : 'open',
		);
	}
	$all          = get_option( 'mc_cards', array() );
	$all          = is_array( $all ) ? $all : array();
	$all[ $page ] = $list;
	update_option( 'mc_cards', $all, false );
	mc_bump_version();
	return array( 'cards' => mc_cards_for_admin() );
}
