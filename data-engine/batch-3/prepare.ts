import { readFile } from "node:fs/promises";
import path from "node:path";
import { writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot } from "../lib/paths";
import { BatchThreeCandidateBundleSchema, BatchThreeEvidenceSchema, BatchThreeNormalizedDatasetSchema, type BatchThreePokemonId } from "./schemas";

const GENERATED_AT = "2026-12-02T12:00:00+09:00";
const SNAPSHOT = "data/raw/pogoapi/2026-11-17T00-49-59-500Z";
const RAW_ROOT = path.join(process.cwd(), SNAPSHOT);
const LEVELS = [30, 35, 40, 50] as const;
const CPM = new Map([[30, 0.7317000031471252], [35, 0.7615638375282288], [40, 0.79030001], [50, 0.84029999]]);
const COST = new Map([[30, { stardust: 75000, candy: 66, xlCandy: 0 }], [35, { stardust: 137000, candy: 130, xlCandy: 0 }], [40, { stardust: 225000, candy: 248, xlCandy: 0 }], [50, { stardust: 475000, candy: 248, xlCandy: 296 }]]);
export const BATCH_THREE_IDS = ["shadow-larvitar", "shadow-prinplup", "shadow-poliwhirl", "mega-houndoom", "alolan-marowak"] as const;

type Target = {
  dex: number;
  form: string;
  name: string;
  progressionBasis: "current_form" | "owned_base_form" | "evolution_target_shadow";
  progressionDex: number;
  progressionForm: string;
  progressionTarget: string;
  evolutions: { dex: number; form: string; name: string }[];
};

const targets: Record<BatchThreePokemonId, Target> = {
  "shadow-larvitar": { dex: 246, form: "Normal", name: "그림자 애버라스", progressionBasis: "evolution_target_shadow", progressionDex: 248, progressionForm: "Normal", progressionTarget: "마기라스", evolutions: [{ dex: 248, form: "Normal", name: "마기라스" }] },
  "shadow-prinplup": { dex: 394, form: "Normal", name: "그림자 팽태자", progressionBasis: "evolution_target_shadow", progressionDex: 395, progressionForm: "Normal", progressionTarget: "엠페르트", evolutions: [{ dex: 395, form: "Normal", name: "엠페르트" }] },
  "shadow-poliwhirl": { dex: 61, form: "Normal", name: "그림자 슈륙챙이", progressionBasis: "evolution_target_shadow", progressionDex: 62, progressionForm: "Normal", progressionTarget: "강챙이", evolutions: [{ dex: 62, form: "Normal", name: "강챙이" }, { dex: 186, form: "Normal", name: "왕구리" }] },
  "mega-houndoom": { dex: 229, form: "Normal", name: "메가헬가", progressionBasis: "owned_base_form", progressionDex: 229, progressionForm: "Normal", progressionTarget: "헬가", evolutions: [] },
  "alolan-marowak": { dex: 105, form: "Alola", name: "알로라 텅구리", progressionBasis: "current_form", progressionDex: 105, progressionForm: "Alola", progressionTarget: "알로라 텅구리", evolutions: [] },
};

const typeKo: Record<string, string> = { Rock: "바위", Ground: "땅", Dark: "악", Water: "물", Steel: "강철", Fighting: "격투", Fire: "불꽃", Ghost: "고스트" };
const moveKo: Record<string, string> = {
  Bite: "물기", "Rock Smash": "바위깨기", Stomp: "밟기", Crunch: "깨물어부수기", "Ancient Power": "원시의힘", "Iron Tail": "아이언테일", "Fire Blast": "불대문자", "Stone Edge": "스톤에지", "Brutal Swing": "세차게휘두르기", "Smack Down": "떨어뜨리기",
  Bubble: "거품", "Metal Claw": "메탈클로", "Bubble Beam": "거품광선", "Hydro Pump": "하이드로펌프", "Icy Wind": "얼어붙은바람", Waterfall: "폭포오르기", "Steel Wing": "강철날개", "Metal Sound": "메탈사운드", Blizzard: "눈보라", "Flash Cannon": "러스터캐논", "Drill Peck": "회전부리", "Hydro Cannon": "하이드로캐논",
  "Mud Shot": "머드숏", "Water Pulse": "물의파동", "Mud Bomb": "진흙폭탄", Scald: "열탕", "Dynamic Punch": "폭발펀치", "Ice Punch": "냉동펀치", "Power Up Punch": "그로우펀치", Counter: "카운터", Submission: "지옥의바퀴", Surf: "파도타기", "Weather Ball Water": "웨더볼(물)", Earthquake: "지진", "Ice Beam": "냉동빔",
  Snarl: "바크아웃", "Fire Fang": "불꽃엄니", "Foul Play": "속임수", Flamethrower: "화염방사",
  Hex: "병상첨병", "Fire Spin": "회오리불꽃", "Bone Club": "뼈다귀치기", "Shadow Ball": "섀도볼", "Flame Wheel": "불꽃휠", "Shadow Bone": "섀도본",
};
const evidenceIds = { stats: "pogoapi:pokemon_stats:ca23e7947d97", types: "pogoapi:pokemon_types:d2979fa632e6", moves: "pogoapi:current_pokemon_moves:8dff0aa9bb68", cpm: "pogoapi:cp_multiplier:61c96ee36079", costs: "pogoapi:pokemon_powerup_requirements:d8065e28e35b" };

