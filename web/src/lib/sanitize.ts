/**
 * پاک‌سازی HTML متن‌های ویرایشگر پنل (توضیحات محصول، برگه‌ها) پیش از ذخیره و نمایش.
 * فقط تگ‌های متنی مجازند؛ اسکریپت، iframe، رویدادها و پیوندهای javascript: حذف می‌شوند.
 */
import sanitizeHtml from "sanitize-html";

export function cleanHtml(html: string) {
  return sanitizeHtml(html || "", {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a", "hr", "table", "thead", "tbody", "tr", "th", "td"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener" }) },
  });
}
