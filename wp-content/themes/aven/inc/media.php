<?php
/**
 * رسانهٔ پیشرفتهٔ محصول: چرخش ۳۶۰ درجه، مدل سه‌بعدی و فیلم.
 *
 * در صفحهٔ محصول، بالای گالری دکمه‌های «عکس‌ها | ۳۶۰° | سه‌بعدی | فیلم» نمایش داده می‌شود
 * (فقط آن‌هایی که برای این محصول محتوا دارند؛ اگر هیچ‌کدام نباشد، گالری عادی می‌ماند).
 *
 * فیلدها (ویرایش محصول > اطلاعات محصول > همگانی):
 *   _aven_spin       شناسهٔ عکس‌های چرخش ۳۶۰ (با کاما)، ۲۴ تا ۳۶ عکس؛ به ترتیب نام فایل مرتب می‌شوند.
 *   _aven_model      نشانی فایل GLB مدل سه‌بعدی
 *   _aven_model_ios  نشانی فایل USDZ (اختیاری؛ برای «مشاهده در اتاق» روی آیفون)
 *   _aven_video      نشانی فیلم MP4 (۱۰ تا ۱۵ ثانیه، عمودی ۴:۵)
 * راهنمای تولید محتوا: docs/CONTENT.md
 *
 * کتابخانهٔ سه‌بعدی: Google model-viewer 4.4.0 (Apache-2.0) در assets/vendor،
 * فقط وقتی مشتری دکمهٔ «سه‌بعدی» را بزند بارگذاری می‌شود.
 *
 * @package Aven
 */

defined( 'ABSPATH' ) || exit;

const AVEN_MODEL_VIEWER = 'model-viewer-4.4.0.min.js';

/** رسانه‌های پیشرفتهٔ یک محصول. */
function aven_product_media( $product ) {
	$spin = array_filter( array_map( 'absint', explode( ',', (string) $product->get_meta( '_aven_spin' ) ) ) );
	return array(
		'spin'      => $spin,
		'model'     => esc_url_raw( (string) $product->get_meta( '_aven_model' ) ),
		'model_ios' => esc_url_raw( (string) $product->get_meta( '_aven_model_ios' ) ),
		'video'     => esc_url_raw( (string) $product->get_meta( '_aven_video' ) ),
	);
}

function aven_has_media( $product ) {
	$m = aven_product_media( $product );
	return count( $m['spin'] ) >= 2 || $m['model'] || $m['video'];
}

/* ---------- پیشخوان: فیلدها ---------- */

// فیلد ساده‌ای که قبلاً برای فیلم در inc/product.php بود، اینجا با دکمهٔ انتخاب از رسانه جایگزین می‌شود.
remove_action( 'woocommerce_product_options_general_product_data', 'aven_product_fields' );
add_action( 'woocommerce_product_options_general_product_data', 'aven_product_media_fields' );
function aven_product_media_fields() {
	global $post;
	$product = wc_get_product( $post->ID );
	echo '<div class="options_group aven-media-fields">';
	woocommerce_wp_textarea_input(
		array(
			'id'          => '_aven_care',
			'label'       => __( 'جنس و نگهداری', 'aven' ),
			'placeholder' => __( 'مثلاً: ۷۰٪ ابریشم، ۳۰٪ ویسکوز. فقط خشک‌شویی.', 'aven' ),
		)
	);

	$spin = $product ? aven_product_media( $product )['spin'] : array();
	echo '<p class="form-field"><label>' . esc_html__( 'چرخش ۳۶۰ درجه', 'aven' ) . '</label>';
	echo '<input type="hidden" id="_aven_spin" name="_aven_spin" value="' . esc_attr( implode( ',', $spin ) ) . '">';
	echo '<button type="button" class="button" data-aven-pick="spin">' . esc_html__( 'انتخاب عکس‌ها', 'aven' ) . '</button> ';
	echo '<button type="button" class="button-link" data-aven-clear="_aven_spin">' . esc_html__( 'پاک کردن', 'aven' ) . '</button>';
	echo '<span class="description" style="display:block;margin-top:6px">' . esc_html__( '۲۴ تا ۳۶ عکس از دور لباس، با نام‌هایی مثل 01.jpg تا 36.jpg (به ترتیب نام مرتب می‌شوند).', 'aven' ) . '</span>';
	echo '<span class="aven-spin-preview">';
	foreach ( array_slice( $spin, 0, 12 ) as $id ) {
		echo wp_get_attachment_image( $id, array( 40, 50 ) );
	}
	echo $spin ? '<em> ' . esc_html( number_format_i18n( count( $spin ) ) ) . ' ' . esc_html__( 'عکس', 'aven' ) . '</em>' : '';
	echo '</span></p>';

	$fields = array(
		'_aven_video'     => array( __( 'فیلم محصول (MP4)', 'aven' ), __( '۱۰ تا ۱۵ ثانیه، عمودی ۴:۵، زیر ۱۰ مگابایت', 'aven' ), 'video' ),
		'_aven_model'     => array( __( 'مدل سه‌بعدی (GLB)', 'aven' ), __( 'فایل .glb زیر ۸ مگابایت', 'aven' ), 'model' ),
		'_aven_model_ios' => array( __( 'مدل آیفون (USDZ، اختیاری)', 'aven' ), __( 'برای «مشاهده در اتاق» روی آیفون', 'aven' ), 'model' ),
	);
	foreach ( $fields as $key => list( $label, $desc, $type ) ) {
		$val = $product ? $product->get_meta( $key ) : '';
		echo '<p class="form-field"><label for="' . esc_attr( $key ) . '">' . esc_html( $label ) . '</label>';
		echo '<input type="url" class="short" dir="ltr" id="' . esc_attr( $key ) . '" name="' . esc_attr( $key ) . '" value="' . esc_attr( $val ) . '" placeholder="https://"> ';
		echo '<button type="button" class="button" data-aven-pick="' . esc_attr( $type ) . '" data-target="' . esc_attr( $key ) . '">' . esc_html__( 'انتخاب فایل', 'aven' ) . '</button>';
		echo '<span class="description" style="display:block">' . esc_html( $desc ) . '</span></p>';
	}
	echo '</div>';
}

