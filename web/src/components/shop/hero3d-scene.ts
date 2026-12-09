/**
 * صحنهٔ سه‌بعدی هیرو (three.js): طاق طلایی Aven، نوار ابریشم شامپاینی که از میان طاق می‌گذرد و غبار طلایی.
 * با حرکت نشانگر دوربین کمی می‌چرخد، با اسکرول ابریشم باز می‌شود و طاق می‌چرخد.
 * فقط وقتی دیده می‌شود رندر می‌کند؛ در پس‌زمینهٔ تب یا بیرون از دید متوقف است.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Timer,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Hero3D = { dispose: () => void };

function archShape(w: number, h: number, inset: number) {
  // طاق: مستطیل با سر نیم‌دایره؛ مرکز پایین در (0,0)
  const r = w / 2;
  const s = new Shape();
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.lineTo(-r, 0);
  const ri = r - inset;
  const hole = new Path();
  hole.moveTo(-ri, 0.0001);
  hole.lineTo(ri, 0.0001);
  hole.lineTo(ri, h - r);
  hole.absarc(0, h - r, ri, 0, Math.PI, false);
  hole.lineTo(-ri, 0.0001);
  s.holes.push(hole);
  return s;
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,244,214,1)");
  grd.addColorStop(0.35, "rgba(233,221,184,.55)");
  grd.addColorStop(1, "rgba(233,221,184,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function mountHero3D(host: HTMLElement, opts: { onReady?: () => void } = {}): Hero3D {
  const small = window.innerWidth < 820;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;

  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 1.55, 9.2);

  const key = new DirectionalLight(0xfff1d6, 2.2);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new DirectionalLight(0xb9a77f, 1.4);
  rim.position.set(4, 2, -3);
  scene.add(rim);

  // --- طاق طلایی
  const gold = new MeshPhysicalMaterial({ color: new Color("#C2A267"), metalness: 1, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.1 });
  const darkGold = new MeshPhysicalMaterial({ color: new Color("#3A3328"), metalness: 0.9, roughness: 0.35, envMapIntensity: 0.6 });
  const arch = new Group();
  const ext = { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 64 };
  const outer = new Mesh(new ExtrudeGeometry(archShape(3.2, 4.4, 0.11), ext), gold);
  const inner = new Mesh(new ExtrudeGeometry(archShape(2.8, 4.1, 0.045), { ...ext, depth: 0.05 }), gold);
  inner.position.z = -0.18;
  outer.position.y = inner.position.y = -2.2;
  arch.add(outer, inner);
  // پرتوهای بادبزنی بالای طاق (نازک)
  const rays = new Group();
  for (let i = 1; i < 14; i++) {
    const a = Math.PI - (Math.PI * i) / 14;
    const ray = new Mesh(new ExtrudeGeometry(new Shape([new Vector2(-0.008, 0), new Vector2(0.008, 0), new Vector2(0.008, 0.5), new Vector2(-0.008, 0.5)]), { depth: 0.02, bevelEnabled: false }), gold);
    ray.position.set(Math.cos(a) * 0.55, 0.8 + Math.sin(a) * 0.55, -0.12);
    ray.rotation.z = a - Math.PI / 2;
    rays.add(ray);
  }
  arch.add(rays);
  // پایه
  const plinth = new Mesh(new ExtrudeGeometry(new Shape([new Vector2(-2.0, 0), new Vector2(2.0, 0), new Vector2(2.0, 0.05), new Vector2(-2.0, 0.05)]), { depth: 0.9, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), darkGold);
  plinth.position.set(0, -2.25, -0.55);
  arch.add(plinth);
  // نام برند داخل طاق (بافت از روی فونت‌های خود سایت)
  const label = document.createElement("canvas");
  label.width = 1024;
  label.height = 512;
  const lg = label.getContext("2d")!;
  const drawLabel = () => {
    lg.clearRect(0, 0, 1024, 512);
    lg.textAlign = "center";
    lg.fillStyle = "#F4EFE6";
    lg.font = "italic 300 190px 'Cormorant Garamond', serif";
    lg.fillText("Aven", 512, 270);
    lg.fillStyle = "#B9A77F";
    lg.font = "34px Italiana, serif";
    // فاصلهٔ حروف دستی (letterSpacing همه‌جا پشتیبانی نمی‌شود)
    const word = "COLLECTION";
    const gap = 26;
    const widths = [...word].map((ch) => lg.measureText(ch).width);
    let x = 512 - (widths.reduce((a, b) => a + b, 0) + gap * (word.length - 1)) / 2;
    lg.textAlign = "left";
    [...word].forEach((ch, i) => {
      lg.fillText(ch, x, 350);
      x += widths[i] + gap;
    });
    lg.fillRect(452, 400, 120, 1.5);
    labelTex.needsUpdate = true;
  };
  const labelTex = new CanvasTexture(label);
  labelTex.colorSpace = SRGBColorSpace;
  drawLabel();
  document.fonts?.ready.then(drawLabel).catch(() => {});
  const labelMesh = new Mesh(new PlaneGeometry(3.0, 1.5), new MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, toneMapped: false }));
  labelMesh.position.set(0, -0.55, 0.05);
  arch.add(labelMesh);
  arch.scale.setScalar(0.78);
  scene.add(arch);

  // --- نوار ابریشم (تغییر شکل روی CPU؛ هندسهٔ سبک)
  const SEG_X = small ? 120 : 200;
  const silkGeo = new PlaneGeometry(1, 1, SEG_X, small ? 14 : 22);
  const base = silkGeo.attributes.position.array.slice() as Float32Array;
  const silk = new Mesh(
    silkGeo,
    new MeshPhysicalMaterial({
      color: new Color("#DCC596"),
      roughness: 0.3,
      metalness: 0.35,
      sheen: 1,
      sheenColor: new Color("#FFF4DA"),
      sheenRoughness: 0.35,
      clearcoat: 0.25,
      side: DoubleSide,
      envMapIntensity: 1.1,
    }),
  );
  scene.add(silk);
  // نور طلایی گردان برای برق ابریشم
  const glint = new DirectionalLight(0xffe2a8, 1.6);
  scene.add(glint);

  // --- غبار طلایی
  const N = small ? 140 : 260;
  const dust = new BufferGeometry();
  const dp = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dp[i * 3] = (Math.random() - 0.5) * 9;
    dp[i * 3 + 1] = (Math.random() - 0.5) * 6;
    dp[i * 3 + 2] = (Math.random() - 0.5) * 4;
    seed[i] = Math.random() * 100;
  }
  dust.setAttribute("position", new BufferAttribute(dp, 3));
  const dustMat = new PointsMaterial({ size: small ? 0.1 : 0.085, map: dotTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.85 });
  const points = new Points(dust, dustMat);
  scene.add(points);

  // --- اندازه
  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // در قاب‌های باریک دوربین عقب‌تر می‌رود تا طاق کامل دیده شود
    camera.position.z = camera.aspect < 0.8 ? 11.5 : 9.2;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // --- ورودی‌ها
  const mouse = new Vector2();
  const target = new Vector2();
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    target.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  let scroll = 0;
  const onScroll = () => (scroll = Math.min(1, window.scrollY / Math.max(1, host.getBoundingClientRect().height)));
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  let visible = true;
  const io = new IntersectionObserver((en) => (visible = en[0]?.isIntersecting ?? true));
  io.observe(host);

  const clock = new Timer();
  let raf = 0;
  let first = true;
  const pos = silkGeo.attributes.position as BufferAttribute;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    clock.update();
    const t = clock.getElapsed();
    mouse.lerp(target, 0.05);

    // دوربین و طاق
    camera.position.x = mouse.x * 0.6;
    camera.position.y = 1.55 - mouse.y * 0.35 - scroll * 0.6;
    camera.lookAt(0, 0.2 - scroll * 0.4, 0);
    arch.rotation.y = Math.sin(t * 0.25) * 0.12 + mouse.x * 0.08 + scroll * 0.5;
    arch.position.y = Math.sin(t * 0.6) * 0.04;

    // ابریشم: نوار پهن که از بالا-راست، پشت طاق، از میانش و جلوی آن تا پایین-چپ می‌آید؛ پیچ و چین‌های نرم
    const unfurl = 0.86 + scroll * 0.14;
    glint.position.set(Math.sin(t * 0.4) * 4, 3, 3);
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3] + 0.5; // 0..1 طول
      const v = base[i * 3 + 1]; // -0.5..0.5 پهنا
      const s2 = u * unfurl;
      const cx = 3.3 - s2 * 6.8 + Math.sin(s2 * 9.4 + t * 0.5) * 0.45;
      const cy = 2.7 - s2 * 5.4 + Math.sin(s2 * 6.3 - t * 0.4) * 0.35;
      const cz = -Math.cos(s2 * 6.28 + t * 0.3) * 1.3 + 0.2;
      const th = 0.75 + s2 * 1.5 + Math.sin(t * 0.45 + s2 * 2.2) * 0.45 + mouse.x * 0.3;
      const W = 1.5 * (0.85 + 0.15 * Math.sin(s2 * 7 + t * 0.8));
      const fold = Math.sin(v * 18.8 + s2 * 10 + t * 1.2) * 0.06 + Math.sin(s2 * 38 - t * 2.4) * 0.012;
      pos.setXYZ(i, cx + v * W * 0.34 * Math.cos(th), cy + v * W * 0.94 * Math.cos(th), cz + v * W * Math.sin(th) + fold);
    }
    pos.needsUpdate = true;
    silkGeo.computeVertexNormals();

    // غبار
    const a = dust.attributes.position as BufferAttribute;
    for (let i = 0; i < N; i++) {
      let y = a.getY(i) + 0.0025 + Math.sin(t + seed[i]) * 0.0008;
      if (y > 3) y = -3;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.3 + seed[i]) * 0.0009);
    }
    a.needsUpdate = true;
    dustMat.opacity = 0.55 + Math.sin(t * 0.8) * 0.2;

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
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as MeshPhysicalMaterial | undefined;
        mat?.dispose?.();
      });
      dustMat.map?.dispose();
      labelTex.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
