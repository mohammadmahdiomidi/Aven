<?php
/**
 * هماهنگی با کش صفحهٔ Nginx (fastcgi_cache) روی سرور.
 *
 * کش خود Nginx با docs/server/nginx-cache.md روی سرور روشن می‌شود. این فایل فقط
 * وقتی چیزی در سایت عوض شد (محصول، موجودی، برگه، منو، سفارشی‌سازی) فایل‌های کش را پاک می‌کند
 * تا بازدیدکننده نسخهٔ قدیمی نبیند. اگر پوشهٔ کش وجود نداشته باشد، هیچ کاری نمی‌کند.
 *
 * مسیر پیش‌فرض: /var/cache/nginx/aven — برای تغییر در wp-config.php:
 *   define( 'AVEN_NGINX_CACHE_DIR', '/مسیر/دیگر' );
 * دکمهٔ «پاک کردن کش» هم در نوار مدیریت بالای سایت (برای مدیر) هست.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

function aven_cache_dir() {
	return defined( 'AVEN_NGINX_CACHE_DIR' ) ? AVEN_NGINX_CACHE_DIR : '/var/cache/nginx/aven';
}

function aven_cache_enabled() {
	$dir = aven_cache_dir();
	return $dir && is_dir( $dir ) && is_writable( $dir );
}

/** پاک کردن همهٔ فایل‌های کش (خود پوشه می‌ماند). */
function aven_cache_purge() {
	$dir = realpath( aven_cache_dir() );
	// ایمنی: فقط داخل /var/cache یا مسیری که صریحاً در wp-config تعریف شده.
	if ( ! $dir || ! aven_cache_enabled() || ( ! defined( 'AVEN_NGINX_CACHE_DIR' ) && 0 !== strpos( $dir, '/var/cache/' ) ) ) {
		return false;
	}
	$it = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ), RecursiveIteratorIterator::CHILD_FIRST );
	foreach ( $it as $f ) {
		$f->isDir() ? @rmdir( $f->getPathname() ) : @unlink( $f->getPathname() ); // phpcs:ignore WordPress.PHP.NoSilencedErrors,WordPress.WP.AlternativeFunctions
	}
	return true;
}

/** پاک‌سازی در پایان درخواست، فقط یک بار، هر چند رویداد رخ دهد. */
function aven_cache_purge_later() {
	static $queued = false;
	if ( ! $queued && aven_cache_enabled() ) {
		$queued = true;
		add_action( 'shutdown', 'aven_cache_purge' );
	}
}

foreach ( array(
	'save_post_product',
	'save_post_page',
	'woocommerce_product_set_stock',
	'woocommerce_variation_set_stock',
	'woocommerce_product_set_stock_status',
	'woocommerce_variation_set_stock_status',
	'woocommerce_update_product',
	'customize_save_after',
	'wp_update_nav_menu',
	'edited_product_cat',
	'switch_theme',
	'update_option_aven_sms',
	'update_option_woocommerce_coming_soon',
	'update_option_woocommerce_store_pages_only',
) as $aven_hook ) {
	add_action( $aven_hook, 'aven_cache_purge_later' );
}

/* ---------- دکمه در نوار مدیریت ---------- */

add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( ! current_user_can( 'manage_options' ) || ! aven_cache_enabled() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'aven-purge',
				'title' => 'پاک کردن کش',
				'href'  => wp_nonce_url( admin_url( 'admin-post.php?action=aven_purge_cache' ), 'aven_purge' ),
			)
		);
	},
	100
);

add_action(
	'admin_post_aven_purge_cache',
	function () {
		if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'aven_purge' ) ) {
			wp_die( 'دسترسی ندارید.' );
		}
		aven_cache_purge();
		wp_safe_redirect( wp_get_referer() ? wp_get_referer() : home_url( '/' ) );
		exit;
	}
);
