<?php
/**
 * تکه‌های قالب که چند جا استفاده می‌شوند: لوگو، منوی پیش‌فرض، تصویرهای خطی.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/** لوگوی متنی Aven / COLLECTION با فونت‌های برند (Cormorant Garamond Italic + Italiana). */
function aven_logo( $tag = 'a' ) {
	$inner = '<span class="lg">Aven</span><span class="lc">COLLECTION</span>';
	if ( 'a' === $tag ) {
		printf( '<a class="logo" href="%s" rel="home" aria-label="%s">%s</a>', esc_url( home_url( '/' ) ), esc_attr__( 'Aven Collection، صفحهٔ اول', 'aven' ), $inner ); // phpcs:ignore WordPress.Security.EscapeOutput -- ثابت.
	} else {
		echo '<span class="logo">' . $inner . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput -- ثابت.
	}
}

/**
 * پیوندهای دسته‌ها. نامک (slug) دسته‌های ووکامرس باید این‌ها باشد: party, daily, acc
 * «جدیدترین‌ها» به فروشگاه با مرتب‌سازی تاریخ می‌رود.
 */
function aven_category_links() {
	$links = array(
		'new' => array( 'جدیدترین‌ها', aven_shop_url( array( 'orderby' => 'date' ) ) ),
	);
	foreach ( array( 'party' => 'مجلسی', 'daily' => 'روزمره', 'acc' => 'اکسسوری' ) as $slug => $label ) {
		$url = '';
		if ( taxonomy_exists( 'product_cat' ) ) {
			$term = get_term_by( 'slug', $slug, 'product_cat' );
			if ( $term ) {
				$url   = get_term_link( $term );
				$label = $term->name;
			}
		}
		$links[ $slug ] = array( $label, is_string( $url ) && $url ? $url : aven_shop_url() );
	}
	return $links;
}

function aven_shop_url( $args = array() ) {
	$base = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'shop' ) : home_url( '/' );
	return $args ? add_query_arg( $args, $base ) : $base;
}

/** وقتی برای «منوی اصلی» فهرستی ساخته نشده، دسته‌ها را نشان بده. */
function aven_menu_fallback() {
	echo '<ul class="menu-list">';
	foreach ( aven_category_links() as $item ) {
		printf( '<li><a href="%s">%s</a></li>', esc_url( $item[1] ), esc_html( $item[0] ) );
	}
	echo '</ul>';
}

/** تصویر خطی هیرو: پیراهن بلند روی مانکن خیاطی. وقتی فیلم کمپین آماده شد، جایگزین می‌شود. */
function aven_hero_figure() {
	?>
	<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMax meet" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<g stroke="#B9A77F" stroke-width="1.4"><path d="M200 470V505M150 512l50-10 50 10"/><circle cx="200" cy="42" r="7"/><path d="M200 49v14"/></g>
		<g stroke="#F4EFE6" stroke-width="1.4">
			<path d="M162 70Q200 60 238 70Q260 120 247 168Q240 196 250 214L150 214Q160 196 153 168Q140 120 162 70Z"/>
			<path d="M176 66Q200 96 224 66"/>
			<path d="M150 214Q126 320 92 468Q200 490 308 468Q274 320 250 214"/>
			<path d="M150 214Q200 226 250 214"/>
			<g stroke-opacity=".55"><path d="M176 222Q160 340 136 474"/><path d="M200 226Q198 350 200 482"/><path d="M224 222Q240 340 264 474"/><path d="M160 120Q200 132 240 120"/></g>
		</g>
		<g stroke="#B9A77F" stroke-width="1.2"><path d="M330 110l6 14 14 6-14 6-6 14-6-14-14-6 14-6z"/><path d="M70 300l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/></g>
	</svg>
	<?php
}

/** تصویر جعبهٔ هدیهٔ مشکی با روبان شامپاینی و کارت. */
function aven_gift_figure() {
	?>
	<svg viewBox="0 0 460 360" direction="ltr" style="direction:ltr" aria-hidden="true">
		<ellipse cx="230" cy="326" rx="190" ry="12" fill="#1A1A1A" opacity=".12"/>
		<rect x="70" y="150" width="320" height="172" fill="#111"/>
		<rect x="60" y="112" width="340" height="44" fill="#1d1d1d"/>
		<rect x="60" y="154" width="340" height="3" fill="#000" opacity=".4"/>
		<rect x="216" y="156" width="28" height="166" fill="#B9A77F"/>
		<text x="200" y="142" text-anchor="end" font-family="Cormorant Garamond" font-style="italic" font-size="26" fill="#F4EFE6">Aven</text>
		<text x="212" y="138" font-family="Italiana" font-size="9" letter-spacing="4" fill="#B9A77F">COLLECTION</text>
		<g transform="rotate(-8 340 90)"><rect x="276" y="40" width="128" height="88" fill="#FBF9F4"/><rect x="284" y="48" width="112" height="72" fill="none" stroke="#B9A77F"/><text x="340" y="90" text-anchor="middle" font-family="Cormorant Garamond" font-style="italic" font-size="22" fill="#1A1A1A">Aven</text></g>
	</svg>
	<?php
}

/**
 * پیوند منو به برگه‌ای که هنوز منتشر نشده (مثلاً برگه‌های حقوقی پیش‌نویس) به بازدیدکننده نشان داده نمی‌شود.
 * بعد از انتشار برگه، پیوندش خودکار در منو دیده می‌شود.
 */
add_filter(
	'wp_nav_menu_objects',
	function ( $items ) {
		return array_filter(
			$items,
			fn( $i ) => 'post_type' !== $i->type || 'publish' === get_post_status( $i->object_id ) || current_user_can( 'edit_post', $i->object_id )
		);
	}
);
