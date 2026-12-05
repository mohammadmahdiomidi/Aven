<?php
/**
 * تنظیمات پایهٔ قالب: پشتیبانی‌ها، منوها، اندازهٔ تصاویر، ناحیهٔ ابزارک و فایل‌های CSS/JS.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

add_action( 'after_setup_theme', 'aven_setup' );
function aven_setup() {
	load_theme_textdomain( 'aven', AVEN_DIR . '/languages' );

	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script' ) );
	add_theme_support( 'responsive-embeds' );

	// منوها: از «نمایش > فهرست‌ها» پر می‌شوند. اگر خالی باشند، منوی پیش‌فرض دسته‌ها نمایش داده می‌شود.
	register_nav_menus(
		array(
			'primary'     => __( 'منوی اصلی (سربرگ)', 'aven' ),
			'footer_shop' => __( 'پابرگ: فروشگاه', 'aven' ),
			'footer_help' => __( 'پابرگ: راهنما', 'aven' ),
		)
	);

	// تصویر کارت محصول: عمودی ۴:۵ مطابق طراحی. عکس‌ها را با همین نسبت عکاسی کنید.
	add_image_size( 'aven-card', 800, 1000, true );
}

add_action( 'widgets_init', 'aven_widgets' );
function aven_widgets() {
	// جای نماد اینماد و ساماندهی: کد HTML که سایت اینماد می‌دهد را در ابزارک «HTML دلخواه» اینجا بگذارید.
	register_sidebar(
		array(
			'name'          => __( 'پابرگ: نمادهای اعتماد', 'aven' ),
			'id'            => 'footer-trust',
			'description'   => __( 'کد نماد اینماد و ساماندهی را در یک ابزارک HTML دلخواه اینجا قرار دهید.', 'aven' ),
			'before_widget' => '<div class="trust-item">',
			'after_widget'  => '</div>',
			'before_title'  => '<span class="screen-reader-text">',
			'after_title'   => '</span>',
		)
	);
}

/**
 * نشانی Google Fonts. فقط وقتی استفاده می‌شود که فونت‌های محلی (assets/fonts) نباشند؛
 * فونت‌های محلی با tools/fetch-fonts.py ساخته می‌شوند.
 */
function aven_fonts_url() {
	return 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;1,400;1,500&family=Italiana&family=Jost:wght@300;400;500&family=Vazirmatn:wght@200;300;400;500;600&display=swap';
}

/** فونت‌ها: اگر نسخهٔ محلی (assets/fonts/fonts.css) هست از سرور خودمان، وگرنه از گوگل. */
function aven_fonts_stylesheet_url() {
	if ( file_exists( AVEN_DIR . '/assets/fonts/fonts.css' ) ) {
		return AVEN_URI . '/assets/fonts/fonts.css?ver=' . AVEN_VERSION;
	}
	return aven_fonts_url();
}

add_action( 'wp_enqueue_scripts', 'aven_assets' );
function aven_assets() {
	wp_enqueue_style( 'aven-fonts', aven_fonts_stylesheet_url(), array(), null );
	wp_enqueue_style( 'aven-main', AVEN_URI . '/assets/css/main.css', array(), AVEN_VERSION );

	if ( class_exists( 'WooCommerce' ) ) {
		wp_enqueue_style( 'aven-woocommerce', AVEN_URI . '/assets/css/woocommerce.css', array( 'aven-main' ), AVEN_VERSION );
	}

	wp_enqueue_script( 'aven-main', AVEN_URI . '/assets/js/main.js', array(), AVEN_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
	wp_localize_script(
		'aven-main',
		'avenData',
		array(
			'ajax'  => admin_url( 'admin-ajax.php' ),
			'nonce' => wp_create_nonce( 'aven' ),
		)
	);
}

add_filter( 'wp_resource_hints', 'aven_resource_hints', 10, 2 );
function aven_resource_hints( $urls, $relation ) {
	if ( 'preconnect' === $relation && ! file_exists( AVEN_DIR . '/assets/fonts/fonts.css' ) ) {
		$urls[] = 'https://fonts.googleapis.com';
		$urls[] = array( 'href' => 'https://fonts.gstatic.com', 'crossorigin' );
	}
	return $urls;
}

/**
 * اندازه‌های کوچک‌شدهٔ عکس‌های JPG/PNG به WebP ساخته می‌شوند (حدود نصف حجم، همان کیفیت).
 * فایل اصلی بارگذاری‌شده دست نمی‌خورد. فقط روی عکس‌هایی که بعد از این نسخه بارگذاری شوند اثر دارد.
 */
add_filter(
	'image_editor_output_format',
	function ( $formats ) {
		if ( function_exists( 'imagewebp' ) || class_exists( 'Imagick' ) ) {
			$formats['image/jpeg'] = 'image/webp';
			$formats['image/png']  = 'image/webp';
		}
		return $formats;
	}
);
add_filter( 'wp_editor_set_quality', fn( $q, $mime ) => 'image/webp' === $mime ? 82 : $q, 10, 2 );
