/**
 * صدا زدن کارهای زمان‌بندی‌شدهٔ سایت از تایمرهای systemd روی سرور.
 *   node scripts/cron.mjs every15 | daily | down <minutes> | daily-test
 * توکن از APP_SECRET ساخته می‌شود (همان src/lib/jobs.ts).
 */
import crypto from "node:crypto";
import fs from "node:fs";

for (const f of ["/etc/aven/aven.env", ".env"]) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
const [task = "every15", arg = ""] = process.argv.slice(2);
const token = crypto.createHmac("sha256", process.env.APP_SECRET || "").update("aven-cron-v1").digest("hex");
const base = `http://127.0.0.1:${process.env.PORT || 3100}`;
const q = task === "down" ? `task=down&minutes=${Number(arg) || 1}` : task === "daily-test" ? "task=daily&force=1" : `task=${task}`;
const r = await fetch(`${base}/api/internal/cron?${q}`, { method: "POST", headers: { "x-aven-cron": token }, signal: AbortSignal.timeout(120000) }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
const t = await r.text();
console.log(r.status, t);
process.exit(r.ok ? 0 : 1);
