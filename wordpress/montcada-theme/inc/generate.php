<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function mc_js_json( $data ) {
	return wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT );
}

/**
 * Admin paneldən idarə olunan faylın məzmunu. null = faylın özü verilsin.
 */
function mc_generated_content( $file ) {
	$head = "/* MONTCADA admin paneldən avtomatik yaradılıb. */\n";
	switch ( $file ) {
		case 'translations.js':
			return $head . 'window.MONTCADA_TRANSLATIONS = ' . mc_js_json( mc_texts() ) . ";\n";

		case 'mc-config.js':
			$cfg             = mc_base_config();
			$s               = mc_settings();
			$cfg['whatsapp'] = preg_replace( '/\D/', '', $s['whatsapp'] );
			$cfg['colors']   = mc_colors();
			return $head . 'window.MONTCADA_CONFIG = ' . mc_js_json( $cfg ) . ";\n";

		case 'products-data.js':
			return $head . 'window.MONTCADA_PRODUCTS = ' . mc_js_json( mc_products_with_projects( mc_products_for_site() ) ) . ";\n";

		case 'decking-products.js':
			$list = mc_color_slider_products( 'decking/' );
			return null === $list ? null : $head . 'window.MONTCADA_DECKING_PRODUCTS = ' . mc_js_json( $list ) . ";\n";

		case 'wall-panels-products.js':
			$list = mc_color_slider_products( 'divar-panelleri/' );
			return null === $list ? null : $head . 'window.MONTCADA_WALL_PRODUCTS = ' . mc_js_json( $list ) . ";\n";

		case 'decking-projects.js':
			$projects = get_option( 'mc_projects' );
			if ( ! is_array( $projects ) ) {
				return null;
			}
			$decking = array_values( array_filter( $projects, function ( $it ) { return 'decking' === ( $it['section'] ?? 'decking' ); } ) );
			return $head . 'window.MONTCADA_DECKING_PROJECTS = ' . mc_js_json( mc_projects_with_products( $decking ) ) . ";\n";

		case 'all-projects.js':
			$projects = get_option( 'mc_projects' );
			if ( ! is_array( $projects ) ) {
				$projects = mc_projects_for_admin(); // hələ saxlanmayıbsa: saytdakı nümunə layihələr
			}
			return $head . 'window.MONTCADA_ALL_PROJECTS = ' . mc_js_json( mc_projects_mixed( $projects ) ) . ";\n";

		case 'contacts.js':
			$src = file_get_contents( MC_SITE_DIR . '/contacts.js' );
			$s   = mc_settings();
			$obj = array(
				'phone1'  => array( 'href' => 'tel:' . preg_replace( '/[^\d+]/', '', $s['phone1'] ), 'text' => '☎ ' . $s['phone1'] ),
				'phone2'  => array( 'href' => 'tel:' . preg_replace( '/[^\d+]/', '', $s['phone2'] ), 'text' => '☎ ' . $s['phone2'] ),
				'email'   => array( 'href' => 'mailto:' . $s['email'], 'text' => '✉ ' . $s['email'] ),
				'address' => array( 'href' => $s['map_url'], 'text' => '📍 Bakı, Akademik Həsən Əliyev 93' ),
				'social'  => array(
					'whatsapp'  => 'https://wa.me/' . preg_replace( '/\D/', '', $s['whatsapp'] ?: '994703640309' ),
					'instagram' => $s['instagram'],
					'facebook'  => $s['facebook'],
					'tiktok'    => $s['tiktok'],
					'linkedin'  => $s['linkedin'],
				),
			);
			$end = strpos( $src, "};\n" );
			if ( false === $end ) {
				return null;
			}
			return $head . 'window.MONTCADA_CONTACTS = ' . mc_js_json( $obj ) . ";\n" . substr( $src, $end + 3 );
	}
	return null;
}

/**
 * Rəng seçimi slayderi üçün məhsullar. Bu bölmədə rəngi olan məhsul yoxdursa null
 * (o zaman saytdakı nümunə fayl göstərilir).
 */
function mc_color_slider_products( $prefix ) {
	$texts = mc_texts();
	$list  = array();
	// Rənglər: kod → {hex, label{az,ru,en}} (sayt səhifəsində yeni rəng düymələri üçün).
	$colors = array();
	foreach ( mc_colors() as $c ) {
		$label = array();
		foreach ( mc_langs() as $l ) {
			if ( ! empty( $c['labelKey'] ) ) {
				$label[ $l ] = (string) ( mc_flatten( $texts[ $l ] ?? array() )[ $c['labelKey'] ] ?? $c['id'] );
			} else {
				$label[ $l ] = (string) ( $c['label'][ $l ] ?? '' ) ?: (string) ( $c['label']['az'] ?? $c['id'] );
			}
		}
		$colors[ $c['id'] ] = array( 'hex' => $c['hex'], 'label' => $label );
	}
	// Kateqoriyalar: id → {səhifə, ad{az,ru,en}} (slayderdə "Elite seriyası" linki üçün).
	$cats = array();
	foreach ( mc_base_config()['sections'] as $section ) {
		foreach ( $section['categories'] as $cat ) {
			$label = array();
			foreach ( mc_langs() as $l ) {
				$label[ $l ] = (string) ( mc_flatten( $texts[ $l ] ?? array() )[ $cat['labelKey'] ] ?? $cat['id'] );
			}
			$cats[ $cat['id'] ] = array( 'page' => $cat['page'], 'label' => $label );
		}
	}
	foreach ( mc_products_for_site() as $p ) {
		if ( 0 !== strpos( $p['category'], $prefix ) || '' === $p['color'] ) {
			continue;
		}
		$params = array();
		if ( implode( '', $p['material'] ) !== '' ) {
			$params['material'] = $p['material'];
		}
		foreach ( array( 'height', 'width', 'length' ) as $f ) {
			if ( '' !== $p[ $f ] && null !== $p[ $f ] ) {
				$v = array();
				foreach ( mc_langs() as $l ) {
					$ukey    = 'sm' === $p['unit'] ? 'cm' : $p['unit'];
					$unit    = $texts[ $l ]['products'][ $ukey ] ?? $p['unit'];
					$v[ $l ] = $p[ $f ] . ' ' . $unit;
				}
				$params[ $f ] = $v;
			}
		}
		$list[] = array(
			'color'  => $p['color'],
			'name'   => $p['name'],
			'image'  => $p['images'] ? $p['images'][0]['url'] : '',
			'params' => $params,
			'link'   => 'mehsul.html?p=' . rawurlencode( $p['slug'] ),
			'isNew'  => $p['isNew'],
			'code'   => $p['code'],
			'stock'  => $p['stock'],
			'colorHex'   => $colors[ $p['color'] ]['hex'] ?? '',
			'colorLabel' => $colors[ $p['color'] ]['label'] ?? null,
			'categoryPage'  => $cats[ $p['category'] ]['page'] ?? '',
			'categoryLabel' => $cats[ $p['category'] ]['label'] ?? null,
		);
	}
	return $list ? $list : null;
}

