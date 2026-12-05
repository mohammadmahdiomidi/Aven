/**
 * Aven — پیشخوان، ویرایش محصول: انتخاب عکس‌های ۳۶۰، فیلم و مدل سه‌بعدی از کتابخانهٔ رسانه (inc/media.php).
 */
(function ($) {
	'use strict';
	if (!window.wp || !wp.media) return;

	$(document).on('click', '[data-aven-pick]', function (e) {
		e.preventDefault();
		var type = $(this).data('aven-pick');
		var target = $(this).data('target');

		if (type === 'spin') {
			var frame = wp.media({ title: 'عکس‌های چرخش ۳۶۰ درجه', button: { text: 'انتخاب' }, multiple: 'add', library: { type: 'image' } });
			frame.on('open', function () {
				var sel = frame.state().get('selection');
				($('#_aven_spin').val() || '').split(',').filter(Boolean).forEach(function (id) {
					var a = wp.media.attachment(id); a.fetch(); sel.add(a);
				});
			});
			frame.on('select', function () {
				var items = frame.state().get('selection').toJSON();
				items.sort(function (a, b) { return (a.filename || '').localeCompare(b.filename || '', undefined, { numeric: true }); });
				$('#_aven_spin').val(items.map(function (a) { return a.id; }).join(','));
				var $p = $('.aven-spin-preview').empty();
				items.slice(0, 12).forEach(function (a) {
					var src = (a.sizes && a.sizes.thumbnail ? a.sizes.thumbnail.url : a.url);
					$('<img width="40" height="50" alt="">').attr('src', src).appendTo($p);
				});
				$p.append($('<em>').text(' ' + items.length + ' عکس'));
			});
			frame.open();
			return;
		}

		var lib = type === 'video' ? { type: 'video' } : {};
		var f = wp.media({ title: type === 'video' ? 'فیلم محصول' : 'فایل مدل سه‌بعدی', button: { text: 'انتخاب' }, multiple: false, library: lib });
		f.on('select', function () {
			var a = f.state().get('selection').first().toJSON();
			$('#' + target).val(a.url).trigger('change');
		});
		f.open();
	});

	$(document).on('click', '[data-aven-clear]', function (e) {
		e.preventDefault();
		$('#' + $(this).data('aven-clear')).val('');
		$('.aven-spin-preview').empty();
	});
})(jQuery);
