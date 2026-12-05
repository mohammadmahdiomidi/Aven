<?php
/**
 * پنل مشتری («حساب من») مطابق design/index.html (#account).
 *
 * بخش‌ها: پیشخوان (خوش‌آمد + کارت باشگاه)، سفارش‌ها، علاقه‌مندی‌ها، اندازه‌های من، باشگاه Aven،
 * آدرس‌ها، جزئیات حساب، خروج. بخش «دانلودها» حذف شده (فروشگاه فایل نمی‌فروشد).
 *
 * نشانی‌ها: /my-account/wishlist/  /my-account/sizes/  /my-account/club/
 * اگر این نشانی‌ها ۴۰۴ دادند: «تنظیمات > پیوندهای یکتا» را یک بار ذخیره کنید.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_ENDPOINTS = array( 'wishlist', 'sizes', 'club' );

add_action( 'init', 'aven_account_endpoints' );
function aven_account_endpoints() {
	foreach ( AVEN_ENDPOINTS as $ep ) {
		add_rewrite_endpoint( $ep, EP_ROOT | EP_PAGES );
	}
	// بعد از نصب یا به‌روزرسانی قالب، قواعد نشانی‌ها یک بار تازه می‌شوند.
	if ( get_option( 'aven_rewrite_version' ) !== AVEN_VERSION ) {
		flush_rewrite_rules( false );
		update_option( 'aven_rewrite_version', AVEN_VERSION );
	}
}

add_filter(
	'woocommerce_get_query_vars',
	function ( $vars ) {
		foreach ( AVEN_ENDPOINTS as $ep ) {
			$vars[ $ep ] = $ep;
		}
		return $vars;
	}
);

add_filter( 'woocommerce_account_menu_items', 'aven_account_menu' );
function aven_account_menu( $items ) {
	return array(
		'dashboard'       => __( 'پیشخوان', 'aven' ),
		'orders'          => __( 'سفارش‌ها', 'aven' ),
		'wishlist'        => __( 'علاقه‌مندی‌ها', 'aven' ),
		'sizes'           => __( 'اندازه‌های من', 'aven' ),
		'club'            => __( 'باشگاه Aven', 'aven' ),
		'edit-address'    => __( 'آدرس‌ها', 'aven' ),
		'edit-account'    => __( 'جزئیات حساب', 'aven' ),
		'customer-logout' => __( 'خروج', 'aven' ),
	);
}

add_filter(
	'woocommerce_endpoint_wishlist_title',
	fn() => __( 'علاقه‌مندی‌ها', 'aven' )
);
add_filter( 'woocommerce_endpoint_sizes_title', fn() => __( 'اندازه‌های من', 'aven' ) );
add_filter( 'woocommerce_endpoint_club_title', fn() => __( 'باشگاه Aven', 'aven' ) );

/* ---------- پیشخوان ---------- */

remove_action( 'woocommerce_account_dashboard', 'wc_account_dashboard' );
add_action( 'woocommerce_account_dashboard', 'aven_account_dashboard' );
function aven_account_dashboard() {
	$user = wp_get_current_user();
	$name = $user->first_name ? $user->first_name : $user->display_name;
	/* translators: %s: نام */
	echo '<h2 class="acc-hello">' . esc_html( sprintf( __( 'سلام %s', 'aven' ), $name ) ) . '</h2>';
	aven_tier_card( $user->ID );
	$last = wc_get_orders( array( 'customer_id' => $user->ID, 'limit' => 1 ) );
	echo '<div class="acc-links">';
	if ( $last ) {
		printf( '<a class="step" href="%s"><b>%s</b><span>%s · %s</span></a>', esc_url( $last[0]->get_view_order_url() ), esc_html__( 'آخرین سفارش', 'aven' ), esc_html( '#' . $last[0]->get_order_number() ), esc_html( wc_get_order_status_name( $last[0]->get_status() ) ) );
	}
	printf( '<a class="step" href="%s"><b>%s</b><span>%s</span></a>', esc_url( wc_get_account_endpoint_url( 'sizes' ) ), esc_html__( 'اندازه‌های من', 'aven' ), esc_html__( 'برای پیشنهاد سایز در هر محصول', 'aven' ) );
	printf( '<a class="step" href="%s"><b>%s</b><span>%s</span></a>', esc_url( wc_get_account_endpoint_url( 'wishlist' ) ), esc_html__( 'علاقه‌مندی‌ها', 'aven' ), esc_html( number_format_i18n( count( aven_wishlist_get() ) ) . ' ' . __( 'محصول', 'aven' ) ) );
	echo '</div>';
}

/* ---------- علاقه‌مندی‌ها ---------- */

