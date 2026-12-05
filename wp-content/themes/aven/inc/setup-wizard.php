<?php
/**
 * «تنظیمات اولیهٔ Aven» — پیشخوان > نمایش > تنظیمات اولیهٔ Aven
 *
 * با یک دکمه فروشگاه را مطابق docs/SETUP.md آماده می‌کند. هر مرحله تکرارپذیر است:
 * اجرای دوباره چیزی را که قبلاً ساخته شده تکراری نمی‌سازد و ویرایش‌های شما را بازنویسی نمی‌کند.
 *
 * مراحل: تنظیمات فروشگاه (تومان، ایران) · دسته‌ها و ویژگی‌های سایز و رنگ · حمل‌ونقل ·
 *        کدهای تخفیف · برگه‌ها و شورت‌کد کلاسیک سبد/تسویه‌حساب · فهرست‌ها · پاک‌سازی ابزارک‌های پیش‌فرض
 * جدا: ساخت و حذف «محصولات نمونه» برای دیدن ظاهر سایت پیش از عکاسی.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', 'aven_setup_menu' );
function aven_setup_menu() {
	add_theme_page( 'تنظیمات اولیهٔ Aven', 'تنظیمات اولیهٔ Aven', 'manage_options', 'aven-setup', 'aven_setup_page' );
}

/** فهرست مراحل: کلید => [عنوان، تابع اجرا، تابع وضعیت] */
function aven_setup_steps() {
	return array(
		'store'      => array( 'تنظیمات فروشگاه: تومان، بدون اعشار، فروش و ارسال فقط در ایران', 'aven_setup_store', 'aven_status_store' ),
		'taxonomies' => array( 'دسته‌های مجلسی/روزمره/اکسسوری، برچسب جدید، ویژگی‌های سایز و رنگ', 'aven_setup_taxonomies', 'aven_status_taxonomies' ),
		'shipping'   => array( 'حمل‌ونقل: پست پیشتاز، تیپاکس، پیک همان‌روز تهران، ارسال رایگان بالای آستانه', 'aven_setup_shipping', 'aven_status_shipping' ),
		'coupons'    => array( 'کدهای تخفیف AVEN10 (۱۰٪ تا سقف ۳ میلیون) و WELCOME (خرید اول)', 'aven_setup_coupons', 'aven_status_coupons' ),
		'pages'      => array( 'برگه‌ها (دربارهٔ ما، ارسال، بازگشت، حریم خصوصی، قوانین، تماس، راهنمای سایز) و سبد/تسویه‌حساب کلاسیک', 'aven_setup_pages', 'aven_status_pages' ),
		'menus'      => array( 'فهرست‌های سربرگ و پابرگ', 'aven_setup_menus', 'aven_status_menus' ),
		'widgets'    => array( 'حذف ابزارک‌های پیش‌فرض وردپرس از پابرگ (نماد اینماد حفظ می‌شود)', 'aven_setup_widgets', 'aven_status_widgets' ),
	);
}

add_action( 'admin_post_aven_setup', 'aven_setup_handle' );
function aven_setup_handle() {
	if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'aven_setup' ) ) {
		wp_die( 'دسترسی ندارید.' );
	}
	$do   = isset( $_POST['do'] ) ? sanitize_key( wp_unslash( $_POST['do'] ) ) : '';
	$msgs = array();
	if ( ! class_exists( 'WooCommerce' ) ) {
		$msgs[] = 'ابتدا افزونهٔ ووکامرس را نصب و فعال کنید.';
	} elseif ( 'all' === $do ) {
		foreach ( aven_setup_steps() as $step ) {
			$msgs[] = call_user_func( $step[1] );
		}
	} elseif ( isset( aven_setup_steps()[ $do ] ) ) {
		$msgs[] = call_user_func( aven_setup_steps()[ $do ][1] );
	} elseif ( 'samples' === $do ) {
		$msgs[] = aven_setup_samples();
	} elseif ( 'remove_samples' === $do ) {
		$msgs[] = aven_remove_samples();
	}
	set_transient( 'aven_setup_msgs', $msgs, 60 );
	wp_safe_redirect( admin_url( 'themes.php?page=aven-setup' ) );
	exit;
}

