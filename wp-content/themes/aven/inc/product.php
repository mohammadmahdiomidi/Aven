<?php
/**
 * صفحهٔ محصول مطابق design/index.html (#product).
 *
 * چیدمان (با هوک‌های ووکامرس، بدون بازنویسی کل قالب):
 *   ستون راست: گالری (تصویرهای کوچک در کنار، زوم) + ویدیوی محصول در صورت وجود
 *   ستون چپ:  دسته · جدید، عنوان، قیمت، توضیح کوتاه، انتخاب رنگ و سایز (دکمه)،
 *              پیام موجودی، سایز پیشنهادی، دکمهٔ خرید + قلب، بخش‌های بازشونده
 *              (راهنمای سایز، جنس و نگهداری، توضیحات، ارسال و بازگشت)
 *   پایین:     «تکمیل استایل» (محصولات مکمل یا مرتبط)
 *
 * فیلدهای اختصاصی محصول (ویرایش محصول > اطلاعات محصول > همگانی):
 *   _aven_care   جنس و نگهداری
 *   _aven_video  نشانی ویدیوی کوتاه محصول (MP4 در کتابخانهٔ رسانه)
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/* ---------- فیلدهای پیشخوان ---------- */

add_action( 'woocommerce_product_options_general_product_data', 'aven_product_fields' );
function aven_product_fields() {
	echo '<div class="options_group">';
	woocommerce_wp_textarea_input(
		array(
			'id'          => '_aven_care',
			'label'       => __( 'جنس و نگهداری', 'aven' ),
			'placeholder' => __( 'مثلاً: ۷۰٪ ابریشم، ۳۰٪ ویسکوز. فقط خشک‌شویی.', 'aven' ),
			'desc_tip'    => true,
			'description' => __( 'در صفحهٔ محصول در بخش «جنس و نگهداری» نمایش داده می‌شود.', 'aven' ),
		)
	);
	woocommerce_wp_text_input(
		array(
			'id'          => '_aven_video',
			'label'       => __( 'ویدیوی محصول (MP4)', 'aven' ),
			'placeholder' => 'https://…/video.mp4',
			'desc_tip'    => true,
			'description' => __( 'ویدیوی ۶ تا ۱۰ ثانیه‌ای بی‌صدا. فایل را در رسانه‌ها بارگذاری کنید و نشانی آن را اینجا بگذارید. زیر ۴ مگابایت.', 'aven' ),
		)
	);
	echo '</div>';
}

