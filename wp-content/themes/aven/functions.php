<?php
/**
 * نقطهٔ شروع قالب Aven.
 *
 * این فایل فقط فایل‌های inc/ را بارگذاری می‌کند. هر بخش در فایل خودش است:
 *   inc/setup.php          تنظیمات پایهٔ قالب، منوها، ناحیهٔ ابزارک، بارگذاری CSS/JS و فونت‌ها
 *   inc/customizer.php     متن‌های قابل ویرایش از «نمایش > سفارشی‌سازی» (هیرو، تماس، آستانهٔ ارسال رایگان)
 *   inc/icons.php          آیکون‌های خطی SVG به سبک برند
 *   inc/template-tags.php  لوگو، منوی پیش‌فرض، تصویرهای خطی هیرو و جعبهٔ هدیه
 *   inc/newsletter.php     فرم عضویت خبرنامه و فهرست مشترکان در پیشخوان (ابزارها > مشترکان Aven)
 *   inc/woocommerce.php    اتصال پایه به ووکامرس: گالری، سبد کشویی، برچسب جدید (فقط اگر ووکامرس فعال باشد)
 *   inc/catalog.php        جدول سایز، کد رنگ ویژگی‌ها، نوار فیلتر فروشگاه
 *   inc/wishlist.php       علاقه‌مندی‌ها (قلب)
 *   inc/product.php        صفحهٔ محصول: فیلدهای جنس/ویدیو، بخش‌های بازشونده، پیشنهاد سایز
 *   inc/account.php        حساب من: پیشخوان، علاقه‌مندی‌ها، اندازه‌های من، باشگاه مشتریان
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

define( 'AVEN_VERSION', '0.2.0' );
define( 'AVEN_DIR', get_template_directory() );
define( 'AVEN_URI', get_template_directory_uri() );

require AVEN_DIR . '/inc/setup.php';
require AVEN_DIR . '/inc/customizer.php';
require AVEN_DIR . '/inc/icons.php';
require AVEN_DIR . '/inc/template-tags.php';
require AVEN_DIR . '/inc/newsletter.php';

if ( class_exists( 'WooCommerce' ) ) {
	require AVEN_DIR . '/inc/woocommerce.php';
	require AVEN_DIR . '/inc/catalog.php';
	require AVEN_DIR . '/inc/wishlist.php';
	require AVEN_DIR . '/inc/product.php';
	require AVEN_DIR . '/inc/account.php';
}
