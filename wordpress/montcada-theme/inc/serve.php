<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Saytın HTML/CSS/JS/şəkil fayllarını site/ qovluğundan verir.
 * Ünvanlar GitHub-dakı kimidir: /decking.html, /style.css, /images/... .
 */
add_action( 'parse_request', 'mc_serve_site', 1 );
function mc_serve_site() {
	if ( is_admin() || wp_doing_ajax() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		return;
	}
	// JS/CSS faylları ?mc_asset=... ilə PHP-dən verilir (hostinqin nginx-i .js/.css
	// sorğularını özü cavablandırır və WordPress-ə ötürmür).
	if ( isset( $_GET['mc_asset'] ) ) {
		$name = (string) wp_unslash( $_GET['mc_asset'] );
		if ( preg_match( '~^[A-Za-z0-9._-]+\.(js|css)$~', $name ) && is_file( MC_SITE_DIR . '/' . $name ) ) {
			mc_send_file( $name, MC_SITE_DIR . '/' . $name );
			exit;
		}
	}
	$path = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH );
	$base = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	if ( '' !== $base && 0 === strpos( $path, $base ) ) {
		$path = substr( $path, strlen( $base ) );
	}
	$path = ltrim( rawurldecode( $path ), '/' );

	// Dil prefiksi: /ru/..., /en/...
	$lang = mc_langs()[0];
	if ( preg_match( '~^([a-z]{2})(?:/(.*))?$~', $path, $lm ) && in_array( $lm[1], mc_langs(), true ) && mc_langs()[0] !== $lm[1] ) {
		if ( ! isset( $lm[2] ) ) {
			// /ru → /ru/ (nisbi linklər düzgün işləsin)
			wp_safe_redirect( home_url( '/' . $lm[1] . '/' ), 301 );
			exit;
		}
		$lang = $lm[1];
		$path = $lm[2];
	}
	mc_current_lang( $lang );
	if ( '' === $path || 'index.php' === $path ) {
		$path = 'index.html';
	}
	if ( false !== strpos( $path, '..' ) || false !== strpos( $path, "\0" ) || preg_match( '~^(wp-|xmlrpc)~', $path ) ) {
		return;
	}
	$file = MC_SITE_DIR . '/' . $path;
	$real = realpath( $file );
	if ( ! $real || 0 !== strpos( $real, realpath( MC_SITE_DIR ) . DIRECTORY_SEPARATOR ) || ! is_file( $real ) ) {
		return;
	}
	mc_send_file( $path, $real );
	exit;
}

function mc_mime( $path ) {
	$ext   = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
	$types = array(
		'html' => 'text/html; charset=utf-8',
		'css'  => 'text/css; charset=utf-8',
		'js'   => 'application/javascript; charset=utf-8',
		'json' => 'application/json; charset=utf-8',
		'png'  => 'image/png',
		'jpg'  => 'image/jpeg',
		'jpeg' => 'image/jpeg',
		'webp' => 'image/webp',
		'gif'  => 'image/gif',
		'svg'  => 'image/svg+xml',
		'avif' => 'image/avif',
		'ico'  => 'image/x-icon',
		'woff' => 'font/woff',
		'woff2' => 'font/woff2',
		'mp4'  => 'video/mp4',
		'webm' => 'video/webm',
	);
	return $types[ $ext ] ?? 'application/octet-stream';
}

function mc_send_file( $path, $real ) {
	$ext  = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
	$text = in_array( $ext, array( 'html', 'css', 'js', 'json' ), true );
	$name = basename( $path );

	if ( in_array( $ext, array( 'md', 'php' ), true ) ) {
		status_header( 404 );
		return;
	}

	status_header( 200 );
	header( 'Content-Type: ' . mc_mime( $path ) );
	header( 'X-Content-Type-Options: nosniff' );

	if ( ! $text ) {
		$mtime = filemtime( $real );
		$etag  = '"' . md5( $real . $mtime ) . '"';
		header( 'Cache-Control: public, max-age=2592000' );
		header( 'ETag: ' . $etag );
		if ( trim( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) === $etag ) {
			status_header( 304 );
			return;
		}
		header( 'Content-Length: ' . filesize( $real ) );
		readfile( $real );
		return;
	}

	if ( 'html' === $ext ) {
		// Səhifələr server/plagin keşinə düşməsin: hər ziyarətçi ən son CSS/JS ünvanlarını alsın.
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		header( 'X-Accel-Expires: 0' );
		header( 'Cache-Control: no-cache, no-store, must-revalidate, max-age=0' );
		header( 'Pragma: no-cache' );
		header( 'X-LiteSpeed-Cache-Control: no-cache' );
		header_remove( 'Last-Modified' );
		echo mc_process_text( $path, $real ); // phpcs:ignore WordPress.Security.EscapeOutput -- saytın öz faylı
		return;
	}

	$content = mc_process_text( $path, $real );

	$etag = '"' . md5( $content ) . '"';
	header( 'Cache-Control: no-cache' );
	header( 'ETag: ' . $etag );
	if ( trim( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) === $etag ) {
		status_header( 304 );
		return;
	}
	echo $content; // phpcs:ignore WordPress.Security.EscapeOutput -- saytın öz faylı
}

