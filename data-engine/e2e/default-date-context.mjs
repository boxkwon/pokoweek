import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.POKOWEEK_E2E_BASE_URL ?? "http://127.0.0.1:3100";
const today = process.env.POKOWEEK_TEST_DATE ?? new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());
const browser = await chromium.launch({
  executablePath: process.env.POKOWEEK_CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

async function visit(path, selector) {
  const response = await page.goto(base + path, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200, path);
  const content = page.locator(selector);
  await content.waitFor();
  return content.innerText();
}

try {
  for (const path of ["/", "/schedule"]) {
    await visit(path, ".schedule-day-tabs");
    assert.equal(new URL(page.url()).searchParams.get("date"), today);
  }

  const explicitGuide = await visit(`/guide?date=${today}`, ".guide-screen");
  for (const path of ["/guide", "/guide?date=2026-02-30"]) {
    assert.equal(await visit(path, ".guide-screen"), explicitGuide);
    assert.equal(
      new URL(await page.getByRole("link", { name: "메가", exact: true }).getAttribute("href"), base).searchParams.get("date"),
      today,
    );
  }
  assert.equal(await visit("/guide?category=mega", ".guide-list-section"), await visit(`/guide?category=mega&date=${today}`, ".guide-list-section"));
  assert.equal(await visit("/prepare", ".prepare-screen"), await visit(`/prepare?date=${today}`, ".prepare-screen"));

  const detail = "/pokemon/mega-metagross";
  assert.equal(await visit(detail, ".pokemon-week-board"), await visit(`${detail}?date=${today}`, ".pokemon-week-board"));
  assert.match(await visit("/guide?date=2026-12-01", ".guide-list-section"), /메가메타그로스/);
  assert.match(await visit("/guide?date=2026-12-02", ".guide-list-section"), /확정된 공략이 없어요/);
  assert.doesNotMatch(await visit(`${detail}?date=2026-12-02`, ".pokemon-week-board"), /11\/25|12\/01/);
  const dateInRequestedWeek = today >= "2026-11-30" && today <= "2026-12-06" ? today : "2026-11-30";
  assert.equal(
    await visit("/guide?week=2026-11-30&date=bad", ".guide-list-section"),
    await visit(`/guide?date=${dateInRequestedWeek}`, ".guide-list-section"),
  );

  await visit("/schedule?week=2026-11-09&date=2026-11-13&category=tier3", ".schedule-day-tabs");
  await page.locator(".fresh-bottom-nav").getByRole("link", { name: "공략" }).click();
  await page.waitForURL((url) => url.pathname === "/guide" && url.searchParams.get("scheduleCategory") === "tier3");
  await page.locator(".fresh-bottom-nav").getByRole("link", { name: "일정" }).click();
  await page.waitForURL((url) => url.pathname === "/schedule" && url.searchParams.get("category") === "tier3");
  const restored = new URL(page.url()).searchParams;
  assert.equal(restored.get("week"), "2026-11-09");
  assert.equal(restored.get("date"), "2026-11-13");
  console.log(`Default date context browser E2E passed (KST ${today}).`);
} finally {
  await browser.close();
}
