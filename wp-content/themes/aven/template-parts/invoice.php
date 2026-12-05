<?php
/**
 * قالب فاکتور Aven. از inc/invoice.php با متغیر $order فراخوانی می‌شود.
 * صفحه‌ای مستقل (بدون سربرگ و پابرگ سایت) با استایل چاپی خودش.
 *
 * @package Aven
 * @var WC_Order $order
 */

defined( 'ABSPATH' ) || exit;

$aven_cur   = array( 'currency' => $order->get_currency() );
$aven_price = fn( $v ) => wp_strip_all_tags( wc_price( $v, $aven_cur ) );
$aven_tax   = (float) $order->get_total_tax();
$aven_vat   = $aven_tax > 0 ? $aven_tax : aven_vat_included( (float) $order->get_total() );
$aven_ship  = (float) $order->get_shipping_total() + (float) $order->get_shipping_tax();
$aven_rate  = (float) aven_opt( 'vat_rate' );
$aven_date  = $order->get_date_created() ? date_i18n( 'Y/m/d', $order->get_date_created()->getOffsetTimestamp() ) : '';
$aven_items = $order->get_items();
// برگهٔ بسته‌بندی: بدون قیمت، با متن کارت هدیه (?slip=1؛ پیوندش در صفحهٔ سفارش پیشخوان).
$aven_slip  = ! empty( $_GET['slip'] ); // phpcs:ignore WordPress.Security.NonceVerification
// در برگهٔ بسته‌بندی، اگر نشانی ارسال جداست، گیرنده همان است (مثلاً گیرندهٔ هدیه).
$aven_to    = ( $aven_slip && $order->has_shipping_address() ) ? 'shipping' : 'billing';
$aven_get   = fn( $f ) => $order->{"get_{$aven_to}_{$f}"}();
?>
<!DOCTYPE html>
<html <?php language_attributes(); ?> dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<?php /* translators: %s: شمارهٔ سفارش */ ?>
<title><?php echo esc_html( sprintf( __( 'فاکتور %s — Aven Collection', 'aven' ), $order->get_order_number() ) ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( aven_fonts_stylesheet_url() ); ?>">
<style>
	:root { --iv:#F4EFE6; --wh:#FBF9F4; --ink:#1A1A1A; --ch:#B9A77F; --an:#7A6A48; --tile:#EAE3D6; --mute:#6B6357; --line:#DDD3C2; }
	* { box-sizing: border-box; }
	body { margin: 0; background: var(--iv); color: var(--ink); font: 15px/1.8 Jost, Vazirmatn, Tahoma, sans-serif; }
	.bar { max-width: 900px; margin: 24px auto 0; padding: 0 16px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
	.bar button, .bar a { font: inherit; min-height: 44px; padding: 0 22px; border: 1px solid var(--ink); background: var(--ink); color: var(--iv); cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
	.bar a { background: transparent; color: var(--ink); }
	.inv { background: var(--wh); border: 1px solid var(--line); padding: clamp(20px, 4vw, 48px); position: relative; max-width: 900px; margin: 16px auto 40px; }
	.inv::after { content: ""; position: absolute; inset: 10px; border: 1px solid var(--ch); pointer-events: none; }
	.ih { display: flex; justify-content: space-between; align-items: start; gap: 20px; flex-wrap: wrap; padding-bottom: 20px; border-bottom: 1px solid var(--line); margin-bottom: 20px; }
	.logo { direction: ltr; display: inline-grid; justify-items: start; line-height: 1; }
	.lg { font-family: "Cormorant Garamond", Georgia, serif; font-style: italic; font-weight: 500; font-size: 36px; }
	.lc { font-family: Italiana, Georgia, serif; font-size: 10.5px; letter-spacing: .55em; color: var(--an); margin-top: 2px; }
	h1 { font-size: 20px; font-weight: 500; margin: 0; }
	.meta { color: var(--mute); font-size: 14px; }
	.ltr { direction: ltr; unicode-bidi: isolate; }
	.parties { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-bottom: 20px; font-size: 14px; }
	.parties b { display: block; font-weight: 500; margin-bottom: 4px; color: var(--ink); }
	.parties div { color: var(--mute); }
	.scroll { overflow-x: auto; }
	table { border-collapse: collapse; width: 100%; font-size: 14px; }
	th, td { padding: 9px 10px; border-bottom: 1px solid var(--line); text-align: start; vertical-align: top; }
	th { font-weight: 500; background: var(--tile); }
	.num { text-align: end; white-space: nowrap; }
	td small { display: block; color: var(--mute); }
	.tot { max-width: 380px; margin-inline-start: auto; margin-top: 16px; }
	.row { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; }
	.row span:last-child { white-space: nowrap; }
	.row.dis { color: var(--an); }
	.row.big { font-size: 18px; font-weight: 500; border-top: 1px solid var(--line); margin-top: 8px; padding-top: 12px; }
	.row.small { color: var(--mute); font-size: 13.5px; }
	.note { font-size: 13px; color: var(--mute); margin-top: 24px; }
	.gift-card { margin: 28px auto 0; max-width: 460px; border: 1px solid var(--ch); padding: 28px; text-align: center; background: var(--iv); }
	.gift-card .lg { display: block; direction: ltr; font-size: 30px; }
	.gift-card p { white-space: pre-line; font-size: 17px; margin: 12px 0 0; }
	@media (max-width: 600px) { .parties { grid-template-columns: minmax(0, 1fr); } table { font-size: 13px; } th, td { padding: 6px 4px; } }
	@media print {
		body { background: #fff; }
		.bar { display: none; }
		.inv { border: 0; margin: 0; max-width: none; }
		@page { size: A4; margin: 12mm; }
	}
</style>
</head>
<body>
<div class="bar">
	<button type="button" onclick="window.print()"><?php esc_html_e( 'چاپ یا ذخیره به PDF', 'aven' ); ?></button>
	<a href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php esc_html_e( 'بازگشت به فروشگاه', 'aven' ); ?></a>
</div>

<div class="inv">
	<div class="ih">
		<span class="logo"><span class="lg">Aven</span><span class="lc">COLLECTION</span></span>
		<div>
			<h1><?php echo $aven_slip ? esc_html__( 'برگهٔ بسته‌بندی', 'aven' ) : esc_html__( 'صورتحساب فروش', 'aven' ); ?></h1>
			<div class="meta">
				<?php esc_html_e( 'شماره', 'aven' ); ?> <span class="ltr"><?php echo esc_html( $order->get_order_number() ); ?></span><br>
				<?php esc_html_e( 'تاریخ', 'aven' ); ?> <?php echo esc_html( $aven_date ); ?>
				<?php if ( $order->get_meta( '_aven_tax_id' ) ) : ?>
					<br><?php esc_html_e( 'شمارهٔ مالیاتی', 'aven' ); ?> <span class="ltr"><?php echo esc_html( $order->get_meta( '_aven_tax_id' ) ); ?></span>
				<?php endif; ?>
			</div>
		</div>
	</div>

	<div class="parties">
		<div>
			<b><?php esc_html_e( 'فروشنده', 'aven' ); ?></b>
			<?php echo esc_html( aven_opt( 'seller_name' ) ); ?><br>
			<?php if ( aven_opt( 'seller_address' ) ) : ?><?php echo nl2br( esc_html( aven_opt( 'seller_address' ) ) ); ?><br><?php endif; ?>
			<?php if ( aven_opt( 'seller_postcode' ) ) : ?><?php esc_html_e( 'کد پستی', 'aven' ); ?> <span class="ltr"><?php echo esc_html( aven_opt( 'seller_postcode' ) ); ?></span><br><?php endif; ?>
			<?php if ( aven_opt( 'seller_id' ) ) : ?><?php esc_html_e( 'شناسهٔ ملی', 'aven' ); ?> <span class="ltr"><?php echo esc_html( aven_opt( 'seller_id' ) ); ?></span><br><?php endif; ?>
			<?php if ( aven_opt( 'seller_eco' ) ) : ?><?php esc_html_e( 'کد اقتصادی', 'aven' ); ?> <span class="ltr"><?php echo esc_html( aven_opt( 'seller_eco' ) ); ?></span><br><?php endif; ?>
			<?php if ( aven_opt( 'phone' ) ) : ?><?php esc_html_e( 'تلفن', 'aven' ); ?> <span class="ltr"><?php echo esc_html( aven_opt( 'phone' ) ); ?></span><?php endif; ?>
		</div>
		<div>
			<b><?php echo $aven_slip ? esc_html__( 'گیرنده', 'aven' ) : esc_html__( 'خریدار', 'aven' ); ?></b>
			<?php echo esc_html( trim( $aven_get( 'first_name' ) . ' ' . $aven_get( 'last_name' ) ) ); ?><br>
			<?php
			echo esc_html(
				implode(
					'، ',
					array_filter(
						array(
							aven_state_name( $aven_get( 'country' ), $aven_get( 'state' ) ),
							$aven_get( 'city' ),
							$aven_get( 'address_1' ),
						)
					)
				)
			);
			?>
			<br>
			<?php if ( $aven_get( 'postcode' ) ) : ?><?php esc_html_e( 'کد پستی', 'aven' ); ?> <span class="ltr"><?php echo esc_html( $aven_get( 'postcode' ) ); ?></span><br><?php endif; ?>
			<?php if ( $order->get_billing_phone() ) : ?><?php esc_html_e( 'موبایل', 'aven' ); ?> <span class="ltr"><?php echo esc_html( $order->get_billing_phone() ); ?></span><?php endif; ?>
		</div>
	</div>

	<div class="scroll">
		<table>
			<thead><tr>
				<th><?php esc_html_e( 'ردیف', 'aven' ); ?></th>
				<th><?php esc_html_e( 'شرح کالا', 'aven' ); ?></th>
				<th class="num"><?php esc_html_e( 'تعداد', 'aven' ); ?></th>
				<?php if ( ! $aven_slip ) : ?>
				<th class="num"><?php esc_html_e( 'قیمت واحد', 'aven' ); ?></th>
				<th class="num"><?php esc_html_e( 'مبلغ', 'aven' ); ?></th>
				<?php endif; ?>
			</tr></thead>
			<tbody>
			<?php
			$aven_n = 0;
			foreach ( $aven_items as $aven_item ) :
				$aven_n++;
				$aven_meta = wc_display_item_meta( $aven_item, array( 'echo' => false, 'before' => '', 'after' => '', 'separator' => '، ', 'autop' => false ) );
				$aven_sku  = $aven_item->get_product() ? $aven_item->get_product()->get_sku() : '';
				?>
				<tr>
					<td><?php echo esc_html( number_format_i18n( $aven_n ) ); ?></td>
					<td><?php echo esc_html( $aven_item->get_name() ); ?>
						<?php if ( $aven_meta ) : ?><small><?php echo wp_kses_post( $aven_meta ); ?></small><?php endif; ?>
						<?php if ( $aven_sku ) : ?><small class="ltr"><?php echo esc_html( $aven_sku ); ?></small><?php endif; ?>
					</td>
					<td class="num"><?php echo esc_html( number_format_i18n( $aven_item->get_quantity() ) ); ?></td>
					<?php if ( ! $aven_slip ) : ?>
					<td class="num"><?php echo esc_html( $aven_price( $order->get_item_subtotal( $aven_item, true ) ) ); ?></td>
					<td class="num"><?php echo esc_html( $aven_price( $order->get_line_subtotal( $aven_item, true ) ) ); ?></td>
					<?php endif; ?>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>
	</div>

	<?php if ( $aven_slip ) : ?>
		<?php if ( 'yes' === $order->get_meta( '_aven_gift' ) ) : ?>
			<div class="gift-card">
				<span class="lg">Aven</span>
				<?php if ( $order->get_meta( '_aven_gift_note' ) ) : ?>
					<p><?php echo esc_html( $order->get_meta( '_aven_gift_note' ) ); ?></p>
				<?php else : ?>
					<p><?php esc_html_e( 'هدیه‌ای برای شما', 'aven' ); ?></p>
				<?php endif; ?>
			</div>
		<?php endif; ?>
	<?php else : ?>
	<div class="tot">
		<div class="row"><span><?php esc_html_e( 'جمع کالاها', 'aven' ); ?></span><span><?php echo esc_html( $aven_price( (float) $order->get_subtotal() + ( $aven_tax > 0 ? (float) $order->get_cart_tax() + (float) $order->get_discount_tax() : 0 ) ) ); ?></span></div>
		<?php if ( (float) $order->get_total_discount( false ) > 0 ) : ?>
			<div class="row dis"><span><?php esc_html_e( 'تخفیف', 'aven' ); ?><?php echo $order->get_coupon_codes() ? ' (' . esc_html( strtoupper( implode( '، ', $order->get_coupon_codes() ) ) ) . ')' : ''; ?></span><span>− <?php echo esc_html( $aven_price( $order->get_total_discount( false ) ) ); ?></span></div>
		<?php endif; ?>
		<div class="row"><span><?php esc_html_e( 'ارسال', 'aven' ); ?><?php echo $order->get_shipping_method() ? ' (' . esc_html( $order->get_shipping_method() ) . ')' : ''; ?></span><span><?php echo $aven_ship > 0 ? esc_html( $aven_price( $aven_ship ) ) : esc_html__( 'رایگان', 'aven' ); ?></span></div>
		<div class="row big"><span><?php echo $order->is_paid() ? esc_html__( 'مبلغ پرداخت‌شده', 'aven' ) : esc_html__( 'مبلغ قابل پرداخت', 'aven' ); ?></span><span><?php echo esc_html( $aven_price( $order->get_total() ) ); ?></span></div>
		<?php if ( $aven_vat > 0 ) : ?>
			<?php /* translators: %s: درصد */ ?>
			<div class="row small"><span><?php echo esc_html( $aven_tax > 0 ? __( 'شامل مالیات', 'aven' ) : sprintf( __( 'شامل مالیات بر ارزش افزوده %s٪', 'aven' ), number_format_i18n( $aven_rate ) ) ); ?></span><span><?php echo esc_html( $aven_price( $aven_vat ) ); ?></span></div>
		<?php endif; ?>
		<div class="row small"><span><?php esc_html_e( 'روش پرداخت', 'aven' ); ?></span><span><?php echo esc_html( $order->get_payment_method_title() ); ?></span></div>
		<?php if ( $order->get_transaction_id() ) : ?>
			<div class="row small"><span><?php esc_html_e( 'شمارهٔ پیگیری پرداخت', 'aven' ); ?></span><span class="ltr"><?php echo esc_html( $order->get_transaction_id() ); ?></span></div>
		<?php endif; ?>
	</div>

	<?php endif; ?>

	<p class="note"><?php esc_html_e( 'از خرید شما سپاسگزاریم. Sewn with love, worn with confidence.', 'aven' ); ?></p>
</div>
</body>
</html>
