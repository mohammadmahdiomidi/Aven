<?php
/**
 * فاکتور با هویت Aven (صفحهٔ قابل چاپ؛ «ذخیره به PDF» از پنجرهٔ چاپ مرورگر).
 *
 * نشانی: /?aven_invoice=شناسهٔ‌سفارش&key=کلید‌سفارش
 * دسترسی: دارندهٔ کلید سفارش (لینک ایمیل/صفحهٔ تشکر)، صاحب سفارش، یا مدیر فروشگاه.
 * پیوندها: صفحهٔ «سفارش ثبت شد»، دکمهٔ «فاکتور» در «حساب من > سفارش‌ها» و جزئیات سفارش، و صفحهٔ سفارش در پیشخوان.
 * مشخصات فروشنده: «سفارشی‌سازی > Aven > فاکتور».
 * شمارهٔ مالیاتی سامانهٔ مودیان: در صفحهٔ سفارش در پیشخوان (فیلد «شمارهٔ مالیاتی») وارد می‌شود و روی فاکتور می‌آید.
 *
 * توجه: این فاکتور برای مشتری است. صورتحساب رسمی باید در سامانهٔ مودیان ثبت شود (docs/DECISIONS.md).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

function aven_invoice_url( $order ) {
	return add_query_arg(
		array(
			'aven_invoice' => $order->get_id(),
			'key'          => $order->get_order_key(),
		),
		home_url( '/' )
	);
}

add_action( 'template_redirect', 'aven_invoice_render' );
function aven_invoice_render() {
	if ( ! isset( $_GET['aven_invoice'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		return;
	}
	$order = wc_get_order( absint( $_GET['aven_invoice'] ) ); // phpcs:ignore WordPress.Security.NonceVerification
	$key   = isset( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$ok    = $order && (
		( $key && hash_equals( $order->get_order_key(), $key ) )
		|| current_user_can( 'manage_woocommerce' )
		|| ( is_user_logged_in() && (int) $order->get_customer_id() === get_current_user_id() )
	);
	if ( ! $ok ) {
		wp_die( esc_html__( 'دسترسی به این فاکتور ممکن نیست.', 'aven' ), '', array( 'response' => 403 ) );
	}
	nocache_headers();
	header( 'X-Robots-Tag: noindex' );
	include AVEN_DIR . '/template-parts/invoice.php';
	exit;
}

/* ---------- پیوندها ---------- */

add_action( 'woocommerce_thankyou', 'aven_invoice_link', 5 );
function aven_invoice_link( $order ) {
	$order = is_numeric( $order ) ? wc_get_order( $order ) : $order;
	if ( ! $order ) {
		return;
	}
	printf( '<p class="aven-inv-link"><a class="button" href="%s" target="_blank" rel="noopener">%s</a></p>', esc_url( aven_invoice_url( $order ) ), esc_html__( 'مشاهده و چاپ فاکتور', 'aven' ) );
}

add_filter(
	'woocommerce_my_account_my_orders_actions',
	function ( $actions, $order ) {
		$actions['aven-invoice'] = array(
			'url'  => aven_invoice_url( $order ),
			'name' => __( 'فاکتور', 'aven' ),
		);
		return $actions;
	},
	10,
	2
);

// پیشخوان: پیوند فاکتور و فیلد شمارهٔ مالیاتی در صفحهٔ سفارش.
add_action( 'woocommerce_admin_order_data_after_order_details', 'aven_admin_invoice_box' );
function aven_admin_invoice_box( $order ) {
	echo '<p class="form-field form-field-wide"><a class="button" target="_blank" href="' . esc_url( aven_invoice_url( $order ) ) . '">' . esc_html__( 'فاکتور Aven', 'aven' ) . '</a></p>';
	echo '<p class="form-field form-field-wide"><label for="_aven_tax_id">' . esc_html__( 'شمارهٔ مالیاتی (سامانهٔ مودیان)', 'aven' ) . '</label>';
	echo '<input type="text" id="_aven_tax_id" name="_aven_tax_id" dir="ltr" value="' . esc_attr( $order->get_meta( '_aven_tax_id' ) ) . '"></p>';
}

add_action( 'woocommerce_process_shop_order_meta', 'aven_admin_invoice_save', 50 );
function aven_admin_invoice_save( $order_id ) {
	// ووکامرس nonce فرم سفارش را پیش از این هوک بررسی کرده است.
	if ( ! isset( $_POST['_aven_tax_id'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
		return;
	}
	$order = wc_get_order( $order_id );
	$order->update_meta_data( '_aven_tax_id', sanitize_text_field( wp_unslash( $_POST['_aven_tax_id'] ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
	$order->save();
}

/** نام استان از کد. */
function aven_state_name( $country, $state ) {
	$states = WC()->countries->get_states( $country );
	return $states[ $state ] ?? $state;
}
