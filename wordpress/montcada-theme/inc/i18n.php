<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Hər dilin öz ünvanı: /səhifə.html (AZ), /ru/səhifə.html, /en/səhifə.html.
 * Server səhifəni seçilmiş dildə hazır verir — Google hər dili ayrıca görür.
 */

/** Cari sorğunun dili (mc_serve_site təyin edir). */
function mc_current_lang( $set = null ) {
	static $lang = 'az';
	if ( null !== $set ) {
		$lang = $set;
	}
	return $lang;
}

/** Saytın kök yolu, məsələn "/". */
function mc_root_path() {
	$p = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	return '' === $p ? '/' : trailingslashit( $p );
}

/** Dilin ünvan prefiksi: az → "", ru → "ru/". */
function mc_lang_prefix( $lang ) {
	return mc_langs()[0] === $lang ? '' : $lang . '/';
}

/** Səhifənin tam ünvanı verilmiş dildə. */
function mc_page_url( $lang, $name, $query = '' ) {
	$page = 'index.html' === $name ? '' : $name;
	return home_url( '/' . mc_lang_prefix( $lang ) . $page ) . ( '' !== $query ? '?' . $query : '' );
}

/** Saytın açıq səhifələri (sitemap və hreflang üçün). */
function mc_public_pages() {
	$skip  = array( 'header.html', 'footer.html', 'mehsul.html' );
	$pages = array();
	foreach ( (array) glob( MC_SITE_DIR . '/*.html' ) as $f ) {
		$n = basename( $f );
		if ( ! in_array( $n, $skip, true ) ) {
			$pages[] = $n;
		}
	}
	sort( $pages );
	return $pages;
}

