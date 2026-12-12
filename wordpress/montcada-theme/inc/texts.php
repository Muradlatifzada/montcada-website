<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Saytın bütün mətnləri (az/ru/en). İlk dəfə translations.js-dən götürülür. */
function mc_texts() {
	$texts = get_option( 'mc_texts' );
	if ( ! is_array( $texts ) || empty( $texts['az'] ) ) {
		$texts = mc_read_json_js( 'translations.js' );
		if ( ! $texts ) {
			$texts = array( 'az' => array(), 'ru' => array(), 'en' => array() );
		}
		update_option( 'mc_texts', $texts, false );
	} else {
		// Saytın yeni versiyasında əlavə olunan açarları da götür (mövcud mətnlərə toxunmadan).
		$file = mc_read_json_js( 'translations.js' );
		if ( $file ) {
			$merged = false;
			foreach ( mc_langs() as $l ) {
				if ( isset( $file[ $l ] ) ) {
					$before      = wp_json_encode( $texts[ $l ] ?? array() );
					$texts[ $l ] = mc_merge_missing( $texts[ $l ] ?? array(), $file[ $l ] );
					$merged      = $merged || wp_json_encode( $texts[ $l ] ) !== $before;
				}
			}
			if ( $merged ) {
				update_option( 'mc_texts', $texts, false );
			}
		}
	}
	return $texts;
}

function mc_merge_missing( $have, $file ) {
	foreach ( $file as $k => $v ) {
		if ( ! array_key_exists( $k, $have ) ) {
			$have[ $k ] = $v;
		} elseif ( is_array( $v ) && is_array( $have[ $k ] ) ) {
			$have[ $k ] = mc_merge_missing( $have[ $k ], $v );
		}
	}
	return $have;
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
