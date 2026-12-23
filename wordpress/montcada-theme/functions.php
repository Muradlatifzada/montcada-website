<?php
/**
 * MONTCADA mövzusu.
 * Sayt faylları site/ qovluğundadır; məzmun (mətnlər, məhsullar, şəkillər) admin paneldən idarə olunur.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'MC_VERSION', '1.40.2' );
define( 'MC_DIR', get_template_directory() );
define( 'MC_SITE_DIR', MC_DIR . '/site' );

require_once MC_DIR . '/inc/core.php';
require_once MC_DIR . '/inc/translate.php';
require_once MC_DIR . '/inc/texts.php';
require_once MC_DIR . '/inc/products.php';
require_once MC_DIR . '/inc/images.php';
require_once MC_DIR . '/inc/slides.php';
require_once MC_DIR . '/inc/import.php';
require_once MC_DIR . '/inc/cards.php';
require_once MC_DIR . '/inc/generate.php';
require_once MC_DIR . '/inc/i18n.php';
require_once MC_DIR . '/inc/serve.php';
require_once MC_DIR . '/inc/rest.php';
require_once MC_DIR . '/inc/admin.php';