function cp(a: number, d: number, s: number, level: number) { const m = CPM.get(level)!; return Math.max(10, Math.floor((a + 15) * Math.sqrt(d + 15) * Math.sqrt(s + 15) * m ** 2 / 10)); }
function progression(stats: { attack: number; defense: number; stamina: number }, shadow: boolean) { return LEVELS.map((level) => ({ level, cp: cp(stats.attack, stats.defense, stats.stamina, level), cumulativeCost: shadow ? null : COST.get(level)! })); }
function stages(values: ReturnType<typeof progression>, decisions: string[], reasons: string[], stops: string[]) { return values.map((item, i) => ({ ...item, decision: decisions[i], reason: reasons[i], stopCondition: stops[i], ...(i > 0 && item.cumulativeCost && values[i - 1].cumulativeCost ? { incrementalCost: { stardust: item.cumulativeCost.stardust - values[i - 1].cumulativeCost!.stardust, candy: item.cumulativeCost.candy - values[i - 1].cumulativeCost!.candy, xlCandy: item.cumulativeCost.xlCandy - values[i - 1].cumulativeCost!.xlCandy } } : {}) })); }
const dataStatus = { counters: "missing", values: "ready", useCases: "ready", movesets: "ready", investment: "ready", ivAdvice: "ready" } as const;
const baseMeta = { overallRating: null, rating: null, presentationMode: "training-first" as const, counters: [], counterRankingMode: "examples" as const, dataStatus };