function aven_setup_button( $do, $label, $primary = false ) {
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="display:inline">';
	wp_nonce_field( 'aven_setup' );
	echo '<input type="hidden" name="action" value="aven_setup"><input type="hidden" name="do" value="' . esc_attr( $do ) . '">';
	submit_button( $label, $primary ? 'primary' : 'secondary', 'submit', false );
	echo '</form>';
}

function aven_setup_page() {
	$msgs = get_transient( 'aven_setup_msgs' );
	delete_transient( 'aven_setup_msgs' );
	$wc = class_exists( 'WooCommerce' );
	?>
	<div class="wrap">
		<h1>تنظیمات اولیهٔ Aven</h1>
		<p>هر مرحله را می‌توانید جدا یا همه را با هم اجرا کنید. اجرای دوباره بی‌خطر است. توضیح کامل: <code>docs/SETUP.md</code> در مخزن.</p>
		<?php foreach ( (array) $msgs as $m ) : ?>
			<div class="notice notice-success"><p><?php echo esc_html( $m ); ?></p></div>
		<?php endforeach; ?>

		<?php if ( ! $wc ) : ?>
			<div class="notice notice-error"><p>ووکامرس فعال نیست. ابتدا از «افزونه‌ها > افزودن» آن را نصب و فعال کنید.</p></div>
		<?php else : ?>
			<p><?php aven_setup_button( 'all', 'اجرای همهٔ مراحل', true ); ?></p>
			<table class="widefat striped" style="max-width:980px">
				<thead><tr><th>مرحله</th><th style="width:120px">وضعیت</th><th style="width:120px"></th></tr></thead>
				<tbody>
				<?php foreach ( aven_setup_steps() as $key => $step ) : ?>
					<?php $done = call_user_func( $step[2] ); ?>
					<tr>
						<td><?php echo esc_html( $step[0] ); ?></td>
						<td><?php echo $done ? '<span style="color:#2e7d32">✓ انجام شده</span>' : '<span style="color:#b26a00">انجام نشده</span>'; ?></td>
						<td><?php aven_setup_button( $key, 'اجرا' ); ?></td>
					</tr>
				<?php endforeach; ?>
				</tbody>
			</table>

			<h2 style="margin-top:32px">محصولات نمونه</h2>
			<p>۸ محصول نمونه با طرح Aven برای دیدن ظاهر سایت پیش از عکاسی. با برچسب «نمونه» ساخته می‌شوند و با یک کلیک پاک می‌شوند.</p>
			<p><?php aven_setup_button( 'samples', 'ساخت محصولات نمونه' ); ?> <?php aven_setup_button( 'remove_samples', 'حذف محصولات نمونه' ); ?></p>
		<?php endif; ?>

		<h2 style="margin-top:32px">کارهایی که باید خودتان انجام دهید</h2>
		<table class="widefat striped" style="max-width:980px"><tbody>
			<?php foreach ( aven_manual_checklist() as $item ) : ?>
				<tr><td style="width:32px"><?php echo $item[0] ? '✓' : '○'; ?></td><td><?php echo esc_html( $item[1] ); ?></td></tr>
			<?php endforeach; ?>
		</tbody></table>
	</div>
	<?php
}

function aven_manual_checklist() {
	include_once ABSPATH . 'wp-admin/includes/plugin.php';
	$gateways = class_exists( 'WooCommerce' ) ? array_filter( WC()->payment_gateways()->get_available_payment_gateways(), fn( $g ) => ! in_array( $g->id, array( 'bacs', 'cheque', 'cod' ), true ) ) : array();
	return array(
		array( is_plugin_active( 'persian-woocommerce/woocommerce-persian.php' ), 'نصب افزونهٔ «ووکامرس فارسی» (تاریخ شمسی، ارقام فارسی، استان‌ها)' ),
		array( 'fa_IR' === get_locale(), 'زبان سایت: فارسی (تنظیمات > عمومی > زبان سایت)' ),
		array( (bool) get_option( 'permalink_structure' ), 'پیوندهای یکتا: «نام نوشته» (تنظیمات > پیوندهای یکتا)' ),
		array( (bool) $gateways, 'نصب و فعال‌سازی افزونهٔ درگاه پرداخت (زرین‌پال/زیبال) پس از گرفتن اینماد' ),
		array( (bool) aven_opt( 'seller_id' ), 'مشخصات فروشنده برای فاکتور (نمایش > سفارشی‌سازی > Aven > فاکتور)' ),
		array( (bool) aven_opt( 'phone' ), 'تلفن و نشانی (نمایش > سفارشی‌سازی > Aven > تماس و پابرگ)' ),
		array( ! empty( get_option( 'aven_sms', array() )['enabled'] ), 'پنل پیامک و ورود با موبایل (تنظیمات > ورود با موبایل Aven)' ),
		array( is_active_sidebar( 'footer-trust' ), 'کد نماد اینماد در ابزارک «پابرگ: نمادهای اعتماد»' ),
		array( 'no' === get_option( 'woocommerce_coming_soon', 'no' ), 'هنگام راه‌اندازی: خاموش کردن حالت «به‌زودی» (ووکامرس > پیکربندی > نمایش سایت)' ),
	);
}

