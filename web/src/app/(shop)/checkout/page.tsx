import { policies } from "@/lib/policies";
import { eq } from "drizzle-orm";
import { getCustomer } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { PROVINCES } from "@/lib/format";
import { activeGateway } from "@/lib/payments";
import { getSetting } from "@/lib/settings";
import { Checkout } from "@/components/shop/Checkout";

export const dynamic = "force-dynamic";
export const metadata = { title: "تکمیل خرید", robots: { index: false } };

export default async function CheckoutPage() {
  const [customer, shop, gw, sms, marketing] = await Promise.all([getCustomer(), getSetting("shop"), activeGateway(), getSetting("sms"), getSetting("marketing")]);
  const db = await getDb();
  const addresses = customer ? await db.query.addresses.findMany({ where: eq(schema.addresses.customerId, customer.id), orderBy: (a, { desc }) => [desc(a.isDefault), desc(a.id)] }) : [];
  return (
    <div className="w band">
      <h1 className="page-title">تکمیل خرید</h1>
      <Checkout
        policies={(await policies()).published}
        holidays={shop.holidays}
        reminderEnabled={!!(marketing.cartReminder && sms.enabled && sms.cartTemplate)}
        provinces={PROVINCES}
        customer={customer ? { name: customer.name, mobile: customer.mobile, email: customer.email } : null}
        addresses={addresses}
        giftEnabled={shop.giftEnabled}
        gatewayReady={!!gw}
        gatewayNote={gw === "digipay" ? "پرداخت با دیجی‌پی: نقدی، کیف پول یا اقساطی (خرید اعتباری)" : ""}
        vatRate={shop.showVat ? shop.vatRate : 0}
        deliveryMin={shop.deliveryMin}
        deliveryMax={shop.deliveryMax}
        badges={shop.checkoutBadges}
      />
    </div>
  );
}