remove_action( 'woocommerce_admin_process_product_object', 'aven_product_fields_save' );
add_action( 'woocommerce_admin_process_product_object', 'aven_product_media_save' );
function aven_product_media_save( $product ) {
	// ووکامرس nonce فرم محصول را پیش از این هوک بررسی کرده است.
	// phpcs:disable WordPress.Security.NonceVerification
	if ( isset( $_POST['_aven_care'] ) ) {
		$product->update_meta_data( '_aven_care', sanitize_textarea_field( wp_unslash( $_POST['_aven_care'] ) ) );
	}
	if ( isset( $_POST['_aven_spin'] ) ) {
		$ids = array_filter( array_map( 'absint', explode( ',', sanitize_text_field( wp_unslash( $_POST['_aven_spin'] ) ) ) ) );
		$product->update_meta_data( '_aven_spin', implode( ',', array_slice( $ids, 0, 72 ) ) );
	}
	foreach ( array( '_aven_video', '_aven_model', '_aven_model_ios' ) as $key ) {
		if ( isset( $_POST[ $key ] ) ) {
			$product->update_meta_data( $key, esc_url_raw( wp_unslash( $_POST[ $key ] ) ) );
		}
	}
	// phpcs:enable
}

add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		$screen = get_current_screen();
		if ( ! $screen || 'product' !== $screen->post_type || ! in_array( $hook, array( 'post.php', 'post-new.php' ), true ) ) {
			return;
		}
		wp_enqueue_media();
		wp_enqueue_script( 'aven-admin-product', AVEN_URI . '/assets/js/admin-product.js', array( 'jquery' ), AVEN_VERSION, true );
	}
);

/* ---------- اجازهٔ بارگذاری فایل‌های سه‌بعدی ---------- */

add_filter(
	'upload_mimes',
	function ( $mimes ) {
		if ( current_user_can( 'edit_products' ) ) {
			$mimes['glb']  = 'model/gltf-binary';
			$mimes['usdz'] = 'model/vnd.usdz+zip';
		}
		return $mimes;
	}
);

// تشخیص نوع فایل در PHP برای GLB/USDZ معمولاً application/octet-stream است؛ بر اساس پسوند پذیرفته می‌شود.
add_filter(
	'wp_check_filetype_and_ext',
	function ( $data, $file, $filename ) {
		$ext = strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) );
		if ( in_array( $ext, array( 'glb', 'usdz' ), true ) && current_user_can( 'edit_products' ) ) {
			$data['ext']             = $ext;
			$data['type']            = 'glb' === $ext ? 'model/gltf-binary' : 'model/vnd.usdz+zip';
			$data['proper_filename'] = $filename;
		}
		return $data;
	},
	10,
	3
);

/* ---------- صفحهٔ محصول ---------- */

// قاب قدیمی فیلم (زیر گالری) جای خود را به دکمه‌ها و پنل‌ها می‌دهد.
remove_action( 'woocommerce_before_single_product_summary', 'aven_product_video', 25 );

add_filter(
	'woocommerce_post_class',
	function ( $classes, $product ) {
		if ( is_product() && $product && aven_has_media( $product ) ) {
			$classes[] = 'has-media-tabs';
		}
		return $classes;
	},
	10,
	2
);