/* ---------- مراحل ---------- */

function aven_setup_store() {
	$opts = array(
		'woocommerce_currency'                   => 'IRT',
		'woocommerce_currency_pos'               => 'right_space',
		'woocommerce_price_num_decimals'         => 0,
		'woocommerce_price_thousand_sep'         => ',',
		'woocommerce_price_decimal_sep'          => '.',
		'woocommerce_default_country'            => 'IR:THR',
		'woocommerce_allowed_countries'          => 'specific',
		'woocommerce_specific_allowed_countries' => array( 'IR' ),
		'woocommerce_ship_to_countries'          => '',
		'woocommerce_enable_coupons'             => 'yes',
		'woocommerce_calc_taxes'                 => 'no',
		'woocommerce_enable_guest_checkout'      => 'yes',
		'woocommerce_enable_checkout_login_reminder' => 'yes',
		'woocommerce_enable_myaccount_registration'  => 'yes',
		'woocommerce_registration_generate_password' => 'yes',
		'woocommerce_manage_stock'               => 'yes',
		'woocommerce_notify_low_stock_amount'    => 2,
		'woocommerce_hide_out_of_stock_items'    => 'no',
		'woocommerce_checkout_phone_field'       => 'required',
		'woocommerce_checkout_company_field'     => 'hidden',
		'woocommerce_checkout_address_2_field'   => 'hidden',
	);
	foreach ( $opts as $k => $v ) {
		update_option( $k, $v );
	}
	return 'تنظیمات فروشگاه انجام شد (تومان، بدون اعشار، فقط ایران، کد تخفیف فعال، خرید مهمان).';
}
function aven_status_store() {
	return 'IRT' === get_option( 'woocommerce_currency' ) && 'right_space' === get_option( 'woocommerce_currency_pos' );
}

function aven_setup_taxonomies() {
	foreach ( array( 'party' => 'مجلسی', 'daily' => 'روزمره', 'acc' => 'اکسسوری' ) as $slug => $name ) {
		if ( ! term_exists( $slug, 'product_cat' ) ) {
			wp_insert_term( $name, 'product_cat', array( 'slug' => $slug ) );
		}
	}
	if ( ! term_exists( 'new', 'product_tag' ) ) {
		wp_insert_term( 'جدید', 'product_tag', array( 'slug' => 'new' ) );
	}
	$attrs = array(
		'size'  => array( 'سایز', array( 'xs' => 'XS', 's' => 'S', 'm' => 'M', 'l' => 'L', 'xl' => 'XL' ) ),
		'color' => array( 'رنگ', array( 'black' => array( 'مشکی', '#1A1A1A' ), 'ivory' => array( 'عاجی', '#F4EFE6' ), 'champagne' => array( 'شامپاینی', '#B9A77F' ), 'taupe' => array( 'تاپ', '#D9CFBD' ), 'camel' => array( 'شتری', '#B79B78' ) ) ),
	);
	foreach ( $attrs as $slug => list( $label, $terms ) ) {
		if ( ! wc_attribute_taxonomy_id_by_name( $slug ) ) {
			wc_create_attribute( array( 'name' => $label, 'slug' => $slug, 'order_by' => 'menu_order', 'has_archives' => false ) );
		}
		$tax = wc_attribute_taxonomy_name( $slug );
		if ( ! taxonomy_exists( $tax ) ) {
			register_taxonomy( $tax, array( 'product' ), array( 'hierarchical' => false ) );
		}
		$i = 0;
		foreach ( $terms as $tslug => $t ) {
			$name = is_array( $t ) ? $t[0] : $t;
			$term = term_exists( $tslug, $tax );
			if ( ! $term ) {
				$term = wp_insert_term( $name, $tax, array( 'slug' => $tslug ) );
				if ( ! is_wp_error( $term ) ) {
					update_term_meta( $term['term_id'], 'order', $i );
				}
			}
			if ( is_array( $t ) && ! is_wp_error( $term ) && ! get_term_meta( $term['term_id'], 'aven_color', true ) ) {
				update_term_meta( $term['term_id'], 'aven_color', $t[1] );
			}
			$i++;
		}
	}
	return 'دسته‌ها، برچسب «جدید» و ویژگی‌های سایز (XS تا XL) و رنگ (با کد رنگ) ساخته شد.';
}
function aven_status_taxonomies() {
	return term_exists( 'party', 'product_cat' ) && wc_attribute_taxonomy_id_by_name( 'size' ) && wc_attribute_taxonomy_id_by_name( 'color' );
}

