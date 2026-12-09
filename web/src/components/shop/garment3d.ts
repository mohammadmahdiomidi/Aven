/**
 * لباس سه‌بعدی Aven (بدون فایل؛ ساخته‌شده با کد) به سبک «مانکن نامرئی»:
 * - vest    : جلیقهٔ دوخت با کمر باریک، دامن پپلوم، چاک جلو و دکمه‌های طلایی
 * - peplum  : تاپ/کت پپلوم با آستین پفی کوتاه، یقهٔ ایستاده و کمربند
 * - jacket  : کت تویید آستین‌بلند، یقهٔ گرد، کمربند و درِ جیب
 * پارچه: تویید (بافت با رگه‌های رنگی)، کرپ ساده، یا تویید پولکی.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  BoxGeometry,
  CylinderGeometry,
  Vector2,
} from "three";

export type GarmentStyle = "vest" | "peplum" | "jacket";
export type Fabric = { name: string; base: string; flecks: string[]; kind: "tweed" | "crepe" | "sequin" };

export const FABRICS: Fabric[] = [
  { name: "تویید کرم", base: "#CFC2AA", flecks: ["#E9E1D2", "#9C8B70", "#B39C76", "#6E6352"], kind: "tweed" },
  { name: "کرپ مشکی", base: "#121110", flecks: [], kind: "crepe" },
  { name: "تویید زرشکی", base: "#5A1622", flecks: ["#7A2634", "#3A0C14", "#8E3A48", "#B79A72"], kind: "tweed" },
  { name: "تویید پولکی سرمه‌ای", base: "#161B36", flecks: ["#2A3158", "#D9D3C4", "#C8B27E"], kind: "sequin" },
  { name: "کرپ صورتی", base: "#DE9CA8", flecks: [], kind: "crepe" },
];

/** پارچه از رنگ محصول (برای نمای سه‌بعدی صفحهٔ محصول) */
export function fabricFromHex(hex: string, kind: Fabric["kind"], name = ""): Fabric {
  const c = new Color(hex);
  const shade = (k: number) => "#" + c.clone().multiplyScalar(k).getHexString();
  const lift = (k: number) => "#" + c.clone().lerp(new Color("#ffffff"), k).getHexString();
  return { name, base: hex, kind, flecks: kind === "crepe" ? [] : kind === "sequin" ? [lift(0.25), "#D9D3C4", "#C8B27E"] : [shade(0.7), lift(0.3), shade(1.15), "#B79A72"] };
}

