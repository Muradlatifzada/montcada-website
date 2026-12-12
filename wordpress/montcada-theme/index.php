<?php
// Sayt səhifələri inc/serve.php tərəfindən verilir. Bura yalnız tapılmayan ünvanlar düşür.
status_header( 404 );
echo '<!doctype html><meta charset="utf-8"><title>404</title><p style="font-family:sans-serif;text-align:center;margin-top:80px">Səhifə tapılmadı. <a href="' . esc_url( home_url( '/' ) ) . '">Ana səhifə</a></p>';