/**
 * Layihələrə istifadə olunan məhsulların linklərini əlavə edir.
 * Məhsul stokdadırsa — məhsul səhifəsinə, bitibsə — onun bölməsinə (kateqoriya səhifəsinə) aparır.
 */
function mc_projects_with_products( $projects ) {
	$by_id = array();
	foreach ( mc_products_for_site() as $p ) {
		$by_id[ $p['id'] ] = $p;
	}
	$pages = array();
	foreach ( mc_base_config()['sections'] as $section ) {
		foreach ( $section['categories'] as $cat ) {
			$pages[ $cat['id'] ] = $cat['page'];
		}
	}
	$out = array();
	foreach ( array_values( $projects ) as $it ) {
		$links = array();
		foreach ( (array) ( $it['products'] ?? array() ) as $id ) {
			if ( ! isset( $by_id[ $id ] ) ) {
				continue; // silinib və ya gizlədilib
			}
			$p   = $by_id[ $id ];
			$out_of_stock = 'out' === $p['stock'];
			$links[] = array(
				'name'  => $p['name'],
				'code'  => $p['code'],
				'out'   => $out_of_stock,
				'url'   => $out_of_stock && isset( $pages[ $p['category'] ] ) ? $pages[ $p['category'] ] : 'mehsul.html?p=' . rawurlencode( $p['slug'] ),
			);
		}
		unset( $it['products'] );
		$it['products'] = $links;
		$out[]          = $it;
	}
	return $out;
}

/**
 * Hər məhsula onun istifadə olunduğu layihələri əlavə edir
 * (məhsul pəncərəsində "Bu məhsul layihələrdə" bölməsi üçün).
 */
function mc_products_with_projects( $products ) {
	$projects = get_option( 'mc_projects' );
	if ( ! is_array( $projects ) ) {
		return $products;
	}
	$used = array();
	$projects = array_values( array_filter( $projects, function ( $it ) { return 'decking' === ( $it['section'] ?? 'decking' ); } ) );
	foreach ( $projects as $i => $it ) {
		foreach ( (array) ( $it['products'] ?? array() ) as $id ) {
			$used[ (int) $id ][] = array(
				'n'     => $i + 1,
				'title' => $it['title'] ?? null,
				'thumb' => 'video' === ( $it['type'] ?? '' ) ? ( $it['poster'] ?? '' ) : ( $it['src'] ?? '' ),
			);
		}
	}
	foreach ( $products as &$p ) {
		if ( ! empty( $used[ (int) $p['id'] ] ) ) {
			$p['projects'] = $used[ (int) $p['id'] ];
		}
	}
	unset( $p );
	return $products;
}

/**
 * Ana səhifə üçün: bütün bölmələrin layihələri növbə ilə qarışdırılır
 * (decking, mebel, parket, ... sonra yenə decking, mebel ...).
 */
function mc_projects_mixed( $projects ) {
	$texts  = mc_texts();
	$labels = array();
	foreach ( mc_base_config()['sections'] as $sec ) {
		foreach ( mc_langs() as $l ) {
			$labels[ $sec['id'] ][ $l ] = (string) ( mc_flatten( $texts[ $l ] ?? array() )[ $sec['labelKey'] ] ?? $sec['id'] );
		}
	}
	$groups = array();
	$dn     = 0;
	foreach ( mc_projects_with_products( array_values( $projects ) ) as $it ) {
		$sec = $it['section'] ?? 'decking';
		if ( 'decking' === $sec ) {
			$it['n'] = ++$dn; // decking layihələr səhifəsindəki nömrə (#layihe-N)
		}
		$it['section']      = $sec;
		$it['sectionLabel'] = $labels[ $sec ] ?? null;
		$groups[ $sec ][]   = $it;
	}
	$out = array();
	while ( $groups ) {
		foreach ( array_keys( $groups ) as $k ) {
			$out[] = array_shift( $groups[ $k ] );
			if ( ! $groups[ $k ] ) {
				unset( $groups[ $k ] );
			}
		}
	}
	return $out;
}
