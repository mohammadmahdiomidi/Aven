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

export function Hero3DView({ children }: { children: React.ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData || !webglOk()) return;
    let scene: { dispose: () => void } | null = null;
    let dead = false;
    const start = () =>
      document.documentElement.dataset.motion === "off" ? undefined : import("./hero3d-scene")
        .then(({ mountHero3D }) => {
          if (dead) return;
          scene = mountHero3D(el, { onReady: () => setReady(true) });
        })
        .catch(() => {});
    // پس از نمایش اول صفحه، تا LCP کند نشود
    const id = globalThis.setTimeout(start, 350);
    return () => {
      dead = true;
      globalThis.clearTimeout(id);
      scene?.dispose();
    };
  }, []);
  return (
    <div className={`h3d${ready ? " on" : ""}`}>
      <div className="h3d-fallback">{children}</div>
      <div className="h3d-stage" ref={host} />
    </div>
  );
}