add_action( 'woocommerce_admin_process_product_object', 'aven_product_fields_save' );
function aven_product_fields_save( $product ) {
	// ووکامرس پیش از این هوک nonce فرم محصول را بررسی کرده است.
	if ( isset( $_POST['_aven_care'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		$product->update_meta_data( '_aven_care', sanitize_textarea_field( wp_unslash( $_POST['_aven_care'] ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
	}
	if ( isset( $_POST['_aven_video'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		$product->update_meta_data( '_aven_video', esc_url_raw( wp_unslash( $_POST['_aven_video'] ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
	}
}

/* ---------- چیدمان صفحهٔ محصول ---------- */

// زبانه‌ها جایشان را به بخش‌های بازشونده در ستون اطلاعات می‌دهند؛ شناسه و دسته (meta) در طراحی نیست.
remove_action( 'woocommerce_after_single_product_summary', 'woocommerce_output_product_data_tabs', 10 );
remove_action( 'woocommerce_single_product_summary', 'woocommerce_template_single_meta', 40 );
remove_action( 'woocommerce_single_product_summary', 'woocommerce_template_single_rating', 10 );

add_action( 'woocommerce_before_single_product_summary', 'aven_product_video', 25 );
function aven_product_video() {
	global $product;
	$url = $product->get_meta( '_aven_video' );
	if ( $url ) {
		printf( '<div class="aven-video"><video src="%s" autoplay muted loop playsinline preload="metadata" aria-label="%s"></video></div>', esc_url( $url ), esc_attr( $product->get_name() ) );
	}
}

// موجودی کم و سایز پیشنهادی، درست بالای دکمهٔ خرید.
add_action( 'woocommerce_single_product_summary', 'aven_size_hint', 25 );
function aven_size_hint() {
	global $product;
	if ( ! $product->is_type( 'variable' ) || ! taxonomy_exists( 'pa_size' ) || ! array_key_exists( 'pa_size', $product->get_variation_attributes() ) ) {
		return;
	}
	$rec = is_user_logged_in() ? aven_recommend_size( (array) get_user_meta( get_current_user_id(), 'aven_sizes', true ) ) : '';
	echo '<p class="size-hint">';
	if ( $rec ) {
		/* translators: %s: سایز */
		printf( esc_html__( 'سایز پیشنهادی برای شما: %s', 'aven' ), '<b data-aven-rec="' . esc_attr( strtolower( $rec ) ) . '">' . esc_html( $rec ) . '</b>' );
	} elseif ( function_exists( 'wc_get_account_endpoint_url' ) ) {
		printf( '<a href="%s">%s</a>', esc_url( wc_get_account_endpoint_url( 'sizes' ) ), esc_html__( 'اندازه‌هایتان را ثبت کنید تا سایز مناسب را پیشنهاد کنیم', 'aven' ) );
	}
	echo '</p>';
}

/** «فقط ۲ عدد باقی مانده» وقتی موجودی کم است. */
add_filter(
	'woocommerce_get_availability_text',
	function ( $text, $product ) {
		if ( ! $product->is_in_stock() ) {
			return __( 'ناموجود', 'aven' );
		}
		$qty = $product->managing_stock() ? (int) $product->get_stock_quantity() : 0;
		if ( $qty > 0 && $qty <= 3 ) {
			/* translators: %s: تعداد */
			return sprintf( __( 'فقط %s عدد باقی مانده', 'aven' ), number_format_i18n( $qty ) );
		}
		return $product->managing_stock() ? __( 'موجود، ارسال از فردا', 'aven' ) : '';
	},
	10,
	2
);

// قلب کنار دکمهٔ خرید.
add_action( 'woocommerce_after_add_to_cart_button', 'aven_single_wish' );
function aven_single_wish() {
	global $product;
	aven_wishlist_button( $product->get_id(), 'wish2' );
}

add_action( 'woocommerce_single_product_summary', 'aven_product_accordions', 45 );
function aven_product_accordions() {
	global $product;
	$sections = array();

	$has_size = $product->is_type( 'variable' ) && array_key_exists( 'pa_size', $product->get_variation_attributes() );
	if ( $has_size ) {
		$sections['size-guide'] = array( __( 'راهنمای سایز', 'aven' ), aven_size_guide_html() );
	}
	if ( $product->get_meta( '_aven_care' ) ) {
		$sections['care'] = array( __( 'جنس و نگهداری', 'aven' ), wpautop( esc_html( $product->get_meta( '_aven_care' ) ) ) );
	}
	if ( $product->get_description() ) {
		$sections['desc'] = array( __( 'توضیحات', 'aven' ), apply_filters( 'the_content', $product->get_description() ) ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals
	}
	$sections['shipping'] = array( __( 'ارسال و بازگشت', 'aven' ), wpautop( esc_html( aven_opt( 'shipping_text' ) ) ) );

	echo '<div class="acc-list">';
	foreach ( $sections as $id => list( $title, $body ) ) {
		printf( '<details id="aven-%s"><summary>%s</summary><div>%s</div></details>', esc_attr( $id ), esc_html( $title ), wp_kses_post( $body ) );
	}
	echo '</div>';
}

// «تکمیل استایل» به‌جای «محصولات مرتبط».
add_filter( 'woocommerce_product_related_products_heading', fn() => __( 'تکمیل استایل', 'aven' ) );
add_filter( 'woocommerce_product_upsells_products_heading', fn() => __( 'تکمیل استایل', 'aven' ) );
add_filter(
	'woocommerce_output_related_products_args',
	function ( $args ) {
		$args['posts_per_page'] = 4;
		$args['columns']        = 4;
		return $args;
	}
);
// اگر «محصولات مکمل» (upsell) تعریف شده، فقط همان‌ها نمایش داده شود.
add_action(
	'woocommerce_after_single_product_summary',
	function () {
		global $product;
		if ( $product && $product->get_upsell_ids() ) {
			remove_action( 'woocommerce_after_single_product_summary', 'woocommerce_output_related_products', 20 );
		}
	},
	1
);

/* ---------- اسکریپت صفحهٔ محصول ---------- */

add_action( 'wp_enqueue_scripts', 'aven_product_assets', 30 );
function aven_product_assets() {
	if ( ! is_product() ) {
		return;
	}
	wp_enqueue_script( 'aven-product', AVEN_URI . '/assets/js/product.js', array( 'jquery', 'wc-add-to-cart-variation' ), AVEN_VERSION, true );
	wp_localize_script(
		'aven-product',
		'avenProduct',
		array(
			'colors'   => aven_color_map(),
			'sizeAttr' => 'attribute_pa_size',
			'colorAttr'=> 'attribute_pa_color',
			'chooseSize' => __( 'انتخاب سایز', 'aven' ),
			'sizeGuide'  => __( 'راهنمای سایز', 'aven' ),
		)
	);
}
