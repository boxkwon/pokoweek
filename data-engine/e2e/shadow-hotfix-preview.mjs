import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.POKOWEEK_E2E_BASE_URL ?? "http://127.0.0.1:3104";
const executablePath = process.env.POKOWEEK_CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const targets = [
  ["shadow-mudkip", ["화풀이", "하이드로캐논", "대짱이"]],
  ["shadow-cranidos", ["화풀이", "램펄드", "스톤샤워"]],
  ["shadow-piloswine", ["화풀이", "신오의돌", "눈사태", "10만마력"]],
  ["shadow-tornadus-incarnate", ["화풀이", "화신폼", "폭풍"]],
];

const browser = await chromium.launch({ headless: true, executablePath });
try {
  for (const width of [375, 390, 430]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    for (const [id, phrases] of targets) {
      const response = await page.goto(`${baseUrl}/pokemon/${id}?date=2026-11-23`, { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200);
      const body = await page.locator("body").innerText();
      for (const phrase of phrases) assert.match(body, new RegExp(phrase));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    }
    await page.close();
  }
  console.log(JSON.stringify({ widths: [375, 390, 430], targets: targets.map(([id]) => id), passed: true }, null, 2));
} finally { await browser.close(); }

