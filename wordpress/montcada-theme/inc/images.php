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
	return array( 'translations.js', 'mc-config.js', 'products-data.js', 'decking-products.js', 'wall-panels-products.js', 'decking-projects.js', 'all-projects.js', 'contacts.js' );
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
				} elseif ( preg_match( '~\.([a-z][a-z0-9-]*)~', $selector, $cm ) ) {
					// Məs. ".about-image": bu klassı işlədən səhifəni tap.
					foreach ( (array) glob( MC_SITE_DIR . '/*.html' ) as $html ) {
						if ( preg_match( '~class="[^"]*\b' . preg_quote( $cm[1], '~' ) . '\b~', (string) file_get_contents( $html ) ) ) {
							$page = basename( $html );
							break;
						}
					}
				}
			}
			$key   = $file . '|' . $original;
			$role  = mc_image_role( $file, $src, $offset );
			$out[] = array(
				'key'      => $key,
				'page'     => $page,
				'role'     => $role['role'],
				'alt'      => $role['alt'],
				'file'     => $file,
				'original' => $original,
				'preview'  => mc_image_preview_url( $original ),
				'override' => $overrides[ $key ] ?? '',
			);
		}
	}
	return $out;
}

/**
 * Şəklin səhifədə nə olduğunu təyin edir (admin paneldə qruplaşdırmaq üçün):
 * bg (yuxarı fon), slide, card, detail, project, about, logo, other.
 */
function mc_image_role( $file, $src, $offset ) {
	$before = substr( $src, 0, $offset );
	$alt    = '';
	$lt     = strrpos( $before, '<' );
	if ( false !== $lt ) {
		$end = strpos( $src, '>', $offset );
		$tag = substr( $src, $lt, ( false === $end ? $offset : $end ) - $lt );
		if ( preg_match( '~\balt="([^"]*)"~', $tag, $am ) ) {
			$alt = html_entity_decode( $am[1], ENT_QUOTES, 'UTF-8' );
		}
	}
	if ( 'css' === pathinfo( $file, PATHINFO_EXTENSION ) ) {
		$selector = substr( $before, (int) strrpos( $before, '}' ) );
		if ( false !== strpos( $selector, 'hero' ) ) {
			return array( 'role' => 'bg', 'alt' => '' );
		}
		return array( 'role' => false !== strpos( $selector, 'about' ) ? 'about' : 'other', 'alt' => '' );
	}
	if ( 'header.js' === $file ) {
		return array( 'role' => 'logo', 'alt' => $alt );
	}
	// <script> içindədirsə (məs. ana səhifənin slayd siyahısı) — slayd.
	if ( strrpos( $before, '<script' ) > strrpos( $before, '</script>' ) && 'html' === pathinfo( $file, PATHINFO_EXTENSION ) ) {
		return array( 'role' => 'slide', 'alt' => $alt );
	}
	$map = array(
		'project'     => 'project',
		'detail-image'=> 'detail',
		'about'       => 'about',
		'origin'      => 'about',
		'hero'        => 'slide',
		'slide'       => 'slide',
		'card'        => 'card',
		'category'    => 'card',
	);
	if ( preg_match_all( '~class="([^"]*)"~', $before, $cm ) ) {
		for ( $i = count( $cm[1] ) - 1; $i >= 0; $i-- ) {
			foreach ( $map as $needle => $role ) {
				if ( false !== strpos( $cm[1][ $i ], $needle ) ) {
					return array( 'role' => $role, 'alt' => $alt );
				}
			}
		}
	}
	return array( 'role' => 'other', 'alt' => $alt );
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
