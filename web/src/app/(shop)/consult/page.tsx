import { notFound } from "next/navigation";
import { PageStage } from "@/components/shop/PageStage";
import { getCustomer } from "@/lib/auth";
import { freeSlots } from "@/lib/consult";
import { getSetting } from "@/lib/settings";
import { ConsultForm } from "./form";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const c = await getSetting("consult");
  return { title: c.title, description: c.text.slice(0, 160), alternates: { canonical: "/consult" } };
}

export default async function Consult({ searchParams }: { searchParams: Promise<{ p?: string; n?: string }> }) {
  const c = await getSetting("consult");
  if (!c.enabled) notFound();
  const [days, me, sp] = await Promise.all([freeSlots(), getCustomer(), searchParams]);
  return (
    <>
    <PageStage title={c.title} kicker="Private Styling" sub={c.text} />
    <div className="w band" style={{ maxWidth: 860 }}>
      <p className="note">روش: {c.method} · مدت: {c.duration.toLocaleString("fa-IR")} دقیقه</p>
      <ConsultForm days={days} me={me ? { name: me.name, mobile: me.mobile } : null} productId={Number(sp.p) || null} productName={sp.n?.slice(0, 80) ?? ""} method={c.method} />
    </div>
    </>
  );
}
