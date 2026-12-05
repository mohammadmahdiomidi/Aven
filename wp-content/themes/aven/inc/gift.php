<?php
/**
 * «ارسال به‌عنوان هدیه» و متن کارت دست‌نویس.
 *
 * - در تسویه‌حساب: تیک «ارسال به‌عنوان هدیه» و متن کارت (تا ۲۰۰ حرف؛ فقط وقتی تیک خورده نمایش داده می‌شود).
 * - در سفارش: متای _aven_gift و _aven_gift_note؛ در پیشخوان، ایمیل مدیر و جزئیات سفارش مشتری نمایش داده می‌شود.
 * - «برگهٔ بسته‌بندی» (فاکتور بدون قیمت + متن کارت) برای گذاشتن داخل جعبهٔ هدیه: پیوندش در صفحهٔ سفارش پیشخوان.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_GIFT_NOTE_MAX = 200;

add_filter(
	'woocommerce_checkout_fields',
	function ( $fields ) {
		$fields['order']['aven_gift']      = array(
			'type'     => 'checkbox',
			'label'    => __( 'ارسال به‌عنوان هدیه (فاکتور قیمت‌دار داخل بسته گذاشته نمی‌شود)', 'aven' ),
			'class'    => array( 'form-row-wide', 'aven-gift' ),
			'priority' => 5,
		);
		$fields['order']['aven_gift_note'] = array(
			'type'              => 'textarea',
			'label'             => __( 'متن کارت هدیه (اختیاری)', 'aven' ),
			'placeholder'       => __( 'این متن با خط خوش روی کارت Aven نوشته می‌شود', 'aven' ),
			'class'             => array( 'form-row-wide', 'aven-gift-note' ),
			'priority'          => 6,
			'custom_attributes' => array( 'maxlength' => AVEN_GIFT_NOTE_MAX ),
		);
		return $fields;
	},
	30
);

add_action(
	'woocommerce_checkout_create_order',
	function ( $order, $data ) {
		if ( empty( $data['aven_gift'] ) ) {
			return;
		}
		$order->update_meta_data( '_aven_gift', 'yes' );
		$note = isset( $data['aven_gift_note'] ) ? mb_substr( sanitize_textarea_field( $data['aven_gift_note'] ), 0, AVEN_GIFT_NOTE_MAX ) : '';
		if ( $note ) {
			$order->update_meta_data( '_aven_gift_note', $note );
		}
	},
	10,
	2
);

/** HTML کوتاه «هدیه + متن کارت» برای جاهای مختلف. */
function aven_gift_html( $order ) {
	if ( 'yes' !== $order->get_meta( '_aven_gift' ) ) {
		return '';
	}
	$note = $order->get_meta( '_aven_gift_note' );
	return '<div class="aven-gift-box"><strong>' . esc_html__( 'ارسال به‌عنوان هدیه', 'aven' ) . '</strong>'
		. ( $note ? '<p style="white-space:pre-line;margin:6px 0 0">' . esc_html( $note ) . '</p>' : '' ) . '</div>';
}

// پیشخوان: کنار نشانی ارسال + پیوند برگهٔ بسته‌بندی.
add_action(
	'woocommerce_admin_order_data_after_shipping_address',
	function ( $order ) {
		echo wp_kses_post( aven_gift_html( $order ) );
		printf( '<p><a class="button" target="_blank" href="%s">%s</a></p>', esc_url( add_query_arg( 'slip', 1, aven_invoice_url( $order ) ) ), esc_html__( 'برگهٔ بسته‌بندی (بدون قیمت)', 'aven' ) );
	}
);

// ایمیل‌ها: فقط برای مدیر (تا غافلگیری گیرندهٔ هدیه خراب نشود، در ایمیل مشتری هم برای خودش است).
add_action(
	'woocommerce_email_order_meta',
	function ( $order, $sent_to_admin ) {
		if ( $sent_to_admin ) {
			echo wp_kses_post( aven_gift_html( $order ) );
		}
	},
	10,
	2
);

// صفحهٔ تشکر و جزئیات سفارش در حساب من.
add_action(
	'woocommerce_order_details_after_order_table',
	function ( $order ) {
		echo wp_kses_post( aven_gift_html( $order ) );
	}
);
