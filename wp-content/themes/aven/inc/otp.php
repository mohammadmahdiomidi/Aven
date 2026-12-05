<?php
/**
 * ورود با موبایل و کد یکبارمصرف (فقط وقتی در «تنظیمات > پیامک و ورود Aven» فعال باشد).
 *
 * روند: شماره → کد ۶ رقمی پیامکی (۲ دقیقه اعتبار) → ورود؛ اگر حسابی با این موبایل نبود، ساخته می‌شود.
 * امنیت:
 *   - کد هش‌شده در transient نگه داشته می‌شود، نه خودش.
 *   - حداکثر ۵ تلاش برای هر کد؛ بعد باطل می‌شود.
 *   - فاصلهٔ ۶۰ ثانیه بین دو ارسال برای هر شماره، حداکثر ۵ ارسال در ساعت برای هر شماره و ۱۵ ارسال در ساعت برای هر IP.
 * حساب پیدا می‌شود با: متای aven_mobile، یا نام کاربری برابر موبایل، یا billing_phone.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_OTP_TTL      = 120;
const AVEN_OTP_TRIES    = 5;
const AVEN_OTP_GAP      = 60;
const AVEN_OTP_PER_HOUR = 5;
const AVEN_OTP_IP_HOUR  = 15;

function aven_otp_enabled() {
	return (bool) aven_sms_settings()['enabled'];
}

function aven_otp_key( $mobile ) {
	return 'aven_otp_' . md5( $mobile );
}

function aven_client_ip() {
	return isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '0';
}

/** شمارنده‌ای که بعد از یک ساعت صفر می‌شود؛ true اگر از حد گذشته باشد. */
function aven_rate_hit( $key, $limit ) {
	$n = (int) get_transient( $key );
	if ( $n >= $limit ) {
		return true;
	}
	set_transient( $key, $n + 1, HOUR_IN_SECONDS );
	return false;
}

