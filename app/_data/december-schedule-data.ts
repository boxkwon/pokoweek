import type { PokemonImage } from "../_lib/pokemon-artwork";
import { pokemon, type PokemonEntry, type PokemonType, type RaidKind, type RaidTier, type WeekEvent } from "./guide-data";

const CHECKED_AT = "2026-12-02T12:00:00+09:00";

const sources = {
  tropicalParadise: { name: "Pokémon GO · 열대낙원", url: "https://pokemongo.com/ko/news/tropical-paradise-2026" },
  gigantamaxInteleon: { name: "Pokémon GO · 거다이맥스 인텔리레온 맥스배틀 데이", url: "https://pokemongo.com/ko/news/gigantamax-inteleon-max-battle-day-2026" },
  champions: { name: "Pokémon GO · Pokémon Champions 콜라보", url: "https://pokemongo.com/ko/news/pokemon-champions-celebration-event-2026" },
  communityDay: { name: "Pokémon GO · 2026년 12월 커뮤니티 데이", url: "https://pokemongo.com/ko/news/community-day-december-2026" },
  miniorShowers: { name: "Pokémon GO · Minior Showers", url: "https://pokemongo.com/news/minior-meteor-showers-2026" },
  cloneRaidDay: { name: "Pokémon GO · 클론 스페셜 레이드 데이", url: "https://pokemongo.com/ko/news/clone-special-raid-day-2026" },
  decemberHub: { name: "Pokémon GO Hub · December 2026 schedule", url: "https://pokemongohub.net/post/event/pokemon-go-december-2026-events/" },
  leekDuck: { name: "Leek Duck · December 2026 events", url: "https://leekduck.com/events/" },
  leekDuckDecemberNinthRaidHour: { name: "Leek Duck · Unannounced Raid Hour", url: "https://leekduck.com/events/raidhour20261209/" },
} as const;

type ArtworkMatch = "exact_form" | "base_form";
type DecemberArtwork = { image: PokemonImage; match: ArtworkMatch; source: "existing" | "pokeapi_sprites" };

function artwork(src: string, match: ArtworkMatch = "exact_form", source: DecemberArtwork["source"] = "pokeapi_sprites", scale = 1): DecemberArtwork {
  return { image: { src, scale, objectPosition: "50% 54%" }, match, source };
}

