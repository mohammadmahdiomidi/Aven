<?php
/**
 * پیامک: تنظیمات، ارسال کد ورود و پیامک وضعیت سفارش.
 *
 * تنظیمات: پیشخوان > تنظیمات > پیامک و ورود Aven (گزینهٔ وردپرس «aven_sms»).
 * سرویس‌های آماده:
 *   - kavenegar  کاوه‌نگار، متد Verify Lookup:  https://kavenegar.com/rest.html#sms-Lookup
 *                الگوی کد ورود باید %token% داشته باشد.
 *                الگوی وضعیت سفارش: %token% = شمارهٔ سفارش، %token10% = وضعیت.
 *   - smsir      SMS.ir، متد Verify (ارسال با قالب):  https://app.sms.ir/developer/help/verify
 *                قالب کد ورود پارامتر CODE؛ قالب وضعیت سفارش پارامترهای ORDER و STATUS.
 *   - melipayamak ملی پیامک، ارسال خدماتی با الگو (SendByBaseNumber2):
 *                https://www.melipayamak.com/api/sendbybasenumber2/
 *                POST https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber
 *                (username، password یا کلید API، text = متغیرها به ترتیب با «;»، to، bodyId)
 *                الگوی کد ورود: {0} = کد. الگوی وضعیت سفارش: {0} = شمارهٔ سفارش، {1} = وضعیت.
 *                موفقیت: recId بیش از ۱۵ رقم. IP سرور باید در پنل ملی پیامک «IP مجاز» ثبت شود (خطای -109).
 *   - log        فقط برای توسعه: کد در debug.log نوشته می‌شود و فقط وقتی WP_DEBUG روشن است کار می‌کند.
 * سرویس دیگر: فیلتر aven_sms_send را پیاده کنید (خروجی true یا WP_Error).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

function aven_sms_settings() {
	return wp_parse_args(
		get_option( 'aven_sms', array() ),
		array(
			'enabled'        => 0,
			'driver'         => 'log',
			'username'       => '',
			'api_key'        => '',
			'otp_template'   => '',
			'order_template' => '',
			'restock_template' => '',
		)
	);
}

/**
 * ارسال پیامک با الگو.
 *
 * @param string $mobile   ۰۹xxxxxxxxx
 * @param string $template نام الگو (کاوه‌نگار) یا شناسهٔ قالب (SMS.ir)
 * @param array  $params   ['token' => .., 'token10' => ..] برای کاوه‌نگار؛ ['CODE' => ..] برای SMS.ir
 * @return true|WP_Error
 */
