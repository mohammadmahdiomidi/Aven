<?php
/**
 * متن پیش‌فرض برگه‌هایی که «تنظیمات اولیهٔ Aven» می‌سازد.
 *
 * برگه‌های حقوقی (قوانین، حریم خصوصی، تعویض و بازگشت) «پیش‌نویس» ساخته می‌شوند:
 * پیش از انتشار با مشاور حقوقی بررسی و سپس از «برگه‌ها» منتشر کنید.
 * بقیه منتشر می‌شوند و از پیشخوان قابل ویرایش‌اند. اجرای دوبارهٔ تنظیمات، برگهٔ موجود را بازنویسی نمی‌کند.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

/** [نامک => [عنوان، محتوا، وضعیت]] */
function aven_default_pages() {
	return array(
		'about'      => array(
			'دربارهٔ Aven',
			"<!-- wp:paragraph --><p><em>Sewn with love, worn with confidence.</em></p><!-- /wp:paragraph -->\n" .
			"<!-- wp:paragraph --><p>Aven Collection برای زنانی ساخته شده که سادگی را با کیفیت می‌خواهند: لباس‌های مجلسی و روزمره از ساتن، کرپ، کتان و ابریشم، با برش‌های ماندگار و در تعداد محدود.</p><!-- /wp:paragraph -->\n" .
			"<!-- wp:paragraph --><p>هر قطعه پیش از ارسال بررسی می‌شود و در جعبهٔ هدیهٔ مشکی Aven با روبان شامپاینی و کارت دست‌نویس به دستتان می‌رسد.</p><!-- /wp:paragraph -->",
			'publish',
		),
		'shipping'   => array(
			'ارسال و تحویل',
			"<!-- wp:heading --><h2>روش‌های ارسال</h2><!-- /wp:heading -->\n" .
			"<!-- wp:list --><ul><li>پیک همان‌روز در تهران (سفارش تا ساعت ۱۶)</li><li>تیپاکس: ۲ تا ۳ روز کاری</li><li>پست پیشتاز: ۳ تا ۵ روز کاری</li></ul><!-- /wp:list -->\n" .
			"<!-- wp:paragraph --><p>ارسال برای سفارش‌های بالای ۳۰ میلیون تومان رایگان است (به‌جز پیک همان‌روز). هزینهٔ دقیق هر روش هنگام تسویه‌حساب نمایش داده می‌شود.</p><!-- /wp:paragraph -->\n" .
			"<!-- wp:paragraph --><p>کد رهگیری مرسوله پس از ارسال پیامک می‌شود و در «حساب من > سفارش‌ها» هم دیده می‌شود.</p><!-- /wp:paragraph -->",
			'publish',
		),
		'returns'    => array(
			'تعویض و بازگشت',
			"<!-- wp:paragraph --><p>طبق قانون تجارت الکترونیکی، شما تا ۷ روز کاری پس از دریافت کالا حق انصراف از خرید دارید.</p><!-- /wp:paragraph -->\n" .
			"<!-- wp:list --><ul><li>کالا باید پوشیده‌نشده، شسته‌نشده و با برچسب و بسته‌بندی سالم باشد.</li><li>برای تعویض سایز یا بازگشت، از «حساب من > سفارش‌ها» یا تلفن پشتیبانی درخواست دهید.</li><li>پس از دریافت و بررسی کالا، مبلغ ظرف ۷ روز کاری به همان کارت بازگردانده می‌شود.</li><li>هزینهٔ ارسال بازگشت در صورت ایراد کالا با Aven است.</li></ul><!-- /wp:list -->",
			'draft',
		),
		'privacy'    => array(
			'حریم خصوصی',
			"<!-- wp:paragraph --><p>Aven Collection فقط اطلاعاتی را که برای پردازش و ارسال سفارش لازم است نگه می‌دارد: نام، شمارهٔ موبایل، ایمیل (اختیاری) و نشانی تحویل.</p><!-- /wp:paragraph -->\n" .
			"<!-- wp:list --><ul><li>اطلاعات پرداخت نزد درگاه بانکی است و در سایت ذخیره نمی‌شود.</li><li>اطلاعات شما فقط در اختیار شرکت ارسال‌کنندهٔ مرسوله قرار می‌گیرد.</li><li>برای لغو عضویت خبرنامه یا حذف حساب با پشتیبانی تماس بگیرید.</li></ul><!-- /wp:list -->",
			'draft',
		),
		'terms'      => array(
			'قوانین و شرایط خرید',
			"<!-- wp:list --><ul><li>قیمت‌ها به تومان و شامل مالیات بر ارزش افزوده است.</li><li>سفارش پس از پرداخت موفق ثبت و حداکثر ظرف ۲ روز کاری ارسال می‌شود.</li><li>رنگ کالا ممکن است به‌دلیل تنظیمات نمایشگر کمی متفاوت دیده شود.</li><li>شرایط تعویض و بازگشت در برگهٔ «تعویض و بازگشت» آمده است.</li></ul><!-- /wp:list -->",
			'draft',
		),
		'contact'    => array(
			'تماس با ما',
			"<!-- wp:paragraph --><p>برای مشاورهٔ سایز، پیگیری سفارش یا رزرو وقت پرو با ما در تماس باشید.</p><!-- /wp:paragraph -->\n<!-- wp:shortcode -->[aven_contact]<!-- /wp:shortcode -->",
			'publish',
		),
		'size-guide' => array(
			'راهنمای سایز',
			"<!-- wp:paragraph --><p>اندازه‌ها به سانتی‌متر است. اگر بین دو سایز هستید، سایز بزرگ‌تر را انتخاب کنید یا با ما مشورت کنید. اگر اندازه‌هایتان را در «حساب من > اندازه‌های من» ثبت کنید، در هر محصول سایز مناسب را پیشنهاد می‌کنیم.</p><!-- /wp:paragraph -->\n<!-- wp:shortcode -->[aven_size_guide]<!-- /wp:shortcode -->",
			'publish',
		),
	);
}

add_shortcode(
	'aven_size_guide',
	function () {
		return function_exists( 'aven_size_guide_html' ) ? aven_size_guide_html() : '';
	}
);

add_shortcode(
	'aven_contact',
	function () {
		$rows = array();
		if ( aven_opt( 'phone' ) ) {
			$rows[] = esc_html__( 'تلفن:', 'aven' ) . ' <a class="ltr" href="tel:' . esc_attr( preg_replace( '/[^0-9+]/', '', aven_opt( 'phone' ) ) ) . '">' . esc_html( aven_opt( 'phone' ) ) . '</a>';
		}
		if ( aven_opt( 'instagram' ) ) {
			$rows[] = esc_html__( 'اینستاگرام:', 'aven' ) . ' <a class="ltr" href="' . esc_url( 'https://instagram.com/' . aven_opt( 'instagram' ) ) . '">@' . esc_html( aven_opt( 'instagram' ) ) . '</a>';
		}
		if ( aven_opt( 'hours' ) ) {
			$rows[] = esc_html__( 'ساعت پاسخ‌گویی:', 'aven' ) . ' ' . esc_html( aven_opt( 'hours' ) );
		}
		if ( aven_opt( 'address' ) ) {
			$rows[] = esc_html__( 'نشانی:', 'aven' ) . ' ' . nl2br( esc_html( aven_opt( 'address' ) ) );
		}
		return $rows ? '<ul class="contact-list"><li>' . implode( '</li><li>', $rows ) . '</li></ul>' : '';
	}
);
