import type { ReactElement } from "react";

export const HERO_ARTS = ["monogram", "arch", "silk", "form"] as const; // «3d» جداگانه در Hero3D.tsx
export type HeroArtName = (typeof HERO_ARTS)[number];

const G = "#B9A77F";
const IV = "#F4EFE6";

/** گرادیان طلایی مشترک (روشن‌تر وسط، مثل برق فلز). */
function Gold({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#7A6A48" />
      <stop offset=".38" stopColor="#E9DDB8" />
      <stop offset=".62" stopColor="#B9A77F" />
      <stop offset="1" stopColor="#6E5F40" />
    </linearGradient>
  );
}

function Spark({ x, y, r, o = 1 }: { x: number; y: number; r: number; o?: number }) {
  const q = r * 0.22;
  return <path d={`M${x} ${y - r}Q${x + q} ${y - q} ${x + r} ${y}Q${x + q} ${y + q} ${x} ${y + r}Q${x - q} ${y + q} ${x - r} ${y}Q${x - q} ${y - q} ${x} ${y - r}Z`} fill={G} opacity={o} />;
}

/** مونوگرام: حرف A ایتالیک طلایی در دو حلقهٔ نازک با نوشتهٔ دور. */
function Monogram() {
  return (
    <>
      <defs>
        <Gold id="hg" />
        <radialGradient id="hglow"><stop offset="0" stopColor={G} stopOpacity=".22" /><stop offset="1" stopColor={G} stopOpacity="0" /></radialGradient>
        <path id="hring" d="M200 268m-176 0a176 176 0 1 1 352 0a176 176 0 1 1-352 0" />
      </defs>
      <circle cx="200" cy="268" r="230" fill="url(#hglow)" />
      <circle cx="200" cy="268" r="152" stroke="url(#hg)" strokeWidth="1.2" />
      <circle cx="200" cy="268" r="144" stroke={G} strokeWidth=".5" strokeOpacity=".45" />
      <circle cx="200" cy="268" r="198" stroke={G} strokeWidth=".5" strokeOpacity=".3" />
      <text fontFamily="Italiana, serif" fontSize="11" letterSpacing="7.2" fill={G} opacity=".85">
        <textPath href="#hring">AVEN · COLLECTION · HAUTE ÉLÉGANCE · AVEN · COLLECTION · HAUTE ÉLÉGANCE ·</textPath>
      </text>
      <text x="203" y="352" textAnchor="middle" fontFamily="'Cormorant Garamond', serif" fontStyle="italic" fontWeight="300" fontSize="250" fill="url(#hg)">A</text>
      <path d="M150 384h100" stroke={G} strokeWidth=".6" strokeOpacity=".6" />
      <Spark x={200} y={116} r={7} />
      <Spark x={200} y={420} r={5} o={0.7} />
      <Spark x={346} y={92} r={9} o={0.8} />
      <Spark x={58} y={444} r={6} o={0.6} />
    </>
  );
}

/** طاق آرت‌دکو: قاب پنجرهٔ بوتیک با پرتوهای بادبزنی و نام برند. */
function Arch() {
  const rays = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI + (Math.PI * (i + 1)) / 14;
    return `M${200 + 46 * Math.cos(a)} ${232 + 46 * Math.sin(a)}L${200 + 96 * Math.cos(a)} ${232 + 96 * Math.sin(a)}`;
  }).join("");
  return (
    <>
      <defs>
        <Gold id="hg" />
        <radialGradient id="hglow" cx=".5" cy=".55" r=".5"><stop offset="0" stopColor="#E9DDB8" stopOpacity=".2" /><stop offset="1" stopColor={G} stopOpacity="0" /></radialGradient>
        <radialGradient id="hfloor" cx=".5" cy="0" r=".5" gradientTransform="matrix(1 0 0 .3 0 0)"><stop offset="0" stopColor="#E9DDB8" stopOpacity=".22" /><stop offset="1" stopColor={G} stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M96 470V232A104 104 0 0 1 304 232V470Z" fill="url(#hglow)" />
      <path d="M80 470V232A120 120 0 0 1 320 232V470" stroke="url(#hg)" strokeWidth="1.4" />
      <path d="M96 470V232A104 104 0 0 1 304 232V470" stroke={G} strokeWidth=".6" strokeOpacity=".55" />
      <path d="M154 232A46 46 0 0 1 246 232" stroke={G} strokeWidth=".8" />
      <path d={rays} stroke={G} strokeWidth=".6" strokeOpacity=".6" />
      <path d="M96 232H304" stroke={G} strokeWidth=".6" strokeOpacity=".55" />
      <text x="200" y="338" textAnchor="middle" fontFamily="'Cormorant Garamond', serif" fontStyle="italic" fontWeight="300" fontSize="72" fill={IV}>Aven</text>
      <text x="203" y="368" textAnchor="middle" fontFamily="Italiana, serif" fontSize="11" letterSpacing="9" fill={G}>COLLECTION</text>
      <path d="M172 392h56" stroke={G} strokeWidth=".6" />
      <Spark x={200} y={392} r={4} />
      <path d="M40 470H360" stroke="url(#hg)" strokeWidth="1" />
      <rect x="0" y="471" width="400" height="49" fill="url(#hfloor)" />
      <path d="M70 470v-10h20v10M310 470v-10h20v10" stroke={G} strokeWidth=".6" />
      <Spark x={344} y={118} r={8} o={0.75} />
      <Spark x={60} y={160} r={5} o={0.55} />
    </>
  );
}

