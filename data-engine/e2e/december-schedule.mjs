import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.POKOWEEK_E2E_BASE_URL ?? "http://127.0.0.1:3100";
const executablePath = process.env.POKOWEEK_CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({ headless: true, executablePath });

async function openSchedule(page, date, category = "all") {
  await page.goto(`${baseUrl}/schedule?date=${date}&category=${category}`, { waitUntil: "domcontentloaded" });
  await page.locator(".schedule-day-tabs").waitFor();
  await page.locator(".schedule-list-section").waitFor();
  assert.match(page.url(), new RegExp(`date=${date}`));
  assert.equal(await page.locator(".schedule-day-tabs a").count(), 7);
  assert.equal(await page.locator(".schedule-day-tabs a[aria-current='date']").count(), 1);
}

async function expectImagesLoaded(page) {
  const images = page.locator(".schedule-raid-artworks img");
  await images.first().waitFor();
  await page.waitForFunction(() => {
    const visible = [...document.querySelectorAll(".schedule-raid-artworks img")];
    return visible.length > 0 && visible.every((image) => image.complete && image.naturalWidth > 0);
  });
  assert.equal(await images.evaluateAll((nodes) => nodes.every((image) => image.complete && image.naturalWidth > 0)), true);
}

async function expectTitles(page, titles) {
  const text = await page.locator(".schedule-list-section").innerText();
  for (const title of titles) assert.match(text, new RegExp(title));
}

async function expectMaxArtwork(page, date, title, srcPattern) {
  await openSchedule(page, date, "max");
  const card = page.locator(".schedule-raid-row", { hasText: title }).first();
  assert.equal(await card.count(), 1, `${date}: missing ${title}`);
  const image = card.locator(".schedule-raid-artworks img").first();
  assert.equal(await image.count(), 1, `${date}: ${title} image element missing`);
  assert.match(await image.getAttribute("src"), srcPattern);
  await page.waitForFunction((targetTitle) => {
    const cards = [...document.querySelectorAll(".schedule-raid-row")];
    const target = cards.find((node) => node.textContent?.includes(targetTitle));
    const artwork = target?.querySelector(".schedule-raid-artworks img");
    return artwork instanceof HTMLImageElement && artwork.complete && artwork.naturalWidth > 0;
  }, title);
  assert.equal(await image.getAttribute("alt"), title);
}

