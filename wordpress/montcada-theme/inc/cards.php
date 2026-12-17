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
	static $pages = null;
	if ( null === $pages ) {
		$pages = array();
		foreach ( (array) glob( MC_SITE_DIR . '/*.html' ) as $f ) {
			if ( preg_match( mc_card_regex(), (string) file_get_contents( $f ) ) ) {
				$pages[] = basename( $f );
			}
		}
	}
	return $pages;
}

/** Kart bloku: <a class="collection-card|card|category-card|category" [id] href="...">...</a> */
function mc_card_regex() {
	return '~<a class="(collection-card|card|category-card|category)"((?:\s+id="[^"]*")?)\s+href="([^"]+)">(.*?)</a>\s*~s';
}

/** Kart növünə görə ad və təsvir elementləri. */
function mc_card_parts( $class ) {
	switch ( $class ) {
		case 'collection-card':
			return array( '~<strong[^>]*>(.*?)</strong>~s', '~<small[^>]*>(.*?)</small>~s' );
		case 'card':
			return array( '~<strong[^>]*>(.*?)</strong>~s', '~<span data-i18n="[^"]*"[^>]*>(.*?)</span>~s' );
		case 'category':
			return array( '~<h3[^>]*>(.*?)</h3>~s', '~<span data-i18n="[^"]*"[^>]*>(.*?)</span>~s' );
		default: // category-card
			return array( '~<span data-i18n="[^"]*"[^>]*>(.*?)</span>~s', null );
	}
}

/** HTML-dən kart bloklarını tapır: href → [html, title, descKey, desc]. */
function mc_parse_cards( $html ) {
	$cards = array();
	if ( preg_match_all( mc_card_regex(), $html, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE ) ) {
		foreach ( $m as $mm ) {
			$block = $mm[0][0];
			list( $tre, $dre ) = mc_card_parts( $mm[1][0] );
			$title = $desc = $tkey = $dkey = '';
			if ( preg_match( $tre, $block, $t ) ) {
				$title = trim( wp_strip_all_tags( $t[1] ) );
				$tkey  = preg_match( '~data-i18n="([^"]+)"~', $t[0], $k ) ? $k[1] : '';
			}
			if ( $dre && preg_match( $dre, $block, $d ) ) {
				$desc = trim( wp_strip_all_tags( $d[1] ) );
				$dkey = preg_match( '~data-i18n="([^"]+)"~', $d[0], $k ) ? $k[1] : '';
			}
			$cards[] = array(
				'class'    => $mm[1][0],
				'href'     => $mm[3][0],
				'html'     => $block,
				'offset'   => $mm[0][1],
				'title'    => html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ),
				'titleKey' => $tkey,
				'desc'     => html_entity_decode( $desc, ENT_QUOTES, 'UTF-8' ),
				'descKey'  => $dkey,
				'hasDesc'  => null !== $dre,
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
			$desc  = array();
			$title = array();
			foreach ( mc_langs() as $l ) {
				$flat        = mc_flatten( $texts[ $l ] ?? array() );
				$title[ $l ] = '' !== $c['titleKey'] && isset( $flat[ $c['titleKey'] ] ) ? $flat[ $c['titleKey'] ] : $c['title'];
				$desc[ $l ]  = '' !== $c['descKey'] && isset( $flat[ $c['descKey'] ] ) ? $flat[ $c['descKey'] ] : $c['desc'];
			}
			$defaults[ $c['href'] ] = array(
				'href'    => $c['href'],
				'title'   => $title,
				'desc'    => $desc,
				'hasDesc' => $c['hasDesc'],
				'state'   => 'open',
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
				$c['state'] = mc_card_state( $s );
				$list[]     = $c;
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
			$state = mc_card_state( $s );
			if ( 'hidden' === $state ) {
				continue;
			}
			list( $tre, $dre ) = mc_card_parts( $c['class'] );
			$title = mc_card_text( $s, 'title', $lang );
			$desc  = mc_card_text( $s, 'desc', $lang );
			if ( '' !== $title ) {
				$block = preg_replace_callback( $tre, function ( $m ) use ( $title ) {
					$open = preg_replace( '~\s*data-i18n="[^"]*"~', '', substr( $m[0], 0, strpos( $m[0], '>' ) + 1 ) );
					$tag  = preg_match( '~^<([a-z0-9]+)~', $open, $tm ) ? $tm[1] : 'span';
					return $open . mc_esc_text( $title ) . '</' . $tag . '>';
				}, $block, 1 );
			}
			if ( '' !== $desc && $dre ) {
				$block = preg_replace_callback( $dre, function ( $m ) use ( $desc ) {
					$open = preg_replace( '~\s*data-i18n="[^"]*"~', '', substr( $m[0], 0, strpos( $m[0], '>' ) + 1 ) );
					$tag  = preg_match( '~^<([a-z0-9]+)~', $open, $tm ) ? $tm[1] : 'span';
					return $open . mc_esc_text( $desc ) . '</' . $tag . '>';
				}, $block, 1 );
			}
			if ( 'soon' === $state ) {
				// Bağlı kart: link işləmir, üstündə "Tezliklə" yazılır.
				$soon  = mc_flatten( mc_texts()[ $lang ] ?? array() )['common.comingSoon'] ?? 'Tezliklə';
				$block = preg_replace(
					'~^<a class="([^"]+)"((?:\s+id="[^"]*")?)\s+href="[^"]*">~',
					'<a class="$1 is-soon"$2 aria-disabled="true"><span class="soon-badge">' . mc_esc_text( $soon ) . '</span>',
					$block,
					1
				);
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

/** Kartın vəziyyəti: open | soon | hidden (köhnə "hidden" sahəsi də nəzərə alınır). */
function mc_card_state( $s ) {
	$st = $s['state'] ?? ( ! empty( $s['hidden'] ) ? 'hidden' : 'open' );
	return in_array( $st, array( 'open', 'soon', 'hidden' ), true ) ? $st : 'open';
}

function mc_card_text( $s, $field, $lang ) {
	$v = (string) ( $s[ $field ][ $lang ] ?? '' );
	return '' !== $v ? $v : (string) ( $s[ $field ]['az'] ?? '' );
}
