import path from "node:path";
import { readJson, writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot } from "../lib/paths";
import type { GuideOverlay } from "../standardization/release";
import { ShadowHotfixBundleSchema, ShadowHotfixEvidenceSchema, type ShadowHotfixPokemonId } from "./schemas";

const GENERATED_AT = "2026-12-02T16:00:00+09:00";
export const SHADOW_HOTFIX_TARGETS = ["shadow-mudkip", "shadow-cranidos", "shadow-piloswine", "shadow-tornadus-incarnate"] as const;
const BATCH_THREE_HASH = "f08e278b716f8c45a42a87f5a0542aaf2196cae4a6ac049f4075bb7a81e7b8e0";

type Guide = Record<string, any>;

function commonTraining(limitedMove: string | null, branches: any[], sequence: string[]) {
  return {
    frustration: { checkRequired: true, removalAvailability: "event_only_check_current", currentAvailability: "unverified", secondMoveIsNotReplacement: true },
    limitedChargedMove: { targetMove: limitedMove, requiresFrustrationRemovedBeforeEvolution: limitedMove !== null },
    evolutionBranches: branches,
    investmentSequence: sequence,
  };
}

function revise(id: ShadowHotfixPokemonId, source: Guide) {
  const guide = structuredClone(source);
  if (id === "shadow-mudkip") {
    const sequence = ["좋은 개체 보관", "화풀이 보유 여부 확인", "지정 이벤트의 화풀이 제거 가능 여부 확인", "하이드로캐논 진화 습득 이벤트 조건 확인", "대짱이까지 진화하고 기술 확인", "진화 후 강화 판단"];
    guide.summary = "좋은 그림자 물짱이를 보관하고 화풀이부터 확인하세요. 이벤트 진화로 하이드로캐논을 얻으려면 지정 이벤트에서 화풀이를 먼저 제거하고, 하이드로캐논 습득 기간에 대짱이까지 진화한 뒤 기술을 확인해야 합니다.";
    guide.movesets.raid.conditions = ["하이드로캐논은 과거 커뮤니티 데이 진화 한정 스페셜 기술입니다.", "이벤트 진화로 얻으려면 진화 전에 지정 이벤트에서 화풀이를 제거해야 합니다.", "현재 화풀이 제거 이벤트·하이드로캐논 진화 기간·대단한 기술머신스페셜 가능 여부를 각각 게임에서 확인하세요."];
    guide.movesets.raid.reason = "화풀이 제거와 하이드로캐논 진화 습득 조건을 확인한 뒤 대짱이로 진화합니다.";
    guide.investment.order = sequence.map((label, index) => ({ id: `shadow-${index + 1}`, label }));
    guide.investmentReasons.secondMove = "기술 해방은 화풀이 제거를 대신하지 않습니다. PvP 투입이 확정된 경우에만 별도로 검토하세요.";
    guide.recommendations = ["화풀이와 제거 가능 이벤트 확인", "하이드로캐논 진화 습득 기간 확인", "대짱이 진화·기술 확인 후 강화"];
    guide.shadowTraining = commonTraining("하이드로캐논", [{ target: "대짱이", candyRequired: 125, itemRequired: null, role: "물·땅 레이드 또는 PvP", targetMoves: ["머드숏", "하이드로캐논"], checkCpBeforeEvolution: true }], sequence);
  } else if (id === "shadow-cranidos") {
    const sequence = ["좋은 개체 보관", "화풀이 보유 여부 확인", "스페셜 기술 변경이 필요하면 제거 이벤트 확인", "램펄드로 진화", "떨어뜨리기·스톤샤워 확인", "진화 후 강화 판단"];
    guide.summary = "그림자 두개도스는 즉시 강화하지 말고 좋은 개체를 보관하세요. 화풀이를 스톤샤워로 바꿀 계획이라면 지정 이벤트의 제거 가능 여부를 확인하고, 램펄드로 진화한 뒤 떨어뜨리기·스톤샤워를 확인해 강화합니다.";
    guide.movesets = { raid: { fastMove: { name: "떨어뜨리기", tags: ["fast_tm"] }, chargedMove: { name: "스톤샤워", tags: ["charged_tm"] }, conditions: ["램펄드 진화 후 바위 역할 조합입니다.", "화풀이를 스톤샤워로 바꾸려면 지정 이벤트의 제거 가능 여부를 확인하세요.", "화풀이 제거는 진화 자체의 필수 조건이 아니며 기술 해방으로 대신할 수 없습니다."], reason: "진화 후 바위 기술을 확인한 뒤 투자합니다." } };
    guide.investment.order = sequence.map((label, index) => ({ id: `shadow-${index + 1}`, label }));
    guide.investmentReasons.secondMove = "레이드 단일 역할에는 후순위이며 화풀이 제거의 대체 수단이 아닙니다.";
    guide.recommendations = ["좋은 개체 보관", "필요한 경우 화풀이 제거 이벤트 확인", "램펄드 진화·기술 확인 후 강화"];
    guide.shadowTraining = commonTraining(null, [{ target: "램펄드", candyRequired: 50, itemRequired: null, role: "바위 레이드", targetMoves: ["떨어뜨리기", "스톤샤워"], checkCpBeforeEvolution: false }], sequence);
  } else if (id === "shadow-piloswine") {
    const sequence = ["좋은 개체 보관", "얼음·땅 역할 선택", "화풀이와 목표 스페셜 기술 확인", "사탕 100개와 신오의돌 1개 준비", "맘모꾸리로 진화", "진화 후 기술·강화 판단"];
    guide.summary = "메꾸리 상태에서는 강화를 보류하세요. 사탕 100개와 신오의돌 1개를 준비하고 얼음 또는 땅 역할을 정한 뒤, 화풀이를 목표 스페셜 기술로 바꿔야 한다면 지정 이벤트의 제거 가능 여부를 확인하고 맘모꾸리로 진화합니다.";
    guide.movesets = {
      raid: { fastMove: { name: "눈싸라기", tags: ["fast_tm"] }, chargedMove: { name: "눈사태", tags: ["charged_tm"] }, conditions: ["맘모꾸리 진화 후 얼음 역할 조합입니다.", "화풀이를 눈사태로 바꾸려면 지정 이벤트의 제거 가능 여부를 확인하세요."], reason: "얼음 역할을 선택한 경우의 조합입니다." },
      special: { fastMove: { name: "진흙뿌리기", tags: ["fast_tm"] }, chargedMove: { name: "10만마력", tags: ["charged_tm"] }, conditions: ["맘모꾸리 진화 후 땅 역할 조합입니다.", "화풀이 제거는 진화 자체의 필수 조건이 아니며 기술 해방으로 대신할 수 없습니다."], reason: "땅 역할을 선택한 경우의 조합입니다." },
    };
    guide.investment.order = sequence.map((label, index) => ({ id: `shadow-${index + 1}`, label }));
    guide.investmentReasons.secondMove = "PvP 등 실제 두 기술 사용 목적이 있을 때만 검토하며 화풀이 제거를 대신하지 않습니다.";
    guide.recommendations = ["얼음·땅 역할 선택", "사탕 100개·신오의돌 1개 확인", "화풀이와 목표 기술 확인 후 진화"];
    guide.shadowTraining = commonTraining(null, [{ target: "맘모꾸리", candyRequired: 100, itemRequired: "신오의돌 1개", role: "얼음 또는 땅 레이드", targetMoves: ["눈싸라기", "눈사태", "진흙뿌리기", "10만마력"], checkCpBeforeEvolution: false }], sequence);
  } else {
    const sequence = ["그림자 화신폼 확인", "기존 비행 전력과 비교", "화풀이 보유 여부 확인", "제거 가능 이벤트에 화풀이 제거", "에어슬래시·폭풍 설정", "Lv.30부터 강화 판단"];
    guide.summary = "그림자 토네로스 화신폼과 다른 폼을 구분하세요. 기존 비행 전력이 부족할 때만 검토하고, 폭풍을 사용하려면 화풀이 보유 여부와 지정 이벤트의 제거 가능 여부를 확인한 뒤 Lv.30부터 시험합니다.";
    guide.movesets.raid.conditions = ["화신폼의 현재 일반 기술 목록에서 확인한 비행 조합입니다.", "폭풍을 설정하려면 지정 이벤트에서 화풀이를 제거할 수 있는지 확인하세요.", "기술 해방은 화풀이 제거를 대신하지 않으며 진화나 폼 변경 조건은 없습니다."];
    guide.investment.order = sequence.map((label, index) => ({ id: `shadow-${index + 1}`, label }));
    guide.investmentReasons.secondMove = "레이드 단일 역할에는 필수가 아니며 화풀이 제거의 대체 수단이 아닙니다.";
    guide.recommendations = ["화신폼 ID 확인", "화풀이 제거 가능 이벤트 확인", "에어슬래시·폭풍 확인 후 Lv.30 시험"];
    guide.shadowTraining = commonTraining(null, [], sequence);
  }
  return guide;
}

