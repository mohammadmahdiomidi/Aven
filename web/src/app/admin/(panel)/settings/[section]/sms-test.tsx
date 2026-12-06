"use client";
import { useState } from "react";
import { testSms } from "./sms-action";

export function SmsTest() {
  const [msg, setMsg] = useState("");
  return (
    <form
      className="box row"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg("در حال ارسال…");
        setMsg(await testSms(String(new FormData(e.currentTarget).get("m") || "")));
      }}
    >
      <b>ارسال آزمایشی کد ورود</b>
      <input className="in ltr" name="m" placeholder="09121234567" style={{ maxWidth: 200 }} required />
      <button className="btn lt" type="submit">ارسال</button>
      <span className="note">{msg}</span>
    </form>
  );
}