const AVEN_ZONE_TEHRAN = 'تهران (Aven)';
const AVEN_ZONE_IRAN   = 'ایران (Aven)';

function aven_find_zone( $name ) {
	foreach ( WC_Shipping_Zones::get_zones() as $z ) {
		if ( $z['zone_name'] === $name ) {
			return new WC_Shipping_Zone( $z['id'] );
		}
	}
	return null;
}

function aven_setup_shipping() {
	if ( aven_find_zone( AVEN_ZONE_IRAN ) ) {
		return 'منطقه‌های حمل‌ونقل Aven از قبل وجود دارد؛ تغییری داده نشد (ووکامرس > پیکربندی > حمل‌ونقل).';
	}
	$free = (string) (int) aven_opt( 'free_shipping' );
	$defs = array(
		AVEN_ZONE_TEHRAN => array( array( 'state', 'IR:THR' ), array( array( 'flat_rate', 'پیک همان‌روز (تهران)', '450000' ), array( 'flat_rate', 'تیپاکس', '320000' ), array( 'flat_rate', 'پست پیشتاز', '180000' ), array( 'free_shipping', 'ارسال رایگان', $free ) ) ),
		AVEN_ZONE_IRAN   => array( array( 'country', 'IR' ), array( array( 'flat_rate', 'تیپاکس', '320000' ), array( 'flat_rate', 'پست پیشتاز', '180000' ), array( 'free_shipping', 'ارسال رایگان', $free ) ) ),
	);
	$order = 0;
	foreach ( $defs as $name => list( $loc, $methods ) ) {
		$zone = new WC_Shipping_Zone();
		$zone->set_zone_name( $name );
		$zone->set_zone_order( $order++ );
		$zone->add_location( $loc[1], $loc[0] );
		$zone->save();
		foreach ( $methods as list( $type, $title, $value ) ) {
			$instance = $zone->add_shipping_method( $type );
			$settings = 'free_shipping' === $type
				? array( 'title' => $title, 'requires' => 'min_amount', 'min_amount' => $value, 'ignore_discounts' => 'no' )
				: array( 'title' => $title, 'tax_status' => 'none', 'cost' => $value );
			update_option( 'woocommerce_' . $type . '_' . $instance . '_settings', $settings );
		}
	}
	WC_Cache_Helper::get_transient_version( 'shipping', true );
	return 'حمل‌ونقل ساخته شد: منطقهٔ تهران (پیک، تیپاکس، پست) و منطقهٔ ایران (تیپاکس، پست)، با ارسال رایگان بالای آستانه.';
}
function aven_status_shipping() {
	return (bool) aven_find_zone( AVEN_ZONE_IRAN );
}

