<?php
/**
 * سربرگ سایت: نوار اعلان، منو، لوگوی وسط، جست‌وجو، حساب کاربری، سبد خرید.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
$aven_wc = class_exists( 'WooCommerce' );
?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>document.documentElement.classList.add('js');</script>
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="skip" href="#main"><?php esc_html_e( 'رفتن به محتوا', 'aven' ); ?></a>

<?php if ( aven_opt( 'announcement' ) ) : ?>
	<div class="ann"><?php echo esc_html( aven_opt( 'announcement' ) ); ?></div>
<?php endif; ?>

<header class="hd">
	<div class="w">
		<nav class="menu" aria-label="<?php esc_attr_e( 'منوی اصلی', 'aven' ); ?>">
			<?php
			wp_nav_menu(
				array(
					'theme_location' => 'primary',
					'container'      => false,
					'menu_class'     => 'menu-list',
					'depth'          => 1,
					'fallback_cb'    => 'aven_menu_fallback',
				)
			);
			?>
		</nav>

		<?php aven_logo(); ?>

		<div class="tools">
			<button class="ib" type="button" id="aven-search-toggle" aria-expanded="false" aria-controls="aven-search" aria-label="<?php esc_attr_e( 'جست‌وجو', 'aven' ); ?>"><?php echo aven_icon( 'search' ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
			<?php if ( $aven_wc ) : ?>
				<a class="ib" href="<?php echo esc_url( wc_get_page_permalink( 'myaccount' ) ); ?>" aria-label="<?php esc_attr_e( 'حساب کاربری', 'aven' ); ?>"><?php echo aven_icon( 'user' ); // phpcs:ignore WordPress.Security.EscapeOutput ?></a>
				<button class="ib" type="button" id="aven-bag-open" aria-controls="aven-drawer" aria-label="<?php esc_attr_e( 'سبد خرید', 'aven' ); ?>"><?php echo aven_icon( 'bag' ) . aven_cart_count_html(); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
			<?php endif; ?>
		</div>
	</div>

	<nav class="mrow" aria-label="<?php esc_attr_e( 'دسته‌ها', 'aven' ); ?>">
		<?php foreach ( aven_category_links() as $aven_item ) : ?>
			<a href="<?php echo esc_url( $aven_item[1] ); ?>"><?php echo esc_html( $aven_item[0] ); ?></a>
		<?php endforeach; ?>
	</nav>

	<div class="search-bar" id="aven-search" hidden>
		<div class="w">
			<form role="search" method="get" action="<?php echo esc_url( home_url( '/' ) ); ?>">
				<label class="screen-reader-text" for="aven-s"><?php esc_html_e( 'جست‌وجو در محصولات', 'aven' ); ?></label>
				<input class="field" type="search" id="aven-s" name="s" placeholder="<?php esc_attr_e( 'جست‌وجو در محصولات', 'aven' ); ?>" value="<?php echo esc_attr( get_search_query() ); ?>">
				<?php if ( $aven_wc ) : ?><input type="hidden" name="post_type" value="product"><?php endif; ?>
				<button class="btn" type="submit"><?php esc_html_e( 'جست‌وجو', 'aven' ); ?></button>
			</form>
		</div>
	</div>
</header>

<main id="main">
