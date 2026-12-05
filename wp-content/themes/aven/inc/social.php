<?php
/**
 * پیش‌نمایش لینک در تلگرام، واتس‌اپ، بله و اینستاگرام (Open Graph) و دکمهٔ شناور مشاوره.
 *
 * - Open Graph: عنوان، توضیح و عکس برای هر صفحه؛ برای محصول عکس محصول. اگر افزونهٔ سئو (Yoast یا Rank Math)
 *   نصب شود، این بخش خودش کنار می‌رود تا تکراری نشود.
 *   عکس پیش‌فرض: assets/img/og-default.png (۱۲۰۰×۶۳۰).
 * - اطلاعات ساخت‌یافتهٔ محصول برای گوگل (قیمت، موجودی) را خود ووکامرس تولید می‌کند.
 * - دکمهٔ مشاوره: «سفارشی‌سازی > Aven > تماس و پابرگ > لینک مشاوره» (واتس‌اپ، تلگرام یا بله). خالی = بدون دکمه.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

add_action( 'wp_head', 'aven_open_graph', 5 );
function aven_open_graph() {
	if ( defined( 'WPSEO_VERSION' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'AIOSEO_VERSION' ) ) {
		return;
	}
	$title = wp_get_document_title();
	$desc  = get_bloginfo( 'description' );
	$image = AVEN_URI . '/assets/img/og-default.png';
	$type  = 'website';
	$url   = home_url( add_query_arg( array() ) );

	if ( is_front_page() ) {
		$desc = aven_opt( 'hero_text' );
	} elseif ( function_exists( 'is_product' ) && is_product() ) {
		$product = wc_get_product( get_queried_object_id() );
		if ( $product ) {
			$type = 'product';
			$desc = wp_strip_all_tags( $product->get_short_description() ? $product->get_short_description() : $product->get_description() );
			$img  = wp_get_attachment_image_url( $product->get_image_id(), 'large' );
			$image = $img ? $img : $image;
			$url   = get_permalink( $product->get_id() );
		}
	} elseif ( function_exists( 'is_product_category' ) && is_product_category() ) {
		$term = get_queried_object();
		$desc = wp_strip_all_tags( term_description( $term ) );
		$tid  = (int) get_term_meta( $term->term_id, 'thumbnail_id', true );
		if ( $tid ) {
			$image = wp_get_attachment_image_url( $tid, 'large' );
		}
		$url = get_term_link( $term );
	} elseif ( is_singular() ) {
		$desc = wp_strip_all_tags( get_the_excerpt() );
		if ( has_post_thumbnail() ) {
			$image = get_the_post_thumbnail_url( null, 'large' );
		}
		$url = get_permalink();
	}
	$desc = wp_trim_words( $desc ? $desc : aven_opt( 'hero_tagline' ), 30, '…' );

	$tags = array(
		'og:site_name'   => 'Aven Collection',
		'og:locale'      => 'fa_IR',
		'og:type'        => $type,
		'og:title'       => $title,
		'og:description' => $desc,
		'og:url'         => is_string( $url ) ? $url : home_url( '/' ),
		'og:image'       => $image,
		'twitter:card'   => 'summary_large_image',
	);
	foreach ( $tags as $k => $v ) {
		$attr = 0 === strpos( $k, 'twitter:' ) ? 'name' : 'property';
		printf( '<meta %s="%s" content="%s">' . "\n", esc_attr( $attr ), esc_attr( $k ), esc_attr( $v ) );
	}
	if ( $desc && ! is_front_page() ) {
		printf( '<meta name="description" content="%s">' . "\n", esc_attr( $desc ) );
	}
}

/* ---------- دکمهٔ مشاوره ---------- */

add_action( 'wp_footer', 'aven_consult_button', 5 );
function aven_consult_button() {
	$url = aven_opt( 'consult_url' );
	if ( ! $url || ( function_exists( 'is_checkout' ) && is_checkout() ) ) {
		return;
	}
	printf(
		'<a class="consult" href="%s" target="_blank" rel="noopener" aria-label="%s"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg><span>%s</span></a>',
		esc_url( $url ),
		esc_attr__( 'مشاورهٔ سایز و استایل', 'aven' ),
		esc_html__( 'مشاوره', 'aven' )
	);
}
