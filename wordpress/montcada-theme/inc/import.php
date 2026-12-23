<?php
/**
 * Köhnə montcada.az (WooCommerce) məhsullarının idxalı.
 *
 * data/old-products.json — WooCommerce CSV-dən hazırlanmış siyahı (ad, təsvir, qiymət,
 * kateqoriya, ölçülər, şəkil linkləri). Admin paneldə "Köhnə saytdan köçür" düyməsi
 * məhsulları bir-bir yaradır, şəkilləri köhnə saytdan yükləyib Media-ya əlavə edir.
 * Təkrar basılsa, artıq köçürülmüş məhsullar keçilir (dublikat yaranmır).
 *
 * Domen dəyişəndən sonra köhnə linklər (/product/..., /product-category/..., /shop/)
 * yeni səhifələrə 301 ilə yönləndirilir.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function mc_import_items() {
	static $items = null;
	if ( null === $items ) {
		$file  = MC_DIR . '/data/old-products.json';
		$items = is_file( $file ) ? json_decode( (string) file_get_contents( $file ), true ) : array();
		$items = is_array( $items ) ? $items : array();
	}
	return $items;
}

/** Artıq köçürülmüş köhnə məhsul id-ləri => yeni məhsul id. */
function mc_import_done_map() {
	global $wpdb;
	$rows = $wpdb->get_results(
		"SELECT pm.meta_value AS old_id, pm.post_id FROM {$wpdb->postmeta} pm
		 JOIN {$wpdb->posts} p ON p.ID = pm.post_id AND p.post_type = 'mc_product' AND p.post_status <> 'trash'
		 WHERE pm.meta_key = '_mc_old_id'"
	);
	$map = array();
	foreach ( (array) $rows as $r ) {
		$map[ (int) $r->old_id ] = (int) $r->post_id;
	}
	return $map;
}

function mc_import_status() {
	if ( get_option( 'mc_import_closed' ) ) {
		return array( 'total' => 0, 'done' => 0, 'left' => 0, 'closed' => true );
	}
	$items = mc_import_items();
	$done  = mc_import_done_map();
	$left  = 0;
	foreach ( $items as $it ) {
		if ( ! isset( $done[ (int) $it['old_id'] ] ) ) {
			$left++;
		}
	}
	return array(
		'total' => count( $items ),
		'done'  => count( $items ) - $left,
		'left'  => $left,
	);
}

