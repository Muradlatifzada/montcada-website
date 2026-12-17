<?php
/**
 * Yuxarı slaydlar: hər səhifədə 9 yer. Admin paneldə şəkil əlavə edilir / dəyişdirilir / silinir;
 * saytda neçə şəkil varsa, o qədər slayd göstərilir (1 şəkil olanda nöqtələr və oxlar gizlənir).
 * Saxlanma: option mc_slides = { "index.html": ["url", "", ...9] }.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const MC_SLIDE_SLOTS = 9;

/** Səhifələr: slayd blokunun başlanğıcı, bir slaydın nümunəsi, şəkil linkinin yeri. */
function mc_slide_pages() {
	$div = function ( $cls ) {
		return array(
			'item' => '\s*<div class="' . $cls . '(?: active)?"[^>]*style="background-image:\s*url\(\'[^\']*\'\)"[^>]*></div>',
			'url'  => 'url\(\'([^\']*)\'\)',
			'kind' => 'div',
			'cls'  => $cls,
		);
	};
	$img = array(
		'item' => '\s*<img\b[^>]*>',
		'url'  => 'src="([^"]*)"',
		'kind' => 'img',
	);
	return array(
		'index.html'           => array( 'open' => 'const heroItems=[', 'item' => '\s*\{[^{}]*\},?', 'url' => 'image:"([^"]*)"', 'kind' => 'js' ),
		'mebel.html'           => array( 'open' => '<div class="slides">' ) + $div( 'slide' ),
		'decking.html'         => array( 'kind' => 'css' ),
		'divar-panelleri.html' => array( 'open' => '<div class="hero-slides" id="heroSlides">' ) + $img,
		'parket.html'          => array( 'open' => 'data-i18n-aria="parket.heroAria">' ) + $div( 'hero-img' ),
		'laminat.html'         => array( 'open' => '<div class="hero-images" id="heroImages">' ) + $img,
		'spc.html'             => array( 'open' => '<div class="hero-images" id="heroImages">' ) + $img,
	);
}

/** Slayd blokunu tapır: [başlanğıc, uzunluq, slaydların HTML-i (massiv)] və ya null. */
function mc_slide_block( $cfg, $content ) {
	$pos = strpos( $content, $cfg['open'] );
	if ( false === $pos ) {
		return null;
	}
	$start = $pos + strlen( $cfg['open'] );
	if ( ! preg_match( '~\G(?:' . $cfg['item'] . ')+~s', $content, $m, 0, $start ) ) {
		return null;
	}
	preg_match_all( '~' . $cfg['item'] . '~s', $m[0], $items );
	return array( $start, strlen( $m[0] ), $items[0] );
}

function mc_slide_item_url( $cfg, $item ) {
	if ( ! preg_match( '~' . $cfg['url'] . '~', $item, $u ) ) {
		return '';
	}
	return 'img' === $cfg['kind'] ? html_entity_decode( $u[1] ) : $u[1];
}

/** Decking: fon şəkli style.css-dəki .page-decking .hero qaydasındadır. */
function mc_decking_hero_url() {
	$css = (string) @file_get_contents( MC_SITE_DIR . '/style.css' );
	$css = function_exists( 'mc_apply_image_overrides' ) ? mc_apply_image_overrides( 'style.css', $css ) : $css;
	if ( preg_match( '~\.page-decking \.hero\{[^}]*?url\("?([^")]+)"?\)~s', $css, $m ) ) {
		return $m[1];
	}
	return '';
}

/** Saytdakı ilkin şəkillər (admin paneldə əvvəllər dəyişdirilənlər daxil). */
function mc_slide_defaults( $file ) {
	$pages = mc_slide_pages();
	$cfg   = $pages[ $file ];
	if ( 'css' === $cfg['kind'] ) {
		$u = mc_decking_hero_url();
		return $u ? array( $u ) : array();
	}
	$content = (string) @file_get_contents( MC_SITE_DIR . '/' . $file );
	$content = mc_apply_image_overrides( $file, $content );
	$block   = mc_slide_block( $cfg, $content );
	if ( ! $block ) {
		return array();
	}
	return array_values( array_filter( array_map( function ( $it ) use ( $cfg ) { return mc_slide_item_url( $cfg, $it ); }, $block[2] ) ) );
}