function shadowGuide(id: "shadow-larvitar" | "shadow-prinplup" | "shadow-poliwhirl", p: ReturnType<typeof progression>) {
  const configs = {
    "shadow-larvitar": {
      name: "그림자 애버라스", evolution: "마기라스", image: "/images/pokemon/pokeapi-246-larvitar.png", types: ["바위", "땅"],
      verdictLabel: "마기라스로 쓸 개체만 보관", summary: "좋은 그림자 애버라스를 보관하고 악·바위 역할과 목표 기술을 먼저 정하세요. 화풀이를 확인해 스페셜 기술을 바꿀 필요가 있다면 지정 이벤트의 제거 가능 여부를 확인한 뒤 진화합니다. 떨어뜨리기는 노말 기술이므로 화풀이 제거와 직접 연결하지 않습니다.",
      raidMoves: { fastMove: { name: "물기", tags: ["fast_tm"] }, chargedMove: { name: "세차게휘두르기", tags: ["charged_tm"] }, conditions: ["마기라스 진화 후 악 타입 역할 조합입니다.", "세차게휘두르기로 바꾸려면 화풀이 보유 여부와 현재 제거 가능 이벤트를 먼저 확인하세요."], reason: "악 역할은 진화 후 설정하며 기술 해방은 화풀이 제거의 대체 수단이 아닙니다." },
      specialMoves: { fastMove: { name: "떨어뜨리기", tags: ["elite_tm_check", "event_limited"] }, chargedMove: { name: "스톤에지", tags: ["charged_tm"] }, conditions: ["떨어뜨리기는 과거 커뮤니티 데이 진화 한정 노말 기술입니다.", "현재 대단한 기술머신노말 습득 가능 여부를 게임에서 확인하세요.", "떨어뜨리기 습득 조건은 스페셜 기술인 화풀이 제거와 직접적인 관계가 없습니다."], reason: "바위 역할은 한정 노말 기술 조건과 스페셜 기술 설정을 분리해 확인합니다." },
      use: "마기라스 진화 후 악·바위 중 필요한 역할에 투입하되 절대 공격수 순위는 생성하지 않았습니다.", weaknesses: [{ type: "격투" }, { type: "물" }, { type: "풀" }, { type: "땅" }, { type: "강철" }, { type: "얼음" }], source: { name: "Pokémon GO · Larvitar Community Day Classic", url: "https://pokemongo.com/news/community-day-classic-Larvitar-january-2023?hl=en" }, eliteTm: "conditional",
    },
    "shadow-prinplup": {
      name: "그림자 팽태자", evolution: "엠페르트", image: "/images/pokemon/pokeapi-394-prinplup.png", types: ["물"],
      verdictLabel: "엠페르트 진화 전 화풀이·기술 조건 확인", summary: "좋은 그림자 팽태자를 보관하고 화풀이 보유 여부부터 확인하세요. 하이드로캐논을 진화로 얻으려면 지정 이벤트에서 화풀이를 미리 제거하고 실제 기술 습득 기간을 확인한 뒤 엠페르트로 진화해야 합니다.",
      raidMoves: { fastMove: { name: "폭포오르기", tags: ["fast_tm"] }, chargedMove: { name: "하이드로캐논", tags: ["elite_tm_check", "event_limited"] }, conditions: ["하이드로캐논은 과거·2026 커뮤니티 데이 진화 한정 스페셜 기술입니다.", "진화로 하이드로캐논을 얻으려면 지정 이벤트에서 화풀이를 미리 제거해야 합니다.", "현재 화풀이 제거 이벤트와 하이드로캐논 진화·대단한 기술머신스페셜 가능 여부를 각각 게임에서 확인하세요."], reason: "엠페르트 진화 전에 화풀이 제거와 한정 기술 기간을 모두 확인합니다." },
      specialMoves: null, use: "엠페르트 진화 후 레이드·PvP를 검토하되 순위와 매치업 승률은 미평가입니다.", weaknesses: [{ type: "풀" }, { type: "전기" }], source: { name: "Pokémon GO · Piplup Community Day Classic", url: "https://pokemongo.com/es-MX/news/communitydayclassic-piplup-jan-2026" }, eliteTm: "conditional",
    },
    "shadow-poliwhirl": {
      name: "그림자 슈륙챙이", evolution: "강챙이 또는 왕구리", image: "/images/pokemon/pokeapi-61-poliwhirl.png", types: ["물"],
      verdictLabel: "진화 분기·CP·화풀이를 먼저 확인", summary: "강챙이는 슈륙챙이 사탕 100개, 왕구리는 사탕 100개와 왕의징표석 1개가 필요합니다. PvP 예상 CP를 진화 전에 확인하고, 왕구리의 한정 스페셜 기술을 목표로 할 때는 화풀이 제거와 습득 기간을 먼저 확인하세요.",
      raidMoves: { fastMove: { name: "머드숏", tags: ["fast_tm"] }, chargedMove: { name: "얼어붙은바람", tags: ["charged_tm"] }, chargedMove2: { name: "열탕", tags: ["charged_tm"] }, conditions: ["강챙이 진화 후 PvP 조건부 조합이며 왕구리 기술이 아닙니다.", "화풀이가 남아 있으면 지정 이벤트에서 제거 가능 여부를 확인하세요. 기술 해방은 제거의 대체 수단이 아닙니다."], reason: "강챙이 분기와 PvP CP 상한을 확인한 뒤 기술을 설정합니다." },
      specialMoves: { fastMove: { name: "카운터", tags: ["elite_tm_check", "event_limited"] }, chargedMove: { name: "냉동빔", tags: ["elite_tm_check", "event_limited"] }, conditions: ["카운터는 강챙이의 과거 진화 한정 노말 기술입니다.", "냉동빔은 왕구리의 과거 진화 한정 스페셜 기술입니다.", "왕구리로 진화해 냉동빔을 얻으려면 화풀이를 지정 이벤트에서 미리 제거해야 합니다.", "현재 화풀이 제거와 각 한정 기술 습득 가능 기간을 게임에서 확인하세요."], reason: "강챙이와 왕구리의 한정 기술 종류 및 화풀이 관계를 분리합니다." },
      use: "PvP 팀에서 필요한 진화 분기를 고른 경우에만 투자하며 최적 IV·순위·승률은 생성하지 않았습니다.", weaknesses: [{ type: "풀" }, { type: "전기" }], source: { name: "Pokémon GO · Poliwag Community Day", url: "https://pokemongo.com/news/communityday-july-2023-poliwag" }, eliteTm: "conditional",
    },
  } as const;
  const c = configs[id];
  const shadowTraining = id === "shadow-larvitar" ? {
    frustration: { checkRequired: true as const, removalAvailability: "event_only_check_current" as const, currentAvailability: "unverified" as const, secondMoveIsNotReplacement: true as const },
    limitedChargedMove: { targetMove: null, requiresFrustrationRemovedBeforeEvolution: false },
    evolutionBranches: [{ target: "마기라스", candyRequired: 125, itemRequired: null, role: "악 또는 바위 레이드", targetMoves: ["물기", "세차게휘두르기", "떨어뜨리기", "스톤에지"], checkCpBeforeEvolution: false }],
    investmentSequence: ["좋은 개체 보관", "악·바위 역할 결정", "목표 기술과 습득 조건 확인", "필요한 경우 지정 이벤트에서 화풀이 제거", "마기라스로 진화", "진화 후 강화 판단"],
  } : id === "shadow-prinplup" ? {
    frustration: { checkRequired: true as const, removalAvailability: "event_only_check_current" as const, currentAvailability: "unverified" as const, secondMoveIsNotReplacement: true as const },
    limitedChargedMove: { targetMove: "하이드로캐논", requiresFrustrationRemovedBeforeEvolution: true },
    evolutionBranches: [{ target: "엠페르트", candyRequired: 100, itemRequired: null, role: "물 타입 레이드·PvP", targetMoves: ["폭포오르기", "하이드로캐논"], checkCpBeforeEvolution: true }],
    investmentSequence: ["좋은 개체 보관", "화풀이 보유 여부 확인", "지정 이벤트의 제거 가능 여부 확인", "하이드로캐논 습득 기간 확인", "엠페르트로 진화", "진화 후 강화 판단"],
  } : {
    frustration: { checkRequired: true as const, removalAvailability: "event_only_check_current" as const, currentAvailability: "unverified" as const, secondMoveIsNotReplacement: true as const },
    limitedChargedMove: { targetMove: "냉동빔", requiresFrustrationRemovedBeforeEvolution: true },
    evolutionBranches: [
      { target: "강챙이", candyRequired: 100, itemRequired: null, role: "물·격투 PvP", targetMoves: ["머드숏", "얼어붙은바람", "열탕", "카운터"], checkCpBeforeEvolution: true },
      { target: "왕구리", candyRequired: 100, itemRequired: "왕의징표석 1개", role: "물 PvP", targetMoves: ["머드숏", "웨더볼(물)", "냉동빔"], checkCpBeforeEvolution: true },
    ],
    investmentSequence: ["강챙이·왕구리 분기 결정", "사탕·왕의징표석 확인", "진화 후 예상 CP 확인", "화풀이와 한정 기술 조건 확인", "필요한 경우 지정 이벤트에서 화풀이 제거", "목표 폼으로 진화", "진화 후 강화 판단"],
  };
  const pvp = id === "shadow-larvitar" ? undefined : [
    { league: "great" as const, label: "슈퍼리그", cpLimit: 1500, decision: "conditional" as const, reason: `${c.evolution}를 실제 PvP 팀에서 사용할 때만 검토합니다.`, checkBeforePowerUp: "진화 후 예상 CP가 1,500을 넘지 않는지 확인", ivDirection: "최적 IV는 생성하지 않았습니다. 개체별 계산이 필요합니다.", powerUpTarget: "CP 1,500 이하", moveset: c.raidMoves, secondMove: { decision: "conditional" as const, reason: "PvP 팀이 확정된 경우에만 해방" }, xlCandy: { decision: "hold" as const, reason: "리그 목표 레벨을 확인하기 전에는 XL 보류" }, useCase: { rating: null, reason: "매치업 시뮬레이션 없이 조건부 판단" }, contextView: { verdictLabel: "슈퍼리그 팀이 정해진 경우만", summary: "CP 상한과 진화 후 기술을 먼저 확인하세요." } },
    { league: "ultra" as const, label: "하이퍼리그", cpLimit: 2500, decision: "conditional" as const, reason: `${c.evolution}를 실제 PvP 팀에서 사용할 때만 검토합니다.`, checkBeforePowerUp: "진화 후 예상 CP가 2,500을 넘지 않는지 확인", ivDirection: "슈퍼리그와 같은 IV를 자동 적용하지 않습니다.", powerUpTarget: "CP 2,500 이하", moveset: c.raidMoves, secondMove: { decision: "conditional" as const, reason: "PvP 팀이 확정된 경우에만 해방" }, xlCandy: { decision: "conditional" as const, reason: "목표 CP에 실제 XL이 필요한 개체만 검토" }, useCase: { rating: null, reason: "매치업 시뮬레이션 없이 조건부 판단" }, contextView: { verdictLabel: "하이퍼리그 목표 개체만", summary: "개체별 필요 레벨과 XL을 게임에서 확인하세요." } },
  ];
  return {
    ...baseMeta, name: c.name, formName: `그림자 · ${c.evolution} 진화 준비`, image: { src: c.image, alt: c.name, scale: 1 }, verdict: "conditional" as const, verdictLabel: c.verdictLabel, reason: "진화 전 강화보다 최종 진화·역할·기술 조건을 먼저 확정", summary: c.summary,
    useCases: { raid: { rating: null, reason: c.use }, pvp: { rating: null, reason: "리그 CP·팀 구성이 확정된 경우만 검토합니다." }, special: { rating: null, reason: "Shadow 유지와 정화를 근거 없이 일괄 권장하지 않습니다." } },
    movesets: { raid: c.raidMoves, ...(c.specialMoves ? { special: c.specialMoves } : {}) },
    investment: { order: shadowTraining.investmentSequence.map((label, index) => ({ id: `shadow-${index + 1}`, label })), powerUp: "hold", stardust: "hold", candy: "recommended", secondMove: id === "shadow-larvitar" ? "low" : "conditional", xlCandy: "hold", rareCandy: "low", eliteTm: c.eliteTm },
    investmentReasons: { powerUp: "진화 전 강화하지 말고 최종 진화 후 Lv.30에서 사용성을 확인하세요.", stardust: "Shadow 보정 비용을 게임에서 확인한 한 마리에만 사용하세요.", candy: "진화 사탕을 먼저 확보하세요.", secondMove: id === "shadow-larvitar" ? "레이드 단일 역할에는 후순위입니다." : "PvP 팀을 실제 사용할 때만 해방하세요.", xlCandy: "진화 후 Lv.40 사용 빈도를 확인하기 전에는 쓰지 마세요." },
    progressionContext: { mode: "reference" as const, title: `${c.evolution} 진화 후 CP 참고`, notice: "15/15/15 진화 대상 기준이며 Shadow 비용은 게임에서 확인합니다." },
    progression: { ivLabel: `15/15/15 ${c.evolution} 기준 예상 CP`, costBaselineLabel: "Shadow 강화 비용은 게임에서 확인", costStatus: "check_in_game", costNote: "일반 포켓몬 누적 비용을 Shadow 확정 비용으로 표시하지 않았습니다.", stages: stages(p, ["conditional", "conditional", "conditional", "hold"], ["진화 후 첫 시험 목표", "사용성이 확인된 경우", "반복 사용하는 주력인 경우", "장기 주력 한 마리만"], ["사용하지 않으면 Lv.30에서 멈추세요.", "사용 빈도가 낮으면 멈추세요.", "XL을 쓰기 전에 역할을 재확인하세요.", "XL 가치가 불명확하면 진행하지 마세요."]) },
    ...(pvp ? { pvpLeagueTargets: pvp } : {}),
    shadowTraining,
    ivAdvice: { general: `진화해 ${c.evolution}로 쓸 개체만 보관하고 정화를 자동 권장하지 않습니다.`, raid: "레이드용은 진화 후 공격 IV와 기술을 함께 확인하세요.", pvp: "최적 IV·순위·승률은 생성하지 않았습니다." }, weaknesses: c.weaknesses, values: { raid: null, pvp: null, special: null }, valueReasons: { raid: "절대 공격수 순위는 미평가입니다.", pvp: "매치업 근거가 없어 조건부입니다.", special: "Shadow 유지·정화는 개체별 판단입니다." }, recommendations: ["화풀이와 제거 가능 이벤트 확인", "진화 전 강화 보류", `${c.evolution} 역할과 기술 확인`, "Lv.30 시험 후 추가 투자"], source: c.source, battleTypes: ["shadow", "raid"] as const, types: c.types, category: "shadow" as const, categoryLabel: "그림자 레이드",
  };
}