/** Mətn faylını (html/js/css) admin paneldəki məlumatlarla hazırlayır. */
function mc_process_text( $path, $real ) {
	$name    = basename( $path );
	$ext     = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
	$content = ( dirname( $path ) === '.' ) ? mc_generated_content( $name ) : null;
	if ( null === $content ) {
		$content = file_get_contents( $real );
		$content = mc_apply_image_overrides( $name, $content );
		$content = mc_apply_slides( $name, $content );
		if ( in_array( $name, mc_card_pages(), true ) ) {
			$content = mc_apply_cards( $name, $content );
		}
	}
	$query = '';
	if ( 'mehsul.html' === $name ) {
		$content = mc_product_page_meta( $content );
		$slug    = isset( $_GET['p'] ) ? sanitize_title( wp_unslash( $_GET['p'] ) ) : '';
		$query   = '' !== $slug ? 'p=' . rawurlencode( $slug ) : '';
	}
	$content = mc_rewrite_urls( $ext, $content );
	$content = mc_strip_own_origin( $ext, $content );
	if ( 'html' === $ext && dirname( $path ) === '.' ) {
		$content = mc_localize_html( $content, $name, mc_current_lang(), $query );
	}
	return $content;
}

/**
 * JS/CSS faylının hazır nüsxəsini uploads/montcada-cache/ qovluğuna yazır və ünvanını qaytarır.
 * Hostinqin nginx-i bu faylları birbaşa (WordPress-i işə salmadan) verir — sayt sürətli açılır.
 * Admin paneldə nə isə dəyişəndə versiya dəyişir və yeni nüsxə yaranır.
 */
function mc_cached_asset_url( $name ) {
	$real = MC_SITE_DIR . '/' . $name;
	if ( ! is_file( $real ) ) {
		return null;
	}
	$upload = wp_upload_dir( null, false );
	if ( ! empty( $upload['error'] ) ) {
		return null;
	}
	$dir  = trailingslashit( $upload['basedir'] ) . 'montcada-cache';
	$hash = substr( md5( mc_data_version() . '|' . filemtime( $real ) . '|' . filemtime( __FILE__ ) . '|' . home_url() ), 0, 10 );
	$dot  = strrpos( $name, '.' );
	$file = substr( $name, 0, $dot ) . '-' . $hash . substr( $name, $dot );
	$path = $dir . '/' . $file;
	if ( ! is_file( $path ) ) {
		if ( ! wp_mkdir_p( $dir ) ) {
			return null;
		}
		$content = mc_process_text( $name, $real );
		$tmp     = $path . '.' . wp_generate_password( 6, false ) . '.tmp';
		if ( false === file_put_contents( $tmp, $content ) || ! rename( $tmp, $path ) ) {
			@unlink( $tmp );
			return null;
		}
		// Köhnə nüsxələri dərhal silmirik: keşlənmiş köhnə səhifələr hələ onlara istinad edə bilər
		// (yoxsa ziyarətçilər dizaynsız səhifə görür). Yalnız 7 gündən köhnələri silinir.
		foreach ( (array) glob( $dir . '/' . substr( $name, 0, $dot ) . '-*' . substr( $name, $dot ) ) as $old ) {
			if ( $old !== $path && preg_match( '~-[0-9a-f]{10}\.(js|css)$~', $old ) && filemtime( $old ) < time() - 7 * DAY_IN_SECONDS ) {
				@unlink( $old );
			}
		}
	}
	return mc_relative_url( trailingslashit( $upload['baseurl'] ) . 'montcada-cache/' . $file );
}

/**
 * Ünvandan http(s)://domen hissəsini atır (/wp-content/...). Beləcə fayllar səhifə hansı
 * protokolla (http və ya https) açılıbsa, onunla yüklənir — SSL problemi dizaynı pozmur.
 */
function mc_relative_url( $url ) {
	$rel = wp_make_link_relative( $url );
	return '' !== $rel ? $rel : $url;
}

