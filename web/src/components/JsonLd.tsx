/** داده‌های ساختاریافته برای گوگل (schema.org). «<» برای امنیت escape می‌شود. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