/** ابریشم: یک نوار پارچهٔ ساتن که با پیچ و برق شامپاینی پایین می‌آید. */
function Silk() {
  return (
    <>
      <defs>
        <linearGradient id="sf" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6E5F40" />
          <stop offset=".22" stopColor="#E9DDB8" />
          <stop offset=".34" stopColor="#B9A77F" />
          <stop offset=".5" stopColor="#5A4D34" />
          <stop offset=".64" stopColor="#F4EAD0" />
          <stop offset=".78" stopColor="#A8966D" />
          <stop offset="1" stopColor="#3A3224" />
        </linearGradient>
        <linearGradient id="sb" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B251B" />
          <stop offset=".45" stopColor="#7A6A48" />
          <stop offset=".6" stopColor="#C9B98F" />
          <stop offset="1" stopColor="#2B251B" />
        </linearGradient>
        <linearGradient id="sfade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".12" stopColor="#fff" />
          <stop offset=".86" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="sm"><rect width="400" height="520" fill="url(#sfade)" /></mask>
        <radialGradient id="hglow" cx=".55" cy=".45" r=".5"><stop offset="0" stopColor={G} stopOpacity=".16" /><stop offset="1" stopColor={G} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="400" height="520" fill="url(#hglow)" />
      <g mask="url(#sm)">
        <path d="M300 -10C330 80 250 150 210 220C170 290 230 360 190 430C170 470 120 500 90 540L160 540C200 500 240 470 262 420C300 340 250 280 282 210C312 140 380 80 360 -10Z" fill="url(#sb)" />
        <path d="M230 -10C270 70 190 140 150 210C110 280 160 350 130 420C112 462 70 500 40 540L120 540C160 500 196 466 214 420C246 340 200 280 232 212C262 146 330 70 300 -10Z" fill="url(#sf)" />
        <g stroke={IV} strokeOpacity=".28" strokeWidth=".8">
          <path d="M262 -10C296 74 218 144 180 214C142 284 194 354 164 424C146 466 104 504 76 540" />
        </g>
      </g>
      <Spark x={316} y={190} r={9} />
      <Spark x={92} y={150} r={5} o={0.65} />
      <Spark x={300} y={420} r={4} o={0.5} />
    </>
  );
}

/** طرح خطی قدیمی (مانکن). */
function Form() {
  return (
    <>
      <g stroke={G} strokeWidth="1.4"><path d="M200 470V505M150 512l50-10 50 10" /><circle cx="200" cy="42" r="7" /><path d="M200 49v14" /></g>
      <g stroke={IV} strokeWidth="1.4">
        <path d="M162 70Q200 60 238 70Q260 120 247 168Q240 196 250 214L150 214Q160 196 153 168Q140 120 162 70Z" />
        <path d="M176 66Q200 96 224 66" />
        <path d="M150 214Q126 320 92 468Q200 490 308 468Q274 320 250 214" />
        <path d="M150 214Q200 226 250 214" />
        <g strokeOpacity=".55"><path d="M176 222Q160 340 136 474" /><path d="M200 226Q198 350 200 482" /><path d="M224 222Q240 340 264 474" /><path d="M160 120Q200 132 240 120" /></g>
      </g>
      <g stroke={G} strokeWidth="1.2"><path d="M330 110l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" /><path d="M70 300l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" /></g>
    </>
  );
}

const ARTS: Record<HeroArtName, () => ReactElement> = { monogram: Monogram, arch: Arch, silk: Silk, form: Form };

/** تصویر هیرو وقتی در پنل عکس/فیلم گذاشته نشده؛ طرح از پنل انتخاب می‌شود. */
export function HeroArt({ name = "arch" }: { name?: string }) {
  const key = (HERO_ARTS as readonly string[]).includes(name) ? (name as HeroArtName) : "arch";
  const Body = ARTS[key];
  return (
    <svg viewBox="0 0 400 520" preserveAspectRatio={key === "silk" ? "xMidYMid slice" : key === "form" ? "xMidYMax meet" : "xMidYMid meet"} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ zIndex: 2, direction: "ltr" }}>
      <Body />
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
