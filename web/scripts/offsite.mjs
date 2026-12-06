/**
 * کپی پشتیبان‌ها به فضای ابری S3 سازگار (فضای ابری پارس‌پک، آروان و…) — بدون کتابخانهٔ اضافه.
 *   node scripts/offsite.mjs upload <file>...   بارگذاری
 *   node scripts/offsite.mjs prune              حذف نسخه‌های قدیمی‌تر از KEEP_DAYS
 *   node scripts/offsite.mjs test               بررسی دسترسی (فهرست پوشه)
 * تنظیمات در /etc/aven/backup.env (فقط root):
 *   S3_ENDPOINT=https://...   S3_BUCKET=...   S3_ACCESS_KEY=...   S3_SECRET_KEY=...
 *   S3_REGION=default   S3_PREFIX=aven/   KEEP_DAYS=30
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

const ENVF = process.env.BACKUP_ENV || "/etc/aven/backup.env";
if (fs.existsSync(ENVF)) {
  for (const line of fs.readFileSync(ENVF, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const E = process.env;
const endpoint = (E.S3_ENDPOINT || "").replace(/\/$/, "");
const bucket = E.S3_BUCKET || "";
const region = E.S3_REGION || "us-east-1";
const prefix = E.S3_PREFIX ?? "aven/";
if (!endpoint || !bucket || !E.S3_ACCESS_KEY || !E.S3_SECRET_KEY) {
  console.log(`offsite: not configured (${ENVF}); skipped`);
  process.exit(0);
}

const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest();
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** امضای AWS Signature V4 (آدرس‌دهی path-style). */
function sign(method, key, query = {}, headers = {}) {
  const u = new URL(endpoint);
  const now = new Date();
  const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = amz.slice(0, 8);
  const canonPath = `${u.pathname.replace(/\/$/, "")}/${bucket}${key ? "/" + key.split("/").map(enc).join("/") : "/"}`;
  const qs = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(query[k])}`).join("&");
  const h = { ...headers, host: u.host, "x-amz-date": amz, "x-amz-content-sha256": "UNSIGNED-PAYLOAD" };
  const names = Object.keys(h).map((k) => k.toLowerCase()).sort();
  const lower = Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), String(v).trim()]));
  const canon = [method, canonPath, qs, names.map((n) => `${n}:${lower[n]}\n`).join(""), names.join(";"), "UNSIGNED-PAYLOAD"].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const kSig = hmac(hmac(hmac(hmac("AWS4" + E.S3_SECRET_KEY, day), region), "s3"), "aws4_request");
  const sig = crypto.createHmac("sha256", kSig).update(toSign).digest("hex");
  delete h.host;
  h.Authorization = `AWS4-HMAC-SHA256 Credential=${E.S3_ACCESS_KEY}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}`;
  return { url: `${u.origin}${canonPath}${qs ? "?" + qs : ""}`, headers: h };
}

async function req(method, key, { query, headers, body } = {}) {
  const s = sign(method, key, query, headers);
  const r = await fetch(s.url, { method, headers: s.headers, body, duplex: body ? "half" : undefined, signal: AbortSignal.timeout(3600000) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${key || "/"}: HTTP ${r.status} ${text.slice(0, 300)}`);
  return text;
}

async function list() {
  const out = [];
  let token = "";
  do {
    const q = { "list-type": "2", prefix, ...(token ? { "continuation-token": token } : {}) };
    const xml = await req("GET", "", { query: q });
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const k = m[1].match(/<Key>([\s\S]*?)<\/Key>/)?.[1] ?? "";
      const d = m[1].match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] ?? "";
      out.push({ key: k.replace(/&amp;/g, "&"), date: new Date(d) });
    }
    token = xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? "";
  } while (token);
  return out;
}

const [cmd, ...files] = process.argv.slice(2);
try {
  if (cmd === "upload") {
    for (const f of files) {
      const size = fs.statSync(f).size;
      const key = `${prefix}${path.basename(f)}`;
      await req("PUT", key, { headers: { "content-length": String(size), "content-type": "application/octet-stream" }, body: Readable.toWeb(fs.createReadStream(f)) });
      console.log(`offsite: uploaded ${key} (${Math.round(size / 1048576)} MB)`);
    }
  } else if (cmd === "prune") {
    const keep = Number(E.KEEP_DAYS || 30);
    const cut = Date.now() - keep * 86400000;
    for (const o of await list()) {
      if (o.date.getTime() < cut) {
        await req("DELETE", o.key);
        console.log(`offsite: deleted ${o.key}`);
      }
    }
  } else if (cmd === "test") {
    const l = await list();
    console.log(`offsite: OK, ${l.length} file(s) under ${bucket}/${prefix}`);
  } else {
    console.log("usage: offsite.mjs upload <file>... | prune | test");
    process.exit(1);
  }
} catch (e) {
  console.error(`offsite: FAILED ${e.message}`);
  process.exit(1);
}
