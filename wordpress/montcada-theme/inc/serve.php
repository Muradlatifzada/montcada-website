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
	$path = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH );
	$base = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
	if ( '' !== $base && 0 === strpos( $path, $base ) ) {
		$path = substr( $path, strlen( $base ) );
	}
	$path = ltrim( rawurldecode( $path ), '/' );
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

	$content = ( dirname( $path ) === '.' ) ? mc_generated_content( $name ) : null;
	if ( null === $content ) {
		$content = file_get_contents( $real );
		$content = mc_apply_image_overrides( $name, $content );
	}
	if ( 'mehsul.html' === $name ) {
		$content = mc_product_page_meta( $content );
	}
	if ( 'html' === $ext ) {
		// Data faylları dəyişəndə brauzer köhnəsini göstərməsin.
		$v       = rawurlencode( mc_data_version() );
		$content = preg_replace( '~(<script src="(?:' . implode( '|', array_map( 'preg_quote', mc_generated_files() ) ) . '))"~', '$1?v=' . $v . '"', $content );
	}

	$etag = '"' . md5( $content ) . '"';
	header( 'Cache-Control: no-cache' );
	header( 'ETag: ' . $etag );
	if ( trim( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) === $etag ) {
		status_header( 304 );
		return;
	}
	echo $content; // phpcs:ignore WordPress.Security.EscapeOutput -- saytın öz faylı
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
		$title = 'MONTCADA | ' . $p['name']['az'];
		$meta  = '<meta property="og:type" content="product">' . "\n" .
			'<meta property="og:title" content="' . esc_attr( $p['name']['az'] ) . '">' . "\n" .
			'<meta property="og:url" content="' . esc_url( home_url( '/mehsul.html?p=' . rawurlencode( $p['slug'] ) ) ) . '">' . "\n";
		if ( $p['desc']['az'] ) {
			$meta .= '<meta property="og:description" content="' . esc_attr( $p['desc']['az'] ) . '">' . "\n";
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
