"use server";
import { logAdmin } from "@/lib/audit";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminFor } from "@/lib/admin";
import { getDb, schema } from "@/lib/db";
import { slugify } from "@/lib/format";
import { bool, ids, int, intOrNull, jdate, str } from "@/lib/form";
import { notifyRestock } from "@/lib/orders";
import { cleanHtml } from "@/lib/sanitize";
import type { Measure } from "@/lib/db/schema";

function parseMeasurements(raw: string): Measure[] {
  try {
    const keys = ["length", "shoulder", "bust", "waist", "hip", "sleeve"] as const;
    return (JSON.parse(raw) as Record<string, unknown>[]).slice(0, 20).map((r) => {
      const m: Measure = { size: String(r.size ?? "").slice(0, 10) };
      for (const k of keys) {
        const n = Number(r[k]);
        if (n > 0 && n < 400) m[k] = Math.round(n * 10) / 10;
      }
      return m;
    }).filter((m) => m.size);
  } catch {
    return [];
  }
}

type VIn = { size: string; colorId: number | null; sku: string; stock: number; price: number | null; isActive: boolean };

async function uniqueSlug(base: string, id: number | null) {
  const db = await getDb();
  let slug = base || `p-${Date.now().toString(36)}`;
  for (let i = 2; ; i++) {
    const hit = await db.query.products.findFirst({ where: id ? and(eq(schema.products.slug, slug), ne(schema.products.id, id)) : eq(schema.products.slug, slug) });
    if (!hit) return slug;
    slug = `${base}-${i}`;
  }
}

export async function saveProduct(id: number | null, fd: FormData) {
  const me = await adminFor("catalog");
  const db = await getDb();
  const name = str(fd, "name", 200);
  if (!name) redirect(`/admin/products/${id ?? "new"}?err=${encodeURIComponent("نام محصول را وارد کنید.")}`);
  const price = int(fd, "price");
  if (price <= 0) redirect(`/admin/products/${id ?? "new"}?err=${encodeURIComponent("قیمت را وارد کنید.")}`);
  const slug = await uniqueSlug(slugify(str(fd, "slug", 120) || name), id);
  const compare = intOrNull(fd, "compareAtPrice");
  const status = ["draft", "active", "archived"].includes(str(fd, "status")) ? str(fd, "status") : "draft";
  const data = {
    name,
    slug,
    status,
    price,
    compareAtPrice: compare && compare > price ? compare : null,
    categoryId: intOrNull(fd, "categoryId"),
    shortDescription: str(fd, "shortDescription", 500),
    description: cleanHtml(str(fd, "description", 60000)),
    care: str(fd, "care", 2000),
    isNew: bool(fd, "isNew"),
    hasSizes: fd.get("hasSizes") === "1",
    images: ids(fd, "images"),
    spin: ids(fd, "spin"),
    videoId: intOrNull(fd, "videoId"),
    modelId: intOrNull(fd, "modelId"),
    modelIosId: intOrNull(fd, "modelIosId"),
    related: ids(fd, "related").filter((x) => x !== id).slice(0, 8),
    sort: int(fd, "sort"),
    exclusiveUntil: jdate(fd, "exclusiveUntil"),
    exclusiveTier: str(fd, "exclusiveTier", 40),
    modelInfo: str(fd, "modelInfo", 200),
    fabric: str(fd, "fabric", 80),
    fit: str(fd, "fit", 120),
    occasions: [...new Set(fd.getAll("occasions").map((x) => String(x).trim().slice(0, 60)).filter(Boolean))].slice(0, 12),
    edition: intOrNull(fd, "edition"),
    look3d: /^(vest|peplum|jacket):(tweed|crepe|sequin)$/.test(str(fd, "look3d", 20)) ? str(fd, "look3d", 20) : "",
    detailImages: ids(fd, "detailImages"),
    measurements: parseMeasurements(String(fd.get("measurements") || "[]")),
    seoTitle: str(fd, "seoTitle", 200),
    seoDescription: str(fd, "seoDescription", 400),
    updatedAt: new Date(),
  };
  let pid = id;
  const before = pid ? await db.query.products.findFirst({ where: eq(schema.products.id, pid), columns: { price: true, status: true } }) : undefined;
  if (pid) await db.update(schema.products).set(data).where(eq(schema.products.id, pid));
  else pid = (await db.insert(schema.products).values(data).returning({ id: schema.products.id }))[0].id;

  // کاهش قیمت → پیامک به کسانی که این محصول را در علاقه‌مندی‌ها دارند
  if (pid && before && before.status === "active" && data.status === "active" && price < before.price) {
    try {
      await (await import("@/lib/jobs")).notifyPriceDrop(pid);
    } catch {
      /* پیامک نباید ذخیره را خراب کند */
    }
  }

  // تنوع‌ها
  let list: VIn[] = [];
  try {
    list = (JSON.parse(String(fd.get("variants") || "[]")) as VIn[]).slice(0, 300);
  } catch {}
  const colorIds = new Set((await db.select({ id: schema.colors.id }).from(schema.colors)).map((c) => c.id));
  const clean = new Map<string, VIn>();
  for (const v of list) {
    const size = data.hasSizes ? String(v.size ?? "").trim().toUpperCase().slice(0, 20) : "";
    const colorId = v.colorId && colorIds.has(Number(v.colorId)) ? Number(v.colorId) : null;
    clean.set(`${size}|${colorId ?? ""}`, {
      size,
      colorId,
      sku: String(v.sku ?? "").slice(0, 60),
      stock: Math.max(0, Math.min(1_000_000, Math.floor(Number(v.stock) || 0))),
      price: v.price && Number(v.price) > 0 ? Math.floor(Number(v.price)) : null,
      isActive: !!v.isActive,
    });
  }
  if (!clean.size) clean.set("|", { size: "", colorId: null, sku: "", stock: 0, price: null, isActive: true });
  const existing = await db.query.variants.findMany({ where: eq(schema.variants.productId, pid) });
  const restocked: number[] = [];
  for (const [k, v] of clean) {
    const ex = existing.find((e) => `${e.size}|${e.colorId ?? ""}` === k);
    if (ex) {
      await db.update(schema.variants).set(v).where(eq(schema.variants.id, ex.id));
      if (ex.stock <= 0 && v.stock > 0 && v.isActive) restocked.push(ex.id);
    } else {
      await db.insert(schema.variants).values({ ...v, productId: pid });
    }
  }
  const gone = existing.filter((e) => !clean.has(`${e.size}|${e.colorId ?? ""}`));
  if (gone.length) {
    const used = new Set(
      (await db.selectDistinct({ v: schema.orderItems.variantId }).from(schema.orderItems).where(inArray(schema.orderItems.variantId, gone.map((g) => g.id)))).map((r) => r.v),
    );
    for (const g of gone) {
      // تنوعی که در سفارش‌ها آمده حذف نمی‌شود (برای برگشت موجودی و گزارش)، فقط غیرفعال می‌شود.
      if (used.has(g.id)) await db.update(schema.variants).set({ isActive: false, stock: 0 }).where(eq(schema.variants.id, g.id));
      else await db.delete(schema.variants).where(eq(schema.variants.id, g.id));
    }
  }
  for (const v of restocked) await notifyRestock(v);
  await logAdmin(me.id, "product.save", `product:${pid}`, `${name} — ${price.toLocaleString("fa-IR")} تومان، ${status}`);
  redirect(`/admin/products/${pid}?ok=1`);
}