/** بافت پارچه روی canvas: تویید = تاروپود + رگه‌های رنگی؛ پولکی = نقطه‌های براق. */
export function fabricTexture(f: Fabric) {
  const N = 512;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.fillStyle = f.base;
  g.fillRect(0, 0, N, N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (f.kind !== "crepe") {
    // تاروپود
    for (let i = 0; i < 1800; i++) {
      const x = rnd() * N;
      const y = rnd() * N;
      const vertical = rnd() > 0.5;
      g.strokeStyle = f.flecks[Math.floor(rnd() * f.flecks.length)];
      g.globalAlpha = 0.18 + rnd() * 0.32;
      g.lineWidth = 1 + rnd() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (vertical ? rnd() * 2 : 6 + rnd() * 10), y + (vertical ? 6 + rnd() * 10 : rnd() * 2));
      g.stroke();
    }
    if (f.kind === "sequin") {
      for (let i = 0; i < 420; i++) {
        g.globalAlpha = 0.5 + rnd() * 0.5;
        g.fillStyle = f.flecks[Math.floor(rnd() * f.flecks.length)];
        g.beginPath();
        g.arc(rnd() * N, rnd() * N, 1 + rnd() * 1.8, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    // کرپ: دانهٔ ریز
    for (let i = 0; i < 9000; i++) {
      g.globalAlpha = 0.05;
      g.fillStyle = rnd() > 0.5 ? "#ffffff" : "#000000";
      g.fillRect(rnd() * N, rnd() * N, 1, 1);
    }
  }
  g.globalAlpha = 1;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
function profile(rows: [number, number, number][], y: number): [number, number] {
  // rows: [y, نیم‌پهنا, نیم‌عمق] از بالا به پایین؛ منحنی Catmull-Rom برای سطح نرم بدون خط
  if (y >= rows[0][0]) return [rows[0][1], rows[0][2]];
  const n = rows.length;
  if (y <= rows[n - 1][0]) return [rows[n - 1][1], rows[n - 1][2]];
  let i = 0;
  while (i < n - 2 && y < rows[i + 1][0]) i++;
  const p0 = rows[Math.max(0, i - 1)];
  const p1 = rows[i];
  const p2 = rows[i + 1];
  const p3 = rows[Math.min(n - 1, i + 2)];
  const t = (p1[0] - y) / (p1[0] - p2[0]);
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
}

export function buildGarment(style: GarmentStyle, fabric: Fabric, quality: "low" | "high" = "high") {
  const group = new Group();
  const tex = fabricTexture(fabric);
  const cloth = new MeshPhysicalMaterial({
    color: new Color(fabric.kind === "crepe" && fabric.base < "#5" ? "#ffffff" : "#c4c4c4"),
    map: tex,
    roughness: fabric.kind === "crepe" ? 0.6 : fabric.kind === "sequin" ? 0.75 : 0.9,
    metalness: 0,
    sheen: fabric.kind === "crepe" ? 0.35 : 0.15,
    sheenColor: new Color(fabric.base).lerp(new Color("#ffffff"), 0.4),
    sheenRoughness: 0.6,
    clearcoat: 0,
    envMapIntensity: 0.45,
    side: DoubleSide,
  });
  const gold = new MeshPhysicalMaterial({ color: new Color("#C9A35E"), metalness: 1, roughness: 0.22, clearcoat: 0.6 });
  const coveredBtn = new MeshPhysicalMaterial({ color: new Color(fabric.base).multiplyScalar(0.8), roughness: 0.5, sheen: 0.4, sheenColor: new Color(fabric.base), envMapIntensity: 0.5 });

  const hem = style === "jacket" ? -0.5 : -0.62;
  const rows: [number, number, number][] = [
    [1.74, 0.17, 0.15],
    [1.64, 0.34, 0.17],
    [1.54, 0.56, 0.2],
    [1.38, 0.52, 0.26],
    [1.06, 0.47, 0.31],
    [0.72, 0.4, 0.26],
    [0.36, 0.33, 0.21],
    [0.2, 0.35, 0.22],
    ...(style === "jacket"
      ? ([[-0.1, 0.4, 0.27], [hem, 0.44, 0.3]] as [number, number, number][])
      : ([[-0.18, 0.5, 0.34], [hem, 0.62, 0.43]] as [number, number, number][])),
  ];
  const R = quality === "high" ? 110 : 70;
  const C = quality === "high" ? 140 : 90;
  const pos = new Float32Array((R + 1) * (C + 1) * 3);
  const uv = new Float32Array((R + 1) * (C + 1) * 2);
  const yTop = rows[0][0];
  const front = (th: number) => Math.max(0, Math.sin(th));
  const surf = (y: number, th: number): [number, number, number] => {
    const [a, b] = profile(rows, y);
    const f = front(th);
    // برجستگی سینه
    const bust = y < 1.25 && y > 0.75 ? Math.sin(((y - 0.75) / 0.5) * Math.PI) * 0.06 * f ** 1.5 : 0;
    // موج نرم پپلوم
    const pep = y < 0.15 && style !== "jacket" ? Math.sin(th * 7) * 0.025 * ((0.15 - y) / 0.8) : 0;
    const k = 1 + pep;
    return [Math.cos(th) * a * k, y, Math.sin(th) * (b + bust) * k];
  };
  for (let r = 0; r <= R; r++) {
    const y = lerp(yTop, hem, r / R);
    for (let c = 0; c <= C; c++) {
      const th = (c / C) * Math.PI * 2;
      const i = (r * (C + 1) + c) * 3;
      const [px, py, pz] = surf(y, th);
      pos[i] = px;
      pos[i + 1] = py;
      pos[i + 2] = pz;
      uv[(r * (C + 1) + c) * 2] = (c / C) * 2.2;
      uv[(r * (C + 1) + c) * 2 + 1] = (y + 1) * 1.1;
    }
  }
  // یقه، حلقهٔ آستین و چاک جلو: رأس‌های داخل برش روی لبهٔ برش «چسبانده» می‌شوند تا لبه صاف باشد
  // و مثلث‌هایی که مرکزشان داخل برش است حذف می‌شوند.
  const neckY = (th: number) => yTop - (style === "peplum" ? 0.02 : 0.2) * front(th) ** 3 - 0.01;
  const AT = 1.69; // بالای حلقهٔ آستین (روی شانه)
  const armBottom = (side: number) => AT - Math.max(0, (side - 0.5) / 0.5) * 0.64;
  const inArm = (y: number, th: number) => style === "vest" && y < AT && y > armBottom(Math.abs(Math.cos(th)));
  const splitW = (y: number) => (style === "vest" ? (y < 0.22 ? 0.012 + (0.22 - y) * 0.16 : -1) : style === "jacket" ? 0.012 : -1);
  const inSplit = (y: number, th: number) => Math.abs(th - Math.PI / 2) < splitW(y);
  const cut = new Uint8Array((R + 1) * (C + 1));
  for (let r = 0; r <= R; r++) {
    for (let c = 0; c <= C; c++) {
      const i = (r * (C + 1) + c) * 3;
      const th = (c / C) * Math.PI * 2;
      let y = pos[i + 1];
      if (y > neckY(th) || inArm(y, th) || inSplit(y, th)) cut[r * (C + 1) + c] = 1;
      const ny = neckY(th);
      if (y > ny) y = ny;
      if (inArm(y, th)) y = AT - y < y - armBottom(Math.abs(Math.cos(th))) ? AT : armBottom(Math.abs(Math.cos(th)));
      let t2 = th;
      if (inSplit(y, th)) t2 = Math.PI / 2 + Math.sign(th - Math.PI / 2 || 1) * splitW(y);
      if (y !== pos[i + 1] || t2 !== th) {
        const [px, py, pz] = surf(y, t2);
        pos[i] = px;
        pos[i + 1] = py;
        pos[i + 2] = pz;
      }
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const a0 = r * (C + 1) + c;
      const b0 = a0 + 1;
      const a1 = a0 + C + 1;
      const b1 = a1 + 1;
      // هر مثلثی که دست‌کم یک رأس بیرون برش دارد می‌ماند (رأس‌های داخل روی لبه نشسته‌اند)
      if (!(cut[a0] && cut[a1] && cut[b0])) idx.push(a0, a1, b0);
      if (!(cut[b0] && cut[a1] && cut[b1])) idx.push(b0, a1, b1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("uv", new BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const body = new Mesh(geo, cloth);
  group.add(body);
  const base = pos.slice();

  // سطح بدن در زاویهٔ جلو برای جای دکمه‌ها
  const frontZ = (y: number) => {
    const [, b] = profile(rows, y);
    const bust = y < 1.25 && y > 0.75 ? Math.sin(((y - 0.75) / 0.5) * Math.PI) * 0.06 : 0;
    return b + bust;
  };

  // دکمه‌ها
  const btnYs = style === "vest" ? [1.42, 1.08, 0.74, 0.38] : style === "peplum" ? [1.62, 1.42, 1.2, 0.98, 0.76, 0.54, 0.3, 0.05] : [1.5, 1.16, 0.82, 0.48];
  btnYs.forEach((y, n) => {
    const z = frontZ(y) + 0.012;
    if (style === "peplum") {
      const b = new Mesh(new SphereGeometry(0.035, 16, 12), coveredBtn);
      b.scale.z = 0.6;
      b.position.set(0, y, z);
      group.add(b);
    } else {
      // دکمهٔ فلزی طلایی با حلقهٔ برجسته (سبک «صدف/جواهری»)
      const g = new Group();
      const dome = new Mesh(new SphereGeometry(0.055, 20, 14), gold);
      dome.scale.z = 0.45;
      const ring = new Mesh(new TorusGeometry(0.052, 0.012, 10, 28), gold);
      g.add(dome, ring);
      g.position.set(0, y, z);
      g.rotation.z = n * 0.7;
      group.add(g);
    }
  });

  // آستین‌ها
  const sleeveMat = cloth;
  if (style === "peplum") {
    for (const s of [-1, 1]) {
      const pts = [new Vector2(0.17, 0.0), new Vector2(0.24, -0.1), new Vector2(0.25, -0.25), new Vector2(0.2, -0.38), new Vector2(0.17, -0.42)];
      const puff = new Mesh(new LatheGeometry(pts, quality === "high" ? 40 : 24), sleeveMat);
      puff.position.set(s * 0.5, 1.5, 0);
      puff.rotation.z = s * 0.42;
      group.add(puff);
    }
  }
  if (style === "jacket") {
    for (const s of [-1, 1]) {
      const arm = new Mesh(new CylinderGeometry(0.16, 0.12, 1.55, quality === "high" ? 32 : 20, 1, true), sleeveMat);
      arm.position.set(s * 0.66, 0.78, 0.02);
      arm.rotation.z = s * 0.16;
      group.add(arm);
    }
  }
  // یقهٔ ایستاده
  if (style === "peplum") {
    const collar = new Mesh(new CylinderGeometry(0.17, 0.18, 0.1, 40, 1, true), cloth);
    collar.position.y = yTop + 0.04;
    collar.scale.z = 0.9;
    group.add(collar);
  }
  // کمربند
  if (style !== "vest") {
    const [a, b] = profile(rows, 0.3);
    const belt = new Mesh(new CylinderGeometry(1, 1, 0.08, 64, 1, true), cloth);
    belt.scale.set(a + 0.012, 1, b + 0.012);
    belt.position.y = 0.3;
    group.add(belt);
    const buckle = new Mesh(new BoxGeometry(0.16, 0.12, 0.03), style === "jacket" ? cloth : gold);
    buckle.position.set(0, 0.3, b + 0.03);
    group.add(buckle);
  }
  // درِ جیب
  if (style !== "peplum") {
    for (const s of [-1, 1]) {
      const y = style === "jacket" ? 1.2 : 0.05;
      const flap = new Mesh(new BoxGeometry(0.24, 0.07, 0.015), cloth);
      const th = Math.PI / 2 - s * 0.55;
      const [a, b] = profile(rows, y);
      flap.position.set(Math.cos(th) * a, y, Math.sin(th) * b + 0.01);
      flap.rotation.y = -Math.cos(th) * 0.8;
      group.add(flap);
    }
  }

  return {
    group,
    /** تکان آرام پپلوم (فقط بخش زیر کمر) */
    tick(t: number, sway = 0) {
      if (style === "jacket") return;
      const p = geo.attributes.position as BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const y = base[i * 3 + 1];
        if (y > 0.15) continue;
        const below = (0.15 - y) / 0.8;
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        const th = Math.atan2(z, x);
        const w = 1 + Math.sin(th * 7 + t * 1.2) * 0.02 * below;
        p.setXYZ(i, x * w + sway * below * below * 0.08, y, z * w);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
    dispose() {
      group.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
      });
      tex.dispose();
      cloth.dispose();
      gold.dispose();
      coveredBtn.dispose();
    },
  };
}