export const decemberScheduleArtwork = {
  alolanDiglett: artwork("/images/pokemon/pokeapi-10105-alolan-diglett.png"),
  frillishFemale: artwork("/images/pokemon/pokeapi-592-frillish-female.png"),
  frillishMale: artwork("/images/pokemon/pokeapi-592-frillish.png"),
  pyukumuku: artwork("/images/pokemon/pokeapi-771-pyukumuku.png"),
  regidrago: artwork("/images/pokemon/pm895.icon.png", "exact_form", "existing"),
  megaSlowbro: artwork("/images/pokemon/pokeapi-10071-mega-slowbro.png"),
  shadowDialga: artwork("/images/pokemon/pm483.icon.png", "base_form", "existing"),
  dynamaxCryogonal: artwork("/images/pokemon/pokeapi-615-cryogonal.png", "base_form"),
  gigantamaxInteleon: artwork("/images/pokemon/pokeapi-818-inteleon.png", "base_form"),
  wimpod: artwork("/images/pokemon/pokeapi-767-wimpod.png"),
  bagon: artwork("/images/pokemon/pokeapi-371-bagon.png"),
  litten: artwork("/images/pokemon/pokeapi-725-litten.png"),
  frigibax: artwork("/images/pokemon/pokeapi-996-frigibax.png"),
  raichu: artwork("/images/pokemon/pokeapi-26-raichu.png"),
  garchomp: artwork("/images/pokemon/pokeapi-445-garchomp.png"),
  rillaboom: artwork("/images/pokemon/pokeapi-812-rillaboom.png"),
  latias: artwork("/images/pokemon/pm380.icon.png", "exact_form", "existing"),
  latios: artwork("/images/pokemon/pm381.icon.png", "exact_form", "existing"),
  heatran: artwork("/images/pokemon/pokeapi-485-heatran.png"),
  cobalion: artwork("/images/pokemon/pokeapi-638-cobalion.png"),
  terrakion: artwork("/images/pokemon/pokeapi-639-terrakion.png"),
  virizion: artwork("/images/pokemon/pokeapi-640-virizion.png"),
  regieleki: artwork("/images/pokemon/pokeapi-894-regieleki.png"),
  megaGengar: artwork("/images/pokemon/pokeapi-10094-mega-gengar.png"),
  dynamaxDeino: artwork("/images/pokemon/pokeapi-633-deino.png", "base_form"),
  starly: artwork("/images/pokemon/pokeapi-396-starly.png"),
  dynamaxEevee: artwork("/images/pokemon/pokeapi-133-eevee.png", "base_form"),
  hoOh: artwork("/images/pokemon/pokeapi-250-ho-oh.png"),
  megaSkarmory: artwork("/images/pokemon/pokeapi-227-skarmory.png", "base_form"),
  bergmite: artwork("/images/pokemon/pokeapi-712-bergmite.png"),
  clonePikachu: artwork("/images/pokemon/pokeapi-25-pikachu.png", "base_form"),
  cloneVenusaur: artwork("/images/pokemon/pokeapi-3-venusaur.png", "base_form"),
  cloneCharizard: artwork("/images/pokemon/pokeapi-6-charizard.png", "base_form"),
  cloneBlastoise: artwork("/images/pokemon/pokeapi-9-blastoise.png", "base_form"),
  armoredMewtwo: artwork("/images/pokemon/pokeapi-150-mewtwo.png", "base_form"),
} satisfies Record<string, DecemberArtwork>;

function schedulePokemon(id: string, name: string, types: readonly PokemonType[], asset: DecemberArtwork): PokemonEntry {
  return { id, name, types, image: asset.image, href: `/pokemon/${id}` };
}

