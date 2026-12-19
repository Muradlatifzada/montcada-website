<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'init', 'mc_register_product_type' );
function mc_register_product_type() {
	register_post_type(
		'mc_product',
		array(
			'label'        => 'Məhsullar',
			'public'       => false,
			'show_ui'      => false,
			'show_in_rest' => false,
			'supports'     => array( 'title' ),
		)
	);
}

/** Tərcümə olunan sahələr. */
function mc_product_i18n_fields() {
	return array( 'name', 'desc', 'material', 'notes' );
}

/** Sıralama: true = avtomatik (yükləmə sırası), false = əl ilə. */
function mc_order_auto() {
	return 'no' !== get_option( 'mc_order_auto', 'yes' );
}

/** Məhsulun bazadakı məlumatı (admin panel formatı). */
function mc_product_data( $post ) {
	$post = get_post( $post );
	$meta = json_decode( (string) get_post_meta( $post->ID, '_mc', true ), true );
	$meta = is_array( $meta ) ? $meta : array();
	$data = array(
		'id'         => $post->ID,
		'slug'       => $post->post_name,
		'status'     => 'publish' === $post->post_status ? 'publish' : 'draft',
		'date'       => $post->post_date,
		'order'      => (int) $post->menu_order,
		'category'   => $meta['category'] ?? '',
		'color'      => $meta['color'] ?? '',
		'color_hex'  => (string) ( $meta['color_hex'] ?? '' ), // decking-dən başqa bölmələr: məhsulun öz rəngi
		'height'     => $meta['height'] ?? '',
		'width'      => $meta['width'] ?? '',
		'length'     => $meta['length'] ?? '',
		'unit'       => in_array( $meta['unit'] ?? '', array( 'sm', 'mm', 'm' ), true ) ? $meta['unit'] : 'sm',
		'is_new'     => ! empty( $meta['is_new'] ),
		'code'       => (string) ( $meta['code'] ?? '' ),
		'stock'      => in_array( $meta['stock'] ?? '', array( 'in', 'low', 'out' ), true ) ? $meta['stock'] : 'in',
		'price'      => $meta['price'] ?? '',
		'sale_price' => $meta['sale_price'] ?? '',
		'images'     => array(),
	);
	foreach ( mc_product_i18n_fields() as $f ) {
		$data[ $f ]           = isset( $meta[ $f ] ) && is_array( $meta[ $f ] ) ? $meta[ $f ] : array( 'az' => '', 'ru' => '', 'en' => '' );
		$data[ $f . '_auto' ] = isset( $meta[ $f . '_auto' ] ) ? (bool) $meta[ $f . '_auto' ] : true;
	}
	foreach ( (array) ( $meta['images'] ?? array() ) as $att_id ) {
		$full = wp_get_attachment_image_url( $att_id, 'large' );
		if ( $full ) {
			$data['images'][] = array(
				'id'    => (int) $att_id,
				'url'   => $full,
				'thumb' => wp_get_attachment_image_url( $att_id, 'medium_large' ) ?: $full,
			);
		}
	}
	return $data;
}

/** Bütün məhsullar, cari sıralama ilə. */
function mc_get_products( $only_published = false ) {
	$args = array(
		'post_type'      => 'mc_product',
		'post_status'    => $only_published ? array( 'publish' ) : array( 'publish', 'draft' ),
		'posts_per_page' => -1,
		'no_found_rows'  => true,
	);
	if ( mc_order_auto() ) {
		$args['orderby'] = array( 'date' => 'ASC', 'ID' => 'ASC' );
	} else {
		$args['orderby'] = array( 'menu_order' => 'ASC', 'date' => 'ASC', 'ID' => 'ASC' );
	}
	return array_map( 'mc_product_data', get_posts( $args ) );
}

function mc_num( $v ) {
	$v = str_replace( array( ' ', ',' ), array( '', '.' ), (string) $v );
	return is_numeric( $v ) ? $v + 0 : '';
}

/**
 * Məhsulu yaradır və ya yeniləyir.
 *
 * @return array [ 'product' => array, 'error' => ?string ] | WP_Error
 */
