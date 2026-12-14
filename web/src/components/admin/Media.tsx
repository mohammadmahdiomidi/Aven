"use client";
/** انتخاب/بارگذاری رسانه در پنل: تک‌فایل یا چندتایی با جابه‌جایی ترتیب. */
import { useState } from "react";

import { upload, type MediaItem } from "./upload";
import { VideoToSpin } from "./VideoToSpin";
export { upload, type MediaItem } from "./upload";

export function MediaMulti({ name, initial, accept = "image/*", sortByName = false, label = "افزودن عکس" }: { name: string; initial: MediaItem[]; accept?: string; sortByName?: boolean; label?: string }) {
  const [items, setItems] = useState<MediaItem[]>(initial);
  const [status, setStatus] = useState("");
  const move = (i: number, d: number) => {
    const n = [...items];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    setItems(n);
  };
  return (
    <div>
      <input type="hidden" name={name} value={items.map((m) => m.id).join(",")} />
      <div className="media-grid">
        {items.map((m, i) => (
          <div className="mi" key={m.id}>
            <img src={m.url} alt="" />
            {i === 0 && !sortByName && <span className="first">اصلی</span>}
            <button type="button" className="x" aria-label="حذف" onClick={() => setItems(items.filter((x) => x.id !== m.id))}>×</button>
            {!sortByName && (
              <div className="mv">
                <button type="button" onClick={() => move(i, -1)} aria-label="جلوتر">→</button>
                <button type="button" onClick={() => move(i, 1)} aria-label="عقب‌تر">←</button>
              </div>
            )}
          </div>
        ))}
        <label className="drop">
          + {label}
          <input
            type="file"
            multiple
            accept={accept}
            onChange={async (e) => {
              if (!e.target.files?.length) return;
              try {
                const all = [...items, ...(await upload(e.target.files, setStatus))];
                if (sortByName) all.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
                setItems(all);
              } catch (err) {
                setStatus(err instanceof Error ? err.message : "خطا");
              }
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {name === "spin" && !items.length && <VideoToSpin onExtracted={setItems}/>}
      {status && <p className="note">{status}</p>}
    </div>
  );
}

export function MediaSingle({ name, initial, accept, label }: { name: string; initial: MediaItem | null; accept: string; label: string }) {
  const [item, setItem] = useState<MediaItem | null>(initial);
  const [status, setStatus] = useState("");
  return (
    <div>
      <input type="hidden" name={name} value={item?.id ?? ""} />
      {item ? (
        <div className="file-tile">
          {item.kind === "image" ? <img src={item.url} alt="" style={{ width: 48, height: 60, objectFit: "cover", borderRadius: 4 }} /> : item.kind === "video" ? <video src={item.url} style={{ width: 80, borderRadius: 4 }} muted /> : <span>📦</span>}
          <span style={{ flex: 1, direction: "ltr", textAlign: "right" }}>{item.name}</span>
          <a className="btn sm lt" href={item.url} target="_blank" rel="noopener">مشاهده</a>
          <button type="button" className="btn sm bad" onClick={() => setItem(null)}>حذف</button>
        </div>
      ) : (
        <label className="drop">
          + {label}
          <input
            type="file"
            accept={accept}
            onChange={async (e) => {
              if (!e.target.files?.length) return;
              try {
                setItem((await upload(e.target.files, setStatus))[0]);
              } catch (err) {
                setStatus(err instanceof Error ? err.message : "خطا");
              }
            }}
          />
        </label>
      )}
      {status && <p className="note">{status}</p>}
    </div>
  );
}
