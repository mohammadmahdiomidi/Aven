<?php
/**
 * «موجود شد، خبرم کن» با پیامک (ملی پیامک یا هر سرویسی که در inc/sms.php تنظیم شده).
 *
 * - در صفحهٔ محصول، اگر سایز/رنگی یا خود محصول ناموجود باشد، مشتری شماره‌اش را می‌گذارد.
 * - وقتی موجودی آن سایز (یا محصول) دوباره «موجود» شد، پیامک می‌رود و شماره از فهرست حذف می‌شود.
 * - فهرست در متای محصول اصلی «_aven_notify» است: [ ['v' => شناسهٔ‌تنوع یا ۰, 'm' => موبایل, 't' => زمان] ]
 * - تعداد منتظرها در صفحهٔ ویرایش محصول دیده می‌شود.
 * - فقط وقتی پیامک «فعال» باشد و «الگوی موجود شد» تنظیم شده باشد نمایش داده می‌شود.
 *
 * الگوی پیامک: {0} = نام محصول، {1} = سایز/رنگ (یا خالی).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_NOTIFY_META = '_aven_notify';
const AVEN_NOTIFY_MAX  = 500;

/** فهرست منتظرهای یک محصول (فقط ردیف‌های معتبر). */
function aven_notify_list( $product ) {
	$list = $product->get_meta( AVEN_NOTIFY_META );
	return is_array( $list ) ? array_values( array_filter( $list, fn( $r ) => is_array( $r ) && isset( $r['v'], $r['m'] ) ) ) : array();
}

function aven_notify_enabled() {
	$s = aven_sms_settings();
	return $s['enabled'] && ! empty( $s['restock_template'] );
}

/** تنوع‌های ناموجود محصول متغیر: [شناسه => برچسب] */
function aven_out_of_stock_variations( $product ) {
	$out = array();
	if ( ! $product->is_type( 'variable' ) ) {
		return $out;
	}
	foreach ( $product->get_children() as $vid ) {
		$v = wc_get_product( $vid );
		if ( $v && ! $v->is_in_stock() && $v->get_status() === 'publish' ) {
			$out[ $vid ] = wc_get_formatted_variation( $v, true, false, false );
		}
	}
	return $out;
}

add_action( 'woocommerce_single_product_summary', 'aven_notify_form', 42 );
function aven_notify_form() {
	global $product;
	if ( ! aven_notify_enabled() || ! $product ) {
		return;
	}
	$vars   = aven_out_of_stock_variations( $product );
	$simple = ! $product->is_type( 'variable' ) && ! $product->is_in_stock();
	if ( ! $vars && ! $simple ) {
		return;
	}
	?>
	<div class="notify" data-product="<?php echo (int) $product->get_id(); ?>">
		<button type="button" class="link" data-notify-toggle aria-expanded="<?php echo $simple ? 'true' : 'false'; ?>">
			<?php echo $simple ? esc_html__( 'این محصول ناموجود است؛ وقتی موجود شد خبرتان می‌کنیم', 'aven' ) : esc_html__( 'سایز یا رنگ موردنظرتان ناموجود است؟ خبرتان می‌کنیم', 'aven' ); ?>
		</button>
		<form class="notify-form" <?php echo $simple ? '' : 'hidden'; ?> novalidate>
			<?php if ( $vars ) : ?>
				<label class="f"><?php esc_html_e( 'سایز و رنگ', 'aven' ); ?>
					<select class="field" name="variation">
						<?php foreach ( $vars as $vid => $label ) : ?>
							<option value="<?php echo (int) $vid; ?>"><?php echo esc_html( $label ); ?></option>
						<?php endforeach; ?>
					</select>
				</label>
			<?php endif; ?>
			<label class="f"><?php esc_html_e( 'شمارهٔ موبایل', 'aven' ); ?>
				<input class="field" name="mobile" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="09121234567" required>
			</label>
			<button class="btn lt" type="submit"><?php esc_html_e( 'خبرم کنید', 'aven' ); ?></button>
			<p class="msg" aria-live="polite"></p>
		</form>
	</div>
	<?php
}

