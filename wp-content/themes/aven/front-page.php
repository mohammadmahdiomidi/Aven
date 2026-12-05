<?php
/**
 * صفحهٔ اول، مطابق design/index.html (#home):
 * هیرو → دایره‌های دسته → جدیدترین‌ها → جعبهٔ هدیه → خدمات → خبرنامه.
 *
 * متن‌ها از «نمایش > سفارشی‌سازی > Aven > صفحهٔ اول» عوض می‌شوند.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;
get_header();

$aven_wc    = class_exists( 'WooCommerce' );
$aven_links = aven_category_links();
?>

<section class="hero">
	<div class="w">
		<div class="tx">
			<h1><?php echo nl2br( esc_html( aven_opt( 'hero_title' ) ) ); ?></h1>
			<?php if ( aven_opt( 'hero_tagline' ) ) : ?>
				<span class="en" dir="ltr"><?php echo esc_html( aven_opt( 'hero_tagline' ) ); ?></span>
			<?php endif; ?>
			<p><?php echo esc_html( aven_opt( 'hero_text' ) ); ?></p>
			<div class="btns">
				<a class="btn iv" href="<?php echo esc_url( $aven_links['new'][1] ); ?>"><?php esc_html_e( 'دیدن کالکشن', 'aven' ); ?></a>
				<a class="btn ghost-iv" href="<?php echo esc_url( $aven_links['party'][1] ); ?>"><?php esc_html_e( 'لباس‌های مجلسی', 'aven' ); ?></a>
			</div>
		</div>
		<div class="fig">
			<div class="ribbon" aria-hidden="true"></div>
			<?php
			$aven_video = (int) aven_opt( 'hero_video' ) ? wp_get_attachment_url( (int) aven_opt( 'hero_video' ) ) : '';
			if ( $aven_video ) :
				?>
				<video class="hero-video" src="<?php echo esc_url( $aven_video ); ?>" autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video>
			<?php else : ?>
				<?php aven_hero_figure(); ?>
			<?php endif; ?>
		</div>
	</div>
</section>

<section class="band">
	<div class="w cats">
		<?php
		$aven_i = 0;
		foreach ( $aven_links as $aven_key => $aven_item ) :
			?>
			<a class="cat" href="<?php echo esc_url( $aven_item[1] ); ?>">
				<i class="<?php echo $aven_i++ % 2 ? 'dk' : ''; ?>"><?php echo aven_cat_icon( $aven_key ); // phpcs:ignore WordPress.Security.EscapeOutput ?></i>
				<span><?php echo esc_html( $aven_item[0] ); ?></span>
			</a>
		<?php endforeach; ?>
		<?php if ( $aven_wc ) : ?>
			<a class="cat" href="<?php echo esc_url( wc_get_page_permalink( 'myaccount' ) ); ?>">
				<i class="dk"><?php echo aven_cat_icon( 'care' ); // phpcs:ignore WordPress.Security.EscapeOutput ?></i>
				<span><?php esc_html_e( 'باشگاه مشتریان', 'aven' ); ?></span>
			</a>
		<?php endif; ?>
	</div>
</section>

<?php if ( $aven_wc ) : ?>
<section class="band pt0">
	<div class="w">
		<div class="sh">
			<h2><?php esc_html_e( 'جدیدترین‌ها', 'aven' ); ?></h2>
			<a href="<?php echo esc_url( $aven_links['new'][1] ); ?>"><?php esc_html_e( 'همهٔ جدیدها', 'aven' ); ?></a>
		</div>
		<?php echo do_shortcode( '[products limit="4" columns="4" orderby="date" order="DESC"]' ); ?>
	</div>
</section>
<?php endif; ?>

<section class="edit">
	<div class="fig"><?php aven_gift_figure(); ?></div>
	<div class="tx">
		<h2><?php echo esc_html( aven_opt( 'gift_title' ) ); ?></h2>
		<p><?php echo esc_html( aven_opt( 'gift_text' ) ); ?></p>
		<div class="btns"><a class="btn lt" href="<?php echo esc_url( aven_shop_url() ); ?>"><?php esc_html_e( 'شروع خرید', 'aven' ); ?></a></div>
	</div>
</section>

<section class="band">
	<div class="w svc">
		<div><?php echo aven_icon( 'truck' ); // phpcs:ignore ?><b>ارسال به سراسر ایران</b><p>پیک همان‌روز در تهران، تیپاکس و پست پیشتاز</p></div>
		<div><?php echo aven_icon( 'return' ); // phpcs:ignore ?><b>تعویض ۷ روزه</b><p>بازگشت یا تعویض سایز با برچسب سالم</p></div>
		<div><?php echo aven_icon( 'ruler' ); // phpcs:ignore ?><b>مشاورهٔ سایز</b><p>قبل از خرید با استایلیست ما صحبت کنید</p></div>
		<div><?php echo aven_icon( 'card' ); // phpcs:ignore ?><b>پرداخت امن یا اقساطی</b><p>درگاه بانکی یا پرداخت در چند قسط</p></div>
	</div>
</section>

<section class="news band" id="newsletter">
	<div class="w">
		<div>
			<h2><?php esc_html_e( 'اول از همه ببینید', 'aven' ); ?></h2>
			<p><?php esc_html_e( 'دعوت به رونمایی کالکشن‌ها و فروش خصوصی، فقط برای اعضای فهرست Aven.', 'aven' ); ?></p>
		</div>
		<div>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="aven_subscribe">
				<?php wp_nonce_field( 'aven_subscribe', 'aven_nonce' ); ?>
				<label class="screen-reader-text" for="aven-contact"><?php esc_html_e( 'ایمیل یا شمارهٔ موبایل', 'aven' ); ?></label>
				<input id="aven-contact" name="contact" required placeholder="<?php esc_attr_e( 'ایمیل یا شمارهٔ موبایل', 'aven' ); ?>">
				<button class="btn iv" type="submit"><?php esc_html_e( 'عضویت', 'aven' ); ?></button>
			</form>
			<p class="msg" aria-live="polite"><?php echo esc_html( aven_subscribe_message() ); ?></p>
		</div>
	</div>
</section>

<?php
get_footer();
