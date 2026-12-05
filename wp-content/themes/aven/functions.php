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
 *   inc/checkout.php       فیلدهای ایرانی تسویه‌حساب، بررسی موبایل و کد پستی، ردیف مالیات
 *   inc/coupons.php        سقف تخفیف درصدی و کد «فقط خرید اول»
 *   inc/invoice.php        فاکتور Aven (template-parts/invoice.php)
 *   inc/sms.php            پیامک (کاوه‌نگار، SMS.ir): تنظیمات، پیامک وضعیت سفارش
 *   inc/otp.php            ورود و ثبت‌نام با موبایل و کد یکبارمصرف
 *   inc/restock.php        «موجود شد، خبرم کن» با پیامک
 *   inc/media.php          صفحهٔ محصول: چرخش ۳۶۰، مدل سه‌بعدی (model-viewer)، فیلم
 *   inc/gift.php           ارسال به‌عنوان هدیه، متن کارت، برگهٔ بسته‌بندی بدون قیمت
 *   inc/cache.php          پاک شدن خودکار کش Nginx با هر تغییر (docs/server/nginx-cache.md)
 *   inc/social.php         پیش‌نمایش لینک (Open Graph) و دکمهٔ شناور مشاوره
 *   inc/pages-content.php  متن پیش‌فرض برگه‌ها و شورت‌کدهای [aven_size_guide] و [aven_contact]
 *   inc/setup-wizard.php   «نمایش > تنظیمات اولیهٔ Aven»: پیکربندی یک‌کلیکی فروشگاه و محصولات نمونه
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

define( 'AVEN_VERSION', '0.6.0' );
define( 'AVEN_DIR', get_template_directory() );
define( 'AVEN_URI', get_template_directory_uri() );

require AVEN_DIR . '/inc/setup.php';
require AVEN_DIR . '/inc/customizer.php';
require AVEN_DIR . '/inc/icons.php';
require AVEN_DIR . '/inc/template-tags.php';
require AVEN_DIR . '/inc/newsletter.php';
require AVEN_DIR . '/inc/pages-content.php';

if ( class_exists( 'WooCommerce' ) ) {
	require AVEN_DIR . '/inc/woocommerce.php';
	require AVEN_DIR . '/inc/catalog.php';
	require AVEN_DIR . '/inc/wishlist.php';
	require AVEN_DIR . '/inc/product.php';
	require AVEN_DIR . '/inc/account.php';
	require AVEN_DIR . '/inc/checkout.php';
	require AVEN_DIR . '/inc/coupons.php';
	require AVEN_DIR . '/inc/invoice.php';
	require AVEN_DIR . '/inc/sms.php';
	require AVEN_DIR . '/inc/otp.php';
	require AVEN_DIR . '/inc/restock.php';
	require AVEN_DIR . '/inc/gift.php';
	require AVEN_DIR . '/inc/media.php';
}
require AVEN_DIR . '/inc/cache.php';
require AVEN_DIR . '/inc/social.php';

if ( is_admin() ) {
	require AVEN_DIR . '/inc/setup-wizard.php';
}
