/**
 * ساخت مدیر یا تغییر رمز مدیر از خط فرمان (روی سرور).
 *   node scripts/create-admin.mjs <username> [role]
 * رمز به‌صورت پنهان پرسیده می‌شود (در تاریخچهٔ ترمینال ذخیره نمی‌شود).
 * role: owner (پیش‌فرض) | manager | staff
 */
import readline from "node:readline";
import { hash } from "@node-rs/argon2";
import { connect } from "./_db.mjs";

const [username, role = "owner"] = process.argv.slice(2);
if (!username || !/^[a-z0-9_.-]{3,40}$/.test(username) || !["owner", "manager", "staff"].includes(role)) {
  console.error("Usage: node scripts/create-admin.mjs <username: a-z 0-9 . _ -> [owner|manager|staff]");
  process.exit(1);
}

function ask(q) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(q)) rl.output.write(s);
    };
    rl.question(q, (a) => {
      rl.close();
      process.stdout.write("\n");
      resolve(a);
    });
  });
}

const pw = process.env.ADMIN_PASSWORD || (await ask("Password (min 10 chars): "));
if (pw.length < 10) {
  console.error("Password must be at least 10 characters.");
  process.exit(1);
}
if (!process.env.ADMIN_PASSWORD && (await ask("Repeat password: ")) !== pw) {
  console.error("Passwords do not match.");
  process.exit(1);
}
const db = await connect();
const ph = await hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
const ex = await db.q("select id from admins where username = $1", [username]);
if (ex.length) {
  // بازیابی: رمز تازه و خاموش شدن ورود دومرحله‌ای (اگر گوشی گم شده باشد)
  await db.q("update admins set password_hash = $1, role = $2, is_active = true, totp_secret = '', totp_last_step = 0 where username = $3", [ph, role, username]);
  await db.q("delete from sessions where kind = 'admin' and user_id = $1", [ex[0].id]);
  console.log(`OK: password updated for "${username}" (${role}); two-step login turned off (turn it on again in Panel > My password)`);
} else {
  await db.q("insert into admins (username, name, password_hash, role) values ($1, $1, $2, $3)", [username, ph, role]);
  console.log(`OK: admin "${username}" created (${role}). Login: /admin`);
}
await db.end();
