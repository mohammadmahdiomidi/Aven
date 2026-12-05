<?php
/**
 * متن‌ها و تنظیمات قابل ویرایش از پیشخوان: «نمایش > سفارشی‌سازی > Aven».
 *
 * برای افزودن تنظیم جدید: یک کلید به آرایهٔ aven_defaults() اضافه کنید و یک کنترل در aven_customize().
 * در قالب با aven_opt( 'key' ) بخوانید.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/** مقدارهای پیش‌فرض. همان متن‌های طراحی مرجع. */
function aven_defaults() {
	return array(
		'announcement'   => 'ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان، در جعبهٔ هدیهٔ Aven',
		'hero_title'     => "دوخته با عشق،\nپوشیده با اطمینان",
		'hero_tagline'   => 'Sewn with love, worn with confidence.',
		'hero_text'      => 'کالکشن زمستان ۱۴۰۵؛ لباس‌های مجلسی و روزمره از ساتن، کرپ و ابریشم، در تعداد محدود.',
		'gift_title'     => 'هر سفارش، یک هدیه',
		'gift_text'      => 'لباس شما در کاغذ کادوی Aven پیچیده می‌شود، با برچسب پلمب بسته می‌شود و در جعبهٔ مشکی با روبان شامپاینی و کارت دست‌نویس به دستتان می‌رسد.',
		'free_shipping'  => 30000000,
		'phone'          => '',
		'instagram'      => 'aven.collection',
		'hours'          => 'هر روز، ۱۰ تا ۲۲',
		'address'        => '',
		'footer_tagline' => 'Quiet luxury, timeless form.',
		'hero_video'     => 0,
		'shipping_text'  => "ارسال رایگان برای سفارش‌های بالای ۳۰ میلیون تومان؛ پیک همان‌روز در تهران، تیپاکس و پست پیشتاز برای سایر شهرها.\nتا ۷ روز پس از تحویل، امکان تعویض یا بازگشت با برچسب سالم و بدون استفاده.\nاصلاح قد و تنگ کردن رایگان در آتلیه.",
		'vat_rate'       => 10,
		'seller_name'    => 'Aven Collection',
		'seller_id'      => '',
		'seller_eco'     => '',
		'seller_address' => '',
		'seller_postcode'=> '',
		'tier_gold'      => 20000000,
		'tier_diamond'   => 50000000,
		'consult_url'    => '',
	);
}

/** خواندن یک تنظیم با مقدار پیش‌فرض. */
function aven_opt( $key ) {
	$defaults = aven_defaults();
	return get_theme_mod( 'aven_' . $key, $defaults[ $key ] ?? '' );
}

add_action( 'customize_register', 'aven_customize' );
function aven_customize( WP_Customize_Manager $wp_customize ) {
	$wp_customize->add_panel( 'aven', array( 'title' => 'Aven', 'priority' => 30 ) );

	$sections = array(
		'aven_home'    => 'صفحهٔ اول',
		'aven_shop'    => 'فروشگاه',
		'aven_contact' => 'تماس و پابرگ',
		'aven_invoice' => 'فاکتور (مشخصات فروشنده)',
		'aven_club'    => 'باشگاه مشتریان',
	);
	foreach ( $sections as $id => $title ) {
		$wp_customize->add_section( $id, array( 'title' => $title, 'panel' => 'aven' ) );
	}

	// [کلید, برچسب, بخش, نوع]
	$fields = array(
		array( 'announcement', 'نوار اعلان بالای سایت', 'aven_home', 'text' ),
		array( 'hero_title', 'تیتر هیرو (هر خط = یک سطر)', 'aven_home', 'textarea' ),
		array( 'hero_tagline', 'شعار انگلیسی زیر تیتر', 'aven_home', 'text' ),
		array( 'hero_text', 'متن هیرو', 'aven_home', 'textarea' ),
		array( 'gift_title', 'تیتر بخش جعبهٔ هدیه', 'aven_home', 'text' ),
		array( 'gift_text', 'متن بخش جعبهٔ هدیه', 'aven_home', 'textarea' ),
		array( 'free_shipping', 'آستانهٔ ارسال رایگان (به واحد پول فروشگاه؛ ۰ = خاموش)', 'aven_shop', 'number' ),
		array( 'phone', 'شمارهٔ تلفن', 'aven_contact', 'text' ),
		array( 'instagram', 'آیدی اینستاگرام (بدون @)', 'aven_contact', 'text' ),
		array( 'hours', 'ساعت پاسخ‌گویی', 'aven_contact', 'text' ),
		array( 'address', 'نشانی', 'aven_contact', 'textarea' ),
		array( 'footer_tagline', 'شعار پابرگ', 'aven_contact', 'text' ),
		array( 'consult_url', 'لینک دکمهٔ مشاوره (واتس‌اپ، تلگرام یا بله؛ خالی = بدون دکمه)', 'aven_contact', 'url' ),
		array( 'hero_video', 'ویدیوی هیرو (به‌جای طرح خطی؛ MP4 بی‌صدا، زیر ۶ مگابایت)', 'aven_home', 'media' ),
		array( 'shipping_text', 'متن «ارسال و بازگشت» در صفحهٔ محصول', 'aven_shop', 'textarea' ),
		array( 'vat_rate', 'نرخ مالیات بر ارزش افزوده (درصد، داخل قیمت‌ها)', 'aven_shop', 'number' ),
		array( 'seller_name', 'نام فروشنده روی فاکتور', 'aven_invoice', 'text' ),
		array( 'seller_id', 'شناسهٔ ملی / کد ملی', 'aven_invoice', 'text' ),
		array( 'seller_eco', 'کد اقتصادی', 'aven_invoice', 'text' ),
		array( 'seller_address', 'نشانی فروشنده', 'aven_invoice', 'textarea' ),
		array( 'seller_postcode', 'کد پستی فروشنده', 'aven_invoice', 'text' ),
		array( 'tier_gold', 'حداقل خرید ۱۲ ماه اخیر برای سطح طلایی', 'aven_club', 'number' ),
		array( 'tier_diamond', 'حداقل خرید ۱۲ ماه اخیر برای سطح الماس', 'aven_club', 'number' ),
	);

	$defaults = aven_defaults();
	foreach ( $fields as list( $key, $label, $section, $type ) ) {
		$wp_customize->add_setting(
			'aven_' . $key,
			array(
				'default'           => $defaults[ $key ],
				'sanitize_callback' => in_array( $type, array( 'number', 'media' ), true ) ? 'absint' : ( 'textarea' === $type ? 'sanitize_textarea_field' : ( 'url' === $type ? 'esc_url_raw' : 'sanitize_text_field' ) ),
			)
		);
		if ( 'media' === $type ) {
			$wp_customize->add_control( new WP_Customize_Media_Control( $wp_customize, 'aven_' . $key, array( 'label' => $label, 'section' => $section, 'mime_type' => 'video' ) ) );
		} else {
			$wp_customize->add_control( 'aven_' . $key, array( 'label' => $label, 'section' => $section, 'type' => $type ) );
		}
	}
}
