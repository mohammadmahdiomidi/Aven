<?php
/**
 * کاتالوگ: جدول سایز، رنگ ویژگی‌ها، و نوار فیلتر فروشگاه.
 *
 * ویژگی‌های محصول (محصولات > ویژگی‌ها) که قالب با آن‌ها کار می‌کند:
 *   - سایز با نامک `size`  (pa_size)  → دکمه‌های سایز، فیلتر سایز در فروشگاه، پیشنهاد سایز
 *   - رنگ با نامک `color`  (pa_color) → دایره‌های رنگی؛ کد رنگ هر گزینه در صفحهٔ ویرایش همان گزینه
 * «تنظیمات اولیهٔ Aven» (inc/setup-wizard.php) این ویژگی‌ها را خودکار می‌سازد.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/**
 * جدول سایز (سانتی‌متر). [سایز, سینه از, سینه تا, کمر از, کمر تا, باسن از, باسن تا]
 * برای تغییر، از فیلتر aven_size_table استفاده کنید یا همین آرایه را عوض کنید.
 */
function aven_size_table() {
	return apply_filters(
		'aven_size_table',
		array(
			array( 'XS', 80, 84, 62, 66, 86, 90 ),
			array( 'S', 84, 88, 66, 70, 90, 94 ),
			array( 'M', 88, 92, 70, 74, 94, 98 ),
			array( 'L', 92, 98, 74, 80, 98, 104 ),
			array( 'XL', 98, 104, 80, 86, 104, 110 ),
		)
	);
}

/**
 * سایز پیشنهادی از روی اندازه‌های بدن: کوچک‌ترین سایزی که سینه، کمر و باسن در آن جا شوند.
 *
 * @param array $m ['b' => سینه, 'w' => کمر, 'hp' => باسن] به سانتی‌متر.
 * @return string سایز یا رشتهٔ خالی.
 */
function aven_recommend_size( $m ) {
	$b  = (float) ( $m['b'] ?? 0 );
	$w  = (float) ( $m['w'] ?? 0 );
	$hp = (float) ( $m['hp'] ?? 0 );
	if ( ! $b && ! $w && ! $hp ) {
		return '';
	}
	$table = aven_size_table();
	foreach ( $table as $row ) {
		if ( $b <= $row[2] && $w <= $row[4] && $hp <= $row[6] ) {
			return $row[0];
		}
	}
	return end( $table )[0];
}

/** جدول راهنمای سایز به HTML. */
function aven_size_guide_html() {
	$fa = fn( $a, $b ) => esc_html( number_format_i18n( $a ) . '–' . number_format_i18n( $b ) );
	$h  = '<div class="scroll"><table class="size-table"><thead><tr><th>' . esc_html__( 'سایز', 'aven' ) . '</th><th class="num">' . esc_html__( 'دور سینه', 'aven' ) . '</th><th class="num">' . esc_html__( 'دور کمر', 'aven' ) . '</th><th class="num">' . esc_html__( 'دور باسن', 'aven' ) . '</th></tr></thead><tbody>';
	foreach ( aven_size_table() as $r ) {
		$h .= '<tr><td>' . esc_html( $r[0] ) . '</td><td class="num">' . $fa( $r[1], $r[2] ) . '</td><td class="num">' . $fa( $r[3], $r[4] ) . '</td><td class="num">' . $fa( $r[5], $r[6] ) . '</td></tr>';
	}
	return $h . '</tbody></table></div><p class="note">' . esc_html__( 'اندازه‌ها به سانتی‌متر است.', 'aven' ) . '</p>';
}

/* ---------- کد رنگ برای گزینه‌های ویژگی رنگ (pa_color) ---------- */

add_action( 'pa_color_add_form_fields', 'aven_color_field_add' );
add_action( 'pa_color_edit_form_fields', 'aven_color_field_edit' );
add_action( 'created_pa_color', 'aven_color_field_save' );
add_action( 'edited_pa_color', 'aven_color_field_save' );

