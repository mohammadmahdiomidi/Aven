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

	// پیام کوتاه پایین صفحه
	var toastEl = document.getElementById('aven-toast'), toastTimer;
	function toast(msg) {
		if (!toastEl) return;
		toastEl.textContent = msg;
		toastEl.classList.add('on');
		clearTimeout(toastTimer);
		toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2400);
	}
	window.avenToast = toast;

	// علاقه‌مندی‌ها: هر دکمه‌ای با data-aven-wish (کارت، صفحهٔ محصول، حساب من)
	document.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-aven-wish]');
		if (!btn || !window.avenData || !window.fetch) return;
		e.preventDefault();
		var id = btn.getAttribute('data-aven-wish');
		var body = new URLSearchParams({ action: 'aven_wishlist', nonce: avenData.nonce, id: id });
		btn.disabled = true;
		fetch(avenData.ajax, { method: 'POST', body: body, credentials: 'same-origin' })
			.then(function (r) { return r.json(); })
			.then(function (res) {
				if (!res.success) throw new Error();
				document.querySelectorAll('[data-aven-wish="' + id + '"]').forEach(function (b) {
					b.setAttribute('aria-pressed', String(res.data.on));
				});
				toast(res.data.message);
				// در «حساب من > علاقه‌مندی‌ها» کارت حذف‌شده برداشته شود.
				var card = btn.closest('.wishlist-grid .pc');
				if (card && !res.data.on) card.remove();
			})
			.catch(function () { toast('خطا؛ دوباره تلاش کنید'); })
			.finally(function () { btn.disabled = false; });
	});

	// ظاهر شدن نرم بخش‌ها هنگام اسکرول. فقط چیزهایی که هنگام بارگذاری پایین‌تر از صفحه‌اند پنهان می‌شوند،
	// پس چیزی چشمک نمی‌زند؛ بدون جاوااسکریپت یا با «کاهش حرکت» در سیستم‌عامل، همه‌چیز عادی نمایش داده می‌شود.
	var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (!calm && 'IntersectionObserver' in window) {
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
			});
		}, { rootMargin: '0px 0px -8% 0px' });
		var targets = document.querySelectorAll('.sh, .cats .cat, ul.products li.pc, .edit .fig, .edit .tx, .svc > div, .news .w > div, .cat-banner, .acc-list, .related, .upsells');
		targets.forEach(function (el, i) {
			if (el.getBoundingClientRect().top > window.innerHeight) {
				el.classList.add('rv');
				if (el.matches('li.pc, .cat, .svc > div')) el.style.transitionDelay = ((i % 4) * 80) + 'ms';
				io.observe(el);
			}
		});
	}

	// حرکت آرام تصویر هیرو هنگام اسکرول (فقط دسکتاپ).
	var heroFig = document.querySelector('.hero .fig');
	if (heroFig && !calm && window.innerWidth > 820) {
		var ticking = false;
		window.addEventListener('scroll', function () {
			if (ticking) return;
			ticking = true;
			requestAnimationFrame(function () {
				var y = Math.min(window.scrollY, 900);
				heroFig.style.transform = 'translate3d(0,' + (y * 0.12).toFixed(1) + 'px,0)';
				ticking = false;
			});
		}, { passive: true });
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