export function getShadowHotfixPaths(root = dataRoot) {
  return {
    approved: path.join(root, "approved", "app-guide-overlays.json"),
    candidate: path.join(root, "candidates", "approved-shadow-guide-hotfix-v1.json"),
    evidence: path.join(root, "evidence", "manual", "approved-shadow-guide-hotfix-v1.json"),
    preview: path.join(root, "preview", "approved-shadow-guide-hotfix-v1-overlays.json"),
    validation: path.join(root, "validation", "approved-shadow-guide-hotfix-v1.json"),
    manifest: path.join(root, "manifests", "approved-shadow-guide-hotfix-v1.json"),
    batchThreeValidation: path.join(root, "validation", "pokemon-guide-coverage-batch-3.json"),
  } as const;
}

export async function prepareShadowHotfix(root = dataRoot) {
  const paths = getShadowHotfixPaths(root);
  const overlays = await readJson<GuideOverlay[]>(paths.approved);
  const sourceApprovedOverlayHash = sha256(Buffer.from(`${JSON.stringify(overlays, null, 2)}\n`));
  const candidates = SHADOW_HOTFIX_TARGETS.map((pokemonId) => {
    const overlay = overlays.find((item) => item.id === pokemonId);
    if (!overlay) throw new Error(`Approved guide missing: ${pokemonId}`);
    return { pokemonId, status: "pending" as const, generationMethod: "manual_revision" as const, generatedAt: GENERATED_AT, beforeOverlayHash: sha256(overlay), beforeGuideHash: sha256(overlay.guide), evidenceIds: ["official:shadow-frustration-rules", "official:shadow-community-day-move-rule", "pogoapi:pokemon-evolutions-shadow-hotfix"], editorialStatus: "ready" as const, guide: revise(pokemonId, overlay.guide) };
  });
  const bundle = ShadowHotfixBundleSchema.parse({ schemaVersion: 1, dataset: "approved-shadow-guide-hotfix-v1", generatedAt: GENERATED_AT, sourceApprovedOverlayHash, batchThreeCandidateHash: BATCH_THREE_HASH, candidates });
  const evidence = ShadowHotfixEvidenceSchema.parse({ schemaVersion: 1, generatedAt: GENERATED_AT, records: [
    { id: "official:shadow-frustration-rules", sourceId: "pokemon-go-help-shadow-pokemon", sourceType: "manual", url: "https://scopelyexplore.helpshift.com/hc/en/5-pokemon-go/faq/1193-shadow-pokemon-purified-pokemon/", publisher: "Pokémon GO Help Center", reviewedAt: GENERATED_AT, sourceHash: sha256("Shadow Pokemon know Frustration and it can only be removed with a Charged TM during special events"), reviewStatus: "reviewed", rawCollected: false, claim: "그림자 포켓몬의 화풀이는 지정 이벤트 기간에만 스페셜기술머신으로 제거할 수 있다.", paths: SHADOW_HOTFIX_TARGETS.map((id) => `pokemon.${id}.shadowTraining.frustration`) },
    { id: "official:shadow-community-day-move-rule", sourceId: "pokemon-go-help-shadow-community-day-moves", sourceType: "manual", url: "https://scopelyexplore.helpshift.com/hc/en/5-pokemon-go/faq/1194-can-shadow-pokemon-learn-community-day-moves-when-evolved/", publisher: "Pokémon GO Help Center", reviewedAt: GENERATED_AT, sourceHash: sha256("Shadow Pokemon must already have forgotten Frustration to learn an exclusive Community Day Charged Attack when evolved"), reviewStatus: "reviewed", rawCollected: false, claim: "진화 한정 스페셜 기술을 진화로 얻으려면 진화 전에 화풀이가 제거되어 있어야 한다.", paths: ["pokemon.shadow-mudkip.shadowTraining.limitedChargedMove"] },
    { id: "pogoapi:pokemon-evolutions-shadow-hotfix", sourceId: "pogoapi-pokemon-evolutions", sourceType: "api", url: "https://pogoapi.net/api/v1/pokemon_evolutions.json", publisher: "PoGo API", retrievedAt: GENERATED_AT, reviewedAt: GENERATED_AT, sourceHash: "2ae1757dd611ff7140fd62308cc3a8f0244004e6be68cc956e559c3250aab78d", reviewStatus: "reviewed", rawCollected: true, claim: "대짱이·램펄드·맘모꾸리 진화 사탕과 맘모꾸리의 신오의돌 요구량을 확인했다.", paths: ["pokemon.shadow-mudkip.shadowTraining.evolutionBranches", "pokemon.shadow-cranidos.shadowTraining.evolutionBranches", "pokemon.shadow-piloswine.shadowTraining.evolutionBranches"] },
  ] });
  await Promise.all([writeJsonAtomic(paths.candidate, bundle), writeJsonAtomic(paths.evidence, evidence)]);
  return { bundle, evidence };
}