function aven_setup_coupons() {
	$made = array();
	if ( ! wc_get_coupon_id_by_code( 'aven10' ) ) {
		$c = new WC_Coupon();
		$c->set_code( 'aven10' );
		$c->set_description( '۱۰٪ تا سقف ۳ میلیون تومان' );
		$c->set_discount_type( 'percent' );
		$c->set_amount( 10 );
		$c->update_meta_data( '_aven_max_discount', 3000000 );
		$c->save();
		$made[] = 'AVEN10';
	}
	if ( ! wc_get_coupon_id_by_code( 'welcome' ) ) {
		$c = new WC_Coupon();
		$c->set_code( 'welcome' );
		$c->set_description( '۱ میلیون تومان برای خرید اول بالای ۱۰ میلیون' );
		$c->set_discount_type( 'fixed_cart' );
		$c->set_amount( 1000000 );
		$c->set_minimum_amount( 10000000 );
		$c->set_usage_limit_per_user( 1 );
		$c->update_meta_data( '_aven_first_order', 'yes' );
		$c->save();
		$made[] = 'WELCOME';
	}
	return $made ? 'کدهای تخفیف ساخته شد: ' . implode( '، ', $made ) . '.' : 'کدهای تخفیف از قبل وجود داشت.';
}
function aven_status_coupons() {
	return wc_get_coupon_id_by_code( 'aven10' ) && wc_get_coupon_id_by_code( 'welcome' );
}

function aven_setup_pages() {
	$made = array();
	foreach ( aven_default_pages() as $slug => list( $title, $content, $status ) ) {
		$existing = get_page_by_path( $slug );
		if ( $existing ) {
			$id = $existing->ID;
		} else {
			$id     = wp_insert_post( array( 'post_type' => 'page', 'post_name' => $slug, 'post_title' => $title, 'post_content' => $content, 'post_status' => $status ) );
			$made[] = $title . ( 'draft' === $status ? ' (پیش‌نویس)' : '' );
		}
		if ( 'privacy' === $slug ) {
			update_option( 'wp_page_for_privacy_policy', $id );
		}
		if ( 'terms' === $slug ) {
			update_option( 'woocommerce_terms_page_id', $id );
		}
	}
	// سبد و تسویه‌حساب کلاسیک (سازگار با افزونه‌های درگاه ایرانی).
	foreach ( array( 'cart' => '[woocommerce_cart]', 'checkout' => '[woocommerce_checkout]' ) as $page => $shortcode ) {
		$pid = wc_get_page_id( $page );
		if ( $pid > 0 && false === strpos( get_post_field( 'post_content', $pid ), $shortcode ) ) {
			wp_update_post( array( 'ID' => $pid, 'post_content' => '<!-- wp:shortcode -->' . $shortcode . '<!-- /wp:shortcode -->' ) );
			$made[] = 'سبد/تسویه‌حساب کلاسیک: ' . get_the_title( $pid );
		}
	}
	return $made ? 'برگه‌ها: ' . implode( '، ', $made ) . '. برگه‌های حقوقی پیش‌نویس‌اند؛ پس از بررسی حقوقی منتشر کنید.' : 'برگه‌ها از قبل وجود داشت.';
}
function aven_status_pages() {
	$cart = wc_get_page_id( 'checkout' );
	return get_page_by_path( 'about' ) && $cart > 0 && false !== strpos( get_post_field( 'post_content', $cart ), '[woocommerce_checkout]' );
}

function aven_setup_menus() {
	$locations = get_theme_mod( 'nav_menu_locations', array() );
	$made      = array();
	$cats      = array();
	foreach ( aven_category_links() as $item ) {
		$cats[] = array( $item[0], $item[1] );
	}
	$help = array();
	foreach ( array( 'size-guide', 'shipping', 'returns', 'contact', 'about' ) as $slug ) {
		$p = get_page_by_path( $slug );
		if ( $p ) {
			$help[] = array( 'page', $p->ID );
		}
	}
	$help[] = array( __( 'پیگیری سفارش', 'aven' ), wc_get_account_endpoint_url( 'orders' ) );

	$menus = array(
		'primary'     => array( 'Aven — سربرگ', $cats ),
		'footer_shop' => array( 'Aven — پابرگ فروشگاه', $cats ),
		'footer_help' => array( 'Aven — پابرگ راهنما', $help ),
	);
	foreach ( $menus as $loc => list( $name, $items ) ) {
		if ( ! empty( $locations[ $loc ] ) && wp_get_nav_menu_object( $locations[ $loc ] ) ) {
			continue;
		}
		$menu_id = wp_get_nav_menu_object( $name ) ? wp_get_nav_menu_object( $name )->term_id : wp_create_nav_menu( $name );
		if ( is_wp_error( $menu_id ) ) {
			continue;
		}
		if ( ! wp_get_nav_menu_items( $menu_id ) ) {
			foreach ( $items as $it ) {
				$args = 'page' === $it[0]
					? array( 'menu-item-object' => 'page', 'menu-item-object-id' => $it[1], 'menu-item-type' => 'post_type', 'menu-item-status' => 'publish' )
					: array( 'menu-item-title' => $it[0], 'menu-item-url' => $it[1], 'menu-item-type' => 'custom', 'menu-item-status' => 'publish' );
				wp_update_nav_menu_item( $menu_id, 0, $args );
			}
		}
		$locations[ $loc ] = $menu_id;
		$made[]            = $name;
	}
	set_theme_mod( 'nav_menu_locations', $locations );
	return $made ? 'فهرست‌ها ساخته شد: ' . implode( '، ', $made ) . '.' : 'فهرست‌ها از قبل تنظیم شده بود.';
}
function aven_status_menus() {
	$l = get_theme_mod( 'nav_menu_locations', array() );
	return ! empty( $l['primary'] ) && ! empty( $l['footer_help'] );
}