export const decemberSchedulePokemon = {
  alolanDiglett: schedulePokemon("alolan-diglett", "디그다(알로라의 모습)", ["땅", "강철"], decemberScheduleArtwork.alolanDiglett),
  frillishFemale: schedulePokemon("frillish-female", "탱그릴(암컷의 모습)", ["물", "고스트"], decemberScheduleArtwork.frillishFemale),
  frillishMale: schedulePokemon("frillish-male", "탱그릴(수컷의 모습)", ["물", "고스트"], decemberScheduleArtwork.frillishMale),
  pyukumuku: schedulePokemon("pyukumuku", "해무기", ["물"], decemberScheduleArtwork.pyukumuku),
  regidrago: schedulePokemon("regidrago", "레지드래고", ["드래곤"], decemberScheduleArtwork.regidrago),
  megaSlowbro: schedulePokemon("mega-slowbro", "메가야도란", ["물", "에스퍼"], decemberScheduleArtwork.megaSlowbro),
  shadowDialga: schedulePokemon("shadow-dialga", "그림자 디아루가", ["강철", "드래곤"], decemberScheduleArtwork.shadowDialga),
  dynamaxCryogonal: schedulePokemon("dynamax-cryogonal", "다이맥스 프리지오", ["얼음"], decemberScheduleArtwork.dynamaxCryogonal),
  gigantamaxInteleon: schedulePokemon("gigantamax-inteleon", "거다이맥스 인텔리레온", ["물"], decemberScheduleArtwork.gigantamaxInteleon),
  wimpod: schedulePokemon("wimpod", "꼬시레", ["벌레", "물"], decemberScheduleArtwork.wimpod),
  bagon: schedulePokemon("bagon", "아공이", ["드래곤"], decemberScheduleArtwork.bagon),
  litten: schedulePokemon("litten", "냐오불", ["불꽃"], decemberScheduleArtwork.litten),
  frigibax: schedulePokemon("frigibax", "드니차", ["드래곤", "얼음"], decemberScheduleArtwork.frigibax),
  raichu: schedulePokemon("raichu", "라이츄", ["전기"], decemberScheduleArtwork.raichu),
  garchomp: schedulePokemon("garchomp", "한카리아스", ["드래곤", "땅"], decemberScheduleArtwork.garchomp),
  rillaboom: schedulePokemon("rillaboom", "고릴타", ["풀"], decemberScheduleArtwork.rillaboom),
  latias: schedulePokemon("latias", "라티아스", ["드래곤", "에스퍼"], decemberScheduleArtwork.latias),
  latios: schedulePokemon("latios", "라티오스", ["드래곤", "에스퍼"], decemberScheduleArtwork.latios),
  heatran: schedulePokemon("heatran", "히드런", ["불꽃", "강철"], decemberScheduleArtwork.heatran),
  cobalion: schedulePokemon("cobalion", "코바르온", ["강철", "격투"], decemberScheduleArtwork.cobalion),
  terrakion: schedulePokemon("terrakion", "테라키온", ["바위", "격투"], decemberScheduleArtwork.terrakion),
  virizion: schedulePokemon("virizion", "비리디온", ["풀", "격투"], decemberScheduleArtwork.virizion),
  regieleki: schedulePokemon("regieleki", "레지에레키", ["전기"], decemberScheduleArtwork.regieleki),
  megaGengar: schedulePokemon("mega-gengar", "메가팬텀", ["고스트", "독"], decemberScheduleArtwork.megaGengar),
  dynamaxDeino: schedulePokemon("dynamax-deino", "다이맥스 모노두", ["악", "드래곤"], decemberScheduleArtwork.dynamaxDeino),
  starly: schedulePokemon("starly", "찌르꼬", ["노말", "비행"], decemberScheduleArtwork.starly),
  dynamaxEevee: schedulePokemon("dynamax-eevee", "다이맥스 이브이", ["노말"], decemberScheduleArtwork.dynamaxEevee),
  hoOh: schedulePokemon("ho-oh", "칠색조", ["불꽃", "비행"], decemberScheduleArtwork.hoOh),
  megaSkarmory: schedulePokemon("mega-skarmory", "메가무장조", ["강철", "비행"], decemberScheduleArtwork.megaSkarmory),
  bergmite: schedulePokemon("bergmite", "꽁어름", ["얼음"], decemberScheduleArtwork.bergmite),
  clonePikachu: schedulePokemon("clone-pikachu", "클론 피카츄", ["전기"], decemberScheduleArtwork.clonePikachu),
  cloneVenusaur: schedulePokemon("clone-venusaur", "클론 이상해꽃", ["풀", "독"], decemberScheduleArtwork.cloneVenusaur),
  cloneCharizard: schedulePokemon("clone-charizard", "클론 리자몽", ["불꽃", "비행"], decemberScheduleArtwork.cloneCharizard),
  cloneBlastoise: schedulePokemon("clone-blastoise", "클론 거북왕", ["물"], decemberScheduleArtwork.cloneBlastoise),
  armoredMewtwo: schedulePokemon("armored-mewtwo", "아머드 뮤츠", ["에스퍼"], decemberScheduleArtwork.armoredMewtwo),
} satisfies Record<string, PokemonEntry>;

