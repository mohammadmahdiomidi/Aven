/**
 * مهر Aven برای فاکتور: دایره‌ای، با «AVEN COLLECTION» و نشانی سایت دور آن، «Aven» در وسط
 * و «پرداخت شد» + تاریخ سفارش. جوهر کمی ناصاف (فیلتر SVG) تا شبیه مهر واقعی باشد.
 * رنگ و متن پایین از پنل › تنظیمات › فاکتور؛ اگر عکس مهر رسمی بارگذاری شود، همان نمایش داده می‌شود.
 */
export function Stamp({ color = "#7A6A48", date = "", bottom = "aven-collection.com", label = "پرداخت شد", size = 172, rotate = -9, id = "s" }: { color?: string; date?: string; bottom?: string; label?: string; size?: number; rotate?: number; id?: string }) {
  const f = `ink-${id}`;
  return (
    <svg className="aven-stamp" width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`مهر Aven Collection — ${label} ${date}`} style={{ transform: `rotate(${rotate}deg)` }}>
      <defs>
        <filter id={f} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" result="d" />
          <feComponentTransfer in="n" result="speck"><feFuncA type="discrete" tableValues="1 1 1 1 1 1 1 0.75 1 1" /></feComponentTransfer>
          <feComposite in="d" in2="speck" operator="in" />
        </filter>
        <path id={`${f}-top`} d="M 30 100 A 70 70 0 0 1 170 100" />
        <path id={`${f}-bot`} d="M 26 100 A 74 74 0 0 0 174 100" />
      </defs>
      <g fill="none" stroke={color} filter={`url(#${f})`} opacity="0.95">
        <circle cx="100" cy="100" r="95" strokeWidth="3.6" />
        <circle cx="100" cy="100" r="88" strokeWidth="1" />
        <circle cx="100" cy="100" r="56" strokeWidth="1.2" />
        <g fill={color} stroke="none">
          <text fontFamily="Jost, Vazirmatn, sans-serif" fontSize="14" fontWeight="600" letterSpacing="4" textAnchor="middle">
            <textPath href={`#${f}-top`} startOffset="50%">AVEN COLLECTION</textPath>
          </text>
          <text fontFamily="Jost, Vazirmatn, sans-serif" fontSize="10.5" fontWeight="500" letterSpacing="1.4" textAnchor="middle" dominantBaseline="hanging">
            <textPath href={`#${f}-bot`} startOffset="50%">{bottom}</textPath>
          </text>
          <text x="23" y="104" fontSize="11" textAnchor="middle">✦</text>
          <text x="177" y="104" fontSize="11" textAnchor="middle">✦</text>
          <text x="100" y="101" fontFamily="'Cormorant Garamond', Georgia, serif" fontStyle="italic" fontWeight="600" fontSize="40" textAnchor="middle">Aven</text>
          <text x="100" y="121" fontFamily="Vazirmatn, Tahoma, sans-serif" fontSize="13.5" fontWeight="700" textAnchor="middle" direction="rtl">{label}</text>
          {date && <text x="100" y="138" fontFamily="Vazirmatn, Tahoma, sans-serif" fontSize="11.5" fontWeight="500" textAnchor="middle" direction="rtl">{date}</text>}
        </g>
        <line x1="74" y1="108" x2="126" y2="108" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
