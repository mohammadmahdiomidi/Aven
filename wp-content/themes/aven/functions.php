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
 *   inc/woocommerce.php    همهٔ اتصال‌ها به ووکامرس (فقط اگر ووکامرس فعال باشد)
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

define( 'AVEN_VERSION', '0.1.0' );
define( 'AVEN_DIR', get_template_directory() );
define( 'AVEN_URI', get_template_directory_uri() );

require AVEN_DIR . '/inc/setup.php';
require AVEN_DIR . '/inc/customizer.php';
require AVEN_DIR . '/inc/icons.php';
require AVEN_DIR . '/inc/template-tags.php';
require AVEN_DIR . '/inc/newsletter.php';

if ( class_exists( 'WooCommerce' ) ) {
	require AVEN_DIR . '/inc/woocommerce.php';
}