/** Məhsul linki paylaşılanda (WhatsApp) şəkil və ad görünsün: og: teqləri. */
function mc_product_page_meta( $html ) {
	$slug = isset( $_GET['p'] ) ? sanitize_title( wp_unslash( $_GET['p'] ) ) : '';
	if ( '' === $slug ) {
		return $html;
	}
	foreach ( mc_products_for_site() as $p ) {
		if ( $p['slug'] !== $slug ) {
			continue;
		}
		$lang  = mc_current_lang();
		$pname = '' !== ( $p['name'][ $lang ] ?? '' ) ? $p['name'][ $lang ] : $p['name']['az'];
		$pdesc = '' !== ( $p['desc'][ $lang ] ?? '' ) ? $p['desc'][ $lang ] : $p['desc']['az'];
		$title = $pname . ' | MONTCADA';
		$meta  = '<meta property="og:type" content="product">' . "\n" .
			'<meta property="og:title" content="' . esc_attr( $pname ) . '">' . "\n" .
			'<meta property="og:url" content="' . esc_url( mc_page_url( $lang, 'mehsul.html', 'p=' . rawurlencode( $p['slug'] ) ) ) . '">' . "\n";
		if ( $pdesc ) {
			$meta .= '<meta property="og:description" content="' . esc_attr( wp_trim_words( $pdesc, 30 ) ) . '">' . "\n";
			$meta .= '<meta name="description" content="' . esc_attr( wp_trim_words( $pdesc, 30 ) ) . '">' . "\n";
		}
		if ( $p['images'] ) {
			$meta .= '<meta property="og:image" content="' . esc_url( $p['images'][0]['url'] ) . '">' . "\n";
		}
		$html = preg_replace( '~<title>.*?</title>~s', '<title>' . esc_html( $title ) . '</title>' . "\n" . $meta, $html, 1 );
		break;
	}
	return $html;
}

/** WordPress-in öz yönləndirmələri sayt səhifələrinə mane olmasın. */
add_filter(
	'redirect_canonical',
	function ( $redirect ) {
		$path = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH );
		return preg_match( '~\.(html|css|js|webp|png|jpe?g|svg|gif)$~i', $path ) ? false : $redirect;
	}
);

/**
 * Nisbi ünvanları hostinqdə işləyən ünvanlara çevirir:
 * - şəkillər və digər fayllar → mövzunun site/ qovluğu (nginx birbaşa verir);
 * - .js və .css → /?mc_asset=fayl (PHP verir, admin paneldəki dəyişikliklərlə).
 */
function mc_rewrite_urls( $ext, $content ) {
	$base = mc_relative_url( trailingslashit( get_template_directory_uri() ) . 'site/' );
	$is_relative = function ( $u ) {
		return '' !== $u && ! preg_match( '~^([a-z][a-z0-9+.-]*:|//|/|#|\$\{)~i', $u );
	};

	// Şəkillər (img src, CSS url(), JS sətirləri).
	$content = preg_replace_callback(
		mc_image_regex(),
		function ( $m ) use ( $base, $is_relative ) {
			$orig = trim( $m[1] );
			return $is_relative( $orig ) ? str_replace( $orig, $base . ltrim( $orig, './' ), $m[0] ) : $m[0];
		},
		$content
	);

	// "index.html" linkləri saytın kökünə getsin (hostinqin öz index.html faylı mane olmasın).
	if ( 'html' === $ext || 'js' === $ext ) {
		$root    = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
		$content = preg_replace( '~(href=["\'])(?:\./)?index\.html~', '$1' . $root, $content );
	}

	if ( 'html' === $ext ) {
		$v       = rawurlencode( mc_data_version() );
		$home    = mc_relative_url( home_url( '/' ) );
		$content = preg_replace_callback(
			'~\b(src|href|poster)="([^"]+)"~i',
			function ( $m ) use ( $base, $home, $v, $is_relative ) {
				$url = $m[2];
				if ( ! $is_relative( $url ) || preg_match( '~\.html?($|[?#])~i', $url ) ) {
					return $m[0];
				}
				$file = strtok( $url, '?#' );
				if ( preg_match( '~^[A-Za-z0-9._-]+\.(js|css)$~', $file ) ) {
					$cached = mc_cached_asset_url( $file );
					return $m[1] . '="' . esc_attr( $cached ? $cached : $home . '?mc_asset=' . $file . '&v=' . $v ) . '"';
				}
				if ( preg_match( '~\.[a-z0-9]{2,5}$~i', $file ) ) {
					return $m[1] . '="' . esc_attr( $base . ltrim( $url, './' ) ) . '"';
				}
				return $m[0];
			},
			$content
		);
	}
	return $content;
}

/**
 * Saytın öz faylları (yüklənən şəkillər və s.) üçün "https://domen" / "http://domen" hissəsini atır.
 * Səbəb: WordPress ünvanı https ilə yazılıb, amma SSL olmayanda ziyarətçilərin brauzeri
 * həmin şəkilləri bloklayır. Nisbi ünvan (/wp-content/...) səhifə necə açılıbsa, elə yüklənir.
 */
function mc_strip_own_origin( $ext, $content ) {
	$host = (string) wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	if ( '' === $host ) {
		return $content;
	}
	$q = preg_quote( $host, '~' );
	if ( 'html' === $ext ) {
		// Yalnız resurs ünvanlarında (src, data-src, poster, url(...)); canonical/og linklərinə toxunulmur.
		return preg_replace( '~((?:src|data-src|poster|data-bg)=["\']|url\(\s*["\']?|&quot;)https?://' . $q . '(?=/)~i', '$1', $content );
	}
	if ( 'js' === $ext || 'css' === $ext ) {
		$content = preg_replace( '~https?://' . $q . '(?=/)~i', '', $content );
		return preg_replace( '~https?:\\\\/\\\\/' . $q . '(?=\\\\/)~i', '', $content );
	}
	return $content;
}