add_action( 'woocommerce_account_wishlist_endpoint', 'aven_account_wishlist' );
function aven_account_wishlist() {
	$ids = aven_wishlist_get();
	if ( ! $ids ) {
		echo '<p class="empty">' . esc_html__( 'هنوز چیزی را نپسندیده‌اید. روی قلب هر محصول بزنید.', 'aven' ) . '</p>';
		return;
	}
	$products = wc_get_products( array( 'include' => $ids, 'limit' => count( $ids ), 'status' => 'publish' ) );
	echo '<ul class="products wishlist-grid">';
	foreach ( $products as $p ) {
		$GLOBALS['product'] = $p; // phpcs:ignore WordPress.WP.GlobalVariablesOverride -- الگوی استاندارد حلقهٔ ووکامرس.
		$GLOBALS['post']    = get_post( $p->get_id() ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride
		setup_postdata( $GLOBALS['post'] );
		get_template_part( 'template-parts/product-card' );
	}
	wp_reset_postdata();
	echo '</ul>';
}

/* ---------- اندازه‌های من ---------- */

const AVEN_SIZE_FIELDS = array(
	'h'  => 'قد',
	'b'  => 'دور سینه',
	'w'  => 'دور کمر',
	'hp' => 'دور باسن',
);

add_action( 'template_redirect', 'aven_save_sizes' );
function aven_save_sizes() {
	if ( ! is_user_logged_in() || ! isset( $_POST['aven_sizes_nonce'] ) ) {
		return;
	}
	if ( ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['aven_sizes_nonce'] ) ), 'aven_sizes' ) ) {
		return;
	}
	$m = array();
	foreach ( array_keys( AVEN_SIZE_FIELDS ) as $k ) {
		$v     = isset( $_POST[ 'aven_' . $k ] ) ? aven_to_latin_digits( sanitize_text_field( wp_unslash( $_POST[ 'aven_' . $k ] ) ) ) : '';
		$m[ $k ] = ( is_numeric( $v ) && $v > 0 && $v < 300 ) ? (float) $v : '';
	}
	update_user_meta( get_current_user_id(), 'aven_sizes', $m );
	wc_add_notice( __( 'اندازه‌ها ذخیره شد.', 'aven' ) );
	wp_safe_redirect( wc_get_account_endpoint_url( 'sizes' ) );
	exit;
}

add_action( 'woocommerce_account_sizes_endpoint', 'aven_account_sizes' );
function aven_account_sizes() {
	$m   = (array) get_user_meta( get_current_user_id(), 'aven_sizes', true );
	$rec = aven_recommend_size( $m );
	echo '<p class="note">' . esc_html__( 'اندازه‌ها را یک بار وارد کنید تا در صفحهٔ هر لباس سایز مناسب را پیشنهاد کنیم. اندازه‌ها به سانتی‌متر است.', 'aven' ) . '</p>';
	echo '<form method="post" class="sizes-form"><div class="fgrid">';
	foreach ( AVEN_SIZE_FIELDS as $k => $label ) {
		printf(
			'<label class="f">%1$s<input class="field" name="aven_%2$s" inputmode="decimal" value="%3$s"></label>',
			esc_html( $label ),
			esc_attr( $k ),
			esc_attr( isset( $m[ $k ] ) && '' !== $m[ $k ] ? $m[ $k ] : '' )
		);
	}
	echo '</div>';
	wp_nonce_field( 'aven_sizes', 'aven_sizes_nonce' );
	echo '<div class="reco">' . esc_html__( 'سایز پیشنهادی شما:', 'aven' ) . ' <b>' . esc_html( $rec ? $rec : '—' ) . '</b></div>';
	echo '<button class="btn" type="submit">' . esc_html__( 'ذخیره', 'aven' ) . '</button></form>';
	echo '<details class="acc-guide"><summary>' . esc_html__( 'جدول سایز', 'aven' ) . '</summary><div>' . aven_size_guide_html() . '</div></details>'; // phpcs:ignore WordPress.Security.EscapeOutput -- در تابع escape شده.
}

function aven_to_latin_digits( $s ) {
	return strtr( $s, array( '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٫' => '.' ) );
}

/* ---------- باشگاه مشتریان ---------- */

/** مجموع خرید پرداخت‌شدهٔ ۱۲ ماه اخیر مشتری (با کش یک‌روزه که با تغییر سفارش پاک می‌شود). */
function aven_customer_spent( $user_id ) {
	$key   = 'aven_spent_' . $user_id;
	$spent = get_transient( $key );
	if ( false === $spent ) {
		$spent  = 0;
		$orders = wc_get_orders(
			array(
				'customer_id'  => $user_id,
				'status'       => array( 'wc-completed', 'wc-processing' ),
				'date_created' => '>' . ( time() - YEAR_IN_SECONDS ),
				'limit'        => -1,
			)
		);
		foreach ( $orders as $o ) {
			$spent += (float) $o->get_total() - (float) $o->get_total_refunded();
		}
		set_transient( $key, $spent, DAY_IN_SECONDS );
	}
	return (float) $spent;
}