function aven_color_field_add() {
	wp_nonce_field( 'aven_color', 'aven_color_nonce' );
	echo '<div class="form-field"><label for="aven_color">' . esc_html__( 'کد رنگ', 'aven' ) . '</label><input type="color" name="aven_color" id="aven_color" value="#1A1A1A"><p>' . esc_html__( 'رنگ دایرهٔ انتخاب رنگ در صفحهٔ محصول.', 'aven' ) . '</p></div>';
}

function aven_color_field_edit( $term ) {
	$v = get_term_meta( $term->term_id, 'aven_color', true ) ?: '#1A1A1A';
	echo '<tr class="form-field"><th><label for="aven_color">' . esc_html__( 'کد رنگ', 'aven' ) . '</label></th><td>';
	wp_nonce_field( 'aven_color', 'aven_color_nonce' );
	echo '<input type="color" name="aven_color" id="aven_color" value="' . esc_attr( $v ) . '"></td></tr>';
}

function aven_color_field_save( $term_id ) {
	if ( ! isset( $_POST['aven_color'], $_POST['aven_color_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['aven_color_nonce'] ) ), 'aven_color' ) ) {
		return;
	}
	$hex = sanitize_hex_color( wp_unslash( $_POST['aven_color'] ) );
	if ( $hex ) {
		update_term_meta( $term_id, 'aven_color', $hex );
	}
}

/** نقشهٔ نامک رنگ → کد رنگ، برای دایره‌های رنگ در صفحهٔ محصول. */
function aven_color_map() {
	$map = array();
	if ( ! taxonomy_exists( 'pa_color' ) ) {
		return $map;
	}
	foreach ( get_terms( array( 'taxonomy' => 'pa_color', 'hide_empty' => false ) ) as $t ) {
		$map[ $t->slug ] = get_term_meta( $t->term_id, 'aven_color', true ) ?: '#CCCCCC';
	}
	return $map;
}

/* ---------- نوار فیلتر فروشگاه ---------- */

// شمارش و مرتب‌سازی پیش‌فرض ووکامرس برداشته می‌شوند؛ مرتب‌سازی داخل نوار خودمان می‌آید.
remove_action( 'woocommerce_before_shop_loop', 'woocommerce_catalog_ordering', 30 );
add_action( 'woocommerce_before_shop_loop', 'aven_shop_filters', 15 );

/**
 * دکمه‌های دسته (همه، جدیدترین‌ها، مجلسی، روزمره، اکسسوری)، دکمه‌های سایز
 * (با پارامتر استاندارد ووکامرس filter_size) و مرتب‌سازی.
 */
function aven_shop_filters() {
	if ( ! wc_get_loop_prop( 'is_paginated' ) || ! woocommerce_products_will_display() ) {
		return;
	}
	$current_cat = is_product_category() ? get_queried_object()->slug : '';
	$is_new      = ! $current_cat && isset( $_GET['orderby'] ) && 'date' === $_GET['orderby']; // phpcs:ignore WordPress.Security.NonceVerification
	$keep        = array_filter( array( 'filter_size' => isset( $_GET['filter_size'] ) ? sanitize_text_field( wp_unslash( $_GET['filter_size'] ) ) : '' ) ); // phpcs:ignore WordPress.Security.NonceVerification

	echo '<div class="filters"><div class="chips">';
	printf( '<a class="chip" href="%s" aria-current="%s">%s</a>', esc_url( add_query_arg( $keep, aven_shop_url() ) ), ( ! $current_cat && ! $is_new && is_shop() ) ? 'true' : 'false', esc_html__( 'همه', 'aven' ) );
	foreach ( aven_category_links() as $slug => $item ) {
		$on = 'new' === $slug ? $is_new : $slug === $current_cat;
		printf( '<a class="chip" href="%s" aria-current="%s">%s</a>', esc_url( add_query_arg( $keep, $item[1] ) ), $on ? 'true' : 'false', esc_html( $item[0] ) );
	}
	echo '</div>';

	if ( taxonomy_exists( 'pa_size' ) && 'acc' !== $current_cat ) {
		$active = array_filter( explode( ',', $keep['filter_size'] ?? '' ) );
		$terms  = get_terms( array( 'taxonomy' => 'pa_size', 'hide_empty' => true, 'orderby' => 'menu_order' ) );
		if ( $terms && ! is_wp_error( $terms ) ) {
			echo '<div class="chips sizes-f" aria-label="' . esc_attr__( 'فیلتر سایز', 'aven' ) . '">';
			foreach ( $terms as $t ) {
				$on   = in_array( $t->slug, $active, true );
				$next = $on ? array_diff( $active, array( $t->slug ) ) : array_merge( $active, array( $t->slug ) );
				$url  = $next ? add_query_arg( 'filter_size', implode( ',', $next ) ) : remove_query_arg( 'filter_size' );
				printf( '<a class="chip sm" href="%s" aria-pressed="%s">%s</a>', esc_url( remove_query_arg( 'paged', $url ) ), $on ? 'true' : 'false', esc_html( $t->name ) );
			}
			echo '</div>';
		}
	}

	echo '<span class="sp"></span>';
	woocommerce_catalog_ordering();
	echo '</div>';
}

add_filter(
	'woocommerce_catalog_orderby',
	function ( $options ) {
		return array(
			'menu_order' => __( 'پیشنهاد ما', 'aven' ),
			'date'       => __( 'جدیدترین', 'aven' ),
			'price'      => __( 'ارزان‌ترین', 'aven' ),
			'price-desc' => __( 'گران‌ترین', 'aven' ),
		);
	}
);

// پیام «محصولی پیدا نشد» با ظاهر برند.
add_action(
	'woocommerce_no_products_found',
	function () {
		remove_action( 'woocommerce_no_products_found', 'wc_no_products_found' );
		echo '<p class="empty">' . esc_html__( 'محصولی با این مشخصات پیدا نشد.', 'aven' ) . ' <a href="' . esc_url( aven_shop_url() ) . '">' . esc_html__( 'همهٔ محصولات', 'aven' ) . '</a></p>';
	},
	5
);

/* ---------- بنر بالای صفحهٔ دسته ---------- */

/**
 * اگر برای دسته «تصویر بندانگشتی» گذاشته شده باشد (محصولات > دسته‌ها > ویرایش)، بالای صفحهٔ دسته
 * یک بنر عریض با نام و توضیح دسته نمایش داده می‌شود. تصویر افقی حدود ۲۴۰۰×۱۰۰۰ پیکسل.
 */
function aven_category_banner_image( $term = null ) {
	$term = $term ? $term : get_queried_object();
	return ( $term && isset( $term->term_id ) ) ? (int) get_term_meta( $term->term_id, 'thumbnail_id', true ) : 0;
}

add_filter(
	'woocommerce_show_page_title',
	function ( $show ) {
		return ( is_product_category() && aven_category_banner_image() ) ? false : $show;
	}
);

add_action(
	'woocommerce_archive_description',
	function () {
		if ( ! is_product_category() || ! aven_category_banner_image() ) {
			return;
		}
		remove_action( 'woocommerce_archive_description', 'woocommerce_taxonomy_archive_description', 10 );
		$term = get_queried_object();
		echo '<header class="cat-banner">';
		echo wp_get_attachment_image( aven_category_banner_image( $term ), 'full', false, array( 'class' => 'cb-img', 'fetchpriority' => 'high', 'alt' => '' ) );
		echo '<div class="cb-tx"><h1>' . esc_html( $term->name ) . '</h1>';
		if ( $term->description ) {
			echo '<p>' . esc_html( wp_strip_all_tags( $term->description ) ) . '</p>';
		}
		echo '</div></header>';
	},
	5
);
