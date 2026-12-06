"use client";
export function Print() {
  return <button onClick={() => window.print()} style={{ padding: "8px 18px" }}>چاپ</button>;
}
