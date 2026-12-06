/** بارگذاری فایل از پنل (عکس، فیلم، مدل سه‌بعدی). فقط مدیران. */
import { getAdmin } from "@/lib/auth";
import { forbidden, json, sameOrigin } from "@/lib/http";
import { imageUrl, mediaUrl, saveUpload } from "@/lib/media";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  const a = await getAdmin();
  if (!a) return json({ ok: false, message: "ابتدا وارد شوید" }, 401);
  const fd = await req.formData();
  const files = fd.getAll("file").filter((f): f is File => f instanceof File);
  if (!files.length) return json({ ok: false, message: "فایلی انتخاب نشده" }, 400);
  const out = [];
  for (const f of files.slice(0, 72)) {
    try {
      const m = await saveUpload(f);
      out.push({ id: m.id, kind: m.kind, name: m.originalName, url: m.kind === "image" ? imageUrl(m, 400) : mediaUrl(m.path) });
    } catch (e) {
      return json({ ok: false, message: `${f.name}: ${e instanceof Error ? e.message : "خطا"}`, done: out }, 400);
    }
  }
  return json({ ok: true, files: out });
}
