import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import {
  championsLegendaryPool,
  decemberScheduleArtwork,
  decemberScheduleEvents,
  decemberSchedulePokemon,
  decemberUnscheduledRaidPools,
} from "../../app/_data/december-schedule-data";
import {
  getEventEndDateKey,
  getEventStartDateKey,
  getEventsByCategory,
  getEventsByDate,
  getGuidesForWeek,
  getGuideSelectionForEvent,
  getPokemonEventsForWeek,
  getWeekByStartDate,
  resolveWeekEventAction,
} from "../../app/_data/queries";
import { hasRealPokemonArtwork } from "../../app/_lib/pokemon-artwork";

const TARGET_WEEKS = ["2026-11-30", "2026-12-07", "2026-12-14"] as const;

test("three audited December weeks contain recovered canonical schedule data", () => {
  assert.deepEqual(TARGET_WEEKS.map((week) => getWeekByStartDate(week).events.length), [15, 17, 17]);

  const expectedByDate: Record<string, readonly string[]> = {
    "2026-12-02": ["tropical-paradise-one-star-2026", "december-regidrago-five-star-2026", "december-mega-slowbro-2026", "regidrago-raid-hour-2026-12-02"],
    "2026-12-05": ["gigantamax-inteleon-day-2026", "shadow-dialga-weekend-2026-12-05"],
    "2026-12-07": ["tropical-paradise-three-star-2026", "dynamax-deino-week-2026-12-07"],
    "2026-12-13": ["pokemon-champions-three-star-2026", "december-community-day-2026-12-13", "shadow-dialga-weekend-2026-12-12"],
    "2026-12-14": ["pokemon-champions-event-2026", "dynamax-eevee-week-2026-12-14"],
    "2026-12-19": ["armored-mewtwo-raid-day-2026-12-19", "clone-three-star-morning-2026-12-19", "clone-three-star-evening-2026-12-19"],
    "2026-12-20": ["december-ho-oh-five-star-2026", "december-mega-skarmory-2026", "shadow-dialga-weekend-2026-12-19"],
  };

  for (const [date, ids] of Object.entries(expectedByDate)) {
    const week = getWeekByStartDate(date < "2026-12-07" ? "2026-11-30" : date < "2026-12-14" ? "2026-12-07" : "2026-12-14");
    const actual = new Set(getEventsByDate(week.events, date).map((event) => event.id));
    for (const id of ids) assert(actual.has(id), `${date}: missing ${id}`);
  }
});

test("the December recovery records 38 confirmed or announced raid and Max forms without forcing Shadow Tornadus", () => {
  const ids = new Set<string>();
  const seenEvents = new Set<string>();
  for (const weekStart of TARGET_WEEKS) {
    const week = getWeekByStartDate(weekStart);
    for (const event of [...getEventsByCategory(week.events, "all"), ...getEventsByCategory(week.events, "max")]) {
      if (seenEvents.has(event.id) || getEventEndDateKey(event) < "2026-12-01" || getEventStartDateKey(event) > "2026-12-20") continue;
      seenEvents.add(event.id);
      for (const entry of event.pokemon) ids.add(entry.id);
    }
  }
  for (const pool of decemberUnscheduledRaidPools) for (const id of pool.pokemonIds) ids.add(id);

  assert.equal(ids.size, 38);
  assert.equal(ids.has("shadow-tornadus-incarnate"), false);
  assert.equal(ids.has("shadow-dialga"), true);
  assert.equal(decemberUnscheduledRaidPools.length, 1);
  assert.deepEqual(decemberUnscheduledRaidPools[0].pokemonIds, championsLegendaryPool.map((entry) => entry.id));
});

test("unannounced Champions daily assignments stay out of raid cards", () => {
  const week = getWeekByStartDate("2026-12-07");
  const decemberNinthRaids = getEventsByCategory(getEventsByDate(week.events, "2026-12-09"), "all");
  const poolIds = new Set(championsLegendaryPool.map((entry) => entry.id));
  assert.equal(decemberNinthRaids.some((event) => event.pokemon.some((entry) => poolIds.has(entry.id))), false);

  const notice = getEventsByDate(week.events, "2026-12-09").find((event) => event.id === "pokemon-champions-legendary-pool-notice-2026");
  assert(notice);
  assert.equal(notice.raidTier, undefined);
  assert.equal(notice.pokemon.length, 0);
  assert.match(notice.reason, /일별 보스는 공식 발표 후 등록/);
});

test("the December 9 Raid Hour is scheduled without inventing a boss", () => {
  const week = getWeekByStartDate("2026-12-07");
  const event = getEventsByDate(week.events, "2026-12-09").find((entry) => entry.id === "unannounced-raid-hour-2026-12-09");
  assert(event);
  assert.equal(event.featuredHour, "18:00 ~ 19:00");
  assert.equal(event.raidTier, 5);
  assert.equal(event.pokemon.length, 0);
  assert.equal(event.guidePokemonIds.length, 0);
  assert.match(event.title, /등장 보스 미공개/);
});

test("Community Day keeps extended appearances separate from core hours", () => {
  const week = getWeekByStartDate("2026-12-07");
  for (const date of ["2026-12-12", "2026-12-13"]) {
    const event = getEventsByDate(week.events, date).find((entry) => entry.id === `december-community-day-${date}`);
    assert(event);
    assert.equal(event.startAt, `${date}T09:00:00+09:00`);
    assert.equal(event.endAt, `${date}T21:00:00+09:00`);
    assert.equal(event.featuredHour, "14:00 ~ 17:00");
    assert.match(event.reason, /09:00~21:00 확장 등장/);
  }
});

