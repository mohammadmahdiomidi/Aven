<?php
/**
 * قالب پشتیبان برای هر صفحه‌ای که قالب اختصاصی ندارد (بلاگ، جست‌وجوی غیرمحصول، بایگانی).
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
get_header();
?>
<div class="w band page-wrap">
	<?php if ( is_search() ) : ?>
		<h1 class="page-title"><?php printf( esc_html__( 'نتیجهٔ جست‌وجو برای «%s»', 'aven' ), esc_html( get_search_query() ) ); ?></h1>
	<?php elseif ( is_archive() ) : ?>
		<h1 class="page-title"><?php the_archive_title(); ?></h1>
	<?php endif; ?>

	<?php if ( have_posts() ) : ?>
		<?php
		while ( have_posts() ) :
			the_post();
			?>
			<article <?php post_class( 'entry' ); ?>>
				<h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
				<?php is_singular() ? the_content() : the_excerpt(); ?>
			</article>
		<?php endwhile; ?>
		<?php the_posts_pagination(); ?>
	<?php else : ?>
		<p class="empty"><?php esc_html_e( 'چیزی پیدا نشد.', 'aven' ); ?></p>
	<?php endif; ?>
</div>
<?php
get_footer();