function megaHoundoomGuide(p: ReturnType<typeof progression>) {
  return { ...baseMeta, name: "메가헬가", formName: "메가 · 기본형 헬가 강화", image: { src: "/images/pokemon/pokeapi-10048-mega-houndoom.png", alt: "메가헬가", scale: 1 }, overallRating: null, rating: null, verdict: "conditional" as const, verdictLabel: "악·불꽃 메가 역할이 필요할 때", presentationMode: "training-first" as const, reason: "헬가 강화·메가진화·메가 레벨은 서로 다른 투자", summary: "악 또는 불꽃 메가 역할이 필요한 좋은 헬가만 먼저 Lv.30까지 강화하세요. 메가 에너지 확보와 메가 레벨 상승은 포켓몬 CP 강화와 별개이며, 반복 사용을 확인한 뒤 Lv.40·XL을 결정합니다.",
    useCases: { raid: { rating: null, reason: "악·불꽃 약점 레이드에서 타입 역할을 선택할 수 있지만 절대 순위는 미평가입니다." }, mega: { rating: null, reason: "메가진화 중 타입 보너스와 2026 Super Max 대상이라는 공식 근거가 있으나 실제 보유 에너지·메가 레벨을 확인해야 합니다." } },
    movesets: { raid: { fastMove: { name: "바크아웃", tags: ["fast_tm"] }, chargedMove: { name: "속임수", tags: ["charged_tm"] }, conditions: ["악 타입 역할 조합입니다."], reason: "현재 일반 기술 목록으로 구성합니다." }, mega: { fastMove: { name: "불꽃엄니", tags: ["fast_tm"] }, chargedMove: { name: "화염방사", tags: ["charged_tm"] }, conditions: ["불꽃 타입 역할 조합입니다."], reason: "현재 일반 기술 목록으로 구성합니다." } },
    investment: { order: [{ id: "role", label: "악·불꽃 역할 선택" }, { id: "base", label: "기본형 헬가 기술 확인" }, { id: "30", label: "기본형 Lv.30 시험" }, { id: "energy", label: "메가 에너지와 메가 레벨 확인" }, { id: "40", label: "반복 사용 시 Lv.40" }, { id: "xl", label: "장기 주력일 때만 XL" }], powerUp: "conditional", stardust: "conditional", candy: "conditional", secondMove: "low", megaEnergy: "conditional", xlCandy: "hold", rareCandy: "low" },
    investmentReasons: { powerUp: "기본형 헬가를 Lv.30에서 먼저 시험하세요.", stardust: "메가 에너지와 실제 사용 일정이 있는 개체에만 씁니다.", candy: "기본형 강화와 메가 레벨 투자를 구분하세요.", secondMove: "레이드 한 역할만 쓸 때는 후순위입니다.", megaEnergy: "게임 내 보유량과 재진화 대기시간을 확인하세요.", xlCandy: "반복 사용하는 주력 한 마리가 확정되기 전에는 보류하세요." },
    progressionContext: { mode: "reference" as const, title: "기본형 헬가 강화 참고", notice: "15/15/15 헬가 기준이며 일시적인 메가 전투 CP가 아닙니다." }, progression: { ivLabel: "15/15/15 기본형 헬가 기준 예상 CP", costBaselineLabel: "Lv.20 일반 개체 기준 누적 비용", costStatus: "verified", costNote: "메가 에너지·메가 레벨 비용은 포함하지 않습니다.", stages: stages(p, ["recommended", "conditional", "conditional", "hold"], ["첫 실전 목표", "사용성이 확인된 경우", "반복 메가 주력인 경우", "장기 주력 한 마리만"], ["사용하지 않으면 Lv.30에서 멈추세요.", "다른 전력이 충분하면 멈추세요.", "XL 가치가 불명확하면 멈추세요.", "메가 일정이 없으면 진행하지 마세요."]) },
    ivAdvice: { general: "메가 에너지를 실제 확보한 헬가 중 공격 IV와 보유 기술을 비교하세요.", raid: "악·불꽃 중 필요한 역할을 먼저 정하세요.", mega: "기본형 강화와 메가 레벨을 별도로 확인하세요." }, weaknesses: [{ type: "격투" }, { type: "땅" }, { type: "바위" }, { type: "물" }], values: { raid: null, mega: null }, valueReasons: { raid: "전체 공격수 순위는 미평가입니다.", mega: "실제 에너지·메가 레벨에 따라 가치가 달라집니다." }, recommendations: ["기본형 헬가 Lv.30 시험", "메가 에너지·레벨은 별도 확인", "반복 사용 전 XL 보류"], source: { name: "Pokémon GO · Mega Squads 2026", url: "https://pokemongo.com/en/news/mega-squads-2026" }, battleTypes: ["mega", "raid"] as const, types: ["악", "불꽃"] as const, category: "mega" as const, categoryLabel: "메가 레이드" };
}

