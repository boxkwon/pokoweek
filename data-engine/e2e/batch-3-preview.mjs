import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.POKOWEEK_E2E_BASE_URL ?? "http://127.0.0.1:3103";
const executablePath = process.env.POKOWEEK_CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const targets = [
  ["shadow-larvitar", "그림자 애버라스", "마기라스"],
  ["shadow-prinplup", "그림자 팽태자", "하이드로캐논"],
  ["shadow-poliwhirl", "그림자 슈륙챙이", "강챙이 또는 왕구리"],
  ["mega-houndoom", "메가헬가", "기본형 헬가"],
  ["alolan-marowak", "알로라 텅구리", "1,500"],
];

const browser = await chromium.launch({ headless: true, executablePath });
try {
  for (const width of [375, 390, 430]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    for (const [id, name, expected] of targets) {
      const response = await page.goto(`${baseUrl}/pokemon/${id}?date=2026-11-23`, { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200, `${id}: HTTP`);
      const body = await page.locator("body").innerText();
      assert.match(body, new RegExp(name));
      assert.match(body, new RegExp(expected));
      assert.match(body, /XL/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, `${id} ${width}px overflow`);
      assert.equal(await page.locator("img").first().evaluate((image) => image.complete && image.naturalWidth > 0), true, `${id}: image`);
    }
    await page.close();
  }
  console.log(JSON.stringify({ widths: [375, 390, 430], routes: targets.map(([id]) => id), passed: true }, null, 2));
} finally {
  await browser.close();
}
