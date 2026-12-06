/** نظرهای تأییدشدهٔ مشتری‌ها در صفحهٔ محصول. */
import type { ProductReviews } from "@/lib/reviews";
import { jdate } from "@/lib/format";

export function Stars({ n }: { n: number }) {
  const full = Math.round(n);
  return (
    <span className="stars" aria-label={`${n.toLocaleString("fa-IR")} از ۵`}>
      {"★".repeat(full)}<span className="off">{"★".repeat(5 - full)}</span>
    </span>
  );
}

export function Reviews({ r }: { r: ProductReviews }) {
  return (
    <section className="reviews" id="reviews">
      <div className="sh"><h2>نظر خریداران</h2></div>
      <div className="sum">
        <span className="big">{r.avg.toLocaleString("fa-IR")}</span>
        <div><Stars n={r.avg} /><div className="note">از {r.count.toLocaleString("fa-IR")} نظر</div></div>
        {r.fit && <div className="note">اندازه: <b>{r.fit.label}</b> ({r.fit.pct.toLocaleString("fa-IR")}٪ خریداران)</div>}
      </div>
      {r.list.map((x) => (
        <article className="r" key={x.id}>
          <div className="meta">
            <Stars n={x.rating} />
            <b style={{ color: "var(--ink)" }}>{x.name}</b>
            <span>{jdate(x.createdAt)}</span>
            {x.size && <span>سایز {x.size}</span>}
            {x.fit && <span>{x.fit}</span>}
            <span>✓ خرید تأییدشده</span>
          </div>
          {x.text && <p>{x.text}</p>}
          {x.images.length > 0 && (
            <div className="ph">
              {x.images.map((im) => <a key={im.full} href={im.full} target="_blank" rel="noopener"><img src={im.thumb} alt={`عکس ${x.name}`} loading="lazy" /></a>)}
            </div>
          )}
          {x.reply && <div className="reply"><b>Aven:</b> {x.reply}</div>}
        </article>
      ))}
    </section>
  );
}