export async function deleteProduct(id: number) {
  const me = await adminFor("catalog");
  await logAdmin(me.id, "product.delete", `product:${id}`);
  const db = await getDb();
  const used = await db.select({ n: sql<number>`count(*)::int` }).from(schema.orderItems).where(eq(schema.orderItems.productId, id));
  if (Number(used[0].n) > 0) {
    await db.update(schema.products).set({ status: "archived" }).where(eq(schema.products.id, id));
    redirect(`/admin/products/${id}?ok=${encodeURIComponent("این محصول در سفارش‌ها آمده؛ به‌جای حذف بایگانی شد.")}`);
  }
  await db.delete(schema.products).where(eq(schema.products.id, id));
  redirect("/admin/products?ok=" + encodeURIComponent("حذف شد."));
}

export async function duplicateProduct(id: number) {
  await adminFor("catalog");
  const db = await getDb();
  const p = await db.query.products.findFirst({ where: eq(schema.products.id, id) });
  if (!p) redirect("/admin/products");
  const { id: _omit, createdAt: _c, updatedAt: _u, ...rest } = p;
  const [n] = await db
    .insert(schema.products)
    .values({ ...rest, name: `${p.name} (کپی)`, slug: await uniqueSlug(`${p.slug}-copy`, null), status: "draft" })
    .returning({ id: schema.products.id });
  const vars = await db.query.variants.findMany({ where: eq(schema.variants.productId, id) });
  if (vars.length) await db.insert(schema.variants).values(vars.map(({ id: _i, ...v }) => ({ ...v, productId: n.id, stock: 0 })));
  redirect(`/admin/products/${n.id}?ok=${encodeURIComponent("کپی ساخته شد (پیش‌نویس، موجودی صفر).")}`);
}

/** شش محصول نمونهٔ دوخت با عکس رندر سه‌بعدی و همهٔ جزئیات (تکراری‌ها رد می‌شوند). */
export async function addSamples() {
  await adminFor("catalog");
  const n = await (await import("@/lib/samples")).addSampleProducts();
  redirect(`/admin/products?ok=${encodeURIComponent(n ? `${n.toLocaleString("fa-IR")} محصول نمونه اضافه شد.` : "محصولات نمونه از قبل اضافه شده‌اند.")}`);
}
