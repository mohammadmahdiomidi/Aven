<?php
/**
 * علاقه‌مندی‌ها (دکمهٔ قلب روی کارت و صفحهٔ محصول).
 *
 * - کاربر واردشده: در متای کاربر «aven_wishlist».
 * - مهمان: در کوکی «aven_wishlist» (حداکثر ۱۰۰ محصول)؛ بعد از ورود با فهرست حساب ادغام می‌شود.
 * - تغییر با AJAX: اکشن aven_wishlist (assets/js/main.js).
 * - فهرست در «حساب من > علاقه‌مندی‌ها» (inc/account.php).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_WISH_COOKIE = 'aven_wishlist';
const AVEN_WISH_META   = 'aven_wishlist';
const AVEN_WISH_MAX    = 100;

function aven_wishlist_get() {
	if ( is_user_logged_in() ) {
		$ids = get_user_meta( get_current_user_id(), AVEN_WISH_META, true );
		return is_array( $ids ) ? array_map( 'absint', $ids ) : array();
	}
	$raw = isset( $_COOKIE[ AVEN_WISH_COOKIE ] ) ? sanitize_text_field( wp_unslash( $_COOKIE[ AVEN_WISH_COOKIE ] ) ) : '';
	return array_values( array_filter( array_map( 'absint', explode( ',', $raw ) ) ) );
}

function aven_wishlist_set( $ids ) {
	$ids = array_slice( array_values( array_unique( array_filter( array_map( 'absint', $ids ) ) ) ), -AVEN_WISH_MAX );
	if ( is_user_logged_in() ) {
		update_user_meta( get_current_user_id(), AVEN_WISH_META, $ids );
	} elseif ( ! headers_sent() ) {
		setcookie( AVEN_WISH_COOKIE, implode( ',', $ids ), array( 'expires' => time() + YEAR_IN_SECONDS, 'path' => COOKIEPATH ?: '/', 'secure' => is_ssl(), 'httponly' => true, 'samesite' => 'Lax' ) );
		$_COOKIE[ AVEN_WISH_COOKIE ] = implode( ',', $ids );
	}
	return $ids;
}

function aven_in_wishlist( $product_id ) {
	return in_array( (int) $product_id, aven_wishlist_get(), true );
}

/** دکمهٔ قلب. $class: «wish» روی کارت، «wish2» کنار دکمهٔ خرید. */
function aven_wishlist_button( $product_id, $class = 'wish' ) {
	$on = aven_in_wishlist( $product_id );
	printf(
		'<button type="button" class="%1$s" data-aven-wish="%2$d" aria-pressed="%3$s" aria-label="%4$s">%5$s</button>',
		esc_attr( $class ),
		(int) $product_id,
		$on ? 'true' : 'false',
		esc_attr__( 'افزودن به علاقه‌مندی‌ها', 'aven' ),
		aven_icon( 'heart' ) // phpcs:ignore WordPress.Security.EscapeOutput -- آیکون ثابت.
	);
}

add_action( 'wp_ajax_aven_wishlist', 'aven_wishlist_ajax' );
add_action( 'wp_ajax_nopriv_aven_wishlist', 'aven_wishlist_ajax' );
function aven_wishlist_ajax() {
	check_ajax_referer( 'aven', 'nonce' );
	$id = isset( $_POST['id'] ) ? absint( $_POST['id'] ) : 0;
	if ( ! $id || 'product' !== get_post_type( $id ) ) {
		wp_send_json_error( null, 400 );
	}
	$ids = aven_wishlist_get();
	$on  = ! in_array( $id, $ids, true );
	$ids = $on ? array_merge( $ids, array( $id ) ) : array_diff( $ids, array( $id ) );
	$ids = aven_wishlist_set( $ids );
	wp_send_json_success(
		array(
			'on'      => $on,
			'count'   => count( $ids ),
			'message' => $on ? __( 'به علاقه‌مندی‌ها اضافه شد', 'aven' ) : __( 'از علاقه‌مندی‌ها حذف شد', 'aven' ),
		)
	);
}

// بعد از ورود، علاقه‌مندی‌های مهمان به حساب اضافه می‌شود.
add_action( 'wp_login', 'aven_wishlist_merge', 10, 2 );
function aven_wishlist_merge( $login, $user ) {
	$raw = isset( $_COOKIE[ AVEN_WISH_COOKIE ] ) ? sanitize_text_field( wp_unslash( $_COOKIE[ AVEN_WISH_COOKIE ] ) ) : '';
	if ( ! $raw ) {
		return;
	}
	$saved = get_user_meta( $user->ID, AVEN_WISH_META, true );
	$ids   = array_merge( is_array( $saved ) ? $saved : array(), array_map( 'absint', explode( ',', $raw ) ) );
	update_user_meta( $user->ID, AVEN_WISH_META, array_slice( array_values( array_unique( array_filter( $ids ) ) ), -AVEN_WISH_MAX ) );
	setcookie( AVEN_WISH_COOKIE, '', array( 'expires' => time() - HOUR_IN_SECONDS, 'path' => COOKIEPATH ?: '/' ) );
}