add_action(
	'woocommerce_order_status_changed',
	function ( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( $order && $order->get_customer_id() ) {
			delete_transient( 'aven_spent_' . $order->get_customer_id() );
		}
	}
);

/** سطح‌ها: [کلید, نام فارسی, نام انگلیسی, حداقل خرید, مزایا]. آستانه‌ها از سفارشی‌سازی > Aven > باشگاه. */
function aven_tiers() {
	return apply_filters(
		'aven_tiers',
		array(
			array( 'silver', __( 'نقره‌ای', 'aven' ), 'Silver member', 0, array( __( 'خبر رونمایی کالکشن‌ها', 'aven' ), __( 'بسته‌بندی هدیه برای همهٔ سفارش‌ها', 'aven' ) ) ),
			array( 'gold', __( 'طلایی', 'aven' ), 'Gold member', (float) aven_opt( 'tier_gold' ), array( __( 'دسترسی ۴۸ ساعت زودتر به کالکشن‌های جدید', 'aven' ), __( 'اصلاح رایگان نامحدود در آتلیه', 'aven' ), __( 'هدیهٔ تولد', 'aven' ) ) ),
			array( 'diamond', __( 'الماس', 'aven' ), 'Diamond member', (float) aven_opt( 'tier_diamond' ), array( __( 'دعوت به فروش خصوصی', 'aven' ), __( 'استایلیست اختصاصی', 'aven' ), __( 'ارسال رایگان همهٔ سفارش‌ها', 'aven' ) ) ),
		)
	);
}

/** سطح فعلی و سطح بعدی مشتری. */
function aven_customer_tier( $user_id ) {
	$spent = aven_customer_spent( $user_id );
	$tiers = aven_tiers();
	$cur   = $tiers[0];
	$next  = null;
	foreach ( $tiers as $i => $t ) {
		if ( $spent >= $t[3] ) {
			$cur  = $t;
			$next = $tiers[ $i + 1 ] ?? null;
		}
	}
	return array( $cur, $next, $spent );
}

function aven_tier_card( $user_id ) {
	list( $cur, $next, $spent ) = aven_customer_tier( $user_id );
	$pct = $next ? min( 100, round( ( $spent - $cur[3] ) / max( 1, $next[3] - $cur[3] ) * 100 ) ) : 100;
	echo '<div class="tier tier-' . esc_attr( $cur[0] ) . '">';
	echo '<span class="en">' . esc_html( $cur[2] ) . '</span>';
	/* translators: %s: نام سطح */
	echo '<h3>' . esc_html( sprintf( __( 'عضو %s', 'aven' ), $cur[1] ) ) . '</h3>';
	echo '<div class="bar"><i style="width:' . (int) $pct . '%"></i></div>';
	if ( $next ) {
		/* translators: 1: مبلغ خرید، 2: مبلغ باقی‌مانده، 3: نام سطح بعد */
		printf( '<span class="small">%s</span>', esc_html( sprintf( __( 'خرید ۱۲ ماه اخیر: %1$s؛ %2$s تا سطح %3$s', 'aven' ), wp_strip_all_tags( wc_price( $spent ) ), wp_strip_all_tags( wc_price( $next[3] - $spent ) ), $next[1] ) ) );
	} else {
		echo '<span class="small">' . esc_html__( 'بالاترین سطح باشگاه Aven', 'aven' ) . '</span>';
	}
	echo '</div>';
}

add_action( 'woocommerce_account_club_endpoint', 'aven_account_club' );
function aven_account_club() {
	aven_tier_card( get_current_user_id() );
	list( $cur ) = aven_customer_tier( get_current_user_id() );
	echo '<div class="tiers">';
	foreach ( aven_tiers() as $t ) {
		$on = $t[0] === $cur[0];
		echo '<div class="step' . ( $on ? ' on' : '' ) . '"><b>' . esc_html( $t[1] ) . '</b>';
		echo '<span class="small">' . ( $t[3] ? esc_html( sprintf( /* translators: %s: مبلغ */ __( 'از %s خرید در سال', 'aven' ), wp_strip_all_tags( wc_price( $t[3] ) ) ) ) : esc_html__( 'با اولین خرید', 'aven' ) ) . '</span><ul>';
		foreach ( $t[4] as $benefit ) {
			echo '<li>' . esc_html( $benefit ) . '</li>';
		}
		echo '</ul></div>';
	}
	echo '</div><p class="note">' . esc_html__( 'سطح بر اساس مجموع خرید پرداخت‌شدهٔ ۱۲ ماه اخیر محاسبه می‌شود.', 'aven' ) . '</p>';
}
