<?php
/**
 * سبد و تسویه‌حساب مطابق design/index.html (#checkout).
 *
 * - برگه‌های سبد و تسویه‌حساب باید شورت‌کد کلاسیک داشته باشند: [woocommerce_cart] و [woocommerce_checkout]
 *   (نه بلوک‌ها)، چون افزونه‌های درگاه ایرانی با نسخهٔ کلاسیک سازگارترند.
 *   «تنظیمات اولیهٔ Aven» این کار را خودکار انجام می‌دهد.
 * - فیلدها ساده و ایرانی: نام، نام خانوادگی، موبایل (اجباری)، ایمیل (اختیاری)، استان، شهر، نشانی، کد پستی.
 * - بررسی موبایل ۰۹xxxxxxxxx و کد پستی ۱۰ رقمی؛ ارقام فارسی خودکار به لاتین تبدیل می‌شوند.
 * - ردیف «شامل X مالیات بر ارزش افزوده» زیر مبلغ نهایی (وقتی مالیات ووکامرس خاموش است و قیمت‌ها شامل مالیات‌اند).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/**
 * فیلدهای نشانی. ووکامرس برچسب و ترتیب فیلدهای نشانی را بر اساس کشور (locale) با جاوااسکریپت
 * دوباره می‌چیند، پس هم پیش‌فرض‌ها و هم تنظیمات کشور ایران (IR) عوض می‌شوند.
 */
function aven_address_overrides() {
	return array(
		'first_name' => array( 10, 'form-row-first', __( 'نام', 'aven' ) ),
		'last_name'  => array( 20, 'form-row-last', __( 'نام خانوادگی', 'aven' ) ),
		'phone'      => array( 30, 'form-row-first', __( 'موبایل', 'aven' ) ),
		'country'    => array( 45, 'form-row-wide', __( 'کشور', 'aven' ) ),
		'state'      => array( 50, 'form-row-first', __( 'استان', 'aven' ) ),
		'city'       => array( 60, 'form-row-last', __( 'شهر', 'aven' ) ),
		'address_1'  => array( 70, 'form-row-wide', __( 'نشانی کامل', 'aven' ) ),
		'postcode'   => array( 80, 'form-row-first', __( 'کد پستی', 'aven' ) ),
	);
}

add_filter( 'woocommerce_default_address_fields', 'aven_default_address_fields', 20 );
function aven_default_address_fields( $fields ) {
	unset( $fields['company'], $fields['address_2'] );
	foreach ( aven_address_overrides() as $key => list( $prio, $class, $label ) ) {
		if ( isset( $fields[ $key ] ) ) {
			$fields[ $key ]['priority'] = $prio;
			$fields[ $key ]['class']    = array( $class );
			$fields[ $key ]['label']    = $label;
		}
	}
	if ( isset( $fields['address_1'] ) ) {
		$fields['address_1']['placeholder'] = __( 'خیابان، کوچه، پلاک، واحد', 'aven' );
	}
	if ( isset( $fields['phone'] ) ) {
		$fields['phone']['required']          = true;
		$fields['phone']['placeholder']       = '09121234567';
		$fields['phone']['custom_attributes'] = array( 'inputmode' => 'tel', 'dir' => 'ltr' );
	}
	if ( isset( $fields['postcode'] ) ) {
		$fields['postcode']['required']          = true;
		$fields['postcode']['custom_attributes'] = array( 'inputmode' => 'numeric', 'dir' => 'ltr' );
	}
	return $fields;
}

add_filter( 'woocommerce_get_country_locale', 'aven_country_locale', 20 );
function aven_country_locale( $locale ) {
	foreach ( array( 'phone', 'state', 'city', 'address_1', 'postcode' ) as $key ) {
		list( $prio, $class, $label ) = aven_address_overrides()[ $key ];
		$locale['IR'][ $key ] = array_merge( $locale['IR'][ $key ] ?? array(), array( 'priority' => $prio, 'label' => $label, 'required' => true, 'hidden' => false ) );
	}
	return $locale;
}