function mc_save_product( array $in ) {
	$id  = isset( $in['id'] ) ? (int) $in['id'] : 0;
	$old = $id ? mc_product_data( $id ) : null;
	if ( $id && ( ! $old || 'mc_product' !== get_post_type( $id ) ) ) {
		return new WP_Error( 'mc_not_found', 'Məhsul tapılmadı.', 404 );
	}

	$category = sanitize_text_field( $in['category'] ?? '' );
	if ( ! in_array( $category, mc_category_ids(), true ) ) {
		return new WP_Error( 'mc_bad_category', 'Kateqoriya seçilməyib.', 400 );
	}
	$name_az = trim( sanitize_text_field( $in['name']['az'] ?? '' ) );
	if ( '' === $name_az ) {
		return new WP_Error( 'mc_no_name', 'Məhsulun adını AZ dilində yaz.', 400 );
	}

	$jobs = array();
	$meta = array(
		'category'   => $category,
		'color'      => 0 === strpos( $category, 'decking/' ) ? sanitize_key( $in['color'] ?? '' ) : '',
		'color_hex'  => 0 === strpos( $category, 'decking/' ) ? '' : (string) sanitize_hex_color( $in['color_hex'] ?? '' ),
		'height'     => mc_num( $in['height'] ?? '' ),
		'width'      => mc_num( $in['width'] ?? '' ),
		'length'     => mc_num( $in['length'] ?? '' ),
		'unit'       => in_array( $in['unit'] ?? '', array( 'sm', 'mm', 'm' ), true ) ? $in['unit'] : 'sm',
		'is_new'     => ! empty( $in['is_new'] ),
		'code'       => mb_substr( trim( sanitize_text_field( $in['code'] ?? '' ) ), 0, 40 ),
		'stock'      => in_array( $in['stock'] ?? '', array( 'in', 'low', 'out' ), true ) ? $in['stock'] : 'in',
		'price'      => mc_num( $in['price'] ?? '' ),
		'sale_price' => mc_num( $in['sale_price'] ?? '' ),
		'images'     => array_values( array_filter( array_map( 'intval', (array) ( $in['images'] ?? array() ) ) ) ),
	);
	foreach ( mc_product_i18n_fields() as $f ) {
		$multi               = in_array( $f, array( 'desc', 'notes' ), true );
		$new                 = mc_clean_i18n( $in[ $f ] ?? array(), $multi );
		$auto                = ! empty( $in[ $f . '_auto' ] );
		$meta[ $f ]          = mc_plan_i18n( $new, $auto, $old ? $old[ $f ] : null, $old ? $old[ $f . '_auto' ] : true, $jobs, $f );
		$meta[ $f . '_auto' ] = $auto;
	}
	$result = mc_run_jobs( $jobs );
	foreach ( $jobs as $lang => $items ) {
		foreach ( $items as $f => $text ) {
			// Tərcümə alınmadısa: köhnə tərcümə qalır (yoxdursa boş — saytda AZ göstərilir).
			if ( isset( $result[ $lang ][ $f ] ) ) {
				$meta[ $f ][ $lang ] = $result[ $lang ][ $f ];
			}
		}
	}

	$status  = ( ( $in['status'] ?? 'publish' ) === 'draft' ) ? 'draft' : 'publish';
	$postarr = array(
		'post_type'   => 'mc_product',
		'post_title'  => $name_az,
		'post_status' => $status,
	);
	if ( $id ) {
		$postarr['ID'] = $id;
	} else {
		$postarr['post_name']  = sanitize_title( $name_az );
		$postarr['menu_order'] = mc_next_menu_order();
	}
	$id = wp_insert_post( wp_slash( $postarr ), true );
	if ( is_wp_error( $id ) ) {
		return $id;
	}
	update_post_meta( $id, '_mc', wp_slash( wp_json_encode( $meta, JSON_UNESCAPED_UNICODE ) ) );
	mc_bump_version();

	return array( 'product' => mc_product_data( $id ), 'error' => $result['error'] );
}

function mc_next_menu_order() {
	global $wpdb;
	return (int) $wpdb->get_var( "SELECT MAX(menu_order) FROM {$wpdb->posts} WHERE post_type = 'mc_product'" ) + 1;
}

/** Əl ilə sıra əvvəllər qurulubmu (menu_order yazılıbmı). */
function mc_has_manual_order() {
	if ( 'yes' === get_option( 'mc_manual_order_saved', 'no' ) ) {
		return true;
	}
	// Bu yenilənmədən əvvəl qurulmuş sıra da qorunsun: sıra nömrələri artıq yazılıbsa, toxunma.
	global $wpdb;
	return (int) $wpdb->get_var( "SELECT MAX(menu_order) FROM {$wpdb->posts} WHERE post_type = 'mc_product'" ) > 0;
}

/** Sıralamanı yadda saxlayır. $ids verilibsə, əl ilə sıra budur. */
function mc_save_order( $auto, $ids = null ) {
	if ( ! $auto && mc_order_auto() && ! $ids && ! mc_has_manual_order() ) {
		// Əl ilə rejimə İLK keçid: indiki (avtomatik) sıranı götür.
		// Əvvəl əl ilə sıra qurulubsa, ona toxunulmur — geri qayıdanda həmin sıra bərpa olunur.
		$ids = wp_list_pluck( mc_get_products(), 'id' );
	}
	update_option( 'mc_order_auto', $auto ? 'yes' : 'no' );
	if ( is_array( $ids ) ) {
		update_option( 'mc_manual_order_saved', 'yes', false );
		foreach ( array_values( $ids ) as $i => $pid ) {
			$pid = (int) $pid;
			if ( 'mc_product' === get_post_type( $pid ) ) {
				wp_update_post( array( 'ID' => $pid, 'menu_order' => $i + 1 ) );
			}
		}
	}
	mc_bump_version();
}

/** Saytda istifadə üçün (yalnız dərc olunanlar). */
function mc_products_for_site() {
	$out = array();
	foreach ( mc_get_products( true ) as $p ) {
		$out[] = array(
			'id'        => $p['id'],
			'slug'      => $p['slug'],
			'category'  => $p['category'],
			'name'      => $p['name'],
			'desc'      => $p['desc'],
			'material'  => $p['material'],
			'notes'     => $p['notes'],
			'height'    => $p['height'],
			'width'     => $p['width'],
			'length'    => $p['length'],
			'unit'      => $p['unit'],
			'isNew'     => $p['is_new'],
			'code'      => $p['code'],
			'stock'     => $p['stock'],
			'color'     => $p['color'],
			'colorHex'  => $p['color_hex'],
			'price'     => $p['price'],
			'salePrice' => $p['sale_price'],
			'images'    => array_map(
				function ( $im ) {
					return array( 'url' => $im['url'], 'thumb' => $im['thumb'] );
				},
				$p['images']
			),
		);
	}
	return $out;
}