function alolanMarowakGuide(p: ReturnType<typeof progression>) {
  const pvpMoves = { fastMove: { name: "회오리불꽃", tags: ["fast_tm"] }, chargedMove: { name: "뼈다귀치기", tags: ["charged_tm"] }, chargedMove2: { name: "섀도본", tags: ["elite_tm_check", "event_limited"] }, conditions: ["섀도본은 과거 이벤트 진화 한정 기술입니다.", "현재 대단한 기술머신스페셜 습득 가능 여부를 게임에서 확인하세요."], reason: "슈퍼리그 팀이 확정된 경우의 조건부 조합입니다." };
  return { ...baseMeta, name: "알로라 텅구리", formName: "알로라폼 · 슈퍼리그 조건부", image: { src: "/images/pokemon/pokeapi-10115-alolan-marowak.png", alt: "알로라 텅구리", scale: 1 }, overallRating: null, rating: null, verdict: "conditional" as const, verdictLabel: "슈퍼리그 팀이 있을 때만 육성", presentationMode: "training-first" as const, reason: "CP 상한과 한정 기술 조건을 먼저 확인", summary: "알로라 텅구리는 슈퍼리그 CP 1,500 이하에서 사용할 팀이 있을 때만 육성하세요. 섀도본은 과거 이벤트 진화 한정 기술이므로 현재 습득 가능 여부를 확인하고, 일반 레이드 강화를 기본 추천하지 않습니다.",
    useCases: { pvp: { rating: null, reason: "슈퍼리그 팀 구성과 개체별 CP 계산이 필요한 조건부 선택입니다." }, raid: { rating: null, reason: "전체 레이드 공격수 비교 근거가 없어 강화를 기본 추천하지 않습니다." } }, movesets: { pvp: pvpMoves, raid: { fastMove: { name: "회오리불꽃", tags: ["fast_tm"] }, chargedMove: { name: "섀도볼", tags: ["charged_tm"] }, conditions: ["현재 일반 기술 목록으로 구성한 참고 조합입니다."], reason: "레이드 절대 순위는 미평가입니다." } },
    investment: { order: [{ id: "league", label: "슈퍼리그 사용 여부 결정" }, { id: "cp", label: "CP 1,500 이하 확인" }, { id: "move", label: "섀도본 습득 조건 확인" }, { id: "unlock", label: "실제 PvP 팀이면 해방" }, { id: "power", label: "상한을 넘지 않게 강화" }], powerUp: "conditional", stardust: "conditional", candy: "conditional", secondMove: "conditional", xlCandy: "hold", rareCandy: "low", eliteTm: "conditional" }, investmentReasons: { powerUp: "슈퍼리그 상한을 넘지 않는 개체만 강화하세요.", stardust: "실제 PvP 팀이 확정된 경우에만 사용하세요.", candy: "강화·해방 필요량을 개체별로 먼저 확인하세요.", secondMove: "PvP에서 두 차지 기술을 실제 사용할 때만 해방하세요.", xlCandy: "목표 CP에 XL이 필요한 개체인지 확인 전에는 보류하세요." },
    progressionContext: { mode: "reference" as const, title: "레벨별 CP 참고", notice: "15/15/15 기준이며 PvP 강화 목표가 아닙니다. 실제 개체 CP 1,500 상한을 우선합니다." }, progression: { ivLabel: "15/15/15 알로라 텅구리 기준 예상 CP", costBaselineLabel: "Lv.20 일반 개체 기준 누적 비용", costStatus: "verified", costNote: "개인별 PvP 목표 비용이 아니며 상한 초과에 주의하세요.", stages: stages(p, ["conditional", "hold", "hold", "hold"], ["개체별 CP 확인", "상한 초과 가능", "슈퍼리그 목표 아님", "XL 기본 보류"], ["CP 1,500 직전에 멈추세요.", "상한을 넘으면 진행하지 마세요.", "레이드 투자 근거가 없으면 멈추세요.", "XL 필요성이 확인되지 않으면 진행하지 마세요."]) },
    pvpLeagueTargets: [{ league: "great" as const, label: "슈퍼리그", cpLimit: 1500, decision: "conditional" as const, reason: "팀 구성과 섀도본 조건이 맞을 때만 육성합니다.", checkBeforePowerUp: "예상 CP가 1,500을 넘지 않는지 확인", ivDirection: "낮은 공격 IV가 유리할 수 있으나 최적 IV 순위는 생성하지 않았습니다.", powerUpTarget: "CP 1,500 이하", moveset: pvpMoves, secondMove: { decision: "conditional" as const, reason: "실제 PvP 팀일 때만 해방" }, xlCandy: { decision: "hold" as const, reason: "개체별 목표 레벨 확인 전 보류" }, useCase: { rating: null, reason: "매치업 시뮬레이션 없이 조건부 판단" }, contextView: { verdictLabel: "슈퍼리그 팀이 정해진 경우만", summary: "CP 상한과 기술 습득 조건을 먼저 확인하세요." } }],
    ivAdvice: { general: "알로라폼 ID를 확인하고 일반 텅구리와 혼동하지 마세요.", pvp: "CP 1,500 이하를 우선하며 최적 IV는 별도 계산하세요.", raid: "레이드용은 공격 IV보다 투자 보류 판단이 우선입니다." }, weaknesses: [{ type: "물" }, { type: "땅" }, { type: "바위" }, { type: "고스트" }, { type: "악" }], values: { raid: null, pvp: null }, valueReasons: { raid: "절대 순위는 미평가입니다.", pvp: "팀·매치업 근거가 필요합니다." }, recommendations: ["슈퍼리그 사용 여부 먼저 결정", "섀도본 현재 습득 가능 여부 확인", "CP 1,500 상한 전에 강화 중단"], source: { name: "Pokémon GO · Alola to Alola", url: "https://pokemongo.com/news/alola-to-alola" }, battleTypes: ["raid"] as const, types: ["불꽃", "고스트"] as const, category: "raid" as const, categoryLabel: "특별 레이드" };
}