/** Səhifənin 9 yeri (boş yer = ""). */
function mc_slide_slots( $file ) {
	$saved = get_option( 'mc_slides', array() );
	$list  = ( is_array( $saved ) && isset( $saved[ $file ] ) && is_array( $saved[ $file ] ) ) ? $saved[ $file ] : mc_slide_defaults( $file );
	$list  = array_slice( array_values( $list ), 0, MC_SLIDE_SLOTS );
	return array_pad( array_map( 'strval', $list ), MC_SLIDE_SLOTS, '' );
}

function mc_slides_saved( $file ) {
	$saved = get_option( 'mc_slides', array() );
	return is_array( $saved ) && isset( $saved[ $file ] );
}

function mc_slides_for_admin() {
	$out = array();
	foreach ( array_keys( mc_slide_pages() ) as $file ) {
		$out[ $file ] = array_map(
			function ( $u ) {
				return array( 'src' => $u, 'preview' => '' === $u ? '' : mc_image_preview_url( $u ) );
			},
			mc_slide_slots( $file )
		);
	}
	return $out;
}

/** Admin paneldən: bir səhifənin 9 yerini saxla. */
function mc_save_slides( $file, $slots ) {
	if ( ! isset( mc_slide_pages()[ $file ] ) ) {
		return new WP_Error( 'mc_slides', 'Səhifə tapılmadı', array( 'status' => 400 ) );
	}
	$defaults = mc_slide_defaults( $file );
	$clean    = array();
	foreach ( array_slice( array_values( (array) $slots ), 0, MC_SLIDE_SLOTS ) as $u ) {
		$u = trim( (string) $u );
		// Saytın öz şəkilləri (images/...) olduğu kimi qalır, yenilər yoxlanılır.
		$clean[] = ( '' === $u || in_array( $u, $defaults, true ) ) ? $u : esc_url_raw( $u );
	}
	if ( ! array_filter( $clean ) ) {
		return new WP_Error( 'mc_slides', 'Ən azı bir şəkil qalmalıdır', array( 'status' => 400 ) );
	}
	$saved          = get_option( 'mc_slides', array() );
	$saved          = is_array( $saved ) ? $saved : array();
	$saved[ $file ] = array_pad( $clean, MC_SLIDE_SLOTS, '' );
	update_option( 'mc_slides', $saved, false );
	mc_bump_version();
	return true;
}

/** Bir slaydın HTML-ini yeni şəkil və sıra ilə qurur. */
function mc_slide_item( $cfg, $tpl, $url, $slot, $first ) {
	$tpl = trim( $tpl );
	switch ( $cfg['kind'] ) {
		case 'js':
			$tpl = rtrim( $tpl, ',' );
			$tpl = preg_replace( '~' . $cfg['url'] . '~', 'image:' . wp_json_encode( $url, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ), $tpl, 1 );
			return "\n " . $tpl . ',';
		case 'img':
			$tpl = preg_replace( '~\sclass="active"~', '', $tpl );
			$tpl = preg_replace( '~\sdata-slot="\d+"~', '', $tpl );
			$tpl = preg_replace( '~' . $cfg['url'] . '~', 'src="' . esc_attr( $url ) . '"', $tpl, 1 );
			return "\n" . preg_replace( '~^<img~', '<img' . ( $first ? ' class="active"' : '' ) . ' data-slot="' . $slot . '"', $tpl );
		default: // div
			$tpl = preg_replace( '~class="' . $cfg['cls'] . '(?: active)?"~', 'class="' . $cfg['cls'] . ( $first ? ' active' : '' ) . '"', $tpl );
			$tpl = preg_replace( '~\sdata-slot="\d+"~', '', $tpl );
			$tpl = preg_replace( '~' . $cfg['url'] . '~', "url('" . str_replace( array( "'", '"' ), array( '%27', '%22' ), $url ) . "')", $tpl, 1 );
			return "\n" . preg_replace( '~></div>$~', ' data-slot="' . $slot . '"></div>', $tpl );
	}
}