add_action( 'wp_ajax_aven_notify', 'aven_notify_ajax' );
add_action( 'wp_ajax_nopriv_aven_notify', 'aven_notify_ajax' );
function aven_notify_ajax() {
	check_ajax_referer( 'aven', 'nonce' );
	if ( ! aven_notify_enabled() ) {
		wp_send_json_error( array( 'message' => __( 'این امکان فعلاً فعال نیست.', 'aven' ) ), 403 );
	}
	$pid    = isset( $_POST['product'] ) ? absint( $_POST['product'] ) : 0;
	$vid    = isset( $_POST['variation'] ) ? absint( $_POST['variation'] ) : 0;
	$mobile = aven_normalize_contact( isset( $_POST['mobile'] ) ? sanitize_text_field( wp_unslash( $_POST['mobile'] ) ) : '' );
	$p      = wc_get_product( $pid );
	if ( ! $mobile || is_email( $mobile ) ) {
		wp_send_json_error( array( 'message' => __( 'شمارهٔ موبایل را درست وارد کنید.', 'aven' ) ), 400 );
	}
	if ( ! $p || ( $vid && ! in_array( $vid, $p->get_children(), true ) ) ) {
		wp_send_json_error( array( 'message' => __( 'محصول نامعتبر است.', 'aven' ) ), 400 );
	}
	if ( aven_rate_hit( 'aven_notify_ip_' . md5( aven_client_ip() ), 20 ) ) {
		wp_send_json_error( array( 'message' => __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', 'aven' ) ), 429 );
	}
	$list = aven_notify_list( $p );
	foreach ( $list as $row ) {
		if ( (int) $row['v'] === $vid && $row['m'] === $mobile ) {
			wp_send_json_success( array( 'message' => __( 'این شماره از قبل ثبت شده است؛ خبرتان می‌کنیم.', 'aven' ) ) );
		}
	}
	$list[] = array( 'v' => $vid, 'm' => $mobile, 't' => time() );
	$p->update_meta_data( AVEN_NOTIFY_META, array_slice( $list, -AVEN_NOTIFY_MAX ) );
	$p->save_meta_data();
	wp_send_json_success( array( 'message' => __( 'ثبت شد. به‌محض موجود شدن پیامک می‌گیرید.', 'aven' ) ) );
}

/* ---------- ارسال پیامک وقتی موجود شد ---------- */

add_action( 'woocommerce_variation_set_stock_status', 'aven_notify_restocked', 10, 3 );
add_action( 'woocommerce_product_set_stock_status', 'aven_notify_restocked', 10, 3 );
function aven_notify_restocked( $id, $status, $product = null ) {
	if ( 'instock' !== $status || ! aven_notify_enabled() ) {
		return;
	}
	$product = $product ? $product : wc_get_product( $id );
	if ( ! $product ) {
		return;
	}
	$is_var = $product->is_type( 'variation' );
	$parent = $is_var ? wc_get_product( $product->get_parent_id() ) : $product;
	if ( ! $parent ) {
		return;
	}
	$vid   = $is_var ? (int) $product->get_id() : 0;
	$list  = aven_notify_list( $parent );
	$keep  = array();
	$sent  = 0;
	$s     = aven_sms_settings();
	$label = $is_var ? wc_get_formatted_variation( $product, true, false, false ) : '';
	foreach ( $list as $row ) {
		if ( (int) $row['v'] !== $vid ) {
			$keep[] = $row;
			continue;
		}
		// ملی پیامک: به ترتیب {0} و {1}. کاوه‌نگار: %token20% و %token10% (فاصله مجاز). SMS.ir: PRODUCT و VARIANT.
		$params = 'smsir' === $s['driver'] ? array( 'PRODUCT' => $parent->get_name(), 'VARIANT' => $label ) : array( 'token20' => $parent->get_name(), 'token10' => $label ? $label : '-' );
		$res    = aven_sms_send( $row['m'], $s['restock_template'], $params );
		if ( is_wp_error( $res ) ) {
			$keep[] = $row; // اگر نرسید، دفعهٔ بعد دوباره تلاش می‌شود.
		} else {
			$sent++;
		}
	}
	if ( count( $keep ) !== count( $list ) ) {
		$parent->update_meta_data( AVEN_NOTIFY_META, $keep );
		$parent->save_meta_data();
	}
	if ( $sent ) {
		error_log( sprintf( 'Aven restock: %d SMS for product %d variation %d', $sent, $parent->get_id(), $vid ) ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
	}
}

/* ---------- نمایش در پیشخوان ---------- */

add_action(
	'add_meta_boxes_product',
	function ( $post ) {
		$product = wc_get_product( $post->ID );
		$list    = $product ? aven_notify_list( $product ) : array();
		if ( ! $list ) {
			return;
		}
		add_meta_box(
			'aven-notify',
			'منتظر موجود شدن',
			function () use ( $list ) {
				$by = array();
				foreach ( $list as $row ) {
					$key        = (int) $row['v'];
					$by[ $key ] = ( $by[ $key ] ?? 0 ) + 1;
				}
				echo '<ul style="margin:0">';
				foreach ( $by as $vid => $n ) {
					$name = $vid ? wc_get_formatted_variation( wc_get_product( $vid ), true, false, false ) : 'خود محصول';
					echo '<li>' . esc_html( $name ) . ': ' . esc_html( number_format_i18n( $n ) ) . ' نفر</li>';
				}
				echo '</ul><p class="description">با موجود کردن همان سایز، پیامک خودکار ارسال می‌شود.</p>';
			},
			'product',
			'side'
		);
	}
);
