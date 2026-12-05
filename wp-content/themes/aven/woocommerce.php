<?php
/**
 * قاب همهٔ صفحه‌های ووکامرس (فروشگاه، دسته، محصول). ووکامرس اگر این فایل باشد از آن استفاده می‌کند.
 * سبد خرید، تسویه‌حساب و حساب کاربری «برگه» هستند و از page.php استفاده می‌کنند.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
get_header();
?>
<div class="w band wc-main">
	<?php woocommerce_content(); ?>
</div>
<?php
get_footer();
