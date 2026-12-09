/**
 * صحنه‌های سه‌بعدی کوچک صفحه‌ها (three.js) با زبان بصری مشترک Aven: طلا، ابریشم شامپاینی، غبار طلایی.
 * - ribbon  : نوار ابریشم روان در سربرگ صفحه‌ها (فروشگاه، لوک‌بوک، ژورنال، صفحه‌های متنی…)
 * - giftbox : جعبهٔ مشکی Aven با روبان شامپاینی (پس از ثبت سفارش)
 * - card    : کارت مشکی با لبهٔ طلایی (کارت هدیه، کارت باشگاه)
 * - gown    : پیراهن شب ساتن شامپاینی شناور که دامنش موج می‌خورد (هیروی ادیتوریال)
 * همه: رندر فقط وقتی دیده می‌شوند، واکنش نرم به نشانگر و اسکرول.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  SRGBColorSpace,
  Timer,
  TorusGeometry,
  LatheGeometry,
  CircleGeometry,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildGarment, FABRICS, type Fabric, type GarmentStyle } from "./garment3d";

export type SceneKind = "ribbon" | "giftbox" | "card" | "gown" | "garment";
export type SceneOpts = {
  onReady?: () => void;
  label?: string;
  sub?: string;
  /** garment: مدل لباس و پارچه؛ cycle = چرخیدن بین پارچه‌ها؛ still = بدون حرکت خودکار (برای عکس محصول) */
  style?: GarmentStyle;
  fabric?: number | Fabric;
  cycle?: boolean;
  still?: { angle: number; dust?: boolean };
  onFabric?: (name: string) => void;
};

const GOLD = "#C2A267";

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const paint = () => {
    g.clearRect(0, 0, w, h);
    draw(g);
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});
  return t;
}

function spaced(g: CanvasRenderingContext2D, text: string, cx: number, y: number, gap: number) {
  const ws = [...text].map((ch) => g.measureText(ch).width);
  let x = cx - (ws.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  g.textAlign = "left";
  [...text].forEach((ch, i) => {
    g.fillText(ch, x, y);
    x += ws[i] + gap;
  });
}

function dust(n: number, spread: [number, number, number]) {
  const geo = new BufferGeometry();
  const p = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = (Math.random() - 0.5) * spread[0];
    p[i * 3 + 1] = (Math.random() - 0.5) * spread[1];
    p[i * 3 + 2] = (Math.random() - 0.5) * spread[2];
    seed[i] = Math.random() * 100;
  }
  geo.setAttribute("position", new BufferAttribute(p, 3));
  const map = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,244,214,1)");
    grd.addColorStop(0.35, "rgba(233,221,184,.55)");
    grd.addColorStop(1, "rgba(233,221,184,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
  const mat = new PointsMaterial({ size: 0.08, map, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.8 });
  const pts = new Points(geo, mat);
  const half = spread[1] / 2;
  return {
    obj: pts,
    tick(t: number) {
      const a = geo.attributes.position as BufferAttribute;
      for (let i = 0; i < n; i++) {
        let y = a.getY(i) + 0.003 + Math.sin(t + seed[i]) * 0.0008;
        if (y > half) y = -half;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(t * 0.3 + seed[i]) * 0.001);
      }
      a.needsUpdate = true;
      mat.opacity = 0.55 + Math.sin(t * 0.8) * 0.2;
    },
  };
}