function aven_sms_send( $mobile, $template, $params ) {
	$s   = aven_sms_settings();
	$pre = apply_filters( 'aven_sms_send', null, $mobile, $template, $params, $s );
	if ( null !== $pre ) {
		return $pre;
	}
	switch ( $s['driver'] ) {
		case 'kavenegar':
			$query = array_merge( array( 'receptor' => $mobile, 'template' => $template ), $params );
			$res   = wp_remote_get( 'https://api.kavenegar.com/v1/' . rawurlencode( $s['api_key'] ) . '/verify/lookup.json?' . http_build_query( $query ), array( 'timeout' => 15 ) );
			if ( is_wp_error( $res ) ) {
				return $res;
			}
			$body = json_decode( wp_remote_retrieve_body( $res ), true );
			return 200 === (int) ( $body['return']['status'] ?? 0 ) ? true : new WP_Error( 'aven_sms', 'Kavenegar: ' . ( $body['return']['message'] ?? wp_remote_retrieve_response_code( $res ) ) );

		case 'smsir':
			$p = array();
			foreach ( $params as $name => $value ) {
				$p[] = array( 'name' => (string) $name, 'value' => (string) $value );
			}
			$res = wp_remote_post(
				'https://api.sms.ir/v1/send/verify',
				array(
					'timeout' => 15,
					'headers' => array( 'X-API-KEY' => $s['api_key'], 'Content-Type' => 'application/json', 'Accept' => 'application/json' ),
					'body'    => wp_json_encode( array( 'mobile' => $mobile, 'templateId' => (int) $template, 'parameters' => $p ) ),
				)
			);
			if ( is_wp_error( $res ) ) {
				return $res;
			}
			$body = json_decode( wp_remote_retrieve_body( $res ), true );
			return 1 === (int) ( $body['status'] ?? 0 ) ? true : new WP_Error( 'aven_sms', 'SMS.ir: ' . ( $body['message'] ?? wp_remote_retrieve_response_code( $res ) ) );

		case 'melipayamak':
			$res = wp_remote_post(
				'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber',
				array(
					'timeout' => 15,
					'body'    => array(
						'username' => $s['username'],
						'password' => $s['api_key'],
						'text'     => implode( ';', array_map( fn( $v ) => str_replace( ';', ',', (string) $v ), array_values( $params ) ) ),
						'to'       => $mobile,
						'bodyId'   => (int) $template,
					),
				)
			);
			if ( is_wp_error( $res ) ) {
				return $res;
			}
			return aven_melipayamak_result( wp_remote_retrieve_body( $res ) );

		case 'log':
		default:
			if ( ! defined( 'WP_DEBUG' ) || ! WP_DEBUG ) {
				return new WP_Error( 'aven_sms', 'حالت آزمایشی پیامک فقط با WP_DEBUG کار می‌کند. سرویس پیامک را تنظیم کنید.' );
			}
			error_log( 'Aven SMS to ' . $mobile . ' [' . $template . ']: ' . wp_json_encode( $params, JSON_UNESCAPED_UNICODE ) ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
			return true;
	}
}

/**
 * پاسخ ملی پیامک: یا JSON با فیلد Value (و RetStatus) یا خود عدد. recId بیش از ۱۵ رقم یعنی موفق.
 *
 * @return true|WP_Error
 */
function aven_melipayamak_result( $body ) {
	$json  = json_decode( $body, true );
	$value = is_array( $json ) ? (string) ( $json['Value'] ?? '' ) : trim( (string) $body, " \t\n\r\0\x0B\"" );
	if ( preg_match( '/^\d{16,}$/', $value ) ) {
		return true;
	}
	$errors = array(
		'-110' => 'به‌جای رمز، کلید API پنل را وارد کنید',
		'-109' => 'IP سرور را در پنل ملی پیامک به «IP مجاز» اضافه کنید',
		'-108' => 'IP به‌خاطر تلاش‌های ناموفق مسدود شده',
		'-10'  => 'متغیرها نباید لینک داشته باشند',
		'-5'   => 'متن با متغیرهای الگو نمی‌خواند',
		'-4'   => 'کد الگو (bodyId) نادرست یا تأییدنشده است',
		'-3'   => 'خط ارسال تعریف نشده',
		'-1'   => 'دسترسی وب‌سرویس غیرفعال است',
		'0'    => 'نام کاربری یا رمز/کلید API نادرست است',
		'2'    => 'اعتبار کافی نیست',
		'11'   => 'ارسال نشد',
		'18'   => 'شمارهٔ گیرنده نامعتبر است',
		'19'   => 'از محدودیت ساعتی گذشته‌اید',
		'35'   => 'شمارهٔ گیرنده در فهرست سیاه مخابرات است',
	);
	$label = $errors[ $value ] ?? ( is_array( $json ) && ! empty( $json['StrRetStatus'] ) ? $json['StrRetStatus'] : 'پاسخ نامشخص' );
	return new WP_Error( 'aven_sms', 'Melipayamak ' . $value . ': ' . $label );
}

/** پارامترهای کد ورود بر اساس سرویس. */
function aven_sms_send_otp( $mobile, $code ) {
	$s      = aven_sms_settings();
	$params = 'smsir' === $s['driver'] ? array( 'CODE' => $code ) : array( 'token' => $code );
	return aven_sms_send( $mobile, $s['otp_template'] ? $s['otp_template'] : 'aven-otp', $params );
}

/* ---------- پیامک وضعیت سفارش ---------- */

add_action( 'woocommerce_order_status_changed', 'aven_sms_order_status', 20, 3 );
function aven_sms_order_status( $order_id, $from, $to ) {
	$s = aven_sms_settings();
	if ( ! $s['enabled'] || ! $s['order_template'] || ! in_array( $to, apply_filters( 'aven_sms_order_statuses', array( 'processing', 'completed', 'cancelled', 'refunded' ) ), true ) ) {
		return;
	}
	$order  = wc_get_order( $order_id );
	$mobile = $order ? aven_normalize_contact( $order->get_billing_phone() ) : '';
	if ( ! $mobile || is_email( $mobile ) ) {
		return;
	}
	$status = wc_get_order_status_name( $to );
	$params = 'smsir' === $s['driver'] ? array( 'ORDER' => $order->get_order_number(), 'STATUS' => $status ) : array( 'token' => $order->get_order_number(), 'token10' => $status );
	$res    = aven_sms_send( $mobile, $s['order_template'], $params );
	/* translators: %s: پیام خطا */
	$order->add_order_note( is_wp_error( $res ) ? sprintf( __( 'پیامک وضعیت ارسال نشد: %s', 'aven' ), $res->get_error_message() ) : __( 'پیامک وضعیت سفارش برای مشتری ارسال شد.', 'aven' ) );
}

/* ---------- صفحهٔ تنظیمات ---------- */

add_action( 'admin_menu', fn() => add_options_page( 'پیامک و ورود Aven', 'پیامک و ورود Aven', 'manage_options', 'aven-sms', 'aven_sms_page' ) );

add_action(
	'admin_init',
	function () {
		register_setting(
			'aven_sms',
			'aven_sms',
			array(
				'type'              => 'array',
				'sanitize_callback' => function ( $v ) {
					return array(
						'enabled'        => empty( $v['enabled'] ) ? 0 : 1,
						'driver'         => in_array( $v['driver'] ?? '', array( 'log', 'kavenegar', 'smsir', 'melipayamak' ), true ) ? $v['driver'] : 'log',
						'username'       => sanitize_text_field( $v['username'] ?? '' ),
						'api_key'        => sanitize_text_field( $v['api_key'] ?? '' ),
						'otp_template'   => sanitize_text_field( $v['otp_template'] ?? '' ),
						'order_template' => sanitize_text_field( $v['order_template'] ?? '' ),
						'restock_template' => sanitize_text_field( $v['restock_template'] ?? '' ),
					);
				},
			)
		);
	}
);

function aven_sms_page() {
	$s = aven_sms_settings();
	?>
	<div class="wrap">
		<h1>پیامک و ورود Aven</h1>
		<p>ورود با موبایل: مشتری شماره را وارد می‌کند، کد ۶ رقمی پیامک می‌شود و با آن وارد می‌شود (اگر حساب نداشته باشد، ساخته می‌شود). ورود با ایمیل و رمز هم کنار آن می‌ماند.</p>
		<form method="post" action="options.php">
			<?php settings_fields( 'aven_sms' ); ?>
			<table class="form-table" role="presentation">
				<tr><th>فعال</th><td><label><input type="checkbox" name="aven_sms[enabled]" value="1" <?php checked( $s['enabled'] ); ?>> ورود با موبایل و پیامک وضعیت سفارش روشن باشد</label></td></tr>
				<tr><th><label for="aven-driver">سرویس پیامک</label></th><td>
					<select id="aven-driver" name="aven_sms[driver]">
						<option value="melipayamak" <?php selected( $s['driver'], 'melipayamak' ); ?>>ملی پیامک</option>
						<option value="kavenegar" <?php selected( $s['driver'], 'kavenegar' ); ?>>کاوه‌نگار</option>
						<option value="smsir" <?php selected( $s['driver'], 'smsir' ); ?>>SMS.ir</option>
						<option value="log" <?php selected( $s['driver'], 'log' ); ?>>آزمایشی (فقط با WP_DEBUG؛ کد در debug.log)</option>
					</select></td></tr>
				<tr><th><label for="aven-user">نام کاربری</label></th><td><input id="aven-user" class="regular-text" dir="ltr" autocomplete="off" name="aven_sms[username]" value="<?php echo esc_attr( $s['username'] ); ?>"><p class="description">فقط ملی پیامک: نام کاربری پنل (معمولاً شمارهٔ موبایل).</p></td></tr>
				<tr><th><label for="aven-key">کلید API</label></th><td><input id="aven-key" class="regular-text" dir="ltr" type="password" autocomplete="new-password" name="aven_sms[api_key]" value="<?php echo esc_attr( $s['api_key'] ); ?>"><p class="description">ملی پیامک: کلید API از «تنظیمات > توسعه‌دهندگان» پنل (به‌جای رمز ورود).</p></td></tr>
				<tr><th><label for="aven-otp">الگوی کد ورود</label></th><td><input id="aven-otp" class="regular-text" dir="ltr" name="aven_sms[otp_template]" value="<?php echo esc_attr( $s['otp_template'] ); ?>">
					<p class="description">ملی پیامک: کد عددی الگو (bodyId) با متغیر {0}. کاوه‌نگار: نام الگو با %token%. SMS.ir: شناسهٔ قالب با پارامتر CODE. نمونهٔ متن: «کد ورود شما به Aven: {0}»</p></td></tr>
				<tr><th><label for="aven-order">الگوی وضعیت سفارش</label></th><td><input id="aven-order" class="regular-text" dir="ltr" name="aven_sms[order_template]" value="<?php echo esc_attr( $s['order_template'] ); ?>">
					<p class="description">خالی = خاموش. ملی پیامک: {0} شمارهٔ سفارش و {1} وضعیت. کاوه‌نگار: %token% و %token10%. SMS.ir: ORDER و STATUS. نمونه: «سفارش {0} در Aven: {1}»</p></td></tr>
				<tr><th><label for="aven-restock">الگوی «موجود شد»</label></th><td><input id="aven-restock" class="regular-text" dir="ltr" name="aven_sms[restock_template]" value="<?php echo esc_attr( $s['restock_template'] ); ?>">
					<p class="description">خالی = فرم «خبرم کنید» نمایش داده نمی‌شود. ملی پیامک: {0} نام محصول و {1} سایز/رنگ. کاوه‌نگار: %token20% و %token10%. SMS.ir: PRODUCT و VARIANT. نمونه: «Aven Collection — محصول {0} در سایز {1} موجود شد.»</p></td></tr>
			</table>
			<?php submit_button(); ?>
		</form>
		<h2>ارسال آزمایشی</h2>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<?php wp_nonce_field( 'aven_sms_test' ); ?>
			<input type="hidden" name="action" value="aven_sms_test">
			<input class="regular-text" dir="ltr" name="mobile" placeholder="09121234567" required>
			<?php submit_button( 'ارسال کد آزمایشی', 'secondary', 'submit', false ); ?>
		</form>
		<?php
		$aven_test = get_transient( 'aven_sms_test_result' );
		if ( $aven_test ) {
			delete_transient( 'aven_sms_test_result' );
			echo '<p><strong>' . esc_html( $aven_test ) . '</strong></p>';
		}
		?>
	</div>
	<?php
}

add_action( 'admin_post_aven_sms_test', 'aven_sms_test' );
function aven_sms_test() {
	if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'aven_sms_test' ) ) {
		wp_die( 'دسترسی ندارید.' );
	}
	$mobile = aven_normalize_contact( isset( $_POST['mobile'] ) ? sanitize_text_field( wp_unslash( $_POST['mobile'] ) ) : '' );
	if ( ! $mobile || is_email( $mobile ) ) {
		$msg = 'شمارهٔ موبایل نادرست است.';
	} else {
		$res = aven_sms_send_otp( $mobile, '123456' );
		$msg = is_wp_error( $res ) ? 'ارسال نشد — ' . $res->get_error_message() : 'ارسال شد: کد آزمایشی ۱۲۳۴۵۶ به ' . $mobile . '.';
	}
	set_transient( 'aven_sms_test_result', $msg, 60 );
	wp_safe_redirect( admin_url( 'options-general.php?page=aven-sms' ) );
	exit;
}
