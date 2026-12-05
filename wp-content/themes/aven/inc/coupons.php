<?php
/**
 * دو قابلیت که کد تخفیف ووکامرس به‌تنهایی ندارد:
 *
 * ۱. «سقف تخفیف» برای کد درصدی (مثلاً AVEN10: ۱۰٪ تا سقف ۳ میلیون تومان).
 * ۲. «فقط خرید اول» (مثلاً WELCOME): برای مشتری‌ای که قبلاً سفارش پرداخت‌شده دارد (با حساب یا شمارهٔ موبایل) معتبر نیست.
 *
 * هر دو در «بازاریابی > کدهای تخفیف > ویرایش کد > همگانی» تنظیم می‌شوند.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

add_action( 'woocommerce_coupon_options', 'aven_coupon_fields', 10, 2 );
function aven_coupon_fields( $coupon_id, $coupon ) {
	woocommerce_wp_text_input(
		array(
			'id'          => '_aven_max_discount',
			'label'       => __( 'سقف تخفیف (Aven)', 'aven' ),
			'description' => __( 'فقط برای تخفیف درصدی. بیشترین مبلغ تخفیف کل سبد. خالی = بدون سقف.', 'aven' ),
			'desc_tip'    => true,
			'data_type'   => 'price',
			'value'       => $coupon->get_meta( '_aven_max_discount' ),
		)
	);
	woocommerce_wp_checkbox(
		array(
			'id'          => '_aven_first_order',
			'label'       => __( 'فقط خرید اول (Aven)', 'aven' ),
			'description' => __( 'فقط برای مشتری‌ای که هنوز سفارش پرداخت‌شده ندارد.', 'aven' ),
			'value'       => $coupon->get_meta( '_aven_first_order' ) ? 'yes' : 'no',
		)
	);
}

add_action( 'woocommerce_coupon_options_save', 'aven_coupon_fields_save', 10, 2 );
function aven_coupon_fields_save( $post_id, $coupon ) {
	// nonce فرم کد تخفیف را ووکامرس پیش از این هوک بررسی کرده است.
	$max = isset( $_POST['_aven_max_discount'] ) ? wc_format_decimal( sanitize_text_field( wp_unslash( $_POST['_aven_max_discount'] ) ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$coupon->update_meta_data( '_aven_max_discount', $max );
	$coupon->update_meta_data( '_aven_first_order', isset( $_POST['_aven_first_order'] ) ? 'yes' : '' ); // phpcs:ignore WordPress.Security.NonceVerification
	$coupon->save();
}

/**
 * سقف تخفیف درصدی: تخفیف هر ردیف به یک نسبت کم می‌شود تا جمع تخفیف از سقف بیشتر نشود.
 */
add_filter( 'woocommerce_coupon_get_discount_amount', 'aven_coupon_cap', 10, 5 );
function aven_coupon_cap( $discount, $discounting_amount, $cart_item, $single, $coupon ) {
	$cap = (float) $coupon->get_meta( '_aven_max_discount' );
	if ( $cap <= 0 || ! $coupon->is_type( 'percent' ) || ! WC()->cart ) {
		return $discount;
	}
	$base = 0;
	foreach ( WC()->cart->get_cart() as $item ) {
		if ( $coupon->is_valid_for_product( $item['data'], $item ) ) {
			$base += (float) $item['line_subtotal'] + ( wc_prices_include_tax() ? (float) $item['line_subtotal_tax'] : 0 );
		}
	}
	$full = $base * (float) $coupon->get_amount() / 100;
	if ( $full <= $cap || $full <= 0 ) {
		return $discount;
	}
	return $discount * ( $cap / $full );
}

/** «فقط خرید اول». */
add_filter( 'woocommerce_coupon_is_valid', 'aven_coupon_first_order', 10, 2 );
function aven_coupon_first_order( $valid, $coupon ) {
	if ( ! $valid || 'yes' !== $coupon->get_meta( '_aven_first_order' ) ) {
		return $valid;
	}
	$paid = array( 'wc-processing', 'wc-completed', 'wc-on-hold' );
	$has  = false;
	if ( is_user_logged_in() ) {
		$has = (bool) wc_get_orders( array( 'customer_id' => get_current_user_id(), 'status' => $paid, 'limit' => 1, 'return' => 'ids' ) );
	}
	$phone = WC()->customer ? WC()->customer->get_billing_phone() : '';
	if ( ! $has && $phone ) {
		$has = (bool) wc_get_orders( array( 'billing_phone' => $phone, 'status' => $paid, 'limit' => 1, 'return' => 'ids' ) );
	}
	if ( $has ) {
		throw new Exception( esc_html__( 'این کد فقط برای اولین خرید است.', 'aven' ) );
	}
	return $valid;
}
