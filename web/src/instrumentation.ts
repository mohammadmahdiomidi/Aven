/** قلاب‌های سراسری Next: ثبت خطاهای سرور برای هشدار پیامکی به مدیران (src/lib/jobs.ts). */
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { recordError } = await import("./lib/jobs");
    await recordError(`${request.path}: ${err instanceof Error ? err.message : String(err)}`);
  } catch {}
}
