/**
 * تحویل فایل‌های بارگذاری‌شده. روی سرور Nginx این مسیر را مستقیم از دیسک می‌دهد (سریع‌تر)؛
 * این route برای توسعهٔ محلی و حالت پشتیبان است. مسیر در UPLOAD_DIR محدود می‌شود.
 */
import fs from "node:fs";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/media";

const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", webm: "video/webm", glb: "model/gltf-binary", usdz: "model/vnd.usdz+zip" };

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const rel = (await params).path.map((s) => decodeURIComponent(s)).join("/");
  const file = path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR, rel);
  if (!file.startsWith(UPLOAD_DIR + path.sep)) return new Response("Not found", { status: 404 });
  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(file);
    if (!stat.isFile()) throw new Error();
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const type = TYPES[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream";
  const headers: Record<string, string> = { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "Accept-Ranges": "bytes" };
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    const stream = fs.createReadStream(file, { start, end });
    return new Response(stream as unknown as ReadableStream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(fs.createReadStream(file) as unknown as ReadableStream, { headers: { ...headers, "Content-Length": String(stat.size) } });
}
