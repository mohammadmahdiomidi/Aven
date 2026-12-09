-- سه‌بعدی کنار گذاشته شد (نسخهٔ ۲.۳.۰): نمای سه‌بعدی و مدل GLB محصولات خاموش،
-- عکس‌های رندر سه‌بعدی از محصولات نمونه برداشته می‌شوند (فقط عکس‌های واقعی photo-* می‌مانند)
-- و نمونهٔ بدون عکس واقعی («مهتاب») پیش‌نویس می‌شود.
UPDATE "products" SET "look3d" = '', "model_id" = NULL, "model_ios_id" = NULL;--> statement-breakpoint
UPDATE "products" p SET "images" = COALESCE((
  SELECT jsonb_agg(e.value ORDER BY e.ordinality)
  FROM jsonb_array_elements(p."images") WITH ORDINALITY AS e(value, ordinality)
  JOIN "media" m ON m."id" = (e.value)::int
  WHERE m."original_name" LIKE 'photo-%'
), '[]'::jsonb)
WHERE p."slug" IN ('sadaf-tweed-vest', 'yaghoot-peplum-tweed', 'setareh-sequin-tweed-jacket', 'shab-crepe-peplum', 'roz-crepe-vest', 'negar-black-jacket');--> statement-breakpoint
UPDATE "products" SET "status" = 'draft' WHERE "slug" = 'mahtab-tweed-jacket';
