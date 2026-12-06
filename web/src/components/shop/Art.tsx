/** تصویرهای خطی برند (هیرو و جعبهٔ هدیه) وقتی در پنل عکس/فیلم گذاشته نشده. */
export function HeroArt() {
  return (
    <svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMax meet" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ zIndex: 2 }}>
      <g stroke="#B9A77F" strokeWidth="1.4"><path d="M200 470V505M150 512l50-10 50 10" /><circle cx="200" cy="42" r="7" /><path d="M200 49v14" /></g>
      <g stroke="#F4EFE6" strokeWidth="1.4">
        <path d="M162 70Q200 60 238 70Q260 120 247 168Q240 196 250 214L150 214Q160 196 153 168Q140 120 162 70Z" />
        <path d="M176 66Q200 96 224 66" />
        <path d="M150 214Q126 320 92 468Q200 490 308 468Q274 320 250 214" />
        <path d="M150 214Q200 226 250 214" />
        <g strokeOpacity=".55"><path d="M176 222Q160 340 136 474" /><path d="M200 226Q198 350 200 482" /><path d="M224 222Q240 340 264 474" /><path d="M160 120Q200 132 240 120" /></g>
      </g>
      <g stroke="#B9A77F" strokeWidth="1.2"><path d="M330 110l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" /><path d="M70 300l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" /></g>
    </svg>
  );
}

export function GiftArt() {
  return (
    <svg viewBox="0 0 460 360" style={{ direction: "ltr" }} aria-hidden="true">
      <ellipse cx="230" cy="326" rx="190" ry="12" fill="#1A1A1A" opacity=".12" />
      <rect x="70" y="150" width="320" height="172" fill="#111" />
      <rect x="60" y="112" width="340" height="44" fill="#1d1d1d" />
      <rect x="60" y="154" width="340" height="3" fill="#000" opacity=".4" />
      <rect x="216" y="156" width="28" height="166" fill="#B9A77F" />
      <text x="196" y="142" textAnchor="end" fontFamily="Cormorant Garamond" fontStyle="italic" fontSize="26" fill="#F4EFE6">Aven</text>
      <text x="206" y="138" fontFamily="Italiana" fontSize="9" letterSpacing="4" fill="#B9A77F">COLLECTION</text>
      <g transform="rotate(-8 340 90)"><rect x="276" y="40" width="128" height="88" fill="#FBF9F4" /><rect x="284" y="48" width="112" height="72" fill="none" stroke="#B9A77F" /><text x="340" y="90" textAnchor="middle" fontFamily="Cormorant Garamond" fontStyle="italic" fontSize="22" fill="#1A1A1A">Aven</text></g>
    </svg>
  );
}