function pool(raw: any) { return { fast: raw.fast_moves.map((x: string) => moveKo[x] ?? x), charged: raw.charged_moves.map((x: string) => moveKo[x] ?? x), eliteFast: raw.elite_fast_moves.map((x: string) => moveKo[x] ?? x), eliteCharged: raw.elite_charged_moves.map((x: string) => moveKo[x] ?? x) }; }

export async function prepareBatchThree(root = dataRoot) {
  const [statsText, typesText, movesText] = await Promise.all([readFile(path.join(RAW_ROOT, "pokemon_stats.json"), "utf8"), readFile(path.join(RAW_ROOT, "pokemon_types.json"), "utf8"), readFile(path.join(RAW_ROOT, "current_pokemon_moves.json"), "utf8")]);
  const stats = JSON.parse(statsText) as any[]; const types = JSON.parse(typesText) as any[]; const moves = JSON.parse(movesText) as any[];
  const sourceSnapshotHash = sha256(`${statsText}\n${typesText}\n${movesText}`);
  const lookup = (items: any[], dex: number, form: string) => items.find((x) => x.pokemon_id === dex && x.form === form);
  const pokemon = BATCH_THREE_IDS.map((id) => {
    const target = targets[id]; const stat = lookup(stats, target.dex, target.form); const type = lookup(types, target.dex, target.form); const move = lookup(moves, target.dex, target.form); const progressStat = lookup(stats, target.progressionDex, target.progressionForm);
    if (!stat || !type || !move || !progressStat) throw new Error(`Raw form missing: ${id}`);
    const evolutionTargets = target.evolutions.map((evolution) => { const es = lookup(stats, evolution.dex, evolution.form); const et = lookup(types, evolution.dex, evolution.form); const em = lookup(moves, evolution.dex, evolution.form); if (!es || !et || !em) throw new Error(`Evolution raw form missing: ${id}/${evolution.name}`); return { name: evolution.name, dexNumber: evolution.dex, types: et.type.map((x: string) => typeKo[x] ?? x), baseStats: { attack: es.base_attack, defense: es.base_defense, stamina: es.base_stamina }, moves: pool(em) }; });
    const baseStats = { attack: stat.base_attack, defense: stat.base_defense, stamina: stat.base_stamina };
    const progressStats = { attack: progressStat.base_attack, defense: progressStat.base_defense, stamina: progressStat.base_stamina };
    const shadow = target.progressionBasis === "evolution_target_shadow";
    return { id, dexNumber: target.dex, displayName: target.name, form: id, sourceForm: target.form, types: type.type.map((x: string) => typeKo[x] ?? x), baseStats, moves: pool(move), evolutionTargets, progressionTarget: target.progressionTarget, progression: progression(progressStats, shadow), progressionBasis: target.progressionBasis, evidenceIds: [evidenceIds.stats, evidenceIds.types, evidenceIds.moves, evidenceIds.cpm, ...(!shadow ? [evidenceIds.costs] : [])] };
  });
  const normalized = BatchThreeNormalizedDatasetSchema.parse({ schemaVersion: 1, generatedAt: GENERATED_AT, sourceSnapshot: SNAPSHOT, sourceSnapshotHash, pokemon });
  const evidence = BatchThreeEvidenceSchema.parse({ schemaVersion: 1, generatedAt: GENERATED_AT, records: [
    { id: "official:shadow-raid-rules-batch3", sourceId: "pokemon-go-shadow-raids", sourceType: "manual", url: "https://pokemongo.com/news/shadow-raids", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Official Shadow Raid and purification context"), reviewStatus: "reviewed", rawCollected: false, claim: "Shadow 개체의 유지·정화·투자를 일반형과 별도로 판단한다.", paths: ["pokemon.shadow-larvitar", "pokemon.shadow-prinplup", "pokemon.shadow-poliwhirl"] },
    { id: "official:shadow-frustration-rules", sourceId: "pokemon-go-help-shadow-pokemon", sourceType: "manual", url: "https://niantic.helpshift.com/hc/en/6-pokemon-go/faq/2396-shadow-pokemon-purified-pokemon/?hl=eng", publisher: "Pokémon GO Help Center", reviewedAt: GENERATED_AT, sourceHash: sha256("Shadow Pokemon know Frustration and can forget it with a Charged TM only during designated events"), reviewStatus: "reviewed", rawCollected: false, claim: "그림자 포켓몬의 화풀이는 지정 이벤트 기간에만 스페셜기술머신으로 제거할 수 있으며 현재 이벤트 여부는 별도로 확인해야 한다.", paths: ["pokemon.shadow-larvitar.shadowTraining.frustration", "pokemon.shadow-prinplup.shadowTraining.frustration", "pokemon.shadow-poliwhirl.shadowTraining.frustration"] },
    { id: "official:shadow-community-day-move-rule", sourceId: "pokemon-go-help-shadow-community-day-moves", sourceType: "manual", url: "https://niantic.helpshift.com/hc/en/6-pokemon-go/faq/2714-can-shadow-pokemon-learn-community-day-moves-when-evolved/", publisher: "Pokémon GO Help Center", reviewedAt: GENERATED_AT, sourceHash: sha256("Shadow Pokemon must forget Frustration before evolution to learn an exclusive Community Day Charged Attack"), reviewStatus: "reviewed", rawCollected: false, claim: "진화 한정 스페셜 기술을 진화로 얻으려는 그림자 포켓몬은 진화 전에 화풀이를 제거해야 한다. 기술 해방은 이를 대신하지 않는다.", paths: ["pokemon.shadow-prinplup.shadowTraining.limitedChargedMove", "pokemon.shadow-poliwhirl.shadowTraining.limitedChargedMove"] },
    { id: "pogoapi:pokemon-evolutions-batch3", sourceId: "pogoapi-pokemon-evolutions", sourceType: "api", url: "https://pogoapi.net/api/v1/pokemon_evolutions.json", publisher: "PoGo API", retrievedAt: GENERATED_AT, reviewedAt: GENERATED_AT, sourceHash: "2ae1757dd611ff7140fd62308cc3a8f0244004e6be68cc956e559c3250aab78d", reviewStatus: "reviewed", rawCollected: true, claim: "애버라스·팽태자·슈륙챙이의 진화 사탕과 왕구리 진화의 왕의징표석 요구량을 확인했다.", paths: ["pokemon.shadow-larvitar.shadowTraining.evolutionBranches", "pokemon.shadow-prinplup.shadowTraining.evolutionBranches", "pokemon.shadow-poliwhirl.shadowTraining.evolutionBranches"] },
    { id: "official:larvitar-smack-down", sourceId: "community-day-classic-larvitar-2023", sourceType: "manual", url: "https://pokemongo.com/news/community-day-classic-Larvitar-january-2023?hl=en", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Larvitar Community Day Classic evolution Smack Down Tyranitar"), reviewStatus: "reviewed", rawCollected: false, claim: "과거 이벤트에서 데기라스를 진화해 떨어뜨리기 마기라스를 얻는 조건을 확인했다. 현재 Elite TM 가능 여부는 별도 확인한다.", paths: ["pokemon.shadow-larvitar.evolutionMove"] },
    { id: "official:piplup-hydro-cannon-2026", sourceId: "community-day-classic-piplup-2026", sourceType: "manual", url: "https://pokemongo.com/es-MX/news/communitydayclassic-piplup-jan-2026", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Piplup Community Day Classic evolution Hydro Cannon Empoleon"), reviewStatus: "reviewed", rawCollected: false, claim: "2026 이벤트에서 팽태자를 진화해 하이드로캐논 엠페르트를 얻는 조건을 확인했다. 현재 Elite TM 가능 여부는 별도 확인한다.", paths: ["pokemon.shadow-prinplup.evolutionMove"] },
    { id: "official:poliwag-evolution-moves", sourceId: "community-day-poliwag-2023", sourceType: "manual", url: "https://pokemongo.com/news/communityday-july-2023-poliwag", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Poliwag Community Day Counter Poliwrath Ice Beam Politoed"), reviewStatus: "reviewed", rawCollected: false, claim: "과거 이벤트의 강챙이 카운터와 왕구리 냉동빔 진화 조건을 확인했다. 현재 Elite TM 가능 여부는 별도 확인한다.", paths: ["pokemon.shadow-poliwhirl.evolutionBranches"] },
    { id: "official:mega-houndoom-super-max", sourceId: "mega-squads-2026", sourceType: "manual", url: "https://pokemongo.com/en/news/mega-squads-2026", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Mega Houndoom Super Max eligibility and Mega Level investment"), reviewStatus: "reviewed", rawCollected: false, claim: "메가헬가의 Super Max 대상 및 메가 레벨과 메가 에너지 투자를 기본형 강화와 구분했다.", paths: ["pokemon.mega-houndoom.mega"] },
    { id: "official:alolan-marowak-shadow-bone", sourceId: "alola-to-alola-2022", sourceType: "manual", url: "https://pokemongo.com/news/alola-to-alola", publisher: "Pokémon GO", reviewedAt: GENERATED_AT, sourceHash: sha256("Cubone evolution Alolan Marowak Shadow Bone event"), reviewStatus: "reviewed", rawCollected: false, claim: "과거 이벤트에서 탕구리를 알로라 텅구리로 진화해 섀도본을 얻는 조건을 확인했다. 현재 Elite TM 가능 여부는 별도 확인한다.", paths: ["pokemon.alolan-marowak.specialMove"] },
  ] });
  const packageHash = sha256(normalized);
  const candidates = normalized.pokemon.map((item) => {
    const official = item.id === "shadow-larvitar" ? "official:larvitar-smack-down" : item.id === "shadow-prinplup" ? "official:piplup-hydro-cannon-2026" : item.id === "shadow-poliwhirl" ? "official:poliwag-evolution-moves" : item.id === "mega-houndoom" ? "official:mega-houndoom-super-max" : "official:alolan-marowak-shadow-bone";
    const guide = item.id.startsWith("shadow-") ? shadowGuide(item.id as "shadow-larvitar" | "shadow-prinplup" | "shadow-poliwhirl", item.progression) : item.id === "mega-houndoom" ? megaHoundoomGuide(item.progression) : alolanMarowakGuide(item.progression);
    return { pokemonId: item.id, generationMethod: "manual_ai" as const, generatedBy: { provider: "codex" as const, model: "gpt-6.2-sol", promptVersion: "pokemon-guide-coverage-batch-3-v2" as const, generatedAt: GENERATED_AT, sourcePackageHash: packageHash }, review: { status: "pending" as const }, evidenceConfidence: "medium" as const, editorialStatus: "ready" as const, editorialLimitations: item.id.startsWith("shadow-") ? ["Shadow 누적 강화 비용은 게임 내에서 확인한다.", "정화·진화 판단을 일괄 적용하지 않는다.", "현재 화풀이 제거 이벤트와 Elite TM 습득 가능 여부는 확정하지 않는다."] : ["절대 레이드·PvP 순위를 산출하지 않았다.", "현재 Elite TM 습득 가능 여부는 확정하지 않는다."], evidenceIds: [...item.evidenceIds, ...(item.id.startsWith("shadow-") ? ["official:shadow-raid-rules-batch3", "official:shadow-frustration-rules", "official:shadow-community-day-move-rule", "pogoapi:pokemon-evolutions-batch3"] : []), official], guide };
  });
  const bundle = BatchThreeCandidateBundleSchema.parse({ schemaVersion: 1, runId: "manual-ai-d-grade-batch-3-2026-12-02", generatedAt: GENERATED_AT, sourceSnapshotHash, promptVersion: "pokemon-guide-coverage-batch-3-v2", usage: null, candidates });
  await Promise.all([writeJsonAtomic(path.join(root, "normalized", "pokemon-guide-coverage-batch-3.json"), normalized), writeJsonAtomic(path.join(root, "candidates", "pokemon-guide-coverage-batch-3.json"), bundle), writeJsonAtomic(path.join(root, "evidence", "manual", "pokemon-guide-coverage-batch-3.json"), evidence)]);
  return { normalized, bundle, evidence };
}
