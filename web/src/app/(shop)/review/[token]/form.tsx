"use client";
import { useState } from "react";

type Item = { productId: number; name: string; size: string; image: string; done: boolean };

export function ReviewForm({ token, item, defaultName }: { token: string; item: Item; defaultName: string }) {
  const [rating, setRating] = useState(0);
  const [state, setState] = useState<"idle" | "busy" | "done">(item.done ? "done" : "idle");
  const [err, setErr] = useState("");
  const [thanks, setThanks] = useState("");
  return (
    <div className="step rv-form">
      <div className="rv-head">
        {item.image && <img src={item.image} alt="" />}
        <div><b>{item.name}</b>{item.size && <div className="note">سایز {item.size}</div>}</div>
      </div>
      {state === "done" ? (
        <p className="muted">{thanks || "سپاس از نظر شما ✓"}</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rating) return setErr("لطفاً امتیاز بدهید.");
            setState("busy");
            setErr("");
            const fd = new FormData(e.currentTarget);
            fd.set("token", token);
            fd.set("productId", String(item.productId));
            fd.set("rating", String(rating));
            const r = await fetch("/api/review", { method: "POST", body: fd });
            const j = await r.json().catch(() => ({ ok: false, message: "خطای شبکه" }));
            if (j.ok) {
              setThanks(j.message || "");
              setState("done");
            }
            else {
              setErr(j.message);
              setState("idle");
            }
          }}
        >
          <div className="stars-in" role="radiogroup" aria-label="امتیاز">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ستاره`} className={n <= rating ? "on" : ""} onClick={() => setRating(n)}>★</button>
            ))}
          </div>
          <fieldset className="fit-in">
            <legend className="note">اندازه چطور بود؟</legend>
            {[["small", "کمی کوچک"], ["true", "اندازه"], ["large", "کمی بزرگ"]].map(([v, l]) => (
              <label key={v}><input type="radio" name="fit" value={v} /> {l}</label>
            ))}
          </fieldset>
          <label className="f">نظر شما<textarea className="field" name="text" maxLength={2000} placeholder="پارچه، دوخت، اندازه، حس پوشیدن…" /></label>
          <div className="g2-in">
            <label className="f">نام نمایشی<input className="field" name="name" defaultValue={defaultName} maxLength={60} /></label>
            <label className="f">عکس شما با لباس (اختیاری، تا ۳ عدد)<input className="field" type="file" name="photo" accept="image/jpeg,image/png,image/webp" multiple /></label>
          </div>
          {err && <p className="err">{err}</p>}
          <button className="btn" disabled={state === "busy"}>{state === "busy" ? "در حال ارسال…" : "ثبت نظر"}</button>
        </form>
      )}
    </div>
  );
}
