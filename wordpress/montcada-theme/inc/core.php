<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Saytın dilləri. Birinci dil əsasdır (tərcümə ondan edilir). */
function mc_langs() {
	return array( 'az', 'ru', 'en' );
}

/**
 * site/ qovluğundakı "window.X = {...};" formalı JSON faylını oxuyur.
 */
function mc_read_json_js( $file ) {
	$path = MC_SITE_DIR . '/' . $file;
	if ( ! is_file( $path ) ) {
		return null;
	}
	$src   = file_get_contents( $path );
	$start = strpos( $src, '{' );
	$end   = strrpos( $src, '}' );
	if ( false === $start || false === $end ) {
		return null;
	}
	$data = json_decode( substr( $src, $start, $end - $start + 1 ), true );
	return is_array( $data ) ? $data : null;
}

/** Saytın əsas quruluşu (bölmələr, kateqoriyalar, rənglər) — mc-config.js-dən. */
function mc_base_config() {
	static $cfg = null;
	if ( null === $cfg ) {
		$cfg = mc_read_json_js( 'mc-config.js' );
		if ( ! $cfg ) {
			$cfg = array( 'whatsapp' => '', 'currency' => '₼', 'sections' => array(), 'colors' => array() );
		}
	}
	return $cfg;
}

/** Parametrlər (WhatsApp, DeepL açarı, əlaqə məlumatları). */
function mc_settings() {
	$base     = mc_base_config();
	$defaults = array(
		'whatsapp'   => isset( $base['whatsapp'] ) ? $base['whatsapp'] : '',
		'deepl_key'  => '',
		'phone1'     => '+994 70 364 03 09',
		'phone2'     => '+994 55 204 65 98',
		'email'      => 'info@montcada.az',
		'map_url'    => 'https://maps.app.goo.gl/SySj16duXYWXhycb8',
		'instagram'  => 'https://instagram.com/montcada.az',
		'facebook'   => 'https://www.facebook.com/montcada.az',
		'tiktok'     => 'https://www.tiktok.com/@montcada.az',
		'linkedin'   => 'https://www.linkedin.com/company/montcada-az/',
		'hero_speed'    => 10, // yuxarı slaydlar, saniyə
		'project_speed' => 5,  // layihə karuselləri, saniyə (0 = avtomatik sürüşmə yoxdur)
		'products_speed' => 3, // ana səhifədəki məhsul karuseli, saniyə
		'site_theme'     => 'light', // light = açıq krem, dark = tünd yaşıl
	);
	$saved = get_option( 'mc_settings', array() );
	$out = array_merge( $defaults, is_array( $saved ) ? $saved : array() );
	// Əvvəlki versiyada müvəqqəti yazılmış montcada.az linkləri əsl səhifələrlə əvəz olunsun.
	foreach ( array( 'instagram', 'facebook', 'tiktok', 'linkedin' ) as $k ) {
		if ( in_array( rtrim( (string) $out[ $k ], '/' ), array( '', 'https://montcada.az', 'http://montcada.az' ), true ) ) {
			$out[ $k ] = $defaults[ $k ];
		}
	}
	return $out;
}

/** Bütün rənglər: əsas rənglər + admin paneldə əlavə olunanlar. */
function mc_colors() {
	$base   = mc_base_config();
	$colors = isset( $base['colors'] ) ? $base['colors'] : array();
	// Əsas rənglərin admin paneldə dəyişdirilmiş rəngi / adı.
	$over = get_option( 'mc_color_overrides', array() );
	foreach ( $colors as &$c ) {
		$c['base'] = true; // əsas rəng (silinsə, gizlədilir)
	}
	unset( $c );
	if ( is_array( $over ) ) {
		foreach ( $colors as &$c ) {
			if ( isset( $over[ $c['id'] ] ) ) {
				$c['hex'] = $over[ $c['id'] ]['hex'] ?: $c['hex'];
				if ( ! empty( $over[ $c['id'] ]['label']['az'] ) ) {
					$c['label'] = $over[ $c['id'] ]['label'];
					unset( $c['labelKey'] );
				}
			}
		}
		unset( $c );
	}
	// Admin paneldə silinmiş əsas rənglər.
	$hidden = (array) get_option( 'mc_colors_hidden', array() );
	$colors = array_values( array_filter( $colors, function ( $c ) use ( $hidden ) { return ! in_array( $c['id'], $hidden, true ); } ) );
	$extra  = get_option( 'mc_colors', array() );
	if ( is_array( $extra ) ) {
		foreach ( $extra as $c ) {
			$colors[] = $c;
		}
	}
	return $colors;
}

/** Bütün kateqoriya id-ləri. */
function mc_category_ids() {
	$ids = array();
	foreach ( mc_base_config()['sections'] as $section ) {
		foreach ( $section['categories'] as $cat ) {
			$ids[] = $cat['id'];
		}
	}
	return $ids;
}

/** Dəyişiklik versiyası: sayt fayllarının keşini yeniləmək üçün. */
function mc_bump_version() {
	update_option( 'mc_data_version', time(), false );
}

function mc_data_version() {
	return (string) get_option( 'mc_data_version', '1' );
}

/** {az,ru,en} formalı obyekti təmizləyir. */
function mc_clean_i18n( $value, $multiline = false ) {
	$out = array();
	foreach ( mc_langs() as $l ) {
		$v         = is_array( $value ) && isset( $value[ $l ] ) ? (string) $value[ $l ] : '';
		$out[ $l ] = $multiline ? sanitize_textarea_field( $v ) : sanitize_text_field( $v );
	}
	return $out;
}
