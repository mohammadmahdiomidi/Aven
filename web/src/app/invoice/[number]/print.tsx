"use client";
export function PrintButton() {
  return <button className="btn" type="button" onClick={() => window.print()}>چاپ یا ذخیره به PDF</button>;
}
