<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Səhifə kartları (məs. Decking səhifəsindəki seriya kartları): admin paneldən
 * adı, təsviri (3 dildə), sırası və görünməsi dəyişdirilir.
 * Saxlanma: mc_cards = { "decking.html": [ {href, title{az,ru,en}, desc{az,ru,en}, hidden}, ... ] }
 */

/** Kartları redaktə olunan səhifələr. */
function mc_card_pages() {
	return array( 'decking.html' );
}

/** HTML-dən kart bloklarını tapır: href → [html, title, descKey, desc]. */
function mc_parse_cards( $html ) {
	$cards = array();
	if ( preg_match_all( '~<a class="collection-card" href="([^"]+)">.*?</a>\s*~s', $html, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE ) ) {
		foreach ( $m as $mm ) {
			$block = $mm[0][0];
			preg_match( '~<strong>(.*?)</strong>~s', $block, $t );
			preg_match( '~<small(?:\s+data-i18n="([^"]+)")?>(.*?)</small>~s', $block, $d );
			$cards[] = array(
				'href'    => $mm[1][0],
				'html'    => $block,
				'offset'  => $mm[0][1],
				'title'   => isset( $t[1] ) ? html_entity_decode( $t[1], ENT_QUOTES, 'UTF-8' ) : '',
				'descKey' => $d[1] ?? '',
				'desc'    => isset( $d[2] ) ? html_entity_decode( $d[2], ENT_QUOTES, 'UTF-8' ) : '',
			);
		}
	}
	return $cards;
}

/** Admin panel üçün: hər səhifənin kartları (saxlanmış dəyişikliklərlə birlikdə). */
function mc_cards_for_admin() {
	$saved = get_option( 'mc_cards', array() );
	$texts = mc_texts();
	$out   = array();
	foreach ( mc_card_pages() as $page ) {
		$file = MC_SITE_DIR . '/' . $page;
		if ( ! is_file( $file ) ) {
			continue;
		}
		$defaults = array();
		foreach ( mc_parse_cards( (string) file_get_contents( $file ) ) as $c ) {
			$desc = array();
			foreach ( mc_langs() as $l ) {
				$flat       = mc_flatten( $texts[ $l ] ?? array() );
				$desc[ $l ] = '' !== $c['descKey'] && isset( $flat[ $c['descKey'] ] ) ? $flat[ $c['descKey'] ] : $c['desc'];
			}
			$defaults[ $c['href'] ] = array(
				'href'   => $c['href'],
				'title'  => array_fill_keys( mc_langs(), $c['title'] ),
				'desc'   => $desc,
				'hidden' => false,
			);
		}
		$list = array();
		foreach ( (array) ( $saved[ $page ] ?? array() ) as $s ) {
			if ( isset( $defaults[ $s['href'] ] ) ) {
				$c = $defaults[ $s['href'] ];
				foreach ( array( 'title', 'desc' ) as $f ) {
					foreach ( mc_langs() as $l ) {
						if ( '' !== (string) ( $s[ $f ][ $l ] ?? '' ) ) {
							$c[ $f ][ $l ] = $s[ $f ][ $l ];
						}
					}
				}
				$c['hidden'] = ! empty( $s['hidden'] );
				$list[]      = $c;
				unset( $defaults[ $s['href'] ] );
			}
		}
		$out[ $page ] = array_merge( $list, array_values( $defaults ) );
	}
	return $out;
}

/** Səhifəni çıxarmazdan əvvəl kartları saxlanmış ad/sıra ilə yenidən qurur. */
function mc_apply_cards( $name, $html ) {
	$saved = get_option( 'mc_cards', array() );
	if ( empty( $saved[ $name ] ) ) {
		return $html;
	}
	$cards = mc_parse_cards( $html );
	if ( ! $cards ) {
		return $html;
	}
	$lang   = mc_current_lang();
	$byHref = array();
	foreach ( $cards as $c ) {
		$byHref[ $c['href'] ] = $c;
	}
	$order = array();
	foreach ( $saved[ $name ] as $s ) {
		if ( isset( $byHref[ $s['href'] ] ) ) {
			$order[] = array( $byHref[ $s['href'] ], $s );
			unset( $byHref[ $s['href'] ] );
		}
	}
	foreach ( $byHref as $c ) {
		$order[] = array( $c, null );
	}
	$built = '';
	foreach ( $order as $pair ) {
		list( $c, $s ) = $pair;
		$block = $c['html'];
		if ( $s ) {
			if ( ! empty( $s['hidden'] ) ) {
				continue;
			}
			$title = $s['title'][ $lang ] ?? '';
			$title = '' !== $title ? $title : ( $s['title']['az'] ?? '' );
			$desc  = $s['desc'][ $lang ] ?? '';
			$desc  = '' !== $desc ? $desc : ( $s['desc']['az'] ?? '' );
			if ( '' !== $title ) {
				$block = preg_replace( '~<strong>.*?</strong>~s', '<strong>' . mc_esc_text( $title ) . '</strong>', $block, 1 );
			}
			if ( '' !== $desc ) {
				$block = preg_replace( '~<small(?:\s+data-i18n="[^"]*")?>.*?</small>~s', '<small>' . mc_esc_text( $desc ) . '</small>', $block, 1 );
			}
		}
		$built .= $block;
	}
	// Bütün kartlar ardıcıl yerləşir: birincinin yerindən sonuncunun sonuna qədər əvəz et.
	$first = $cards[0]['offset'];
	$last  = end( $cards );
	$end   = $last['offset'] + strlen( $last['html'] );
	return substr( $html, 0, $first ) . $built . substr( $html, $end );
}
