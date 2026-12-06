"use client";
/** دکمهٔ ارسال فرم با پرسش تأیید (برای حذف و کارهای برگشت‌ناپذیر). */
export function Confirm({ text, label, className = "btn bad sm", name, value }: { text: string; label: string; className?: string; name?: string; value?: string }) {
  return (
    <button
      className={className}
      type="submit"
      name={name}
      value={value}
      onClick={(e) => {
        if (!window.confirm(text)) e.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
