"use client";
import { useState } from "react";
import { testEmail } from "./email-action";

export function EmailTest() {
  const [msg, setMsg] = useState("");
  return (
    <form
      className="box row"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg("در حال ارسال…");
        setMsg(await testEmail(String(new FormData(e.currentTarget).get("to") || "")));
      }}
    >
      <b>ارسال آزمایشی (نمونهٔ رسید آخرین سفارش پرداخت‌شده)</b>
      <input className="in ltr" name="to" type="email" placeholder="you@example.com" style={{ maxWidth: 260 }} required />
      <button className="btn lt" type="submit">ارسال</button>
      <span className="note">{msg}</span>
    </form>
  );
}
