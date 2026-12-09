import { notFound } from "next/navigation";
import { Hero3DView } from "@/components/shop/Hero3D";
import { getCustomer } from "@/lib/auth";
import { getMediaMap, imageUrl } from "@/lib/media";
import { getSetting } from "@/lib/settings";
import { GiftForm } from "./form";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const gc = await getSetting("giftCard");
  return { title: gc.title, description: gc.text.slice(0, 160), alternates: { canonical: "/gift-card" } };
}

export default async function GiftCardPage() {
  const gc = await getSetting("giftCard");
  if (!gc.enabled) notFound();
  const me = await getCustomer();
  const img = gc.imageId ? (await getMediaMap([gc.imageId])).get(gc.imageId) : undefined;
  return (
    <div className="w band gift-pg">
      <div className="gift-card-art">
        {img ? <img src={imageUrl(img, 1200)} alt={gc.title} /> : (
          <Hero3DView kind="card" label="Gift Card" className="gc-3d">
            <div className="gc-art" aria-hidden="true">
              <span className="en">Aven</span>
              <small>GIFT CARD</small>
            </div>
          </Hero3DView>
        )}
      </div>
      <div>
        <h1 className="page-title" style={{ marginBottom: 12 }}>{gc.title}</h1>
        <p className="muted" style={{ whiteSpace: "pre-line" }}>{gc.text}</p>
        <GiftForm amounts={gc.amounts} min={gc.minCustom} max={gc.maxCustom} me={me ? { name: me.name, mobile: me.mobile } : null} validMonths={gc.validMonths} />
      </div>
    </div>
  );
}