/** ابزارک‌هایی که کد HTML دلخواه (مثل اینماد) نیستند از پابرگ برداشته می‌شوند. */
function aven_setup_widgets() {
	$sidebars = wp_get_sidebars_widgets();
	$keep     = array();
	$blocks   = get_option( 'widget_block', array() );
	foreach ( (array) ( $sidebars['footer-trust'] ?? array() ) as $w ) {
		if ( 0 === strpos( $w, 'custom_html-' ) ) {
			$keep[] = $w;
		} elseif ( preg_match( '/^block-(\d+)$/', $w, $m ) && false !== strpos( $blocks[ $m[1] ]['content'] ?? '', 'wp:html' ) ) {
			$keep[] = $w;
		}
	}
	$removed                  = count( (array) ( $sidebars['footer-trust'] ?? array() ) ) - count( $keep );
	$sidebars['footer-trust'] = $keep;
	wp_set_sidebars_widgets( $sidebars );
	return $removed ? $removed . ' ابزارک پیش‌فرض از پابرگ برداشته شد.' : 'ابزارک اضافه‌ای در پابرگ نبود.';
}
function aven_status_widgets() {
	$sidebars = wp_get_sidebars_widgets();
	foreach ( (array) ( $sidebars['footer-trust'] ?? array() ) as $w ) {
		if ( 0 !== strpos( $w, 'custom_html-' ) && 0 !== strpos( $w, 'block-' ) ) {
			return false;
		}
	}
	$blocks = get_option( 'widget_block', array() );
	foreach ( (array) ( $sidebars['footer-trust'] ?? array() ) as $w ) {
		if ( preg_match( '/^block-(\d+)$/', $w, $m ) && false === strpos( $blocks[ $m[1] ]['content'] ?? '', 'wp:html' ) ) {
			return false;
		}
	}
	return true;
}

/* ---------- محصولات نمونه ---------- */

function aven_sample_products() {
	return array(
		array( 'پیراهن ساتن «لونا»', 'party', 24800000, array( 'black', 'champagne' ), 'ساتن ابریشمی سنگین با برش اریب، یقهٔ قایقی و پشت باز.', '۷۰٪ ابریشم، ۳۰٪ ویسکوز. فقط خشک‌شویی.' ),
		array( 'کت بلند کرپ «آرا»', 'daily', 19600000, array( 'camel', 'black' ), 'کت بلند یقه‌انگلیسی با کمربند پارچه‌ای و جیب‌های پنهان.', 'کرپ پشمی ۶۰٪ پشم. خشک‌شویی.' ),
		array( 'شومیز ابریشم «نیلا»', 'daily', 8900000, array( 'ivory', 'taupe' ), 'شومیز ابریشم مالبری با پاپیون یقه و سرآستین دکمه‌صدفی.', '۱۰۰٪ ابریشم مالبری. شست‌وشوی دستی با آب سرد.' ),
		array( 'لباس شب «سورا»', 'party', 32500000, array( 'champagne' ), 'لباس بلند دکلته با دامن پلیسهٔ دست‌دوز و کرست داخلی.', 'شیفون ابریشم و آستر ساتن. فقط خشک‌شویی.' ),
		array( 'دامن پلیسه «ماه»', 'daily', 7400000, array( 'ivory', 'black' ), 'دامن میدی پلیسه با کمر کش‌دار پنهان.', 'کرپ ژورژت. اتوی ملایم از پشت.' ),
		array( 'کت تک «رها»', 'party', 17300000, array( 'ivory', 'black' ), 'کت تک‌دکمه با شانهٔ نرم و یقهٔ ساتن.', 'پشم سوپر ۱۰۰. خشک‌شویی.' ),
		array( 'کیف دستی چرم «اِیوِن»', 'acc', 12800000, array(), 'چرم گاوی دباغی گیاهی، قفل برنجی و بند زنجیری جداشدنی.', 'چرم طبیعی. دور از رطوبت نگه دارید.' ),
		array( 'شال ابریشم «ترمه»', 'acc', 3900000, array(), 'شال ابریشم ۹۰ در ۹۰ با لبهٔ دست‌دوز و نقش ستارهٔ Aven.', '۱۰۰٪ ابریشم توییل.' ),
	);
}

