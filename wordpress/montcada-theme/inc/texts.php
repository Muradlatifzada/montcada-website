<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Saytın bütün mətnləri (az/ru/en).
 * İlk dəfə translations.js-dən götürülür. Sayt yeniləndikdə (yeni mövzu yüklənəndə)
 * admin paneldə dəyişdirilməmiş mətnlər faylın yeni versiyasına uyğunlaşdırılır,
 * istifadəçinin özünün dəyişdiyi mətnlərə toxunulmur.
 */
function mc_texts() {
	$texts = get_option( 'mc_texts' );
	$file  = mc_read_json_js( 'translations.js' );
	if ( ! $file ) {
		return is_array( $texts ) ? $texts : array( 'az' => array(), 'ru' => array(), 'en' => array() );
	}
	$base = get_option( 'mc_texts_base' );
	if ( ! is_array( $texts ) || empty( $texts['az'] ) ) {
		update_option( 'mc_texts', $file, false );
		update_option( 'mc_texts_base', $file, false );
		return $file;
	}
	if ( is_array( $base ) && wp_json_encode( $base ) === wp_json_encode( $file ) ) {
		return $texts; // fayl dəyişməyib
	}

	$out = $file;
	foreach ( mc_langs() as $l ) {
		$have = mc_flatten( $texts[ $l ] ?? array() );
		$old  = is_array( $base ) ? mc_flatten( $base[ $l ] ?? array() ) : array();
		$new  = mc_flatten( $file[ $l ] ?? array() );
		foreach ( $new as $key => $value ) {
			// Admin paneldə dəyişdirilibsə (köhnə fayl mətnindən fərqlidirsə) — saxla.
			if ( isset( $have[ $key ], $old[ $key ] ) && $have[ $key ] !== $old[ $key ] ) {
				mc_set_path( $out[ $l ], $key, $have[ $key ] );
			}
		}
	}
	update_option( 'mc_texts', $out, false );
	update_option( 'mc_texts_base', $file, false );
	mc_bump_version();
	return $out;
}

/** İç-içə massivi "a.b.c" => dəyər formasına salır. */
function mc_flatten( $arr, $prefix = '' ) {
	$out = array();
	foreach ( $arr as $k => $v ) {
		$key = '' === $prefix ? (string) $k : $prefix . '.' . $k;
		if ( is_array( $v ) ) {
			$out += mc_flatten( $v, $key );
		} else {
			$out[ $key ] = (string) $v;
		}
	}
	return $out;
}

function mc_set_path( &$arr, $path, $value ) {
	$ref = &$arr;
	foreach ( explode( '.', $path ) as $p ) {
		if ( ! isset( $ref[ $p ] ) || ! is_array( $ref[ $p ] ) ) {
			$ref[ $p ] = array();
		}
		$ref = &$ref[ $p ];
	}
	$ref = $value;
}

/** Mətnlərin quş işarələri: açar => true (avtomatik) / false (əl ilə). Yoxdursa avtomatik. */
function mc_text_auto() {
	$auto = get_option( 'mc_text_auto', array() );
	return is_array( $auto ) ? $auto : array();
}

/** Admin panel üçün: hər açar üçün az/ru/en və quş işarəsi. */
function mc_texts_for_admin() {
	$texts = mc_texts();
	$flat  = array();
	foreach ( mc_langs() as $l ) {
		$flat[ $l ] = mc_flatten( $texts[ $l ] ?? array() );
	}
	$auto = mc_text_auto();
	$rows = array();
	foreach ( $flat['az'] as $key => $az ) {
		$rows[] = array(
			'key'  => $key,
			'az'   => $az,
			'ru'   => $flat['ru'][ $key ] ?? '',
			'en'   => $flat['en'][ $key ] ?? '',
			'auto' => array_key_exists( $key, $auto ) ? (bool) $auto[ $key ] : true,
			'html' => (bool) preg_match( '/<[a-z]/i', $az ),
		);
	}
	return $rows;
}

/**
 * Dəyişən mətnləri yadda saxlayır.
 *
 * @param array $changes [ [key, az, ru, en, auto], ... ]
 * @return array [ 'rows' => yenilənmiş sətirlər, 'error' => ?string ]
 */
function mc_save_texts( array $changes ) {
	$texts = mc_texts();
	$flat  = array();
	foreach ( mc_langs() as $l ) {
		$flat[ $l ] = mc_flatten( $texts[ $l ] ?? array() );
	}
	$auto_map = mc_text_auto();
	$jobs     = array();
	$planned  = array();

	foreach ( $changes as $c ) {
		$key = isset( $c['key'] ) ? (string) $c['key'] : '';
		if ( ! array_key_exists( $key, $flat['az'] ) ) {
			continue; // yalnız mövcud açarlar
		}
		$allow_html = (bool) preg_match( '/<[a-z]/i', $flat['az'][ $key ] );
		$clean      = function ( $v ) use ( $allow_html ) {
			$v = (string) $v;
			return $allow_html ? wp_kses_post( $v ) : sanitize_textarea_field( $v );
		};
		$new      = array( 'az' => $clean( $c['az'] ?? '' ), 'ru' => $clean( $c['ru'] ?? '' ), 'en' => $clean( $c['en'] ?? '' ) );
		$auto     = ! empty( $c['auto'] );
		$old      = array( 'az' => $flat['az'][ $key ], 'ru' => $flat['ru'][ $key ] ?? '', 'en' => $flat['en'][ $key ] ?? '' );
		$old_auto = array_key_exists( $key, $auto_map ) ? (bool) $auto_map[ $key ] : true;

		$planned[ $key ]  = mc_plan_i18n( $new, $auto, $old, $old_auto, $jobs, $key );
		$auto_map[ $key ] = $auto;
	}

	$result = mc_run_jobs( $jobs );
	foreach ( $planned as $key => $vals ) {
		foreach ( array( 'ru', 'en' ) as $l ) {
			if ( isset( $jobs[ $l ][ $key ] ) ) {
				// Tərcümə alınmadısa: köhnə tərcümə qalır, o da yoxdursa AZ mətni.
				$vals[ $l ] = isset( $result[ $l ][ $key ] ) ? $result[ $l ][ $key ] : ( '' !== $vals[ $l ] ? $vals[ $l ] : $vals['az'] );
			}
		}
		foreach ( mc_langs() as $l ) {
			mc_set_path( $texts[ $l ], $key, $vals[ $l ] );
		}
	}

	update_option( 'mc_texts', $texts, false );
	update_option( 'mc_text_auto', $auto_map, false );
	mc_bump_version();

	$rows = array();
	foreach ( mc_texts_for_admin() as $row ) {
		if ( isset( $planned[ $row['key'] ] ) ) {
			$rows[] = $row;
		}
	}
	return array( 'rows' => $rows, 'error' => $result['error'] );
}
