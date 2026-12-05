<?php
/**
 * کارت محصول در فهرست‌ها (فروشگاه، دسته، جدیدترین‌های صفحهٔ اول، محصولات مرتبط).
 * از woocommerce/content-product.php فراخوانی می‌شود. مطابق کلاس .pc در design/index.html.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

global $product;
if ( ! $product || ! $product->is_visible() ) {
	return;
}
$aven_cat = aven_product_cat_name( $product );
?>
<li <?php wc_product_class( 'pc', $product ); ?>>
	<a class="ph" href="<?php the_permalink(); ?>" aria-label="<?php echo esc_attr( $product->get_name() ); ?>">
		<?php if ( $product->get_image_id() ) : ?>
			<?php echo $product->get_image( 'aven-card', array( 'loading' => 'lazy' ) ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
			<?php
			// عکس دوم گالری (مثلاً پشت لباس یا روی مدل) با رفتن موس روی کارت آرام ظاهر می‌شود.
			$aven_alt = $product->get_gallery_image_ids();
			if ( $aven_alt ) {
				echo wp_get_attachment_image( $aven_alt[0], 'aven-card', false, array( 'class' => 'alt', 'loading' => 'lazy', 'alt' => '', 'aria-hidden' => 'true' ) );
			}
			?>
		<?php else : ?>
			<span class="ph-empty"><?php echo aven_cat_icon( 'party' ); // phpcs:ignore ?></span>
		<?php endif; ?>
		<?php $aven_ml = function_exists( 'aven_card_media_label' ) ? aven_card_media_label( $product ) : ''; ?>
		<?php if ( $aven_ml ) : ?>
			<span class="media-label"><?php echo esc_html( $aven_ml ); ?></span>
		<?php endif; ?>
	</a>
	<?php if ( ! $product->is_in_stock() ) : ?>
		<span class="badge"><?php esc_html_e( 'ناموجود', 'aven' ); ?></span>
	<?php elseif ( $product->is_on_sale() ) : ?>
		<span class="badge"><?php esc_html_e( 'فروش ویژه', 'aven' ); ?></span>
	<?php elseif ( aven_is_new( $product ) ) : ?>
		<span class="badge"><?php esc_html_e( 'جدید', 'aven' ); ?></span>
	<?php endif; ?>
	<?php aven_wishlist_button( $product->get_id() ); ?>
	<div class="pi">
		<h3><a href="<?php the_permalink(); ?>"><?php echo esc_html( $product->get_name() ); ?></a></h3>
		<div class="m">
			<span><?php echo esc_html( $aven_cat ); ?></span>
			<span class="price"><?php echo $product->get_price_html(); // phpcs:ignore WordPress.Security.EscapeOutput ?></span>
		</div>
	</div>
</li>