function aven_setup_samples() {
	if ( ! aven_status_taxonomies() ) {
		aven_setup_taxonomies();
	}
	if ( wc_get_products( array( 'meta_key' => '_aven_sample', 'limit' => 1, 'return' => 'ids', 'status' => 'any' ) ) ) {
		return 'محصولات نمونه از قبل وجود دارد.';
	}
	$size_ids = array_map( fn( $s ) => get_term_by( 'slug', $s, 'pa_size' )->term_id, array( 'xs', 's', 'm', 'l', 'xl' ) );
	foreach ( aven_sample_products() as $i => list( $name, $cat, $price, $colors, $short, $care ) ) {
		$term = get_term_by( 'slug', $cat, 'product_cat' );
		$p    = $colors ? new WC_Product_Variable() : new WC_Product_Simple();
		$p->set_name( $name );
		$p->set_status( 'publish' );
		$p->set_category_ids( $term ? array( $term->term_id ) : array() );
		$p->set_short_description( $short );
		$p->update_meta_data( '_aven_care', $care );
		$p->update_meta_data( '_aven_sample', 1 );
		$p->set_menu_order( $i );
		if ( ! $colors ) {
			$p->set_regular_price( $price );
			$p->set_manage_stock( true );
			$p->set_stock_quantity( 8 );
			$p->save();
			continue;
		}
		$attrs = array();
		foreach ( array( 'pa_size' => $size_ids, 'pa_color' => array_map( fn( $c ) => get_term_by( 'slug', $c, 'pa_color' )->term_id, $colors ) ) as $tax => $ids ) {
			$a = new WC_Product_Attribute();
			$a->set_id( wc_attribute_taxonomy_id_by_name( $tax ) );
			$a->set_name( $tax );
			$a->set_options( $ids );
			$a->set_visible( true );
			$a->set_variation( true );
			$attrs[] = $a;
		}
		$p->set_attributes( $attrs );
		$pid = $p->save();
		foreach ( array( 'xs', 's', 'm', 'l', 'xl' ) as $si => $sz ) {
			foreach ( $colors as $c ) {
				$v = new WC_Product_Variation();
				$v->set_parent_id( $pid );
				$v->set_attributes( array( 'pa_size' => $sz, 'pa_color' => $c ) );
				$v->set_regular_price( $price );
				$v->set_manage_stock( true );
				$v->set_stock_quantity( 'xs' === $sz ? 0 : ( 'm' === $sz ? 2 : 6 ) );
				$v->save();
			}
		}
		WC_Product_Variable::sync( $pid );
	}
	return '۸ محصول نمونه ساخته شد. برای حذف، دکمهٔ «حذف محصولات نمونه» را بزنید.';
}

function aven_remove_samples() {
	$ids = wc_get_products( array( 'meta_key' => '_aven_sample', 'limit' => -1, 'return' => 'ids', 'status' => 'any' ) );
	foreach ( $ids as $id ) {
		$p = wc_get_product( $id );
		if ( $p && $p->is_type( 'variable' ) ) {
			foreach ( $p->get_children() as $child ) {
				wp_delete_post( $child, true );
			}
		}
		wp_delete_post( $id, true );
	}
	return $ids ? count( $ids ) . ' محصول نمونه حذف شد.' : 'محصول نمونه‌ای نبود.';
}