function dayLabel(dateKey: string) {
  const value = new Date(`${dateKey}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }).format(value);
  return `${weekday} ${value.getUTCDate()}`;
}

type EventInput = {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  category: WeekEvent["category"];
  categoryLabel: string;
  pokemon?: readonly PokemonEntry[];
  guidePokemonIds?: readonly string[];
  raidTier?: RaidTier;
  raidKind?: RaidKind;
  priority?: number;
  reason: string;
  sources: NonNullable<WeekEvent["verification"]>["sources"];
  status?: NonNullable<WeekEvent["verification"]>["status"];
  note?: string;
  featuredHour?: string;
};

function scheduleEvent(input: EventInput): WeekEvent {
  const startDate = input.startAt.slice(0, 10);
  const endDate = input.endAt.slice(0, 10);
  const pokemonEntries = input.pokemon ?? [];
  return {
    id: input.id,
    scheduleType: input.featuredHour ? "featuredHour" : startDate === endDate ? "single" : "range",
    date: startDate,
    dayLabel: dayLabel(startDate),
    startAt: input.startAt,
    endAt: input.endAt,
    availabilityTime: `${input.startAt.slice(5, 10).replace("-", "/")} ${input.startAt.slice(11, 16)} ~ ${input.endAt.slice(5, 10).replace("-", "/")} ${input.endAt.slice(11, 16)}`,
    featuredHour: input.featuredHour,
    title: input.title,
    category: input.category,
    categoryLabel: input.categoryLabel,
    raidTier: input.raidTier,
    raidKind: input.raidKind,
    raidRegion: "global",
    verification: {
      status: input.status ?? "verified",
      checkedAt: CHECKED_AT,
      sources: input.sources,
      note: input.note,
    },
    rating: undefined,
    priority: input.priority ?? 4,
    reason: input.reason,
    pokemon: pokemonEntries,
    guidePokemonIds: input.guidePokemonIds ?? pokemonEntries.map((entry) => entry.id),
  };
}

const official = (source: (typeof sources)[keyof typeof sources]) => [source] as const;
const monthly = [sources.decemberHub, sources.leekDuck] as const;

export const championsLegendaryPool = [
  decemberSchedulePokemon.latias,
  decemberSchedulePokemon.latios,
  decemberSchedulePokemon.heatran,
  decemberSchedulePokemon.cobalion,
  decemberSchedulePokemon.terrakion,
  decemberSchedulePokemon.virizion,
  decemberSchedulePokemon.regieleki,
  decemberSchedulePokemon.regidrago,
] as const;

export const decemberUnscheduledRaidPools = [{
  id: "pokemon-champions-legendary-pool-2026",
  startDate: "2026-12-09",
  endDate: "2026-12-15",
  pokemonIds: championsLegendaryPool.map((entry) => entry.id),
  reason: "공식 공지는 전체 8종과 기간만 공개했으며 일별 배치와 12월 9일 레이드아워 보스는 12월 2일 현재 미공개",
  sources: [sources.champions, sources.leekDuck],
}] as const;

const raidPokemonSandygast: PokemonEntry = {
  id: "sandygast",
  name: "모래꿍",
  types: ["고스트", "땅"],
  image: { src: "/images/pokemon/pokeapi-769-sandygast.png", scale: 1, objectPosition: "50% 54%" },
  href: "/pokemon/sandygast",
};

export const decemberScheduleEvents = [
  scheduleEvent({ id: "tropical-paradise-event-2026", title: "열대낙원", startAt: "2026-12-01T10:00:00+09:00", endAt: "2026-12-07T20:00:00+09:00", category: "event", categoryLabel: "기간제 이벤트", pokemon: [decemberSchedulePokemon.pyukumuku], guidePokemonIds: [], priority: 5, reason: "해무기 데뷔 · 이벤트 GO패스", sources: official(sources.tropicalParadise) }),
  scheduleEvent({ id: "tropical-paradise-one-star-2026", title: "알로라 디그다 · 탱그릴 암컷 · 탱그릴 수컷 · 모래꿍", startAt: "2026-12-01T10:00:00+09:00", endAt: "2026-12-07T20:00:00+09:00", category: "legendary", categoryLabel: "이벤트 1성", raidTier: 1, raidKind: "special", pokemon: [decemberSchedulePokemon.alolanDiglett, decemberSchedulePokemon.frillishFemale, decemberSchedulePokemon.frillishMale, raidPokemonSandygast], reason: "열대낙원 공식 이벤트 레이드", sources: official(sources.tropicalParadise) }),
  scheduleEvent({ id: "tropical-paradise-three-star-2026", title: "해무기", startAt: "2026-12-01T10:00:00+09:00", endAt: "2026-12-07T20:00:00+09:00", category: "legendary", categoryLabel: "이벤트 3성", raidTier: 3, raidKind: "special", pokemon: [decemberSchedulePokemon.pyukumuku], reason: "Pokémon GO 첫 등장", sources: official(sources.tropicalParadise) }),
  scheduleEvent({ id: "december-regidrago-five-star-2026", title: "레지드래고", startAt: "2026-12-02T06:00:00+09:00", endAt: "2026-12-08T22:00:00+09:00", category: "legendary", categoryLabel: "5성 레이드", raidTier: 5, raidKind: "normal", pokemon: [decemberSchedulePokemon.regidrago], reason: "12월 5성 로테이션", sources: monthly, status: "corroborated", note: "정확한 06:00 시작·22:00 종료는 Leek Duck 개별 일정 기준." }),
  scheduleEvent({ id: "december-mega-slowbro-2026", title: "메가야도란", startAt: "2026-12-02T06:00:00+09:00", endAt: "2026-12-08T22:00:00+09:00", category: "mega", categoryLabel: "메가 레이드", raidTier: "mega", raidKind: "mega", pokemon: [decemberSchedulePokemon.megaSlowbro], reason: "12월 메가 로테이션", sources: monthly, status: "corroborated", note: "정확한 06:00 시작·22:00 종료는 Leek Duck 개별 일정 기준." }),
  scheduleEvent({ id: "dynamax-cryogonal-week-2026-11-30", title: "다이맥스 프리지오", startAt: "2026-11-30T06:00:00+09:00", endAt: "2026-12-06T21:00:00+09:00", category: "max", categoryLabel: "맥스 먼데이·주간 맥스", pokemon: [decemberSchedulePokemon.dynamaxCryogonal], reason: "월요일 파워스폿 집중 · 해당 주 맥스배틀 등장", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "regidrago-raid-hour-2026-12-02", title: "레지드래고 레이드아워", startAt: "2026-12-02T18:00:00+09:00", endAt: "2026-12-02T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "legendary", categoryLabel: "5성 레이드", raidTier: 5, raidKind: "normal", pokemon: [decemberSchedulePokemon.regidrago], priority: 5, reason: "12월 2일 레이드아워", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "wimpod-spotlight-hour-2026-12-03", title: "꼬시레 스포트라이트아워", startAt: "2026-12-03T18:00:00+09:00", endAt: "2026-12-03T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "event", categoryLabel: "스포트라이트 아워", pokemon: [decemberSchedulePokemon.wimpod], reason: "포켓몬을 보냈을 때 사탕 2배", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "gigantamax-inteleon-day-2026", title: "거다이맥스 인텔리레온 맥스배틀 데이", startAt: "2026-12-05T14:00:00+09:00", endAt: "2026-12-05T17:00:00+09:00", category: "max", categoryLabel: "별6 맥스배틀", pokemon: [decemberSchedulePokemon.gigantamaxInteleon], priority: 5, reason: "3시간 한정 거다이맥스 배틀", sources: official(sources.gigantamaxInteleon) }),
  ...shadowDialgaWeekend("2026-12-05", "2026-12-06"),
  scheduleEvent({ id: "dynamax-deino-week-2026-12-07", title: "다이맥스 모노두", startAt: "2026-12-07T06:00:00+09:00", endAt: "2026-12-13T21:00:00+09:00", category: "max", categoryLabel: "맥스 먼데이·주간 맥스", pokemon: [decemberSchedulePokemon.dynamaxDeino], reason: "월요일 파워스폿 집중 · 해당 주 맥스배틀 등장", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "pokemon-champions-event-2026", title: "Pokémon Champions 콜라보 이벤트", startAt: "2026-12-08T10:00:00+09:00", endAt: "2026-12-14T20:00:00+09:00", category: "event", categoryLabel: "기간제 이벤트", pokemon: [], guidePokemonIds: [], priority: 5, reason: "이벤트 GO패스 · 스페셜 배경", sources: official(sources.champions) }),
  scheduleEvent({ id: "pokemon-champions-one-star-2026", title: "아공이 · 냐오불 · 드니차", startAt: "2026-12-08T10:00:00+09:00", endAt: "2026-12-14T20:00:00+09:00", category: "legendary", categoryLabel: "이벤트 1성", raidTier: 1, raidKind: "special", pokemon: [decemberSchedulePokemon.bagon, decemberSchedulePokemon.litten, decemberSchedulePokemon.frigibax], reason: "Champions 콜라보 공식 이벤트 레이드", sources: official(sources.champions) }),
  scheduleEvent({ id: "pokemon-champions-three-star-2026", title: "라이츄 · 한카리아스 · 고릴타", startAt: "2026-12-08T10:00:00+09:00", endAt: "2026-12-14T20:00:00+09:00", category: "legendary", categoryLabel: "이벤트 3성", raidTier: 3, raidKind: "special", pokemon: [decemberSchedulePokemon.raichu, decemberSchedulePokemon.garchomp, decemberSchedulePokemon.rillaboom], reason: "Champions 콜라보 공식 이벤트 레이드", sources: official(sources.champions) }),
  scheduleEvent({ id: "pokemon-champions-legendary-pool-notice-2026", title: "Champions 전설 레이드 풀 · 일별 배치 미공개", startAt: "2026-12-09T06:00:00+09:00", endAt: "2026-12-15T22:00:00+09:00", category: "event", categoryLabel: "미공개 일정", pokemon: [], guidePokemonIds: [], reason: "8종의 전체 기간만 확인됨 · 일별 보스는 공식 발표 후 등록", sources: official(sources.champions), note: "라티아스·라티오스·히드런·코바르온·테라키온·비리디온·레지에레키·레지드래고의 일별 배치는 12월 2일 현재 미공개." }),
  scheduleEvent({ id: "unannounced-raid-hour-2026-12-09", title: "레이드아워 · 등장 보스 미공개", startAt: "2026-12-09T18:00:00+09:00", endAt: "2026-12-09T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "legendary", categoryLabel: "5성 레이드아워", raidTier: 5, raidKind: "normal", pokemon: [], guidePokemonIds: [], priority: 5, reason: "등장 보스 미공개", sources: official(sources.leekDuckDecemberNinthRaidHour), status: "corroborated", note: "레이드아워 개최와 현지 시각 18:00~19:00은 확인됐으나 대상 보스는 12월 2일 현재 미공개." }),
  scheduleEvent({ id: "december-mega-gengar-2026", title: "메가팬텀", startAt: "2026-12-09T06:00:00+09:00", endAt: "2026-12-15T22:00:00+09:00", category: "mega", categoryLabel: "메가 레이드", raidTier: "mega", raidKind: "mega", pokemon: [decemberSchedulePokemon.megaGengar], reason: "12월 메가 로테이션", sources: monthly, status: "corroborated", note: "정확한 06:00 시작·22:00 종료는 Leek Duck 개별 일정 기준." }),
  scheduleEvent({ id: "starly-spotlight-hour-2026-12-10", title: "찌르꼬 스포트라이트아워", startAt: "2026-12-10T18:00:00+09:00", endAt: "2026-12-10T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "event", categoryLabel: "스포트라이트 아워", pokemon: [decemberSchedulePokemon.starly], reason: "포획 별의모래 2배", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "minior-geminids-2026", title: "메테노 샤워 · 쌍둥이자리 유성우", startAt: "2026-12-11T17:00:00+09:00", endAt: "2026-12-16T23:59:00+09:00", category: "event", categoryLabel: "기간제 이벤트", pokemon: [pokemon.minior], guidePokemonIds: [], reason: "매일 17:00~21:00 출현 확률 증가 · 북반구 코어 색상은 공식 확인 필요", sources: official(sources.miniorShowers) }),
  scheduleEvent({ id: "december-community-day-2026-12-12", title: "2026년 12월 커뮤니티 데이 DAY 1", startAt: "2026-12-12T09:00:00+09:00", endAt: "2026-12-12T21:00:00+09:00", featuredHour: "14:00 ~ 17:00", category: "community", categoryLabel: "커뮤니티 데이", pokemon: [], guidePokemonIds: [], priority: 5, reason: "09:00~21:00 확장 등장 · 14:00~17:00 핵심 대량발생 및 지정 보너스", sources: official(sources.communityDay) }),
  scheduleEvent({ id: "december-community-day-2026-12-13", title: "2026년 12월 커뮤니티 데이 DAY 2", startAt: "2026-12-13T09:00:00+09:00", endAt: "2026-12-13T21:00:00+09:00", featuredHour: "14:00 ~ 17:00", category: "community", categoryLabel: "커뮤니티 데이", pokemon: [], guidePokemonIds: [], priority: 5, reason: "09:00~21:00 확장 등장 · 14:00~17:00 핵심 대량발생 및 지정 보너스", sources: official(sources.communityDay) }),
  ...shadowDialgaWeekend("2026-12-12", "2026-12-13"),
  scheduleEvent({ id: "dynamax-eevee-week-2026-12-14", title: "다이맥스 이브이", startAt: "2026-12-14T06:00:00+09:00", endAt: "2026-12-20T21:00:00+09:00", category: "max", categoryLabel: "맥스 먼데이·주간 맥스", pokemon: [decemberSchedulePokemon.dynamaxEevee], reason: "월요일 파워스폿 집중 · 해당 주 맥스배틀 등장", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "december-ho-oh-five-star-2026", title: "칠색조", startAt: "2026-12-16T06:00:00+09:00", endAt: "2026-12-22T22:00:00+09:00", category: "legendary", categoryLabel: "5성 레이드", raidTier: 5, raidKind: "normal", pokemon: [decemberSchedulePokemon.hoOh], reason: "12월 5성 로테이션", sources: monthly, status: "corroborated", note: "정확한 06:00 시작·22:00 종료는 Leek Duck 개별 일정 기준." }),
  scheduleEvent({ id: "december-mega-skarmory-2026", title: "메가무장조", startAt: "2026-12-16T06:00:00+09:00", endAt: "2026-12-22T22:00:00+09:00", category: "mega", categoryLabel: "메가 레이드", raidTier: "mega", raidKind: "mega", pokemon: [decemberSchedulePokemon.megaSkarmory], reason: "12월 메가 로테이션", sources: monthly, status: "corroborated", note: "폼 전용 로컬 아트가 없어 기본 무장조 이미지를 사용. 이름과 ID는 메가무장조로 유지." }),
  scheduleEvent({ id: "ho-oh-raid-hour-2026-12-16", title: "칠색조 레이드아워", startAt: "2026-12-16T18:00:00+09:00", endAt: "2026-12-16T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "legendary", categoryLabel: "5성 레이드", raidTier: 5, raidKind: "normal", pokemon: [decemberSchedulePokemon.hoOh], priority: 5, reason: "12월 16일 레이드아워", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "bergmite-spotlight-hour-2026-12-17", title: "꽁어름 스포트라이트아워", startAt: "2026-12-17T18:00:00+09:00", endAt: "2026-12-17T19:00:00+09:00", featuredHour: "18:00 ~ 19:00", category: "event", categoryLabel: "스포트라이트 아워", pokemon: [decemberSchedulePokemon.bergmite], reason: "진화 XP 2배", sources: monthly, status: "corroborated" }),
  scheduleEvent({ id: "clone-one-star-morning-2026-12-19", title: "클론 피카츄", startAt: "2026-12-19T06:00:00+09:00", endAt: "2026-12-19T14:00:00+09:00", category: "legendary", categoryLabel: "특별 1성", raidTier: 1, raidKind: "special", pokemon: [decemberSchedulePokemon.clonePikachu], priority: 5, reason: "클론 스페셜 레이드 데이 오전", sources: official(sources.cloneRaidDay) }),
  scheduleEvent({ id: "clone-three-star-morning-2026-12-19", title: "클론 이상해꽃 · 클론 리자몽 · 클론 거북왕", startAt: "2026-12-19T06:00:00+09:00", endAt: "2026-12-19T14:00:00+09:00", category: "legendary", categoryLabel: "특별 3성", raidTier: 3, raidKind: "special", pokemon: [decemberSchedulePokemon.cloneVenusaur, decemberSchedulePokemon.cloneCharizard, decemberSchedulePokemon.cloneBlastoise], priority: 5, reason: "클론 스페셜 레이드 데이 오전", sources: official(sources.cloneRaidDay) }),
  scheduleEvent({ id: "armored-mewtwo-raid-day-2026-12-19", title: "아머드 뮤츠", startAt: "2026-12-19T14:00:00+09:00", endAt: "2026-12-19T17:00:00+09:00", category: "legendary", categoryLabel: "특별 전설 레이드", raidTier: 5, raidKind: "special", pokemon: [decemberSchedulePokemon.armoredMewtwo], priority: 5, reason: "3시간 한정 · 포획 시 사이코브레이크", sources: official(sources.cloneRaidDay) }),
  scheduleEvent({ id: "clone-one-star-evening-2026-12-19", title: "클론 피카츄", startAt: "2026-12-19T17:00:00+09:00", endAt: "2026-12-19T21:00:00+09:00", category: "legendary", categoryLabel: "특별 1성", raidTier: 1, raidKind: "special", pokemon: [decemberSchedulePokemon.clonePikachu], priority: 5, reason: "클론 스페셜 레이드 데이 저녁", sources: official(sources.cloneRaidDay) }),
  scheduleEvent({ id: "clone-three-star-evening-2026-12-19", title: "클론 이상해꽃 · 클론 리자몽 · 클론 거북왕", startAt: "2026-12-19T17:00:00+09:00", endAt: "2026-12-19T21:00:00+09:00", category: "legendary", categoryLabel: "특별 3성", raidTier: 3, raidKind: "special", pokemon: [decemberSchedulePokemon.cloneVenusaur, decemberSchedulePokemon.cloneCharizard, decemberSchedulePokemon.cloneBlastoise], priority: 5, reason: "클론 스페셜 레이드 데이 저녁", sources: official(sources.cloneRaidDay) }),
  ...shadowDialgaWeekend("2026-12-19", "2026-12-20"),
] satisfies readonly WeekEvent[];

function shadowDialgaWeekend(startDate: string, endDate: string) {
  return [scheduleEvent({
    id: `shadow-dialga-weekend-${startDate}`,
    title: "그림자 디아루가",
    startAt: `${startDate}T00:00:00+09:00`,
    endAt: `${endDate}T23:59:00+09:00`,
    category: "shadow",
    categoryLabel: "그림자 5성",
    raidTier: 5,
    raidKind: "shadow",
    pokemon: [decemberSchedulePokemon.shadowDialga],
    reason: "12월 주말 그림자 레이드",
    sources: monthly,
    status: "corroborated",
    note: "월간 로테이션은 확인됐으나 일반 레이드 운영 시간과 같은 일별 세부 시각은 공식 공지에 없음.",
  })] as const;
}