add_action( 'wp_ajax_nopriv_aven_otp_send', 'aven_otp_send' );
add_action( 'wp_ajax_aven_otp_send', 'aven_otp_send' );
function aven_otp_send() {
	check_ajax_referer( 'aven', 'nonce' );
	if ( ! aven_otp_enabled() ) {
		wp_send_json_error( array( 'message' => __( 'ورود با موبایل فعال نیست.', 'aven' ) ), 403 );
	}
	$mobile = aven_normalize_contact( isset( $_POST['mobile'] ) ? sanitize_text_field( wp_unslash( $_POST['mobile'] ) ) : '' );
	if ( ! $mobile || is_email( $mobile ) ) {
		wp_send_json_error( array( 'message' => __( 'شمارهٔ موبایل را درست وارد کنید؛ مثل ۰۹۱۲۱۲۳۴۵۶۷.', 'aven' ) ), 400 );
	}
	$key  = aven_otp_key( $mobile );
	$prev = get_transient( $key );
	if ( $prev && time() - $prev['sent'] < AVEN_OTP_GAP ) {
		/* translators: %s: ثانیه */
		wp_send_json_error( array( 'message' => sprintf( __( '%s ثانیهٔ دیگر دوباره تلاش کنید.', 'aven' ), number_format_i18n( AVEN_OTP_GAP - ( time() - $prev['sent'] ) ) ) ), 429 );
	}
	if ( aven_rate_hit( $key . '_h', AVEN_OTP_PER_HOUR ) || aven_rate_hit( 'aven_otp_ip_' . md5( aven_client_ip() ), AVEN_OTP_IP_HOUR ) ) {
		wp_send_json_error( array( 'message' => __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', 'aven' ) ), 429 );
	}
	$code = (string) random_int( 100000, 999999 );
	$sent = aven_sms_send_otp( $mobile, $code );
	if ( is_wp_error( $sent ) ) {
		error_log( 'Aven OTP send failed: ' . $sent->get_error_message() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
		wp_send_json_error( array( 'message' => __( 'ارسال پیامک ممکن نشد؛ دوباره تلاش کنید یا با ایمیل وارد شوید.', 'aven' ) ), 502 );
	}
	set_transient(
		$key,
		array(
			'hash'  => wp_hash( $code . '|' . $mobile ),
			'tries' => 0,
			'sent'  => time(),
		),
		AVEN_OTP_TTL
	);
	/* translators: %s: شماره */
	wp_send_json_success( array( 'message' => sprintf( __( 'کد به %s پیامک شد.', 'aven' ), $mobile ), 'ttl' => AVEN_OTP_TTL ) );
}

add_action( 'wp_ajax_nopriv_aven_otp_verify', 'aven_otp_verify' );
function aven_otp_verify() {
	check_ajax_referer( 'aven', 'nonce' );
	if ( ! aven_otp_enabled() ) {
		wp_send_json_error( array( 'message' => __( 'ورود با موبایل فعال نیست.', 'aven' ) ), 403 );
	}
	$mobile = aven_normalize_contact( isset( $_POST['mobile'] ) ? sanitize_text_field( wp_unslash( $_POST['mobile'] ) ) : '' );
	$code   = aven_to_latin_digits( isset( $_POST['code'] ) ? sanitize_text_field( wp_unslash( $_POST['code'] ) ) : '' );
	$key    = aven_otp_key( (string) $mobile );
	$data   = $mobile ? get_transient( $key ) : false;
	if ( ! $data ) {
		wp_send_json_error( array( 'message' => __( 'کد منقضی شده؛ دوباره درخواست دهید.', 'aven' ) ), 400 );
	}
	if ( ! hash_equals( $data['hash'], wp_hash( $code . '|' . $mobile ) ) ) {
		$data['tries']++;
		if ( $data['tries'] >= AVEN_OTP_TRIES ) {
			delete_transient( $key );
			wp_send_json_error( array( 'message' => __( 'کد چند بار اشتباه وارد شد؛ دوباره درخواست دهید.', 'aven' ) ), 400 );
		}
		set_transient( $key, $data, max( 1, AVEN_OTP_TTL - ( time() - $data['sent'] ) ) );
		wp_send_json_error( array( 'message' => __( 'کد درست نیست.', 'aven' ) ), 400 );
	}
	delete_transient( $key );

	$user_id = aven_user_by_mobile( $mobile );
	if ( ! $user_id ) {
		$user_id = wp_insert_user(
			array(
				'user_login' => $mobile,
				'user_pass'  => wp_generate_password( 24 ),
				'role'       => 'customer',
			)
		);
		if ( is_wp_error( $user_id ) ) {
			wp_send_json_error( array( 'message' => __( 'ساخت حساب ممکن نشد.', 'aven' ) ), 500 );
		}
		update_user_meta( $user_id, 'billing_phone', $mobile );
		do_action( 'woocommerce_created_customer', $user_id, array(), false );
	}
	update_user_meta( $user_id, 'aven_mobile', $mobile );

	$user = get_user_by( 'id', $user_id );
	wp_set_current_user( $user_id );
	wp_set_auth_cookie( $user_id, true, is_ssl() );
	do_action( 'wp_login', $user->user_login, $user ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals

	$redirect = isset( $_POST['redirect'] ) ? wp_validate_redirect( esc_url_raw( wp_unslash( $_POST['redirect'] ) ), '' ) : '';
	wp_send_json_success( array( 'redirect' => $redirect ? $redirect : wc_get_page_permalink( 'myaccount' ) ) );
}

function aven_user_by_mobile( $mobile ) {
	foreach ( array( 'aven_mobile', 'billing_phone' ) as $meta ) {
		$ids = get_users( array( 'meta_key' => $meta, 'meta_value' => $mobile, 'fields' => 'ID', 'number' => 1 ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
		if ( $ids ) {
			return (int) $ids[0];
		}
	}
	$u = get_user_by( 'login', $mobile );
	return $u ? $u->ID : 0;
}

/* ---------- فرم ---------- */

add_action( 'woocommerce_before_customer_login_form', 'aven_otp_form' );
function aven_otp_form() {
	if ( ! aven_otp_enabled() ) {
		return;
	}
	?>
	<div class="otp-box" id="aven-otp" data-redirect="<?php echo esc_url( wp_get_referer() ? wp_get_referer() : '' ); ?>">
		<h2><?php esc_html_e( 'ورود یا ثبت‌نام با موبایل', 'aven' ); ?></h2>
		<form class="otp-step" data-step="mobile" novalidate>
			<label class="f" for="aven-otp-mobile"><?php esc_html_e( 'شمارهٔ موبایل', 'aven' ); ?>
				<input class="field" id="aven-otp-mobile" name="mobile" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="09121234567" required>
			</label>
			<button class="btn" type="submit"><?php esc_html_e( 'دریافت کد', 'aven' ); ?></button>
		</form>
		<form class="otp-step" data-step="code" hidden novalidate>
			<label class="f" for="aven-otp-code"><?php esc_html_e( 'کد ۶ رقمی', 'aven' ); ?>
				<input class="field otp-code" id="aven-otp-code" name="code" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6" required>
			</label>
			<button class="btn" type="submit"><?php esc_html_e( 'ورود', 'aven' ); ?></button>
			<button class="link" type="button" data-otp-back><?php esc_html_e( 'تغییر شماره یا ارسال دوباره', 'aven' ); ?></button>
		</form>
		<p class="msg" aria-live="polite"></p>
	</div>
	<details class="pw-login"><summary><?php esc_html_e( 'ورود با ایمیل و رمز عبور', 'aven' ); ?></summary>
	<?php
}

add_action(
	'woocommerce_after_customer_login_form',
	function () {
		if ( aven_otp_enabled() ) {
			echo '</details>';
		}
	}
);

add_action(
	'wp_enqueue_scripts',
	function () {
		if ( aven_otp_enabled() && function_exists( 'is_account_page' ) && is_account_page() && ! is_user_logged_in() ) {
			wp_enqueue_script( 'aven-otp', AVEN_URI . '/assets/js/otp.js', array( 'aven-main' ), AVEN_VERSION, true );
		}
	},
	30
);