add_action( 'woocommerce_before_single_product_summary', 'aven_media_tabs', 15 );
function aven_media_tabs() {
	global $product;
	if ( ! $product || ! aven_has_media( $product ) ) {
		return;
	}
	$m    = aven_product_media( $product );
	$tabs = array( 'photos' => __( 'عکس‌ها', 'aven' ) );
	if ( count( $m['spin'] ) >= 2 ) {
		$tabs['spin'] = __( '۳۶۰°', 'aven' );
	}
	if ( $m['model'] ) {
		$tabs['model'] = __( 'سه‌بعدی', 'aven' );
	}
	if ( $m['video'] ) {
		$tabs['video'] = __( 'فیلم', 'aven' );
	}
	echo '<div class="media-tabs" role="tablist" aria-label="' . esc_attr__( 'نمایش محصول', 'aven' ) . '">';
	foreach ( $tabs as $key => $label ) {
		printf( '<button type="button" role="tab" data-media="%1$s" aria-selected="%2$s">%3$s</button>', esc_attr( $key ), 'photos' === $key ? 'true' : 'false', esc_html( $label ) );
	}
	echo '</div>';
}

add_action( 'woocommerce_before_single_product_summary', 'aven_media_panels', 25 );
function aven_media_panels() {
	global $product;
	if ( ! $product || ! aven_has_media( $product ) ) {
		return;
	}
	$m      = aven_product_media( $product );
	$poster = wp_get_attachment_image_url( $product->get_image_id(), 'woocommerce_single' );

	if ( count( $m['spin'] ) >= 2 ) {
		$frames = array();
		$ids    = $m['spin'];
		// ترتیب بر اساس نام فایل (01، 02، ...) تا ترتیب انتخاب در پیشخوان مهم نباشد.
		usort( $ids, fn( $a, $b ) => strnatcasecmp( basename( (string) get_attached_file( $a ) ), basename( (string) get_attached_file( $b ) ) ) );
		foreach ( $ids as $id ) {
			$url = wp_get_attachment_image_url( $id, 'woocommerce_single' );
			if ( $url ) {
				$frames[] = $url;
			}
		}
		printf(
			'<div class="media-panel spin" data-panel="spin" hidden><div class="spin-stage" tabindex="0" role="img" aria-label="%1$s" data-frames="%2$s"><img src="%3$s" alt="" draggable="false"></div><p class="spin-hint">%4$s</p></div>',
			esc_attr( sprintf( /* translators: %s: نام محصول */ __( 'نمای ۳۶۰ درجهٔ %s؛ برای چرخاندن بکشید یا از کلیدهای جهت استفاده کنید', 'aven' ), $product->get_name() ) ),
			esc_attr( wp_json_encode( $frames ) ),
			esc_url( $frames[0] ?? '' ),
			esc_html__( 'برای چرخاندن بکشید', 'aven' )
		);
	}

	if ( $m['model'] ) {
		printf(
			'<div class="media-panel model" data-panel="model" hidden data-viewer="%1$s"><model-viewer src="%2$s" %3$s poster="%4$s" alt="%5$s" camera-controls touch-action="pan-y" auto-rotate auto-rotate-delay="1500" rotation-per-second="18deg" shadow-intensity="0.8" exposure="1" environment-image="neutral" ar ar-modes="webxr scene-viewer quick-look" loading="lazy" reveal="auto"><button slot="ar-button" class="ar-btn">%6$s</button></model-viewer></div>',
			esc_url( AVEN_URI . '/assets/vendor/' . AVEN_MODEL_VIEWER ),
			esc_url( $m['model'] ),
			$m['model_ios'] ? 'ios-src="' . esc_url( $m['model_ios'] ) . '"' : '',
			esc_url( (string) $poster ),
			esc_attr( $product->get_name() ),
			esc_html__( 'مشاهده در اتاق شما', 'aven' )
		);
	}

	if ( $m['video'] ) {
		printf(
			'<div class="media-panel video" data-panel="video" hidden><video src="%1$s" poster="%2$s" playsinline muted loop preload="none" controls controlslist="nodownload" aria-label="%3$s"></video></div>',
			esc_url( $m['video'] ),
			esc_url( (string) $poster ),
			esc_attr( sprintf( /* translators: %s: نام محصول */ __( 'فیلم %s', 'aven' ), $product->get_name() ) )
		);
	}
}

/** برچسب کوچک روی کارت محصول: «۳۶۰°» یا «فیلم». */
function aven_card_media_label( $product ) {
	$m = aven_product_media( $product );
	if ( count( $m['spin'] ) >= 2 || $m['model'] ) {
		return __( '۳۶۰°', 'aven' );
	}
	return $m['video'] ? __( 'فیلم', 'aven' ) : '';
}
