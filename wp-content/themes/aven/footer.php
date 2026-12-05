<?php
/**
 * پابرگ: لوگو و شعار، منوهای پابرگ، تماس، نمادهای اعتماد، و سبد خرید کشویی.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
$aven_wc = class_exists( 'WooCommerce' );
?>
</main>

<footer class="site-footer band">
	<div class="w cols">
		<div>
			<?php aven_logo(); ?>
			<p class="en" dir="ltr"><?php echo esc_html( aven_opt( 'footer_tagline' ) ); ?></p>
		</div>
		<div>
			<h4><?php esc_html_e( 'فروشگاه', 'aven' ); ?></h4>
			<?php
			if ( has_nav_menu( 'footer_shop' ) ) {
				wp_nav_menu( array( 'theme_location' => 'footer_shop', 'container' => false, 'depth' => 1 ) );
			} else {
				aven_menu_fallback();
			}
			?>
		</div>
		<div>
			<h4><?php esc_html_e( 'راهنما', 'aven' ); ?></h4>
			<?php
			if ( has_nav_menu( 'footer_help' ) ) {
				wp_nav_menu( array( 'theme_location' => 'footer_help', 'container' => false, 'depth' => 1 ) );
			} elseif ( $aven_wc ) {
				printf( '<ul><li><a href="%s">%s</a></li></ul>', esc_url( wc_get_page_permalink( 'myaccount' ) ), esc_html__( 'پیگیری سفارش', 'aven' ) );
			}
			?>
		</div>
		<div>
			<h4><?php esc_html_e( 'ارتباط', 'aven' ); ?></h4>
			<ul>
				<?php if ( aven_opt( 'instagram' ) ) : ?>
					<li><a class="ltr" href="<?php echo esc_url( 'https://instagram.com/' . aven_opt( 'instagram' ) ); ?>">@<?php echo esc_html( aven_opt( 'instagram' ) ); ?></a></li>
				<?php endif; ?>
				<?php if ( aven_opt( 'phone' ) ) : ?>
					<li><a class="ltr" href="tel:<?php echo esc_attr( preg_replace( '/[^0-9+]/', '', aven_opt( 'phone' ) ) ); ?>"><?php echo esc_html( aven_opt( 'phone' ) ); ?></a></li>
				<?php endif; ?>
				<?php if ( aven_opt( 'hours' ) ) : ?>
					<li><?php echo esc_html( aven_opt( 'hours' ) ); ?></li>
				<?php endif; ?>
				<?php if ( aven_opt( 'address' ) ) : ?>
					<li><?php echo nl2br( esc_html( aven_opt( 'address' ) ) ); ?></li>
				<?php endif; ?>
			</ul>
		</div>
	</div>
	<div class="w fine">
		<span>© <?php echo esc_html( wp_date( 'Y' ) ); ?> Aven Collection</span>
		<?php if ( is_active_sidebar( 'footer-trust' ) ) : ?>
			<div class="trust"><?php dynamic_sidebar( 'footer-trust' ); ?></div>
		<?php endif; ?>
	</div>
</footer>

<?php if ( $aven_wc && ! is_cart() && ! is_checkout() ) : ?>
	<div class="veil" id="aven-veil" hidden></div>
	<aside class="drawer" id="aven-drawer" aria-label="<?php esc_attr_e( 'سبد خرید', 'aven' ); ?>" aria-hidden="true">
		<div class="dh">
			<h3><?php esc_html_e( 'سبد خرید', 'aven' ); ?></h3>
			<button class="ib" type="button" data-aven-close aria-label="<?php esc_attr_e( 'بستن', 'aven' ); ?>"><?php echo aven_icon( 'close' ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
		</div>
		<div class="db"><?php echo aven_mini_cart_html(); // phpcs:ignore WordPress.Security.EscapeOutput -- خروجی ووکامرس. ?></div>
	</aside>
<?php endif; ?>

<div class="toast" id="aven-toast" role="status" aria-live="polite"></div>
<?php wp_footer(); ?>
</body>
</html>
