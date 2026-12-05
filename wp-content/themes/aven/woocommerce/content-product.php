<?php
/**
 * بازنویسی قالب ووکامرس: کارت محصول در حلقهٔ فهرست.
 *
 * نسخهٔ اصلی: woocommerce/templates/content-product.php (@version 9.4.0).
 * به‌جای هوک‌های پیش‌فرض (تصویر، عنوان، قیمت، دکمهٔ افزودن) کارت طراحی Aven را نشان می‌دهد.
 * اگر ووکامرس این قالب را به‌روز کرد و در «وضعیت سیستم» هشدار «قدیمی» دیدید، این فایل را بررسی کنید.
 *
 * @package Aven
 * @version 9.4.0
 */

defined( 'ABSPATH' ) || exit;

get_template_part( 'template-parts/product-card' );