/** نوار ابریشم: مسیر و پیچ با تابع؛ تغییر شکل روی CPU. */
function silk(segX: number, segY: number, path: (s: number, v: number, t: number) => [number, number, number]) {
  const geo = new PlaneGeometry(1, 1, segX, segY);
  const base = geo.attributes.position.array.slice() as Float32Array;
  const mesh = new Mesh(
    geo,
    new MeshPhysicalMaterial({ color: new Color("#DCC596"), roughness: 0.3, metalness: 0.35, sheen: 1, sheenColor: new Color("#FFF4DA"), sheenRoughness: 0.35, clearcoat: 0.25, side: DoubleSide }),
  );
  const pos = geo.attributes.position as BufferAttribute;
  return {
    obj: mesh,
    tick(t: number) {
      for (let i = 0; i < pos.count; i++) {
        const [x, y, z] = path(base[i * 3] + 0.5, base[i * 3 + 1], t);
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

function roundedRect(w: number, h: number, r: number) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function mountScene(kind: SceneKind, host: HTMLElement, opts: SceneOpts = {}) {
  const small = window.innerWidth < 820;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  const key = new DirectionalLight(0xfff1d6, 2.2);
  key.position.set(-3, 5, 4);
  const rim = new DirectionalLight(0xb9a77f, 1.4);
  rim.position.set(4, 2, -3);
  const glint = new DirectionalLight(0xffe2a8, 1.4);
  scene.add(key, rim, glint);

  const gold = new MeshPhysicalMaterial({ color: new Color(GOLD), metalness: 1, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const ticks: ((t: number) => void)[] = [];
  const mouse = new Vector2();
  const target = new Vector2();
  let scroll = 0;
  let fit = () => {};
  let halfW = 6; // نیم‌پهنای دید در عمق صفر؛ با اندازهٔ قاب به‌روز می‌شود

  if (kind === "ribbon") {
    camera.position.set(0, 0, 8);
    const s = silk(small ? 120 : 200, small ? 12 : 18, (u, v, t) => {
      const s2 = u;
      // از بیرون لبهٔ چپ تا بیرون لبهٔ راست؛ پایین‌تر از عنوان
      const cx = -halfW * 1.15 + s2 * halfW * 2.3 + Math.sin(s2 * 6 + t * 0.4) * 0.3;
      const cy = -0.55 + Math.sin(s2 * 5.2 + t * 0.55) * 0.5 + Math.sin(s2 * 11 - t * 0.3) * 0.1 - scroll * 0.6;
      const cz = Math.cos(s2 * 4.4 + t * 0.35) * 0.9 - 0.4;
      const th = 0.9 + Math.sin(s2 * 3.4 + t * 0.4) * 0.9 + mouse.x * 0.3;
      const W = 1.25 * (0.85 + 0.15 * Math.sin(s2 * 7 + t * 0.7));
      const fold = Math.sin(v * 18.8 + s2 * 12 + t * 1.1) * 0.05;
      return [cx + v * W * 0.2 * Math.cos(th), cy + v * W * Math.cos(th), cz + v * W * Math.sin(th) + fold];
    });
    scene.add(s.obj);
    ticks.push(s.tick);
    const d = dust(small ? 90 : 160, [16, 5, 3]);
    scene.add(d.obj);
    ticks.push(d.tick);
    ticks.push((t) => {
      camera.position.x = mouse.x * 0.4;
      camera.position.y = -mouse.y * 0.25;
      camera.lookAt(0, 0, 0);
      glint.position.set(Math.sin(t * 0.4) * 5, 3, 3);
    });
    fit = () => {
      camera.position.z = camera.aspect < 1.2 ? 11 : 8;
      halfW = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect + 1;
    };
  }

  if (kind === "giftbox") {
    camera.position.set(0, 1.6, 8);
    const black = new MeshPhysicalMaterial({ color: new Color("#0E0D0B"), roughness: 0.62, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.5 });
    const satin = new MeshPhysicalMaterial({ color: new Color("#D2B77E"), roughness: 0.3, metalness: 0.45, sheen: 1, sheenColor: new Color("#FFF1CF"), clearcoat: 0.3 });
    const box = new Group();
    const body = new Mesh(new BoxGeometry(2.2, 1.4, 2.2), black);
    body.position.y = -0.2;
    const lid = new Group();
    const lidMesh = new Mesh(new BoxGeometry(2.32, 0.38, 2.32), black);
    lid.add(lidMesh);
    // روبان‌ها روی بدنه و درب
    const r1 = new Mesh(new BoxGeometry(0.3, 1.42, 2.22), satin);
    r1.position.y = -0.2;
    const r2 = new Mesh(new BoxGeometry(2.22, 1.42, 0.3), satin);
    r2.position.y = -0.2;
    const l1 = new Mesh(new BoxGeometry(0.3, 0.4, 2.34), satin);
    const l2 = new Mesh(new BoxGeometry(2.34, 0.4, 0.3), satin);
    lid.add(l1, l2);
    // پاپیون: چهار حلقهٔ کشیده که از وسط درب باز می‌شوند (گل روبان)
    const loopGeo = new TorusGeometry(0.34, 0.07, 14, 48);
    const bow = new Group();
    for (let k = 0; k < 4; k++) {
      const loop = new Mesh(loopGeo, satin);
      loop.scale.set(1.25, 0.55, 0.6);
      loop.position.set(0.34, 0, 0);
      const arm = new Group();
      arm.add(loop);
      arm.rotation.set(0, (k * Math.PI) / 2 + Math.PI / 4, 0.35);
      bow.add(arm);
    }
    const knot = new Mesh(new BoxGeometry(0.24, 0.16, 0.24), satin);
    knot.position.y = 0.06;
    bow.add(knot);
    bow.position.y = 0.24;
    lid.add(bow);
    // برچسب Aven روی جلوی درب
    const tag = canvasTex(512, 128, (g) => {
      g.fillStyle = "#F4EFE6";
      g.textAlign = "center";
      g.font = "italic 300 78px 'Cormorant Garamond', serif";
      g.fillText("Aven", 200, 90);
      g.fillStyle = "#B9A77F";
      g.font = "22px Italiana, serif";
      spaced(g, "COLLECTION", 380, 82, 6);
    });
    const tagMesh = new Mesh(new PlaneGeometry(1.4, 0.35), new MeshBasicMaterial({ map: tag, transparent: true, toneMapped: false }));
    tagMesh.position.set(-0.2, 0, 1.165);
    lid.add(tagMesh);
    lid.position.y = 0.69;
    box.add(body, r1, r2, lid);
    box.rotation.set(0.12, -0.6, 0);
    scene.add(box);
    const d = dust(small ? 120 : 200, [9, 6, 5]);
    scene.add(d.obj);
    ticks.push(d.tick);
    ticks.push((t) => {
      box.rotation.y = -0.6 + Math.sin(t * 0.35) * 0.35 + mouse.x * 0.4;
      box.position.y = Math.sin(t * 0.8) * 0.06;
      // درب کمی بالا می‌آید و نور از درون پیداست
      lid.position.y = 0.69 + (0.25 + Math.sin(t * 0.9) * 0.12) * Math.min(1, t / 2);
      lid.rotation.z = Math.sin(t * 0.6) * 0.03;
      camera.position.x = mouse.x * 0.5;
      camera.position.y = 1.6 - mouse.y * 0.3;
      camera.lookAt(0, 0, 0);
      glint.position.set(Math.sin(t * 0.5) * 5, 4, 3);
    });
    fit = () => (camera.position.z = camera.aspect < 1 ? 10.5 : 8);
  }

  if (kind === "gown") {
    camera.position.set(0, 0.1, 10);
    // نیم‌رخ پیراهن (شعاع، ارتفاع): بالاتنهٔ دکلته، کمر باریک، دامن کلوش بلند
    const prof: [number, number][] = [
      [0.36, 1.58], [0.4, 1.46], [0.39, 1.34], [0.34, 1.18], [0.29, 1.0], [0.265, 0.84], [0.29, 0.64], [0.36, 0.44],
      [0.46, 0.15], [0.6, -0.2], [0.76, -0.6], [0.93, -1.0], [1.1, -1.4], [1.26, -1.8], [1.4, -2.15], [1.44, -2.3],
    ];
    const pts = [];
    // نمونه‌برداری نرم از نیم‌رخ
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i];
      const [r1, y1] = prof[i + 1];
      for (let k = 0; k < 6; k++) {
        const f = k / 6;
        pts.push(new Vector2(r0 + (r1 - r0) * f, y0 + (y1 - y0) * f));
      }
    }
    pts.push(new Vector2(...prof[prof.length - 1]));
    const SEG = small ? 96 : 160;
    const geo = new LatheGeometry(pts, SEG);
    const base = geo.attributes.position.array.slice() as Float32Array;
    const satinGown = new MeshPhysicalMaterial({
      color: new Color("#C9A56A"),
      roughness: 0.34,
      metalness: 0.42,
      sheen: 1,
      sheenColor: new Color("#FFF2D2"),
      sheenRoughness: 0.3,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      side: DoubleSide,
    });
    const gown = new Mesh(geo, satinGown);
    const sash = new Mesh(new TorusGeometry(0.27, 0.022, 12, 96), gold);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.84;
    sash.scale.setScalar(0.265 / 0.27);
    const figure = new Group();
    figure.add(gown, sash);
    figure.position.y = 0.45;
    // شال ابریشمی که از سرشانه دور پیراهن می‌پیچد و با نسیم پشت سر رها می‌شود
    const wrap = silk(small ? 140 : 220, small ? 10 : 14, (u, v, t) => {
      const a = -0.6 + u * Math.PI * 2.1 + t * 0.12;
      const rad = 0.4 + u * 1.45 + Math.sin(u * 9 + t) * 0.05;
      const y = 1.55 - u * 3.0 + Math.sin(u * 6 + t * 0.7) * 0.12;
      const W = 0.5 + u * 0.35;
      const tilt = 0.5 + Math.sin(u * 5 + t * 0.6) * 0.4;
      const fold = Math.sin(v * 16 + u * 14 + t * 1.3) * 0.03;
      return [Math.cos(a) * (rad + v * W * Math.sin(tilt) * 0.4) + fold, y + v * W * Math.cos(tilt), Math.sin(a) * (rad + v * W * Math.sin(tilt) * 0.4)];
    });
    (wrap.obj.material as MeshPhysicalMaterial).color = new Color("#EADBB8");
    figure.add(wrap.obj);
    ticks.push(wrap.tick);
    scene.add(figure);
    // سایهٔ نرم زیر پیراهن
    const shadowTex = canvasTex(256, 256, (g) => {
      const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, "rgba(0,0,0,.55)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
    });
    const shadow = new Mesh(new CircleGeometry(1.8, 48), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -2.15;
    scene.add(shadow);
    const d = dust(small ? 110 : 200, [10, 7, 5]);
    scene.add(d.obj);
    ticks.push(d.tick);
    const pos = geo.attributes.position as BufferAttribute;
    ticks.push((t) => {
      // چین‌های دامن: موج دورانی که پایین‌تر بیشتر است، با نسیم آرام و تکان نشانگر
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const z = base[i * 3 + 2];
        const below = Math.max(0, 0.45 - y) / 2.75; // 0 در کمر، 1 در لبه
        if (below <= 0) {
          // یقهٔ قلبی دکلته: لبهٔ بالا جلو کمی پایین می‌آید
          const th0 = Math.atan2(z, x);
          const neck = y > 1.5 ? (y - 1.5) * (0.6 * Math.max(0, Math.cos(th0 - Math.PI / 2)) ** 2) : 0;
          pos.setXYZ(i, x, y - neck * 1.4, z);
          continue;
        }
        const th = Math.atan2(z, x);
        const fold = Math.sin(th * 11 + t * 0.9 + y * 1.6) * 0.07 + Math.sin(th * 5 - t * 0.6) * 0.05;
        const k = 1 + fold * below * 1.6;
        const sway = Math.sin(t * 0.7 + y * 0.8) * 0.16 * below * below + mouse.x * 0.25 * below * below;
        pos.setXYZ(i, x * k + sway, y + Math.sin(th * 3 + t) * 0.04 * below, z * k + Math.cos(t * 0.5) * 0.08 * below * below);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      figure.rotation.y = t * 0.18 + mouse.x * 0.6;
      figure.position.y = 0.45 + Math.sin(t * 0.8) * 0.06 - scroll * 0.6;
      shadow.scale.setScalar(1 - Math.sin(t * 0.8) * 0.04);
      camera.position.x = mouse.x * 0.3;
      camera.position.y = -0.7 - mouse.y * 0.2;
      camera.lookAt(0, -0.05, 0);
      glint.position.set(Math.sin(t * 0.5) * 5, 3, 4);
    });
    fit = () => (camera.position.z = camera.aspect < 0.8 ? 12.5 : 11.6);
  }

  if (kind === "garment") {
    camera.position.set(0, 0.6, 7.2);
    const styles: GarmentStyle[] = ["vest", "peplum", "jacket"];
    let si = Math.max(0, styles.indexOf(opts.style ?? "vest"));
    let fi = typeof opts.fabric === "number" ? opts.fabric : 0;
    const fab = () => (typeof opts.fabric === "object" ? opts.fabric : FABRICS[fi % FABRICS.length]);
    const holder = new Group();
    scene.add(holder);
    let g = buildGarment(styles[si], fab(), small ? "low" : "high");
    holder.add(g.group);
    opts.onFabric?.(fab().name);
    holder.position.y = -0.55;
    // سایهٔ نرم
    const shadowTex = canvasTex(256, 256, (c) => {
      const grd = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, "rgba(0,0,0,.45)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = grd;
      c.fillRect(0, 0, 256, 256);
    });
    const shadow = new Mesh(new CircleGeometry(1, 48), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.55;
    if (!opts.still) scene.add(shadow);
    if (!opts.still || opts.still.dust) {
      const d = dust(small ? 90 : 160, [9, 6, 4]);
      scene.add(d.obj);
      ticks.push(d.tick);
    }
    let swapAt = 7;
    let swapping = -1;
    ticks.push((t) => {
      if (opts.still) {
        holder.rotation.y = opts.still.angle;
        camera.position.set(0, 0.35, 5.3);
        camera.lookAt(0, 0.02, 0);
        return;
      }
      // هر چند ثانیه پارچه و مدل بعدی: کوچک شدن، تعویض، بزرگ شدن
      if (opts.cycle && t > swapAt && swapping < 0) swapping = t;
      if (swapping >= 0) {
        const k = (t - swapping) / 1.2;
        const sc = k < 0.5 ? 1 - k * 1.4 : 0.3 + (k - 0.5) * 1.4;
        holder.scale.setScalar(Math.max(0.3, Math.min(1, sc)));
        if (k >= 0.5 && g.group.userData.swapped !== swapping) {
          holder.remove(g.group);
          g.dispose();
          fi++;
          si = (si + 1) % styles.length;
          g = buildGarment(styles[si], fab(), small ? "low" : "high");
          g.group.userData.swapped = swapping;
          holder.add(g.group);
          opts.onFabric?.(fab().name);
        }
        if (k >= 1) {
          swapping = -1;
          swapAt = t + 7;
          holder.scale.setScalar(1);
        }
      }
      g.tick(t, Math.sin(t * 0.8) + mouse.x);
      holder.rotation.y = Math.sin(t * 0.35) * 0.55 + t * 0.05 + mouse.x * 0.7;
      holder.position.y = -0.55 + Math.sin(t * 0.9) * 0.05 - scroll * 0.5;
      camera.position.x = mouse.x * 0.3;
      camera.position.y = 0.6 - mouse.y * 0.2;
      camera.lookAt(0, 0.05, 0);
      glint.position.set(Math.sin(t * 0.5) * 5, 3, 4);
    });
    fit = () => (camera.position.z = camera.aspect < 1 ? 8.8 : 7.2);
  }

  if (kind === "card") {
    camera.position.set(0, 0, 7);
    const card = new Group();
    const W = 3.4;
    const H = 2.14;
    const black = new MeshPhysicalMaterial({ color: new Color("#16130F"), roughness: 0.35, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 });
    const edge = new Mesh(new ExtrudeGeometry(roundedRect(W + 0.06, H + 0.06, 0.2), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), gold);
    edge.position.z = -0.035;
    const face = new Mesh(new ExtrudeGeometry(roundedRect(W, H, 0.18), { depth: 0.04, bevelEnabled: false }), black);
    face.position.z = -0.01;
    const label = opts.label || "GIFT CARD";
    const sub = opts.sub || "";
    const tex = canvasTex(1024, 644, (g) => {
      g.strokeStyle = "rgba(194,162,103,.55)";
      g.lineWidth = 2;
      g.strokeRect(36, 36, 952, 572);
      g.fillStyle = "#F4EFE6";
      g.textAlign = "center";
      g.font = "italic 300 150px 'Cormorant Garamond', serif";
      g.fillText("Aven", 512, 300);
      g.fillStyle = "#C2A267";
      g.font = "30px Italiana, serif";
      spaced(g, "COLLECTION", 512, 360, 20);
      g.font = "34px Italiana, serif";
      spaced(g, label.toUpperCase(), 512, 520, 12);
      if (sub) {
        g.font = "26px Vazirmatn, sans-serif";
        g.textAlign = "center";
        g.direction = "rtl";
        g.fillText(sub, 512, 570);
      }
    });
    const print = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    print.position.z = 0.032;
    card.add(edge, face, print);
    card.rotation.set(-0.15, 0.35, 0.05);
    scene.add(card);
    const d = dust(small ? 80 : 140, [9, 6, 4]);
    scene.add(d.obj);
    ticks.push(d.tick);
    ticks.push((t) => {
      card.rotation.y = 0.35 * Math.sin(t * 0.4) + mouse.x * 0.45;
      card.rotation.x = -0.12 + Math.sin(t * 0.5) * 0.06 + mouse.y * 0.25;
      card.position.y = Math.sin(t * 0.9) * 0.07 - scroll * 0.5;
      glint.position.set(Math.sin(t * 0.6) * 6, 2 + Math.cos(t * 0.4) * 2, 4);
    });
    fit = () => (camera.position.z = camera.aspect < 1 ? 9.5 : 7);
  }

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit();
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    target.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onScroll = () => {
    const r = host.getBoundingClientRect();
    scroll = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)));
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  let visible = true;
  const io = new IntersectionObserver((en) => (visible = en[0]?.isIntersecting ?? true));
  io.observe(host);

  const clock = new Timer();
  let raf = 0;
  let first = true;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    clock.update();
    const t = clock.getElapsed();
    mouse.lerp(target, 0.05);
    ticks.forEach((f) => f(t));
    renderer.render(scene, camera);
    if (first) {
      first = false;
      opts.onReady?.();
    }
  };
  frame();

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      scene.traverse((o: Object3D) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as (MeshBasicMaterial & { map?: CanvasTexture }) | undefined;
        mat?.map?.dispose?.();
        mat?.dispose?.();
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