/** Səhifəni çatdırarkən: saxlanmış slaydları HTML-ə yazır. */
function mc_apply_slides( $file, $content ) {
	$pages = mc_slide_pages();
	if ( ! isset( $pages[ $file ] ) || ! mc_slides_saved( $file ) ) {
		return $content;
	}
	$cfg   = $pages[ $file ];
	$slots = mc_slide_slots( $file );
	$used  = array_filter( $slots );
	if ( ! $used ) {
		return $content;
	}

	if ( 'css' === $cfg['kind'] ) {
		return mc_inject_css_slides( $content, $used );
	}

	$block = mc_slide_block( $cfg, $content );
	if ( ! $block ) {
		return $content;
	}
	list( $start, $len, $items ) = $block;
	$html  = '';
	$first = true;
	foreach ( $used as $slot => $url ) {
		// Yer üçün orijinal slayd (öz yazısı / alt mətni ilə); yoxdursa sonuncunun nümunəsi.
		$tpl    = isset( $items[ $slot ] ) ? $items[ $slot ] : end( $items );
		$html  .= mc_slide_item( $cfg, $tpl, $url, $slot, $first );
		$first  = false;
	}
	$content = substr( $content, 0, $start ) . $html . ( 'js' === $cfg['kind'] ? '' : "\n" ) . substr( $content, $start + $len );

	if ( count( $used ) < 2 ) {
		// Bir şəkil: nöqtələr və oxlar lazım deyil.
		$content = preg_replace( '~</head>~i', '<style>.hero #heroDots,.hero #dots,.hero #slideDots,.hero .hero-arrows,.hero .arrows,.hero .slide-controls,.hero .hero-dots{display:none!important}</style></head>', $content, 1 );
	}
	return $content;
}

/** Decking: slayd yox idi — fon şəkilləri növbə ilə dəyişən blok əlavə olunur. */
function mc_inject_css_slides( $content, $urls ) {
	$items = '';
	$first = true;
	foreach ( $urls as $u ) {
		$items .= '<div class="mc-hslide' . ( $first ? ' active' : '' ) . '" style="background-image:url(\'' . str_replace( array( "'", '"' ), array( '%27', '%22' ), $u ) . '\')"></div>';
		$first  = false;
	}
	$block = '<div class="mc-hslides" aria-hidden="true">' . $items . '<div class="mc-hshade"></div></div>';
	$content = preg_replace( '~(<section class="hero"[^>]*>)~', '$1' . $block, $content, 1 );
	$css = '<style>.page-decking .hero{background:#03100b;overflow:hidden}.mc-hslides{position:absolute;inset:0;z-index:0}'
		. '.mc-hslide{position:absolute;inset:0;background-size:cover;background-position:center 55%;opacity:0;transition:opacity 1.2s ease}'
		. '.mc-hslide.active{opacity:1}.mc-hshade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,16,11,.95),rgba(3,16,11,.65) 35%,rgba(3,16,11,.05))}'
		. '.page-decking .hero-content{position:relative;z-index:1}</style>';
	$content = preg_replace( '~</head>~i', $css . '</head>', $content, 1 );
	if ( count( $urls ) > 1 ) {
		$js = '<script>(function(){var s=document.querySelectorAll(".mc-hslide"),i=0;if(s.length<2)return;'
			. 'setInterval(function(){s[i].classList.remove("active");i=(i+1)%s.length;s[i].classList.add("active");},((window.MC_SPEED&&MC_SPEED.hero)||10)*1000);})();</script>';
		$content = preg_replace( '~</body>~i', $js . '</body>', $content, 1 );
	}
	return $content;
}
