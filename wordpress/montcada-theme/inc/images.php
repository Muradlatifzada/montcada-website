<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Admin paneldə dəyişdirilmiş şəkillər: "fayl|köhnə ünvan" => yeni ünvan. */
function mc_image_overrides() {
	$o = get_option( 'mc_images', array() );
	return is_array( $o ) ? $o : array();
}

/** Məlumatı admin paneldən gələn fayllar (onlardakı şəkillər ayrıca idarə olunur). */
function mc_generated_files() {
	return array( 'translations.js', 'mc-config.js', 'products-data.js', 'decking-products.js', 'wall-panels-products.js', 'decking-projects.js', 'contacts.js' );
}

/** Saytın mətn faylları (html, js, css). */
function mc_site_text_files() {
	$files = array();
	foreach ( glob( MC_SITE_DIR . '/*.{html,js,css}', GLOB_BRACE ) as $path ) {
		$name = basename( $path );
		if ( in_array( $name, mc_generated_files(), true ) || in_array( $name, array( 'header.html', 'footer.html', 'mehsul.html' ), true ) ) {
			continue;
		}
		$files[] = $name;
	}
	sort( $files );
	return $files;
}

function mc_image_regex() {
	return '~(?<=["\'`(])\s*((?:https?:)?//images\.unsplash\.com/[^"\'`)\s<>]+|[^"\'`()<>\s:$][^"\'`()<>:]*?\.(?:png|jpe?g|webp|gif|svg|avif))\s*(?=["\'`)])~i';
}

/** Bütün fayllardakı şəkilləri tapır. */
function mc_scan_images() {
	$overrides = mc_image_overrides();
	$out       = array();
	foreach ( mc_site_text_files() as $file ) {
		$src = file_get_contents( MC_SITE_DIR . '/' . $file );
		if ( ! preg_match_all( mc_image_regex(), $src, $m, PREG_OFFSET_CAPTURE ) ) {
			continue;
		}
		$seen = array();
		foreach ( $m[1] as $match ) {
			list( $original, $offset ) = $match;
			if ( isset( $seen[ $original ] ) ) {
				continue;
			}
			$seen[ $original ] = true;
			// style.css-dəki fon şəkilləri (məs. ".page-decking .hero") öz səhifəsinin siyahısında görünsün.
			$page = $file;
			if ( 'css' === pathinfo( $file, PATHINFO_EXTENSION ) ) {
				$before   = substr( $src, 0, $offset );
				$selector = substr( $before, (int) strrpos( $before, '}' ) );
				if ( preg_match( '~\.page-([a-z0-9-]+)~', $selector, $pm ) && is_file( MC_SITE_DIR . '/' . $pm[1] . '.html' ) ) {
					$page = $pm[1] . '.html';
				}
			}
			$key   = $file . '|' . $original;
			$out[] = array(
				'key'      => $key,
				'page'     => $page,
				'file'     => $file,
				'original' => $original,
				'preview'  => mc_image_preview_url( $original ),
				'override' => $overrides[ $key ] ?? '',
			);
		}
	}
	return $out;
}

function mc_image_preview_url( $original ) {
	$u = html_entity_decode( $original, ENT_QUOTES );
	if ( preg_match( '~^(https?:)?//~', $u ) ) {
		return $u;
	}
	return home_url( '/' . ltrim( $u, './' ) );
}

/** Faylın mətnində bu fayla aid şəkil dəyişikliklərini tətbiq edir. */
function mc_apply_image_overrides( $file, $content ) {
	$map = array();
	foreach ( mc_image_overrides() as $key => $url ) {
		list( $f, $original ) = array_pad( explode( '|', $key, 2 ), 2, '' );
		if ( $f === $file && '' !== $original && $url ) {
			$map[ $original ] = $url;
		}
	}
	if ( ! $map ) {
		return $content;
	}
	return preg_replace_callback(
		mc_image_regex(),
		function ( $m ) use ( $map ) {
			$orig = trim( $m[1] );
			return isset( $map[ $orig ] ) ? str_replace( $orig, $map[ $orig ], $m[0] ) : $m[0];
		},
		$content
	);
}

function mc_save_image_override( $key, $url ) {
	$all = mc_image_overrides();
	if ( $url ) {
		$all[ $key ] = esc_url_raw( $url );
	} else {
		unset( $all[ $key ] );
	}
	update_option( 'mc_images', $all, false );
	mc_bump_version();
}
