/**
 * Aven — صفحهٔ محصول.
 *
 * ۱. تبدیل فهرست‌های کشویی ویژگی‌ها (سایز، رنگ و...) به دکمه، مطابق طراحی.
 *    فهرست اصلی ووکامرس پنهان می‌ماند و مقدارش همگام می‌شود، پس منطق ووکامرس دست نمی‌خورد.
 *    گزینه‌ای که با انتخاب‌های فعلی ترکیب موجود ندارد، غیرفعال و خط‌خورده می‌شود.
 * ۲. افزودن به سبد بدون بارگذاری دوبارهٔ صفحه (AJAX) و باز شدن سبد کشویی.
 *    اگر خطایی رخ دهد، فرم به روش عادی ارسال می‌شود.
 */
(function ($) {
	'use strict';
	if (!$) return;
	var cfg = window.avenProduct || { colors: {} };

	/* ---------- ۱. دکمه‌های ویژگی ---------- */
	function initSwatches($form) {
		var variations = $form.data('product_variations');
		var $selects = $form.find('.variations select');

		$selects.each(function () {
			var $sel = $(this);
			var name = $sel.attr('name') || $sel.data('attribute_name');
			var isColor = name === cfg.colorAttr;
			var $row = $sel.closest('tr');
			var $box = $('<div class="' + (isColor ? 'sw' : 'sizes') + '" role="group"></div>');
			$box.attr('aria-label', $row.find('th label').text());

			$sel.find('option').each(function () {
				var v = this.value;
				if (!v) return;
				var $b = $('<button type="button"></button>').attr('data-value', v).attr('aria-pressed', 'false');
				if (isColor) {
					$b.css('background', cfg.colors[v] || '#ccc').attr('aria-label', $(this).text()).attr('title', $(this).text());
				} else {
					$b.text($(this).text());
				}
				$box.append($b);
			});

			$sel.addClass('aven-hidden-select').attr('tabindex', '-1').attr('aria-hidden', 'true').after($box);

			$box.on('click', 'button', function () {
				if (this.disabled) return;
				var v = $(this).attr('data-value');
				$sel.val($sel.val() === v ? '' : v).trigger('change');
			});
		});

		function selections() {
			var s = {};
			$selects.each(function () { s[$(this).attr('name') || $(this).data('attribute_name')] = $(this).val(); });
			return s;
		}

		// آیا ترکیب «انتخاب‌های فعلی + این مقدار» موجود و قابل خرید است؟
		function available(attr, value) {
			if (!Array.isArray(variations)) return true; // فهرست تنوع‌ها با AJAX بارگذاری می‌شود؛ ووکامرس خودش بررسی می‌کند.
			var cur = selections();
			cur[attr] = value;
			return variations.some(function (v) {
				if (!v.is_in_stock || !v.is_purchasable) return false;
				return Object.keys(cur).every(function (k) {
					var want = cur[k], has = v.attributes[k];
					return !want || !has || has === want;
				});
			});
		}

		function refresh() {
			$selects.each(function () {
				var $sel = $(this), name = $sel.attr('name') || $sel.data('attribute_name'), val = $sel.val();
				var $row = $sel.closest('tr');
				$sel.next('.sizes, .sw').find('button').each(function () {
					var v = $(this).attr('data-value');
					$(this).attr('aria-pressed', String(v === val));
					this.disabled = !available(name, v);
				});
				// برچسب: «سایز: M»
				var $label = $row.find('th label');
				if (!$label.data('base')) $label.data('base', $label.text());
				var txt = $sel.find('option:selected').val() ? $sel.find('option:selected').text() : '';
				$label.text($label.data('base') + (txt ? ': ' + txt : ''));
			});
		}

		$form.on('woocommerce_update_variation_values reset_data found_variation', function () { setTimeout(refresh, 0); });
		$selects.on('change', refresh);
		refresh();

		// اگر سایز پیشنهادی داریم و هنوز سایزی انتخاب نشده، آن را مشخص کن (بدون انتخاب خودکار).
		var rec = $('[data-aven-rec]').attr('data-aven-rec');
		if (rec) $form.find('.sizes button[data-value="' + rec + '"]').addClass('rec');

		// پیوند راهنمای سایز کنار ردیف سایز
		var $sizeRow = $form.find('select[name="' + cfg.sizeAttr + '"]').closest('tr');
		if ($sizeRow.length && $('#aven-size-guide').length) {
			$('<button type="button" class="sg-link"></button>').text(cfg.sizeGuide).appendTo($sizeRow.find('th')).on('click', function () {
				var d = document.getElementById('aven-size-guide');
				d.open = true;
				d.scrollIntoView({ behavior: 'smooth', block: 'center' });
			});
		}
	}

	$('form.variations_form').each(function () { initSwatches($(this)); });

	/* ---------- نوار خرید ثابت در موبایل ---------- */
	var $mainBtn = $('.single_add_to_cart_button').first();
	var formEl = $mainBtn.closest('form.cart')[0];
	if (formEl && 'IntersectionObserver' in window) {
		var $bar = $('<div class="buybar" aria-hidden="true"><div class="bb-info"><span class="bb-t"></span><span class="bb-p"></span></div><button type="button" class="btn" tabindex="-1"></button></div>');
		$bar.find('.bb-t').text($('.product_title').first().text());
		$bar.find('.bb-p').html($('.summary .price').first().html() || '');
		$bar.find('button').text($mainBtn.text());
		$('body').append($bar);
		new IntersectionObserver(function (en) {
			var show = !en[0].isIntersecting && en[0].boundingClientRect.top < 0;
			$bar.toggleClass('on', show);
		}).observe(formEl);
		$bar.on('click', 'button', function () {
			if ($mainBtn.is('.disabled') || $mainBtn.prop('disabled')) {
				formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
			} else {
				$mainBtn.trigger('click');
			}
		});
		$(formEl).on('found_variation', function (e, v) { if (v && v.price_html) $bar.find('.bb-p').html(v.price_html); });
	}

	/* ---------- «موجود شد، خبرم کن» ---------- */
	$(document).on('click', '[data-notify-toggle]', function () {
		var $f = $(this).siblings('.notify-form');
		var open = $f.prop('hidden');
		$f.prop('hidden', !open);
		$(this).attr('aria-expanded', String(open));
		if (open) $f.find('input[name=mobile]').trigger('focus');
	});
	$(document).on('submit', '.notify-form', function (e) {
		e.preventDefault();
		var $f = $(this), $box = $f.closest('.notify'), $msg = $f.find('.msg');
		if (!window.avenData) return;
		var body = new URLSearchParams({
			action: 'aven_notify', nonce: avenData.nonce, product: $box.data('product'),
			variation: $f.find('[name=variation]').val() || 0, mobile: $f.find('[name=mobile]').val()
		});
		$f.find('button').prop('disabled', true);
		fetch(avenData.ajax, { method: 'POST', body: body, credentials: 'same-origin' })
			.then(function (r) { return r.json(); })
			.then(function (res) { $msg.text(res.data && res.data.message); if (res.success) $f.find('[name=mobile]').val(''); })
			.catch(function () { $msg.text('خطای شبکه؛ دوباره تلاش کنید.'); })
			.finally(function () { $f.find('button').prop('disabled', false); });
	});

	/* ---------- ۲. افزودن به سبد با AJAX ---------- */
	var params = window.wc_add_to_cart_params;
	$(document).on('submit', 'form.cart', function (e) {
		var form = this, $form = $(form);
		if (!params || !window.fetch || $form.hasClass('grouped_form') || $form.closest('.product-type-external').length) return;
		var $btn = $form.find('.single_add_to_cart_button');
		if ($btn.is('.disabled')) return; // ووکامرس خودش پیام «لطفاً گزینه‌ها را انتخاب کنید» را نشان می‌دهد.
		e.preventDefault();

		var data = new FormData(form);
		var vid = data.get('variation_id');
		var pid = (vid && vid !== '0') ? vid : (data.get('add-to-cart') || $btn.val());
		data.delete('add-to-cart');
		data.set('product_id', pid);

		// برای ارسال عادی (در صورت خطا) شناسهٔ محصول ساده در دکمه است، نه در فیلد؛ فیلد پنهان می‌سازیم.
		if (!form.querySelector('input[name="add-to-cart"]')) {
			$('<input type="hidden" name="add-to-cart">').val($btn.val()).appendTo($form);
		}

		$btn.addClass('loading').prop('disabled', true);
		fetch(params.wc_ajax_url.toString().replace('%%endpoint%%', 'add_to_cart'), { method: 'POST', body: data, credentials: 'same-origin' })
			.then(function (r) { return r.json(); })
			.then(function (res) {
				if (!res || res.error) {
					// پیام خطای ووکامرس (مثلاً موجودی کافی نیست) با ارسال عادی فرم نمایش داده می‌شود.
					form.submit();
					return;
				}
				// تکه‌های HTML از سرور خود سایت می‌آیند (همان کاری که اسکریپت خود ووکامرس می‌کند).
				Object.keys(res.fragments || {}).forEach(function (sel) {
					document.querySelectorAll(sel).forEach(function (el) { el.outerHTML = res.fragments[sel]; });
				});
				$(document.body).trigger('added_to_cart', [res.fragments, res.cart_hash, $btn]);
			})
			.catch(function () { form.submit(); })
			.finally(function () { $btn.removeClass('loading').prop('disabled', false); });
	});
})(window.jQuery);