function mc_esc_text( $v ) {
	return htmlspecialchars( (string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8' );
}

/**
 * HTML səhifəsini verilmiş dilə çevirir: data-i18n mətnləri, <html lang>, başlıq,
 * təsvir, hreflang və canonical.
 */
function mc_localize_html( $html, $name, $lang, $query = '' ) {
	$texts = mc_texts();
	$flat  = mc_flatten( $texts[ $lang ] ?? array() );

	// 1) data-i18n / data-i18n-html: mətni serverdə yerinə qoy (iç-içə eyni teq olmayanda).
	$html = preg_replace_callback(
		'~<([a-zA-Z][a-zA-Z0-9]*)(\s(?:[^>]*?\s)?data-i18n(-html)?="([^"]+)"[^>]*)>(.*?)</\1>~s',
		function ( $m ) use ( $flat ) {
			list( $all, $tag, $attrs, $is_html, $key, $inner ) = $m;
			if ( 'title' === strtolower( $tag ) || ! isset( $flat[ $key ] ) || false !== stripos( $inner, '<' . $tag ) ) {
				return $all;
			}
			$value = $is_html ? $flat[ $key ] : mc_esc_text( $flat[ $key ] );
			return '<' . $tag . $attrs . '>' . $value . '</' . $tag . '>';
		},
		$html
	);

	// Üstünlük sətirləri (data-parket-benefit="0" → parket.benefits.0).
	$html = preg_replace_callback(
		'~(<div[^>]*\sdata-(parket|laminat|spc)-benefit="(\d+)"[^>]*>\s*(?:<(?:span|b|i)[^>]*>[^<]*</(?:span|b|i)>)?)(\s*)([^<]*?)(\s*</div>)~',
		function ( $m ) use ( $flat ) {
			$key = $m[2] . '.benefits.' . $m[3];
			return isset( $flat[ $key ] ) ? $m[1] . $m[4] . mc_esc_text( $flat[ $key ] ) . $m[6] : $m[0];
		},
		$html
	);

	// 2) alt və aria-label atributları.
	$html = preg_replace_callback(
		'~<[a-zA-Z][^>]*\sdata-i18n-(alt|aria)="([^"]+)"[^>]*>~',
		function ( $m ) use ( $flat ) {
			list( $tag, $kind, $key ) = $m;
			if ( ! isset( $flat[ $key ] ) ) {
				return $tag;
			}
			$attr = 'alt' === $kind ? 'alt' : 'aria-label';
			$val  = $attr . '="' . mc_esc_text( $flat[ $key ] ) . '"';
			if ( preg_match( '~\s' . $attr . '="[^"]*"~', $tag ) ) {
				return preg_replace( '~\s' . $attr . '="[^"]*"~', ' ' . $val, $tag, 1 );
			}
			return preg_replace( '~^<([a-zA-Z][a-zA-Z0-9]*)~', '<$1 ' . $val, $tag, 1 );
		},
		$html
	);

	// Səhifənin başındakı kiçik skript dili brauzer yaddaşından yox, ünvandan götürsün.
	$html = str_replace( 'var saved = localStorage.getItem("montcada-language");', 'var saved = window.MC_LANG || localStorage.getItem("montcada-language");', $html );

	// 3) <html lang>.
	$html = preg_replace( '~<html\b([^>]*)\slang="[^"]*"~i', '<html$1 lang="' . $lang . '"', $html, 1 );

	// 4) Başlıq və təsvir (seo.pages.<səhifə>).
	$page  = substr( $name, 0, -5 );
	$title = $flat[ 'seo.pages.' . $page . '.title' ] ?? '';
	$desc  = $flat[ 'seo.pages.' . $page . '.description' ] ?? '';
	if ( '' === $title ) {
		// Başlıq teqinin öz data-i18n açarı varsa, onu tərcümə et.
		if ( preg_match( '~<title[^>]*data-i18n="([^"]+)"~', $html, $tm ) && isset( $flat[ $tm[1] ] ) ) {
			$title = $flat[ $tm[1] ];
		}
	}
	if ( '' !== $title && 'mehsul.html' !== $name ) {
		$html = preg_replace( '~<title\b[^>]*>.*?</title>~s', '<title>' . mc_esc_text( $title ) . '</title>', $html, 1 );
	}
	if ( '' !== $desc ) {
		$meta = '<meta name="description" content="' . mc_esc_text( $desc ) . '">';
		if ( preg_match( '~<meta\s+name="description"[^>]*>~i', $html ) ) {
			$html = preg_replace( '~<meta\s+name="description"[^>]*>~i', $meta, $html, 1 );
		} else {
			$html = preg_replace( '~</title>~', "</title>\n" . $meta, $html, 1 );
		}
	}

	// 5) Dil məlumatı JS üçün + Google üçün hreflang/canonical.
	$st    = mc_settings();
	$head  = mc_favicon_links() . '<script>window.MC_SPEED=' . wp_json_encode( array( 'hero' => (float) $st['hero_speed'], 'projects' => (float) $st['project_speed'], 'products' => (float) ( $st['products_speed'] ?? 3 ) ) ) . ';window.MC_LANG=' . wp_json_encode( $lang ) . ';window.MC_ROOT=' . wp_json_encode( mc_root_path() ) . ';window.MC_LANGS=' . wp_json_encode( mc_langs() ) . ';</script>' . "\n";
	$links = '';
	if ( 'mehsul.html' !== $name || '' !== $query ) {
		foreach ( mc_langs() as $l ) {
			$links .= '<link rel="alternate" hreflang="' . $l . '" href="' . esc_url( mc_page_url( $l, $name, $query ) ) . '">' . "\n";
		}
		$links .= '<link rel="alternate" hreflang="x-default" href="' . esc_url( mc_page_url( mc_langs()[0], $name, $query ) ) . '">' . "\n";
		$links .= '<link rel="canonical" href="' . esc_url( mc_page_url( $lang, $name, $query ) ) . '">' . "\n";
	}
	$locales = array( 'az' => 'az_AZ', 'ru' => 'ru_RU', 'en' => 'en_US' );
	$links  .= '<meta property="og:locale" content="' . ( $locales[ $lang ] ?? $lang ) . '">' . "\n";
	if ( ! get_option( 'blog_public' ) ) {
		// WordPress-də "Axtarış sistemlərinə indeksləməyi qadağan et" seçilibsə (test sayt).
		$links .= '<meta name="robots" content="noindex, nofollow">' . "\n";
	}
	$html = preg_replace( '~<head>~i', "<head>\n" . $head, $html, 1 );
	// Saytın rəng mövzusu: açıq krem (standart) və ya tünd yaşıl.
	if ( 'dark' !== ( $st['site_theme'] ?? 'light' ) ) {
		$html = preg_replace( '~<html\b([^>]*)>~i', '<html$1 class="theme-light">', $html, 1 );
	}
	$html = preg_replace( '~</head>~i', $links . '</head>', $html, 1 );

	// 6) Sürət: yuxarıdakı slaydların yalnız birincisi dərhal yüklənsin, qalanları səhifə açılandan sonra.
	$html = mc_defer_hero_images( $html );

	// 7) Ana səhifə linkləri cari dilin kökünə getsin.
	if ( '' !== mc_lang_prefix( $lang ) ) {
		$root = mc_root_path();
		$html = preg_replace( '~(href=["\'])' . preg_quote( $root, '~' ) . '(["\'#])~', '$1' . $root . mc_lang_prefix( $lang ) . '$2', $html );
	}
	return $html;
}

/**
 * sitemap.xml: saytın kökündə fiziki fayl (hostinqin nginx-i .xml-i birbaşa verir).
 * Yalnız sayt axtarış sistemlərinə açıq olanda yazılır.
 */
add_action( 'init', 'mc_maybe_write_sitemap', 20 );
function mc_maybe_write_sitemap() {
	if ( ! get_option( 'blog_public' ) ) {
		return;
	}
	$ver = md5( mc_data_version() . '|' . MC_VERSION . '|' . home_url() );
	if ( get_option( 'mc_sitemap_ver' ) === $ver && is_file( ABSPATH . 'sitemap.xml' ) ) {
		return;
	}
	$xml  = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
	$xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' . "\n";
	$items = array();
	foreach ( mc_public_pages() as $n ) {
		$items[] = array( $n, '' );
	}
	if ( function_exists( 'mc_products_for_site' ) ) {
		foreach ( mc_products_for_site() as $p ) {
			$items[] = array( 'mehsul.html', 'p=' . rawurlencode( $p['slug'] ) );
		}
	}
	foreach ( $items as $it ) {
		foreach ( mc_langs() as $l ) {
			$xml .= "<url>\n<loc>" . esc_url( mc_page_url( $l, $it[0], $it[1] ) ) . "</loc>\n";
			foreach ( mc_langs() as $alt ) {
				$xml .= '<xhtml:link rel="alternate" hreflang="' . $alt . '" href="' . esc_url( mc_page_url( $alt, $it[0], $it[1] ) ) . '"/>' . "\n";
			}
			$xml .= "</url>\n";
		}
	}
	$xml .= "</urlset>\n";
	if ( false !== @file_put_contents( ABSPATH . 'sitemap.xml', $xml ) ) {
		update_option( 'mc_sitemap_ver', $ver, false );
	}
	// robots.txt yoxdursa, sitemap ünvanı ilə yarat (mövcud fayla toxunulmur).
	if ( ! file_exists( ABSPATH . 'robots.txt' ) ) {
		@file_put_contents( ABSPATH . 'robots.txt', "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: " . home_url( '/sitemap.xml' ) . "\n" );
	}
}

/**
 * Slayd şəkillərini (aktiv olmayanları) səhifə tam açılandan sonra yükləyir.
 * Əvvəl bütün slaydlar (8-9 böyük şəkil) eyni anda yüklənirdi və ilk açılışı ləngidirdi.
 */
function mc_defer_hero_images( $html ) {
	$count = 0;
	// <img> slaydlar: .hero-images / .hero-slides bloku içində, "active" olmayanlar.
	$html = preg_replace_callback(
		'~(<div class="hero-(?:images|slides)"[^>]*>)(.*?)(</div>)~s',
		function ( $m ) use ( &$count ) {
			$inner = preg_replace_callback(
				'~<img\b([^>]*)>~',
				function ( $t ) use ( &$count ) {
					if ( preg_match( '~class="[^"]*\bactive\b~', $t[1] ) || false === strpos( $t[1], ' src="' ) ) {
						return $t[0];
					}
					$count++;
					return '<img' . str_replace( ' src="', ' data-src="', $t[1] ) . '>';
				},
				$m[2]
			);
			return $m[1] . $inner . $m[3];
		},
		$html
	);
	// Fon şəkilli slaydlar: <div class="slide"> və <div class="hero-img"> (aktiv olmayanlar).
	$html = preg_replace_callback(
		'~<div class="(slide|hero-img)" style="background-image:\s*(url\([^)]*\))[^"]*"~',
		function ( $m ) use ( &$count ) {
			$count++;
			return '<div class="' . $m[1] . '" data-bg="' . esc_attr( $m[2] ) . '"';
		},
		$html
	);
	if ( ! $count ) {
		return $html;
	}
	$js = '<script>window.addEventListener("load",function(){setTimeout(function(){'
		. 'document.querySelectorAll("img[data-src]").forEach(function(i){i.src=i.getAttribute("data-src");i.removeAttribute("data-src");});'
		. 'document.querySelectorAll("[data-bg]").forEach(function(d){d.style.backgroundImage=d.getAttribute("data-bg");d.removeAttribute("data-bg");});'
		. '},600);});</script>' . "\n";
	return preg_replace( '~</body>~i', $js . '</body>', $html, 1 );
}

/** Brauzer vərəqindəki və Google-dakı kiçik ikon (favicon). Admin → Parametrlər → Sayt ikonu. */
function mc_favicon_links() {
	if ( ! function_exists( 'has_site_icon' ) || ! has_site_icon() ) {
		return '';
	}
	$out = '';
	foreach ( array( 32, 192 ) as $size ) {
		$out .= '<link rel="icon" href="' . esc_url( get_site_icon_url( $size ) ) . '" sizes="' . $size . 'x' . $size . '">' . "\n";
	}
	$out .= '<link rel="apple-touch-icon" href="' . esc_url( get_site_icon_url( 180 ) ) . '">' . "\n";
	return $out;
}
