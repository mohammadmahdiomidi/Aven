/**
 * Aven — ورود با موبایل (inc/otp.php). دو مرحله: شماره → کد.
 */
(function () {
	'use strict';
	var box = document.getElementById('aven-otp');
	if (!box || !window.avenData || !window.fetch) return;

	var stepMobile = box.querySelector('[data-step="mobile"]');
	var stepCode = box.querySelector('[data-step="code"]');
	var msg = box.querySelector('.msg');
	var mobile = '';

	function post(action, data) {
		var body = new URLSearchParams(Object.assign({ action: action, nonce: avenData.nonce }, data));
		return fetch(avenData.ajax, { method: 'POST', body: body, credentials: 'same-origin' })
			.then(function (r) { return r.json(); });
	}
	function say(text) { msg.textContent = text || ''; }
	function busy(form, on) { form.querySelectorAll('button').forEach(function (b) { b.disabled = on; }); }

	stepMobile.addEventListener('submit', function (e) {
		e.preventDefault();
		mobile = stepMobile.mobile.value.trim();
		busy(stepMobile, true);
		say('');
		post('aven_otp_send', { mobile: mobile })
			.then(function (res) {
				say(res.data && res.data.message);
				if (res.success) {
					stepMobile.hidden = true;
					stepCode.hidden = false;
					stepCode.code.value = '';
					stepCode.code.focus();
				}
			})
			.catch(function () { say('خطای شبکه؛ دوباره تلاش کنید.'); })
			.finally(function () { busy(stepMobile, false); });
	});

	stepCode.addEventListener('submit', function (e) {
		e.preventDefault();
		busy(stepCode, true);
		post('aven_otp_verify', { mobile: mobile, code: stepCode.code.value.trim(), redirect: box.getAttribute('data-redirect') || '' })
			.then(function (res) {
				if (res.success) {
					say('خوش آمدید…');
					window.location.href = res.data.redirect;
					return;
				}
				say(res.data && res.data.message);
				busy(stepCode, false);
			})
			.catch(function () { say('خطای شبکه؛ دوباره تلاش کنید.'); busy(stepCode, false); });
	});

	// ارسال خودکار وقتی ۶ رقم وارد شد
	stepCode.code.addEventListener('input', function () {
		var v = stepCode.code.value.replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/\D/g, '');
		stepCode.code.value = v.slice(0, 6);
		if (v.length === 6) stepCode.requestSubmit();
	});

	box.querySelector('[data-otp-back]').addEventListener('click', function () {
		stepCode.hidden = true;
		stepMobile.hidden = false;
		say('');
		stepMobile.mobile.focus();
	});
})();
