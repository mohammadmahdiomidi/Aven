<?php
/**
 * خبرنامه: فرم صفحهٔ اول ایمیل یا موبایل را ذخیره می‌کند.
 *
 * - ذخیره در گزینهٔ وردپرس «aven_subscribers» (بدون جدول جدا؛ برای چند هزار مشترک کافی است).
 * - فهرست و خروجی CSV: پیشخوان > ابزارها > مشترکان Aven.
 * - کار بعدی: اتصال به پنل پیامک یا سرویس ایمیل و حذف این ذخیره‌سازی ساده.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_SUBSCRIBERS_OPTION = 'aven_subscribers';

add_action( 'admin_post_nopriv_aven_subscribe', 'aven_handle_subscribe' );
add_action( 'admin_post_aven_subscribe', 'aven_handle_subscribe' );
function aven_handle_subscribe() {
	$back = wp_get_referer() ? wp_get_referer() : home_url( '/' );

	if ( ! isset( $_POST['aven_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['aven_nonce'] ) ), 'aven_subscribe' ) ) {
		wp_safe_redirect( add_query_arg( 'subscribed', 'error', $back ) . '#newsletter' );
		exit;
	}

	$raw     = isset( $_POST['contact'] ) ? sanitize_text_field( wp_unslash( $_POST['contact'] ) ) : '';
	$contact = aven_normalize_contact( $raw );

	if ( ! $contact ) {
		wp_safe_redirect( add_query_arg( 'subscribed', 'invalid', $back ) . '#newsletter' );
		exit;
	}

	$list = get_option( AVEN_SUBSCRIBERS_OPTION, array() );
	if ( ! isset( $list[ $contact ] ) ) {
		$list[ $contact ] = current_time( 'mysql' );
		update_option( AVEN_SUBSCRIBERS_OPTION, $list, false );
	}

	wp_safe_redirect( add_query_arg( 'subscribed', 'ok', $back ) . '#newsletter' );
	exit;
}

/** ایمیل معتبر یا موبایل ایرانی (۰۹xxxxxxxxx؛ ارقام فارسی هم پذیرفته می‌شود). در غیر این صورت رشتهٔ خالی. */
function aven_normalize_contact( $value ) {
	$value = trim( strtr( $value, array_combine( preg_split( '//u', '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', -1, PREG_SPLIT_NO_EMPTY ), str_split( '01234567890123456789' ) ) ) );
	if ( is_email( $value ) ) {
		return strtolower( $value );
	}
	$digits = preg_replace( '/\D/', '', $value );
	if ( preg_match( '/^(?:98|0098)?0?(9\d{9})$/', $digits, $m ) ) {
		return '0' . $m[1];
	}
	return '';
}

/** پیام وضعیت زیر فرم پس از ارسال. */
function aven_subscribe_message() {
	$state    = isset( $_GET['subscribed'] ) ? sanitize_key( wp_unslash( $_GET['subscribed'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification -- فقط نمایش پیام.
	$messages = array(
		'ok'      => 'ممنون؛ به فهرست Aven اضافه شدید.',
		'invalid' => 'لطفاً یک ایمیل یا شمارهٔ موبایل درست وارد کنید.',
		'error'   => 'مشکلی پیش آمد؛ دوباره تلاش کنید.',
	);
	return $messages[ $state ] ?? '';
}

add_action( 'admin_menu', 'aven_subscribers_menu' );
function aven_subscribers_menu() {
	add_management_page( 'مشترکان Aven', 'مشترکان Aven', 'manage_options', 'aven-subscribers', 'aven_subscribers_page' );
}

function aven_subscribers_page() {
	$list = get_option( AVEN_SUBSCRIBERS_OPTION, array() );
	$csv  = "contact,date\n";
	foreach ( $list as $contact => $date ) {
		$csv .= $contact . ',' . $date . "\n";
	}
	?>
	<div class="wrap">
		<h1>مشترکان خبرنامهٔ Aven</h1>
		<p>تعداد: <?php echo esc_html( number_format_i18n( count( $list ) ) ); ?></p>
		<table class="widefat striped" style="max-width:640px">
			<thead><tr><th>ایمیل یا موبایل</th><th>تاریخ عضویت</th></tr></thead>
			<tbody>
			<?php foreach ( array_reverse( $list, true ) as $contact => $date ) : ?>
				<tr><td dir="ltr" style="text-align:right"><?php echo esc_html( $contact ); ?></td><td><?php echo esc_html( date_i18n( 'Y/m/d H:i', strtotime( $date ) ) ); ?></td></tr>
			<?php endforeach; ?>
			<?php if ( ! $list ) : ?>
				<tr><td colspan="2">هنوز کسی عضو نشده است.</td></tr>
			<?php endif; ?>
			</tbody>
		</table>
		<h2>خروجی CSV</h2>
		<p>این متن را کپی کنید و در فایل .csv ذخیره کنید یا در پنل پیامک وارد کنید.</p>
		<textarea readonly rows="8" style="width:100%;max-width:640px;direction:ltr"><?php echo esc_textarea( $csv ); ?></textarea>
	</div>
	<?php
}