add_filter( 'woocommerce_billing_fields', 'aven_billing_fields', 20 );
function aven_billing_fields( $fields ) {
	if ( isset( $fields['billing_email'] ) ) {
		$fields['billing_email'] = array_merge(
			$fields['billing_email'],
			array(
				'label'    => __( 'ایمیل', 'aven' ),
				'required' => false,
				'priority' => 40,
				'class'    => array( 'form-row-last' ),
			)
		);
	}
	return $fields;
}

add_filter( 'woocommerce_checkout_fields', 'aven_checkout_fields', 20 );
function aven_checkout_fields( $fields ) {
	if ( isset( $fields['order']['order_comments'] ) ) {
		$fields['order']['order_comments']['label']       = __( 'یادداشت سفارش', 'aven' );
		$fields['order']['order_comments']['placeholder'] = __( 'مثلاً زمان مناسب تحویل یا متن کارت هدیه', 'aven' );
	}
	return $fields;
}

// تبدیل ارقام فارسی و یکدست کردن موبایل پیش از بررسی و ذخیره.
add_filter( 'woocommerce_checkout_posted_data', 'aven_checkout_normalize' );
function aven_checkout_normalize( $data ) {
	foreach ( array( 'billing_phone', 'shipping_phone', 'billing_postcode', 'shipping_postcode' ) as $k ) {
		if ( ! empty( $data[ $k ] ) ) {
			$data[ $k ] = preg_replace( '/[\s\-]/', '', aven_to_latin_digits( $data[ $k ] ) );
		}
	}
	if ( ! empty( $data['billing_phone'] ) ) {
		$m = aven_normalize_contact( $data['billing_phone'] );
		if ( $m && ! is_email( $m ) ) {
			$data['billing_phone'] = $m;
		}
	}
	return $data;
}

add_action( 'woocommerce_after_checkout_validation', 'aven_checkout_validate', 10, 2 );
function aven_checkout_validate( $data, $errors ) {
	if ( ! empty( $data['billing_phone'] ) && ! preg_match( '/^09\d{9}$/', $data['billing_phone'] ) ) {
		$errors->add( 'validation', __( 'شمارهٔ موبایل را به شکل ۰۹۱۲۱۲۳۴۵۶۷ وارد کنید.', 'aven' ) );
	}
	foreach ( array( 'billing', 'shipping' ) as $t ) {
		if ( 'shipping' === $t && empty( $data['ship_to_different_address'] ) ) {
			continue;
		}
		if ( ! empty( $data[ $t . '_postcode' ] ) && ! preg_match( '/^\d{10}$/', $data[ $t . '_postcode' ] ) ) {
			$errors->add( 'validation', __( 'کد پستی باید ۱۰ رقم باشد.', 'aven' ) );
		}
	}
}

/* ---------- مالیات بر ارزش افزوده داخل قیمت ---------- */

/** سهم مالیات از مبلغی که مالیات داخلش است. */
function aven_vat_included( $amount ) {
	$rate = (float) aven_opt( 'vat_rate' );
	return $rate > 0 ? $amount * $rate / ( 100 + $rate ) : 0;
}

function aven_vat_row() {
	if ( wc_tax_enabled() || ! WC()->cart || (float) aven_opt( 'vat_rate' ) <= 0 ) {
		return;
	}
	$vat = aven_vat_included( (float) WC()->cart->get_total( 'edit' ) );
	/* translators: %s: مبلغ مالیات */
	printf( '<tr class="aven-vat"><td colspan="2">%s</td></tr>', esc_html( sprintf( __( 'شامل %s مالیات بر ارزش افزوده', 'aven' ), wp_strip_all_tags( wc_price( $vat ) ) ) ) );
}
add_action( 'woocommerce_review_order_after_order_total', 'aven_vat_row' );
add_action( 'woocommerce_cart_totals_after_order_total', 'aven_vat_row' );

/* ---------- صفحهٔ «سفارش ثبت شد» ---------- */

add_filter(
	'woocommerce_thankyou_order_received_text',
	function ( $text, $order ) {
		if ( ! $order ) {
			return $text;
		}
		/* translators: %s: شمارهٔ سفارش */
		return sprintf( __( 'سفارش %s ثبت شد. پیامک و ایمیل پیگیری برایتان ارسال می‌شود.', 'aven' ), '#' . $order->get_order_number() );
	},
	10,
	2
);
