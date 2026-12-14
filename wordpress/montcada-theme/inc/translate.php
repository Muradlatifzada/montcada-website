<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Mətnləri DeepL ilə tərcümə edir (əsas dil AZ → $target).
 *
 * @param string[] $texts  Tərcümə olunacaq mətnlər.
 * @param string   $target 'ru' və ya 'en'.
 * @return string[]|WP_Error Eyni sırada tərcümələr.
 */
function mc_translate( array $texts, $target ) {
	$key = trim( mc_settings()['deepl_key'] );
	if ( '' === $key ) {
		return new WP_Error( 'mc_no_key', 'Tərcümə açarı yazılmayıb (Parametrlər bölməsi).' );
	}
	$texts = array_values( $texts );
	if ( ! $texts ) {
		return array();
	}
	// Google Cloud açarları "AIza" ilə başlayır — onda Google Translate işlədilir.
	if ( 0 === strpos( $key, 'AIza' ) ) {
		return mc_google_translate( $texts, $target, $key );
	}
	$endpoint = ( ':fx' === substr( $key, -3 ) ) ? 'https://api-free.deepl.com/v2/translate' : 'https://api.deepl.com/v2/translate';
	$target   = ( 'en' === $target ) ? 'EN-US' : strtoupper( $target );
	$result   = array();

	foreach ( array_chunk( $texts, 40 ) as $chunk ) {
		$body = array(
			'text'         => $chunk,
			'source_lang'  => 'AZ',
			'target_lang'  => $target,
			'tag_handling' => 'html',
			'model_type'   => 'prefer_quality_optimized',
		);
		$response = mc_deepl_request( $endpoint, $key, $body );
		// Köhnə hesablarda model_type qəbul olunmaya bilər: onsuz bir də yoxla.
		if ( is_wp_error( $response ) && 400 === (int) $response->get_error_data() ) {
			unset( $body['model_type'] );
			$response = mc_deepl_request( $endpoint, $key, $body );
		}
		if ( is_wp_error( $response ) ) {
			return $response;
		}
		foreach ( $response['translations'] as $tr ) {
			$result[] = (string) $tr['text'];
		}
	}
	return $result;
}

/**
 * Google Cloud Translation (Basic, v2).
 */
function mc_google_translate( array $texts, $target, $key ) {
	$result = array();
	foreach ( array_chunk( $texts, 40 ) as $chunk ) {
		$res = wp_remote_post(
			'https://translation.googleapis.com/language/translate/v2?key=' . rawurlencode( $key ),
			array(
				'timeout' => 30,
				'headers' => array( 'Content-Type' => 'application/json' ),
				'body'    => wp_json_encode(
					array(
						'q'      => $chunk,
						'source' => 'az',
						'target' => $target,
						'format' => 'text',
					)
				),
			)
		);
		if ( is_wp_error( $res ) ) {
			return new WP_Error( 'mc_google', 'Google-a qoşulmaq olmadı: ' . $res->get_error_message() );
		}
		$code = (int) wp_remote_retrieve_response_code( $res );
		$data = json_decode( wp_remote_retrieve_body( $res ), true );
		if ( 200 !== $code || ! isset( $data['data']['translations'] ) ) {
			$msg = isset( $data['error']['message'] ) ? $data['error']['message'] : 'HTTP ' . $code;
			if ( 400 === $code && false !== stripos( $msg, 'API key not valid' ) ) {
				$msg = 'Google açarı səhvdir.';
			} elseif ( 403 === $code ) {
				$msg = 'Google icazə vermədi: ' . $msg . ' (Cloud Translation API aktiv edilib? Billing qoşulub?)';
			}
			return new WP_Error( 'mc_google', 'Tərcümə alınmadı: ' . $msg, $code );
		}
		foreach ( $data['data']['translations'] as $tr ) {
			$result[] = html_entity_decode( (string) $tr['translatedText'], ENT_QUOTES, 'UTF-8' );
		}
	}
	return $result;
}

function mc_deepl_request( $endpoint, $key, $body ) {
	$res = wp_remote_post(
		$endpoint,
		array(
			'timeout' => 30,
			'headers' => array(
				'Authorization' => 'DeepL-Auth-Key ' . $key,
				'Content-Type'  => 'application/json',
			),
			'body'    => wp_json_encode( $body ),
		)
	);
	if ( is_wp_error( $res ) ) {
		return new WP_Error( 'mc_deepl', 'DeepL-ə qoşulmaq olmadı: ' . $res->get_error_message() );
	}
	$code = (int) wp_remote_retrieve_response_code( $res );
	$data = json_decode( wp_remote_retrieve_body( $res ), true );
	if ( 200 !== $code || ! isset( $data['translations'] ) ) {
		$msg = isset( $data['message'] ) ? $data['message'] : 'HTTP ' . $code;
		if ( false !== stripos( wp_remote_retrieve_body( $res ), 'Unavailable in your region' ) ) {
			$msg = 'DeepL bu serverin ölkəsində işləmir. Google Translate açarı yazın.';
		} elseif ( 403 === $code ) {
			$msg = 'DeepL açarı səhvdir.';
		} elseif ( 456 === $code ) {
			$msg = 'DeepL-in aylıq pulsuz limiti bitib.';
		}
		return new WP_Error( 'mc_deepl', 'Tərcümə alınmadı: ' . $msg, $code );
	}
	return $data;
}

/**
 * {az,ru,en} sahəsini tərcümə qaydası ilə hazırlayır.
 *
 * @param array $new      Admin paneldən gələn dəyərlər.
 * @param bool  $auto     Quş işarəsi.
 * @param array $old      Bazadakı köhnə dəyərlər.
 * @param bool  $old_auto Köhnə quş işarəsi.
 * @param array $jobs     Tərcümə ediləcəklərin siyahısı (istinadla doldurulur).
 * @param string $id      Bu sahənin adı (nəticəni yerinə qoymaq üçün).
 */
function mc_plan_i18n( $new, $auto, $old, $old_auto, array &$jobs, $id ) {
	$az = trim( (string) $new['az'] );
	if ( ! $auto ) {
		return $new; // Əl ilə yazılıb: üstünlük istifadəçinindir.
	}
	$changed = ! $old || trim( (string) $old['az'] ) !== $az || ! $old_auto;
	$out     = $new;
	foreach ( array( 'ru', 'en' ) as $l ) {
		$out[ $l ] = $old ? (string) $old[ $l ] : '';
		if ( '' === $az ) {
			$out[ $l ] = '';
		} elseif ( $changed || '' === $out[ $l ] ) {
			$jobs[ $l ][ $id ] = $az;
		}
	}
	return $out;
}

/**
 * Plandakı tərcümələri icra edir.
 *
 * @param array $jobs ['ru' => [id => text], 'en' => [...]].
 * @return array [ 'ru' => [id => tərcümə], ... , 'error' => string|null ]
 */
function mc_run_jobs( array $jobs ) {
	$out = array( 'error' => null );
	foreach ( $jobs as $lang => $items ) {
		if ( ! $items ) {
			continue;
		}
		$res = mc_translate( array_values( $items ), $lang );
		if ( is_wp_error( $res ) ) {
			$out['error'] = $res->get_error_message();
			return $out;
		}
		$out[ $lang ] = array_combine( array_keys( $items ), $res );
	}
	return $out;
}