test("Guide and Pokemon detail schedules exclude events that ended before the selected date", () => {
  const firstWeek = getWeekByStartDate("2026-11-30");
  const decemberFirst = new Set(getGuidesForWeek(firstWeek, "2026-12-01").map((guide) => guide.id));
  assert(decemberFirst.has("mega-metagross"));
  assert(decemberFirst.has("deoxys-normal"));

  const decemberSecond = new Set(getGuidesForWeek(firstWeek, "2026-12-02").map((guide) => guide.id));
  assert.equal(decemberSecond.has("mega-metagross"), false);
  assert.equal(decemberSecond.has("deoxys-normal"), false);
  assert.equal(decemberSecond.has("mega-houndoom"), false);
  assert.equal(getPokemonEventsForWeek(firstWeek, "mega-metagross", "2026-12-02").length, 0);
  assert(getPokemonEventsForWeek(firstWeek, "mega-metagross", "2026-12-01").length > 0);

  for (const [weekStart, date] of [["2026-12-07", "2026-12-07"], ["2026-12-14", "2026-12-14"]] as const) {
    const guides = getGuidesForWeek(getWeekByStartDate(weekStart), date);
    assert(guides.every((guide) => getPokemonEventsForWeek(getWeekByStartDate(weekStart), guide.id, date).length > 0));
  }
});

test("KST start, end, same-day, and split-window boundaries remain exact", () => {
  const firstWeek = getWeekByStartDate("2026-11-30");
  assert.equal(getEventsByDate(firstWeek.events, "2026-11-30").some((event) => event.id === "tropical-paradise-event-2026"), false);
  assert.equal(getEventsByDate(firstWeek.events, "2026-12-01").some((event) => event.id === "tropical-paradise-event-2026"), true);

  const secondWeek = getWeekByStartDate("2026-12-07");
  assert.equal(getEventsByDate(secondWeek.events, "2026-12-07").some((event) => event.id === "tropical-paradise-event-2026"), true);
  assert.equal(getEventsByDate(secondWeek.events, "2026-12-08").some((event) => event.id === "tropical-paradise-event-2026"), false);

  const thirdWeek = getWeekByStartDate("2026-12-14");
  const cloneRows = getEventsByDate(thirdWeek.events, "2026-12-19").filter((event) => event.id.startsWith("clone-"));
  assert.equal(cloneRows.length, 4);
  assert(cloneRows.every((event) => event.startAt?.endsWith("+09:00") && event.endAt?.endsWith("+09:00")));
  assert.equal(getEventsByDate(thirdWeek.events, "2026-12-20").some((event) => event.id.startsWith("clone-")), false);
});

test("December Pokemon IDs and local artwork are complete with explicit base-form fallbacks", async () => {
  assert.equal(Object.keys(decemberSchedulePokemon).length, 35);
  const ids = Object.values(decemberSchedulePokemon).map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);

  for (const entry of Object.values(decemberSchedulePokemon)) {
    assert(hasRealPokemonArtwork(entry.image), `${entry.id}: placeholder artwork`);
    assert(entry.image.src.startsWith("/images/pokemon/"), `${entry.id}: external artwork`);
    await assert.doesNotReject(() => access(path.join(process.cwd(), "public", entry.image.src)));
  }

  const assets = Object.values(decemberScheduleArtwork);
  assert.equal(assets.filter((asset) => asset.match === "exact_form").length, 24);
  assert.equal(assets.filter((asset) => asset.match === "base_form").length, 11);
  assert.equal(assets.filter((asset) => asset.image.placeholder).length, 0);
});

test("every recovered schedule entry has Evidence and no duplicate event ID", () => {
  assert.equal(new Set(decemberScheduleEvents.map((event) => event.id)).size, decemberScheduleEvents.length);
  for (const event of decemberScheduleEvents) {
    assert(event.verification, `${event.id}: missing verification`);
    assert.equal(event.verification.checkedAt, "2026-12-02T12:00:00+09:00");
    assert(event.verification.sources.length > 0, `${event.id}: missing source`);
    assert(Date.parse(event.startAt!) < Date.parse(event.endAt!), `${event.id}: invalid range`);
  }
});

test("approved guides link exactly while unregistered December forms stay unavailable", () => {
  let broken = 0;
  let approved = 0;
  let unavailable = 0;
  const seen = new Set<string>();

  for (const weekStart of TARGET_WEEKS) {
    for (const event of getWeekByStartDate(weekStart).events) {
      if (seen.has(event.id) || event.pokemon.length === 0) continue;
      seen.add(event.id);
      const selections = getGuideSelectionForEvent(event);
      for (const selection of selections) {
        if (selection.guide) {
          approved += 1;
          if (selection.guide.id !== selection.pokemon.id) broken += 1;
        } else unavailable += 1;
      }
      const action = resolveWeekEventAction(event, event.date);
      if (selections.length === 1 && !selections[0].guide && action.href) broken += 1;
    }
  }

  assert.equal(broken, 0);
  assert(approved > 0);
  assert(unavailable > 0);
});

test("the approved 26-guide overlay remains byte-identical", async () => {
  const file = await readFile(path.join(process.cwd(), "data/approved/app-guide-overlays.json"));
  assert.equal(createHash("sha256").update(file).digest("hex"), "67c804d9373202d99944674bc9c42cb091451814a2b0fc45cc4dc25c0887ddc6");
  const overlays = JSON.parse(file.toString()) as readonly { id: string }[];
  assert.equal(overlays.length, 26);
  assert.equal(new Set(overlays.map((entry) => entry.id)).size, 26);
});
