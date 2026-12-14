"use client";
/**
 * ابزار تبدیل ویدیوی چرخش لباس (MP4/WebM) به ۲۴ یا ۳۶ فریم ۳۶۰ درجه مستقیماً در مرورگر.
 * بدون نیاز به نصب ffmpeg روی سرور: فریم‌ها با نسبت ۴:۵ (۱۲۰۰×۱۵۰۰) بدون برش و به عنوان فایل‌های
 * 01.jpg تا 24.jpg از طریق /api/admin/upload بارگذاری می‌شوند.
 */
import { useState } from "react";
import { upload, type MediaItem } from "./upload";

export function VideoToSpin({ onExtracted }: { onExtracted: (items: MediaItem[]) => void }) {
  const [framesCount, setFramesCount] = useState<24 | 36>(24);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleVideo(file: File) {
    setBusy(true);
    setStatus("در حال آماده‌سازی ویدیو…");
    const url = URL.createObjectURL(file);
    try {
      const video = document.createElement("video");
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      await new Promise<void>((res, rej) => {
        video.onloadedmetadata = () => res();
        video.onerror = () => rej(new Error("ویدیو قابل خواندن نیست (فرمت MP4 با کدک H.264 پیشنهاد می‌شود)."));
      });
      if (!video.duration || !Number.isFinite(video.duration) || video.duration < 1) {
        throw new Error("مدت ویدیو برای استخراج فریم‌ها کافی نیست.");
      }

      // بوم خروجی با نسبت ۴:۵ عمودی (۱۲۰۰×۱۵۰۰) مطابق استاندارد Aven
      const targetW = 1200;
      const targetH = 1500;
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("مرورگر از Canvas پشتیبانی نمی‌کند.");

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.min(targetW / vw, targetH / vh);
      const drawW = vw * scale;
      const drawH = vh * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;

      const files: File[] = [];
      for (let i = 0; i < framesCount; i++) {
        const t = Math.min(video.duration - 0.05, (video.duration * i) / framesCount);
        setStatus(`استخراج فریم ${(i + 1).toLocaleString("fa-IR")} از ${framesCount.toLocaleString("fa-IR")}…`);
        await new Promise<void>((res, rej) => {
          video.onseeked = () => res();
          video.onerror = () => rej(new Error("خطا در خواندن فریم ویدیو"));
          video.currentTime = Math.max(0, t);
        });
        ctx.fillStyle = "#EAE3D6";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(video, dx, dy, drawW, drawH);
        const blob = await new Promise<Blob>((res, rej) =>
          canvas.toBlob((b) => (b ? res(b) : rej(new Error("ساخت تصویر ناموفق بود"))), "image/jpeg", 0.88),
        );
        const num = String(i + 1).padStart(2, "0");
        files.push(new File([blob], `spin-${num}.jpg`, { type: "image/jpeg" }));
      }

      const uploaded = await upload(files, setStatus);
      onExtracted(uploaded);
      setStatus(`${uploaded.length.toLocaleString("fa-IR")} فریم ۳۶۰° با موفقیت ساخته و اضافه شد.`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "خطا در پردازش ویدیو");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }

  return (
    <div className="row" style={{ marginTop: 10 }}>
      <select className="in" style={{ maxWidth: 140 }} value={framesCount} disabled={busy} onChange={(e) => setFramesCount(Number(e.target.value) === 36 ? 36 : 24)}>
        <option value={24}>۲۴ فریم (پیشنهادی)</option>
        <option value={36}>۳۶ فریم (نرم‌تر)</option>
      </select>
      <label className="drop" style={{ opacity: busy ? 0.6 : 1 }}>
        {busy ? "در حال پردازش…" : "ساخت خودکار ۳۶۰° از ویدیوی چرخش"}
        <input
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleVideo(f);
            e.target.value = "";
          }}
        />
      </label>
      {status && <span className="note">{status}</span>}
    </div>
  );
}
