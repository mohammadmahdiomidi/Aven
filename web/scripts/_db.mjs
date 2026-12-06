/**
 * اتصال ساده برای اسکریپت‌های خط فرمان (بدون Next). هم PostgreSQL و هم PGlite (توسعهٔ محلی).
 * DATABASE_URL از محیط یا فایل .env (پوشهٔ جاری) یا /etc/aven/aven.env خوانده می‌شود.
 */
import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  for (const f of [path.resolve(".env"), path.resolve(".env.local"), "/etc/aven/aven.env"]) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

export async function connect() {
  loadEnv();
  const url = process.env.DATABASE_URL || "pglite:./data/dev";
  const migrations = path.resolve(process.env.MIGRATIONS_DIR || "drizzle");
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = url.slice(7);
    if (dir !== "memory") fs.mkdirSync(path.resolve(dir), { recursive: true });
    const db = new PGlite(dir === "memory" ? undefined : path.resolve(dir));
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(drizzle(db), { migrationsFolder: migrations });
    return {
      q: async (sql, params = []) => (await db.query(sql, params)).rows,
      end: () => db.close(),
    };
  }
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  await migrate(drizzle(sql), { migrationsFolder: migrations });
  return { q: (text, params = []) => sql.unsafe(text, params), end: () => sql.end() };
}
