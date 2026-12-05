<?php
/**
 * برگه‌ها (دربارهٔ ما، قوانین، و برگه‌های ووکامرس: سبد خرید، تسویه‌حساب، حساب کاربری).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
get_header();
?>
<div class="w band page-wrap">
	<?php
	while ( have_posts() ) :
		the_post();
		?>
		<article <?php post_class( 'entry' ); ?>>
			<h1 class="page-title"><?php the_title(); ?></h1>
			<div class="entry-content"><?php the_content(); ?></div>
		</article>
	<?php endwhile; ?>
</div>
<?php
get_footer();
