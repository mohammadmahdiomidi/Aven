export type MediaItem = { id: number; kind: string; name: string; url: string };

export async function upload(files: FileList | File[], onProgress: (s: string) => void): Promise<MediaItem[]> {
  const list = Array.from(files);
  const out: MediaItem[] = [];
  // دسته‌های کوچک تا حجم هر درخواست زیاد نشود
  for (let i = 0; i < list.length; i += 6) {
    const fd = new FormData();
    list.slice(i, i + 6).forEach((f) => fd.append("file", f));
    onProgress(`در حال بارگذاری ${Math.min(i + 6, list.length).toLocaleString("fa-IR")} از ${list.length.toLocaleString("fa-IR")}…`);
    const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({ ok: false, message: "خطای بارگذاری" }));
    if (!j.ok) throw new Error(j.message);
    out.push(...j.files);
  }
  onProgress("");
  return out;
}
