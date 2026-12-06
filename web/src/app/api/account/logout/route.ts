import { redirect } from "next/navigation";
import { destroySession } from "@/lib/auth";
import { forbidden, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return forbidden();
  await destroySession("customer");
  redirect("/");
}