/** Şəkli köhnə saytdan yükləyir (eyni link ikinci dəfə yüklənmir). */
function mc_import_image( $url ) {
	global $wpdb;
	$found = $wpdb->get_var( $wpdb->prepare( "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_mc_src' AND meta_value = %s LIMIT 1", $url ) );
	if ( $found && get_post( (int) $found ) ) {
		return (int) $found;
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';

	$tmp = download_url( $url, 90 );
	if ( is_wp_error( $tmp ) ) {
		return $tmp;
	}
	$name = sanitize_file_name( wp_basename( (string) wp_parse_url( $url, PHP_URL_PATH ) ) ) ?: 'mehsul.jpg';
	// JPG/PNG şəkillər WebP-ə çevrilir (daha yüngül, sayt tez açılır); çox böyükləri 2400px-ə qədər kiçildilir.
	if ( ! preg_match( '~\.webp$~i', $name ) && wp_image_editor_supports( array( 'mime_type' => 'image/webp' ) ) ) {
		$ed = wp_get_image_editor( $tmp );
		if ( ! is_wp_error( $ed ) ) {
			$size = $ed->get_size();
			if ( ! empty( $size['width'] ) && $size['width'] > 2400 ) {
				$ed->resize( 2400, null, false );
			}
			$ed->set_quality( 86 );
			$saved = $ed->save( $tmp . '.webp', 'image/webp' );
			if ( ! is_wp_error( $saved ) && ! empty( $saved['path'] ) && is_file( $saved['path'] ) ) {
				@unlink( $tmp );
				$tmp  = $saved['path'];
				$name = preg_replace( '~\.(jpe?g|png|gif)$~i', '', $name ) . '.webp';
			}
		}
	}
	$file = array( 'name' => $name, 'tmp_name' => $tmp );
	$id   = media_handle_sideload( $file, 0 );
	if ( is_wp_error( $id ) ) {
		@unlink( $tmp );
		return $id;
	}
	update_post_meta( $id, '_mc_src', $url );
	return (int) $id;
}

/** Növbəti köçürülməmiş məhsulu köçürür. */
function mc_import_next() {
	$done = mc_import_done_map();
	foreach ( mc_import_items() as $it ) {
		if ( isset( $done[ (int) $it['old_id'] ] ) ) {
			continue;
		}
		@set_time_limit( 300 );
		$images = array();
		$errors = array();
		foreach ( (array) $it['images'] as $url ) {
			$id = mc_import_image( $url );
			if ( is_wp_error( $id ) ) {
				$errors[] = wp_basename( $url ) . ': ' . $id->get_error_message();
			} else {
				$images[] = $id;
			}
		}
		$in = array(
			'name'          => array( 'az' => $it['name'] ),
			'name_auto'     => true,
			'desc'          => array( 'az' => $it['desc'] ?? '' ),
			'desc_auto'     => true,
			'material'      => array( 'az' => $it['material'] ?? '' ),
			'material_auto' => true,
			'notes'         => array( 'az' => '' ),
			'notes_auto'    => true,
			'category'      => $it['category'],
			'price'         => $it['price'] ?? '',
			'sale_price'    => $it['sale_price'] ?? '',
			'length'        => $it['length'] ?? '',
			'width'         => $it['width'] ?? '',
			'height'        => $it['height'] ?? '',
			'unit'          => 'sm',
			'stock'         => 'in',
			'status'        => 'publish',
			'images'        => $images,
		);
		$res = mc_save_product( $in );
		if ( is_wp_error( $res ) ) {
			return array( 'ok' => false, 'name' => $it['name'], 'error' => $res->get_error_message() );
		}
		$pid = (int) $res['product']['id'];
		update_post_meta( $pid, '_mc_old_id', (int) $it['old_id'] );
		update_post_meta( $pid, '_mc_old_slug', (string) ( $it['old_slug'] ?? '' ) );
		return array(
			'ok'     => true,
			'name'   => $it['name'],
			'images' => count( $images ),
			'errors' => $errors,
		);
	}
	return array( 'ok' => true, 'finished' => true );
}

function mc_rest_import( WP_REST_Request $r ) {
	$p = (array) $r->get_json_params();
	if ( ! empty( $p['close'] ) ) {
		update_option( 'mc_import_closed', 1, false );
		return mc_import_status();
	}
	$step = ( ! empty( $p['step'] ) && ! get_option( 'mc_import_closed' ) ) ? mc_import_next() : null;
	$out  = mc_import_status();
	$out['step'] = $step;
	if ( $step && empty( $step['finished'] ) ) {
		$out['products'] = null; // siyahı sonda bir dəfə göndərilir
	}
	if ( ! $out['left'] ) {
		$out['products'] = mc_get_products();
	}
	return $out;
}

/* ---------- Köhnə linklərin yönləndirilməsi (domen dəyişəndən sonra) ---------- */

add_action( 'parse_request', 'mc_old_url_redirects', 0 );
function mc_old_url_redirects() {
	if ( is_admin() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		return;
	}
	$path = trim( rawurldecode( (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH ) ), '/' );
	$path = preg_replace( '~^(ru|en)/~', '', $path );
	$to   = null;

	if ( preg_match( '~^product/([^/]+)~', $path, $m ) ) {
		$slug = sanitize_title( $m[1] );
		$base = preg_replace( '~-\d+$~', '', $slug );
		global $wpdb;
		$pid = $wpdb->get_var( $wpdb->prepare( "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_mc_old_slug' AND meta_value IN (%s, %s) ORDER BY post_id LIMIT 1", $slug, $base ) );
		$post = $pid ? get_post( (int) $pid ) : null;
		if ( $post && 'publish' === $post->post_status ) {
			$to = home_url( '/mehsul.html?p=' . rawurlencode( $post->post_name ) );
		} else {
			$to = home_url( '/' );
		}
	} elseif ( preg_match( '~^product-category/([^/]+)~', $path, $m ) ) {
		$c  = $m[1];
		$to = home_url( false !== strpos( $c, 'dekinq' ) || false !== strpos( $c, 'decking' ) ? '/decking.html' : '/mebel.html' );
	} elseif ( preg_match( '~^(shop|magaza|cart|checkout|my-account)(/|$)~', $path ) ) {
		$to = home_url( '/' );
	}
	if ( $to ) {
		wp_redirect( $to, 301 );
		exit;
	}
}

/* ---------- Məhsul şəkillərini WebP-ə çevirmək ---------- */

/** Məhsullarda istifadə olunan JPG/PNG şəkillərin id-ləri. */
function mc_webp_pending() {
	$ids = array();
	foreach ( mc_get_products() as $p ) {
		foreach ( $p['images'] as $im ) {
			$ids[ (int) $im['id'] ] = true;
		}
	}
	$out = array();
	foreach ( array_keys( $ids ) as $id ) {
		if ( in_array( get_post_mime_type( $id ), array( 'image/jpeg', 'image/png' ), true ) ) {
			$out[] = $id;
		}
	}
	return $out;
}

/** Bir şəkli WebP-ə çevirir: id eyni qalır, məhsullar dəyişmir. */
function mc_webp_convert( $id ) {
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$file = get_attached_file( $id );
	if ( ! $file || ! is_file( $file ) ) {
		return new WP_Error( 'mc_webp', 'Fayl tapılmadı' );
	}
	if ( ! wp_image_editor_supports( array( 'mime_type' => 'image/webp' ) ) ) {
		return new WP_Error( 'mc_webp', 'Server WebP-ni dəstəkləmir' );
	}
	// Orijinal (WordPress "-scaled" etməzdən əvvəlki) varsa, ondan çevir.
	$src = function_exists( 'wp_get_original_image_path' ) ? ( wp_get_original_image_path( $id ) ?: $file ) : $file;
	$ed  = wp_get_image_editor( $src );
	if ( is_wp_error( $ed ) ) {
		return $ed;
	}
	$size = $ed->get_size();
	if ( ! empty( $size['width'] ) && $size['width'] > 2400 ) {
		$ed->resize( 2400, null, false );
	}
	$ed->set_quality( 86 );
	$dir    = dirname( $file );
	$base   = preg_replace( '~(-scaled)?\.(jpe?g|png)$~i', '', wp_basename( $file ) );
	$target = $dir . '/' . wp_unique_filename( $dir, $base . '.webp' );
	$saved  = $ed->save( $target, 'image/webp' );
	if ( is_wp_error( $saved ) ) {
		return $saved;
	}
	// Köhnə fayllar (orijinal + kiçik ölçülər) silinir.
	$old_meta = wp_get_attachment_metadata( $id );
	$old      = array( $file, $src );
	if ( ! empty( $old_meta['sizes'] ) ) {
		foreach ( $old_meta['sizes'] as $s ) {
			$old[] = $dir . '/' . $s['file'];
		}
	}
	update_attached_file( $id, $saved['path'] );
	wp_update_post( array( 'ID' => $id, 'post_mime_type' => 'image/webp' ) );
	delete_post_meta( $id, '_wp_attachment_backup_sizes' );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $saved['path'] ) );
	foreach ( array_unique( $old ) as $f ) {
		if ( $f !== $saved['path'] && is_file( $f ) ) {
			@unlink( $f );
		}
	}
	return true;
}

function mc_rest_webp( WP_REST_Request $r ) {
	$p       = (array) $r->get_json_params();
	$pending = mc_webp_pending();
	$error   = null;
	if ( ! empty( $p['step'] ) && $pending ) {
		@set_time_limit( 300 );
		$id  = array_shift( $pending );
		$res = mc_webp_convert( $id );
		if ( is_wp_error( $res ) ) {
			$error = wp_basename( (string) get_attached_file( $id ) ) . ': ' . $res->get_error_message();
		}
		mc_bump_version();
	}
	$out = array( 'left' => count( $pending ), 'error' => $error );
	if ( ! $pending ) {
		$out['products'] = mc_get_products();
	}
	return $out;
}
