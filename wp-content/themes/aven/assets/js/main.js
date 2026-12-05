/**
 * Aven — رفتار رابط کاربری.
 *   - باز و بسته کردن سبد کشویی (دکمهٔ سبد، پس‌زمینه، دکمهٔ بستن، کلید Esc)
 *   - باز شدن خودکار سبد بعد از «افزودن به سبد» با AJAX ووکامرس
 *   - نمایش و پنهان کردن نوار جست‌وجو
 * بدون وابستگی؛ رویدادهای ووکامرس با jQuery فرستاده می‌شوند، پس اگر jQuery بود به آن هم گوش می‌دهیم.
 */
(function () {
	'use strict';

	var drawer = document.getElementById('aven-drawer');
	var veil = document.getElementById('aven-veil');
	var openBtn = document.getElementById('aven-bag-open');

	function setDrawer(open) {
		if (!drawer) {
			// در صفحهٔ سبد و تسویه‌حساب کشو نداریم؛ دکمهٔ سبد به صفحهٔ سبد می‌رود.
			if (open && window.wc_add_to_cart_params && window.wc_add_to_cart_params.cart_url) {
				window.location.href = window.wc_add_to_cart_params.cart_url;
			}
			return;
		}
		drawer.classList.toggle('on', open);
		drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
		if (veil) veil.hidden = !open;
		document.body.classList.toggle('drawer-open', open);
		if (open) {
			var close = drawer.querySelector('[data-aven-close]');
			if (close) close.focus();
		} else if (openBtn) {
			openBtn.focus({ preventScroll: true });
		}
	}

	if (openBtn) openBtn.addEventListener('click', function () { setDrawer(true); });
	if (veil) veil.addEventListener('click', function () { setDrawer(false); });
	document.addEventListener('click', function (e) {
		if (e.target.closest('[data-aven-close]')) setDrawer(false);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape' && drawer && drawer.classList.contains('on')) setDrawer(false);
	});

	if (window.jQuery) {
		window.jQuery(document.body).on('added_to_cart', function () { setDrawer(true); });
	}

	// جست‌وجو
	var sBtn = document.getElementById('aven-search-toggle');
	var sBar = document.getElementById('aven-search');
	if (sBtn && sBar) {
		sBtn.addEventListener('click', function () {
			var open = sBar.hidden;
			sBar.hidden = !open;
			sBtn.setAttribute('aria-expanded', String(open));
			if (open) sBar.querySelector('input[type=search]').focus();
		});
	}
})();
