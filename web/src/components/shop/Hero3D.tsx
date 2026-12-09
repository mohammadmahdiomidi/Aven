"use client";
/**
 * هیروی سه‌بعدی: تا آماده شدن صحنه (یا اگر دستگاه WebGL ندارد / «کاهش حرکت» روشن است / حالت کم‌مصرف داده)
 * همان طرح طاق SVG نشان داده می‌شود؛ three.js فقط در صفحهٔ اول و جدا بارگیری می‌شود.
 */
import { useEffect, useRef, useState } from "react";

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

type Kind = "hero" | "ribbon" | "giftbox" | "card" | "gown" | "garment";

export function Hero3DView({
  children,
  kind = "hero",
  label,
  sub,
  className = "",
  garment,
  caption = false,
}: {
  children?: React.ReactNode;
  kind?: Kind;
  label?: string;
  sub?: string;
  className?: string;
  /** لباس سه‌بعدی: مدل، رنگ و جنس پارچه، چرخش بین پارچه‌ها */
  garment?: { style?: "vest" | "peplum" | "jacket"; hex?: string; kind?: "tweed" | "crepe" | "sequin"; cycle?: boolean };
  caption?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [fabricName, setFabricName] = useState("");
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData || !webglOk()) return;
    let scene: { dispose: () => void } | null = null;
    let dead = false;
    const start = () =>
      document.documentElement.dataset.motion === "off"
        ? undefined
        : (kind === "hero"
            ? import("./hero3d-scene").then(({ mountHero3D }) => (dead ? null : mountHero3D(el, { onReady: () => setReady(true) })))
            : Promise.all([import("./scenes3d"), import("./garment3d")]).then(([{ mountScene }, { fabricFromHex }]) =>
                dead
                  ? null
                  : mountScene(kind, el, {
                      label,
                      sub,
                      style: garment?.style,
                      fabric: garment?.hex ? fabricFromHex(garment.hex, garment.kind ?? "tweed") : undefined,
                      cycle: garment?.cycle,
                      onFabric: caption ? setFabricName : undefined,
                      onReady: () => setReady(true),
                    }),
              )
          )
            .then((sc) => {
              scene = sc;
            })
            .catch(() => {});
    // پس از نمایش اول صفحه، تا LCP کند نشود
    const id = globalThis.setTimeout(start, 350);
    return () => {
      dead = true;
      globalThis.clearTimeout(id);
      scene?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, garment?.hex, garment?.style, garment?.kind]);
  return (
    <div className={`h3d${ready ? " on" : ""} ${className}`}>
      {children && <div className="h3d-fallback">{children}</div>}
      <div className="h3d-stage" ref={host} />
      {caption && ready && fabricName && <span className="h3d-cap" key={fabricName}>{fabricName}</span>}
    </div>
  );
}