try {
  const requiredDates = [
    { date: "2026-12-02", titles: ["레지드래고", "메가야도란", "알로라 디그다", "해무기"] },
    { date: "2026-12-06", titles: ["레지드래고", "메가야도란", "그림자 디아루가"] },
    { date: "2026-12-07", titles: ["레지드래고", "메가야도란", "알로라 디그다"] },
    { date: "2026-12-13", titles: ["아공이", "라이츄", "메가팬텀", "그림자 디아루가"] },
    { date: "2026-12-14", titles: ["아공이", "라이츄", "메가팬텀"] },
    { date: "2026-12-20", titles: ["칠색조", "메가무장조", "그림자 디아루가"] },
  ];

  for (const width of [375, 390, 430]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    for (const item of requiredDates) {
      await openSchedule(page, item.date);
      await expectTitles(page, item.titles);
      await expectImagesLoaded(page);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
        false,
        `${width}px ${item.date}: horizontal overflow`,
      );
    }

    await openSchedule(page, "2026-12-05", "max");
    const inteleon = page.locator(".schedule-event-row", { hasText: "거다이맥스 인텔리레온" }).first();
    assert.equal(await inteleon.count(), 1);
    assert.match(await inteleon.innerText(), /14:00\s*~\s*12\/05 17:00|14:00\s*~\s*17:00/);
    assert.equal(await inteleon.locator(".schedule-date-cue", { hasText: "시간 한정" }).count(), 1);

    await expectMaxArtwork(page, "2026-12-05", "다이맥스 프리지오", /pokeapi-615-cryogonal\.png/);
    await expectMaxArtwork(page, "2026-12-12", "다이맥스 모노두", /pokeapi-633-deino\.png/);
    await expectMaxArtwork(page, "2026-12-19", "다이맥스 이브이", /pokeapi-133-eevee\.png/);

    await openSchedule(page, "2026-12-19", "special");
    await expectTitles(page, ["클론 피카츄", "클론 이상해꽃", "아머드 뮤츠"]);
    await expectImagesLoaded(page);
    await page.screenshot({ path: `/tmp/pokoweek-december-${width}.png`, fullPage: true });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await openSchedule(page, "2026-12-08", "all");
  await expectTitles(page, ["레지드래고", "메가야도란", "아공이", "라이츄"]);
  await openSchedule(page, "2026-12-09", "all");
  await expectTitles(page, ["아공이", "라이츄", "메가팬텀"]);
  assert.doesNotMatch(await page.locator(".schedule-list-section").innerText(), /라티아스.*라티오스.*히드런/);

  await openSchedule(page, "2026-12-16", "all");
  await expectTitles(page, ["칠색조", "메가무장조"]);

  await openSchedule(page, "2026-12-19", "special");
  const armoredMewtwo = page.locator(".schedule-raid-row", { hasText: "아머드 뮤츠" }).first();
  assert.equal(await armoredMewtwo.count(), 1);
  await armoredMewtwo.locator(".schedule-raid-touch-target").click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /아머드 뮤츠/);
  assert.match(await dialog.innerText(), /상세 공략.*준비 중/);
  await dialog.getByRole("button", { name: "확인" }).click();

  await openSchedule(page, "2026-12-13", "event");
  await expectTitles(page, ["Pokémon Champions", "메테노 샤워", "커뮤니티 데이 DAY 2"]);
  assert.match(await page.locator(".schedule-list-section").innerText(), /일별 배치 미공개/);

  for (const date of ["2026-12-12", "2026-12-13"]) {
    await openSchedule(page, date, "event");
    const card = page.locator(".schedule-event-row", { hasText: `커뮤니티 데이 DAY ${date.endsWith("12") ? "1" : "2"}` });
    assert.equal(await card.count(), 1);
    const copy = await card.innerText();
    assert.match(copy, /09:00\s*~\s*12\/1[23] 21:00|09:00\s*~\s*21:00/);
    assert.match(copy, /핵심 이벤트/);
    assert.match(copy, /14:00\s*~\s*17:00/);
  }

  await openSchedule(page, "2026-12-09", "tier5");
  const raidHour = page.locator(".schedule-event-row", { hasText: "레이드아워 · 등장 보스 미공개" });
  assert.equal(await raidHour.count(), 1);
  assert.match(await raidHour.innerText(), /18:00\s*~\s*19:00/);
  assert.equal(await raidHour.locator("img").count(), 0);
  assert.equal(await raidHour.locator("a, button, [role='button']").count(), 0);

  await page.goto(`${baseUrl}/guide?date=2026-12-01`, { waitUntil: "domcontentloaded" });
  await page.locator(".guide-list-section").waitFor();
  assert.match(await page.locator(".guide-list-section").innerText(), /메가메타그로스/);
  await page.goto(`${baseUrl}/guide?date=2026-12-02`, { waitUntil: "domcontentloaded" });
  await page.locator(".guide-list-section").waitFor();
  const decemberSecondGuide = await page.locator("main").innerText();
  assert.doesNotMatch(decemberSecondGuide, /메가메타그로스|테오키스|메가헬가/);
  assert.match(decemberSecondGuide, /확정된 공략이 없어요/);
  for (const date of ["2026-12-07", "2026-12-14"]) {
    await page.goto(`${baseUrl}/guide?date=${date}`, { waitUntil: "domcontentloaded" });
    await page.locator(".guide-list-section").waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(), /메가메타그로스|테오키스|메가헬가/);
  }

  await page.goto(`${baseUrl}/pokemon/mega-metagross?date=2026-12-02`, { waitUntil: "domcontentloaded" });
  const weekBoard = page.locator(".pokemon-week-board");
  await weekBoard.waitFor();
  await page.waitForFunction(() => document.querySelector(".pokemon-week-board")?.textContent?.includes("등장 일정이 없어요"));
  assert.doesNotMatch(await weekBoard.innerText(), /11\/25|12\/01|테오키스/);
  await page.close();

  console.log("December schedule browser E2E passed for 375/390/430px and all required boundary dates.");
} finally {
  await browser.close();
}
