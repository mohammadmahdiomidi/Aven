/**
 * اتصال به دیتابیس.
 * - روی سرور: DATABASE_URL=postgres://... (PostgreSQL جدا از rava روی پورت 5433؛ docs/web/DEPLOY.md)
 * - توسعهٔ محلی و آزمون: DATABASE_URL=pglite:./data/dev (PostgreSQL درون‌برنامه‌ای، بدون نصب)
 * مهاجرت‌های پوشهٔ drizzle (ساختار جدول‌ها) هنگام اولین اتصال خودکار اجرا می‌شوند؛
 * پس با هر انتشار نسخهٔ تازه، دیتابیس هم خودش به‌روز می‌شود (کار دستی لازم نیست).
 */
import "server-only";
import path from "node:path";
import * as schema from "./schema";

const MIGRATIONS = path.resolve(/*turbopackIgnore: true*/ process.env.MIGRATIONS_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "drizzle"));

type DB = import("drizzle-orm/postgres-js").PostgresJsDatabase<typeof schema>;

const g = globalThis as unknown as { __avenDb?: Promise<DB> };

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL || "pglite:./data/dev";
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const dir = url.slice("pglite:".length);
    if (dir !== "memory") (await import("node:fs")).mkdirSync(path.resolve(/*turbopackIgnore: true*/ dir), { recursive: true });
    const client = new PGlite(dir === "memory" ? undefined : path.resolve(/*turbopackIgnore: true*/ dir));
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS });
    return db as unknown as DB;
  }
  const postgres = (await import("postgres")).default;
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  // اتصال جدا و تک‌کاناله برای مهاجرت، سپس استخر اتصال اصلی
  const mig = postgres(url, { max: 1, onnotice: () => {} });
  await migrate(drizzle(mig), { migrationsFolder: MIGRATIONS });
  await mig.end();
  const client = postgres(url, { max: 8, idle_timeout: 30, prepare: true });
  return drizzle(client, { schema });
}

export function getDb(): Promise<DB> {
  if (!g.__avenDb) {
    g.__avenDb = connect();
    g.__avenDb.catch(() => (g.__avenDb = undefined)); // خطای اتصال: تلاش دوباره در درخواست بعد
  }
  return g.__avenDb;
}

export { schema };
