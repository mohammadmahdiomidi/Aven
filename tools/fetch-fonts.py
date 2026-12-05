#!/usr/bin/env python3
"""
دریافت فونت‌های برند از Google Fonts و ذخیره روی سرور خودمان (self-host).

چرا: اگر دسترسی به گوگل در ایران مختل شود، سایت بی‌فونت نمی‌شود و سریع‌تر هم بارگذاری می‌شود.
خروجی: wp-content/themes/aven/assets/fonts/  (فایل‌های woff2 + fonts.css)
قالب خودکار از fonts.css محلی استفاده می‌کند اگر وجود داشته باشد (inc/setup.php).

اجرا (از ریشهٔ مخزن، با پایتون ۳ و بدون کتابخانهٔ اضافه):
    python3 tools/fetch-fonts.py

فقط زیرمجموعه‌های arabic، latin و latin-ext نگه داشته می‌شوند تا حجم کم بماند.
"""
import os
import re
import sys
import urllib.request

FAMILIES = (
    "family=Cormorant+Garamond:ital,wght@0,400;1,400;1,500"
    "&family=Italiana"
    "&family=Jost:wght@300;400;500"
    "&family=Vazirmatn:wght@200;300;400;500;600"
    "&display=swap"
)
CSS_URL = "https://fonts.googleapis.com/css2?" + FAMILIES
KEEP = {"arabic", "latin", "latin-ext"}
# با این مرورگر، گوگل فرمت woff2 می‌دهد.
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "wp-content", "themes", "aven", "assets", "fonts")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    os.makedirs(OUT, exist_ok=True)
    css = get(CSS_URL).decode("utf-8")
    blocks = re.findall(r"/\*\s*([\w-]+)\s*\*/\s*(@font-face\s*{[^}]*})", css)
    out, n, total = [], 0, 0
    for subset, block in blocks:
        if subset not in KEEP:
            continue
        family = re.search(r"font-family:\s*'([^']+)'", block).group(1)
        style = re.search(r"font-style:\s*(\w+)", block).group(1)
        weight = re.search(r"font-weight:\s*(\d+)", block).group(1)
        url = re.search(r"url\((https://[^)]+\.woff2)\)", block).group(1)
        name = "{}-{}-{}-{}.woff2".format(family.lower().replace(" ", "-"), weight, style, subset)
        data = get(url)
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        total += len(data)
        n += 1
        out.append("/* {} */\n".format(subset) + block.replace(url, name))
    header = (
        "/* فونت‌های Aven روی سرور خودمان. ساخته‌شده با tools/fetch-fonts.py — دستی ویرایش نکنید.\n"
        "   مجوز همهٔ فونت‌ها: SIL Open Font License 1.1 (README.md همین پوشه). */\n"
    )
    with open(os.path.join(OUT, "fonts.css"), "w", encoding="utf-8") as f:
        f.write(header + "\n".join(out) + "\n")
    print("{} فایل فونت، {:.0f} کیلوبایت → {}".format(n, total / 1024, OUT))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print("خطا:", e, file=sys.stderr)
        sys.exit(1)
