/** اجرای مهاجرت‌های دیتابیس (پوشهٔ drizzle). برنامه هنگام شروع هم خودش این کار را می‌کند. */
import { connect } from "./_db.mjs";

const db = await connect();
await db.end();
console.log("OK: database schema is up to date");
