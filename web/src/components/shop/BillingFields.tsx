"use client";
/** فیلدهای اطلاعات فاکتور رسمی (حقیقی/حقوقی). در «حساب من» و فرم درخواست سفارش. */
import { useState } from "react";
import type { Billing } from "@/lib/db/schema";

export function BillingFields({ initial }: { initial: Billing }) {
  const [type, setType] = useState(initial.type ?? "person");
  const co = type === "company";
  return (
    <div className="bill-f">
      <fieldset className="fit-in">
        <label><input type="radio" name="type" value="person" checked={!co} onChange={() => setType("person")} /> حقیقی (شخص)</label>
        <label><input type="radio" name="type" value="company" checked={co} onChange={() => setType("company")} /> حقوقی (شرکت/سازمان)</label>
      </fieldset>
      <div className="g2-in">
        <label className="f">{co ? "نام شرکت/سازمان" : "نام و نام خانوادگی"}<input className="field" name="name" defaultValue={initial.name} required /></label>
        {co ? (
          <label className="f">شناسهٔ ملی (۱۱ رقم)<input className="field ltr" name="nationalId" defaultValue={initial.nationalId} inputMode="numeric" required /></label>
        ) : (
          <label className="f">کد ملی<input className="field ltr" name="nationalCode" defaultValue={initial.nationalCode} inputMode="numeric" required /></label>
        )}
        <label className="f">کد اقتصادی{co ? "" : " (اختیاری)"}<input className="field ltr" name="economicCode" defaultValue={initial.economicCode} inputMode="numeric" required={co} /></label>
        {co && <label className="f">شمارهٔ ثبت (اختیاری)<input className="field ltr" name="registrationNo" defaultValue={initial.registrationNo} /></label>}
        <label className="f">کد پستی<input className="field ltr" name="postcode" defaultValue={initial.postcode} inputMode="numeric" required /></label>
        <label className="f">تلفن (اختیاری)<input className="field ltr" name="phone" defaultValue={initial.phone} inputMode="tel" /></label>
      </div>
      <label className="f">نشانی کامل (مطابق مدارک)<textarea className="field" name="address" defaultValue={initial.address} required /></label>
    </div>
  );
}
