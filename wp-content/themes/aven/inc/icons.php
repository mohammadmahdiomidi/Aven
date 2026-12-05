<?php
/**
 * آیکون‌های خطی SVG به سبک کاورهای هایلایت برند (خط نازک، گوشه‌های گرد).
 *
 * aven_icon( 'bag' )        آیکون کوچک رابط کاربری (viewBox 24)
 * aven_cat_icon( 'party' )  آیکون دایره‌های دسته‌بندی صفحهٔ اول (viewBox 100)
 *
 * خروجی این توابع کد ثابت خود قالب است و امن است؛ ورودی کاربر داخلش نمی‌رود.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

function aven_icon( $name ) {
	$paths = array(
		'search'  => '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
		'user'    => '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.3-6.5 8-6.5s7 2 8 6.5"/>',
		'bag'     => '<path d="M5 8h14l-1.2 13H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
		'close'   => '<path d="M6 6l12 12M18 6 6 18"/>',
		'heart'   => '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
		'truck'   => '<path d="M2 7h13v9H2zM15 10h3l3 3v3h-6"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
		'return'  => '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
		'ruler'   => '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
		'card'    => '<rect x="2.5" y="5.5" width="19" height="13" rx="1.5"/><path d="M2.5 9.5h19M6 15h4"/>',
	);
	if ( ! isset( $paths[ $name ] ) ) {
		return '';
	}
	return '<svg class="icon icon-' . $name . '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' . $paths[ $name ] . '</svg>';
}

function aven_cat_icon( $name ) {
	$paths = array(
		'new'   => '<path d="M50 14l10 25 27 2-21 17 7 26-23-14-23 14 7-26-21-17 27-2z"/>',
		'party' => '<path d="M38 14h24l-8 26 22 50H24l22-50z"/>',
		'daily' => '<path d="M36 16l-24 18 10 20 12-6v44h32V48l12 6 10-20-24-18c0 8-6 14-14 14s-14-6-14-14z"/>',
		'acc'   => '<path d="M24 40h52l-4 50H28z"/><path d="M38 40V32a12 12 0 0 1 24 0v8"/>',
		'care'  => '<path d="M50 88S16 66 16 40a16 16 0 0 1 34-6 16 16 0 0 1 34 6c0 26-34 48-34 48z"/>',
	);
	return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' . ( $paths[ $name ] ?? $paths['new'] ) . '</svg>';
}
