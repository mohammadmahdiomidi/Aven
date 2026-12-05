<?php
/**
 * صفحهٔ ۴۰۴.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
get_header();
?>
<div class="w band empty-page">
	<h1><?php esc_html_e( 'این صفحه پیدا نشد', 'aven' ); ?></h1>
	<p><?php esc_html_e( 'شاید جابه‌جا شده باشد. از کالکشن دیدن کنید.', 'aven' ); ?></p>
	<a class="btn" href="<?php echo esc_url( aven_shop_url() ); ?>"><?php esc_html_e( 'دیدن کالکشن', 'aven' ); ?></a>
</div>
<?php
get_footer();
