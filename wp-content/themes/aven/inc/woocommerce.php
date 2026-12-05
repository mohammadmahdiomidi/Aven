<?php
/**
 * اتصال قالب به ووکامرس. فقط وقتی ووکامرس فعال است بارگذاری می‌شود (functions.php).
 *
 * چه چیزهایی اینجاست:
 * - پشتیبانی از ووکامرس و گالری محصول (زوم، لایت‌باکس، اسلایدر)
 * - حذف ستون کناری، ۴ ستون در فهرست محصولات
 * - به‌روزرسانی زندهٔ شمارهٔ سبد و سبد کشویی با AJAX (cart fragments)
 * - برچسب «جدید» و پیام «تا ارسال رایگان»
 *
 * قالب‌های بازنویسی‌شدهٔ ووکامرس در پوشهٔ woocommerce/ قالب هستند.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/** محصولی «جدید» است اگر برچسب new داشته باشد یا در این تعداد روز اخیر منتشر شده باشد. */
const AVEN_NEW_DAYS = 45;

add_action( 'after_setup_theme', 'aven_wc_setup' );
function aven_wc_setup() {
	add_theme_support(
		'woocommerce',
		array(
			'thumbnail_image_width' => 800,
			'single_image_width'    => 1200,
			'product_grid'          => array(
				'default_columns' => 4,
				'min_columns'     => 2,
				'max_columns'     => 4,
			),
		)
	);
	add_theme_support( 'wc-product-gallery-zoom' );
	add_theme_support( 'wc-product-gallery-lightbox' );
	add_theme_support( 'wc-product-gallery-slider' );
}

// بدون ستون کناری در صفحه‌های فروشگاه.
remove_action( 'woocommerce_sidebar', 'woocommerce_get_sidebar', 10 );

add_filter( 'loop_shop_columns', fn() => 4 );
add_filter( 'loop_shop_per_page', fn() => 16 );

// کارت محصول در فهرست تصویر خودش را از template-parts/product-card.php می‌گیرد.
add_filter( 'single_product_archive_thumbnail_size', fn() => 'aven-card' );

add_filter(
	'woocommerce_breadcrumb_defaults',
	function ( $args ) {
		$args['delimiter']   = ' / ';
		$args['wrap_before'] = '<nav class="crumb" aria-label="' . esc_attr__( 'مسیر صفحه', 'aven' ) . '">';
		$args['wrap_after']  = '</nav>';
		$args['home']        = 'خانه';
		return $args;
	}
);

// اسکریپت cart-fragments در ووکامرس جدید فقط با ابزارک سبد بارگذاری می‌شود؛ سبد کشویی ما به آن نیاز دارد.
add_action(
	'wp_enqueue_scripts',
	function () {
		wp_enqueue_script( 'wc-cart-fragments' );
	},
	20
);

/** تکه‌هایی که پس از هر تغییر سبد با AJAX جایگزین می‌شوند. */
add_filter( 'woocommerce_add_to_cart_fragments', 'aven_cart_fragments' );
function aven_cart_fragments( $fragments ) {
	$fragments['#aven-count']      = aven_cart_count_html();
	$fragments['#aven-mini-cart']  = aven_mini_cart_html();
	return $fragments;
}

function aven_cart_count_html() {
	$count = WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
	return sprintf( '<b id="aven-count"%s>%s</b>', $count ? '' : ' hidden', esc_html( number_format_i18n( $count ) ) );
}

function aven_mini_cart_html() {
	ob_start();
	echo '<div id="aven-mini-cart" class="aven-mini-cart">';
	echo aven_free_shipping_note(); // phpcs:ignore WordPress.Security.EscapeOutput -- در خود تابع escape شده.
	woocommerce_mini_cart();
	echo '</div>';
	return ob_get_clean();
}

/**
 * «X تومان دیگر تا ارسال رایگان». آستانه از سفارشی‌سازی > Aven > فروشگاه.
 * توجه: این فقط پیام است. خود ارسال رایگان باید در «ووکامرس > تنظیمات > حمل‌ونقل»
 * با روش «ارسال رایگان» و شرط «حداقل مبلغ سفارش» با همین عدد تعریف شود.
 */
function aven_free_shipping_note() {
	$threshold = (float) aven_opt( 'free_shipping' );
	if ( ! $threshold || ! WC()->cart || WC()->cart->is_empty() ) {
		return '';
	}
	$total = (float) WC()->cart->get_displayed_subtotal();
	$left  = $threshold - $total;
	if ( $left > 0 ) {
		/* translators: %s: مبلغ باقی‌مانده */
		$text = sprintf( __( '%s دیگر تا ارسال رایگان', 'aven' ), wp_strip_all_tags( wc_price( $left ) ) );
		$pct  = min( 100, round( $total / $threshold * 100 ) );
	} else {
		$text = __( 'ارسال این سفارش رایگان است', 'aven' );
		$pct  = 100;
	}
	return sprintf( '<div class="free-ship"><span>%s</span><i style="--p:%d%%"></i></div>', esc_html( $text ), (int) $pct );
}

function aven_is_new( $product ) {
	if ( has_term( 'new', 'product_tag', $product->get_id() ) ) {
		return true;
	}
	$created = $product->get_date_created();
	return $created && $created->getTimestamp() > time() - AVEN_NEW_DAYS * DAY_IN_SECONDS;
}

/** نام اولین دستهٔ محصول برای زیر عنوان کارت. */
function aven_product_cat_name( $product ) {
	$terms = get_the_terms( $product->get_id(), 'product_cat' );
	return ( $terms && ! is_wp_error( $terms ) ) ? $terms[0]->name : '';
}

// برچسب «جدید» بالای عنوان صفحهٔ محصول.
add_action(
	'woocommerce_single_product_summary',
	function () {
		global $product;
		$cat = aven_product_cat_name( $product );
		$new = aven_is_new( $product ) ? ' · ' . __( 'جدید', 'aven' ) : '';
		if ( $cat || $new ) {
			printf( '<span class="cat-l">%s</span>', esc_html( $cat . $new ) );
		}
	},
	4
);

// پیش‌فرض‌های ووکامرس که در طراحی نیستند.
remove_action( 'woocommerce_before_shop_loop', 'woocommerce_result_count', 20 );
