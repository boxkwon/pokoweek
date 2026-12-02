import { readFile } from "node:fs/promises";
import path from "node:path";
import { readJson } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot } from "../lib/paths";
import { EvidenceRegistrySchema } from "../schemas";
import { auditApprovedShadowGuides } from "../validation/approved-shadow-guide-audit";
import { validateShadowGuideGuard } from "../validation/shadow-guide-guard";
import { BATCH_THREE_IDS } from "./prepare";
import { BatchThreeCandidateBundleSchema, BatchThreeEvidenceSchema, BatchThreeNormalizedDatasetSchema, type BatchThreeCandidate, type BatchThreePokemonId } from "./schemas";

export const BATCH_THREE_TARGETS = BATCH_THREE_IDS;
export const REMAINING_P2 = ["alolan-marowak", "golurk", "mega-beedrill", "mega-houndoom", "mega-sableye", "mega-manectric", "shadow-larvitar", "shadow-prinplup", "shadow-poliwhirl", "espeon-sun-scarf", "umbreon-moon-scarf"] as const;

export function getBatchThreePaths(root = dataRoot) {
  return {
    normalized: path.join(root, "normalized", "pokemon-guide-coverage-batch-3.json"),
    candidates: path.join(root, "candidates", "pokemon-guide-coverage-batch-3.json"),
    evidence: path.join(root, "evidence", "manual", "pokemon-guide-coverage-batch-3.json"),
    registry: path.join(root, "evidence", "registry.json"),
    validation: path.join(root, "validation", "pokemon-guide-coverage-batch-3.json"),
    editorial: path.join(root, "validation", "pokemon-guide-coverage-batch-3.md"),
    priority: path.join(root, "validation", "pokemon-guide-coverage-batch-3-priority.md"),
    preview: path.join(root, "preview", "pokemon-guide-coverage-batch-3-overlays.json"),
    approved: path.join(root, "approved", "app-guide-overlays.json"),
    approval: path.join(root, "manifests", "pokemon-guide-coverage-batch-3-approved.json"),
    shadowRevisionManifest: path.join(root, "manifests", "approved-shadow-guide-hotfix-v1.json"),
    audit: path.join(root, "validation", "raid-coverage-audit-2026-11.md"),
  } as const;
}

type Issue = { pokemonId?: BatchThreePokemonId; code: string; message: string; severity: "error" | "review" | "info" };

function editorialBlockers(candidate: BatchThreeCandidate) {
  const guide = candidate.guide;
  const blockers: string[] = [];
  if (!guide.summary || !guide.reason || !guide.verdictLabel) blockers.push("핵심 육성 결론");
  if (Object.keys(guide.useCases).length === 0) blockers.push("활용도");
  if (Object.keys(guide.movesets).length === 0) blockers.push("추천 기술");
  if (!Array.isArray(guide.investment.order) || guide.investment.order.length < 4) blockers.push("실행 가능한 육성 순서");
  for (const key of ["powerUp", "stardust", "candy", "secondMove", "xlCandy"]) if (!(key in guide.investment)) blockers.push(`${key} 판단`);
  const progression = guide.progression as { stages?: { level: number }[] } | undefined;
  if (progression?.stages?.map((stage) => stage.level).join(",") !== "30,35,40,50") blockers.push("단계별 CP");
  if (!guide.ivAdvice || !guide.recommendations.length) blockers.push("개체·실행 안내");
  if (candidate.editorialStatus !== "ready") blockers.push("editorialStatus");
  return blockers;
}

function validateMoves(candidate: BatchThreeCandidate, pokemon: ReturnType<typeof BatchThreeNormalizedDatasetSchema.parse>["pokemon"][number], issues: Issue[]) {
  const fast = new Set([...pokemon.moves.fast, ...pokemon.moves.eliteFast, ...pokemon.evolutionTargets.flatMap((target) => [...target.moves.fast, ...target.moves.eliteFast])]);
  const charged = new Set([...pokemon.moves.charged, ...pokemon.moves.eliteCharged, ...pokemon.evolutionTargets.flatMap((target) => [...target.moves.charged, ...target.moves.eliteCharged])]);
  for (const [mode, moveset] of Object.entries(candidate.guide.movesets)) {
    if (!moveset) continue;
    if (moveset.fastMove && !fast.has(moveset.fastMove.name)) issues.push({ pokemonId: candidate.pokemonId, code: "invalid_fast_move", message: `${mode}: ${moveset.fastMove.name}`, severity: "error" });
    for (const move of [moveset.chargedMove, moveset.chargedMove2]) if (move && !charged.has(move.name)) issues.push({ pokemonId: candidate.pokemonId, code: "invalid_charged_move", message: `${mode}: ${move.name}`, severity: "error" });
    const limited = [moveset.fastMove, moveset.chargedMove, moveset.chargedMove2].some((move) => move?.tags?.some((tag) => tag === "elite_tm" || tag === "elite_tm_check" || tag === "event_limited"));
    if (limited && !moveset.conditions?.some((condition) => /현재.*(?:확인|가능 여부)|게임에서 확인/.test(condition))) issues.push({ pokemonId: candidate.pokemonId, code: "missing_move_guard", message: `${mode}: 한정 기술의 현재 습득 가능 여부 안내 누락`, severity: "error" });
  }
}

function validateGuards(candidate: BatchThreeCandidate, issues: Issue[]) {
  const text = JSON.stringify(candidate.guide);
  if (candidate.pokemonId.startsWith("shadow-")) {
    const progression = candidate.guide.progression as { costStatus?: string; stages?: { cumulativeCost?: unknown }[] } | undefined;
    if (progression?.costStatus !== "check_in_game" || progression.stages?.some((stage) => stage.cumulativeCost !== null)) issues.push({ pokemonId: candidate.pokemonId, code: "shadow_cost", message: "Shadow 비용을 일반 비용으로 확정할 수 없습니다.", severity: "error" });
    if (!/(게임에서|게임 내).*확인/.test(text) || !/정화.*(?:일괄|자동).*권장하지/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "shadow_decision", message: "Shadow 비용·정화 조건부 안내가 필요합니다.", severity: "error" });
    if (!/진화 전 강화/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "evolution_first", message: "진화 전 과투자 방지 안내가 필요합니다.", severity: "error" });
  }
  if (candidate.pokemonId === "mega-houndoom") {
    if (!/기본형.*(?:강화|CP)/.test(text) || !/메가 레벨.*별개|서로 다른 투자/.test(text) || !/일시적인 메가 전투 CP가 아닙니다/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "mega_separation", message: "기본형 강화·메가진화·메가 레벨을 분리해야 합니다.", severity: "error" });
  }
  if (candidate.pokemonId === "alolan-marowak") {
    if (!/1,500/.test(text) || !/최적 IV.*생성하지 않았/.test(text) || /(?:PvP|슈퍼리그)\s*\d+위|\d+(?:\.\d+)?%/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "pvp_guard", message: "PvP 상한·미검증 IV/순위 Guard가 필요합니다.", severity: "error" });
  }
  if (candidate.guide.overallRating !== null || candidate.guide.rating !== null) issues.push({ pokemonId: candidate.pokemonId, code: "unsupported_rating", message: "근거 없는 성능 점수를 생성할 수 없습니다.", severity: "error" });
}

function countOriginalD(audit: string) {
  const rows = audit.split("\n").filter((line) => /^\| 11\/(?:09|16|23) /.test(line));
  return new Set(rows.filter((line) => line.includes("| D |")).map((line) => line.split("|")[4]?.trim()).filter(Boolean)).size;
}

export async function validateBatchThree(root = dataRoot) {
  const paths = getBatchThreePaths(root);
  const [normalizedRaw, candidatesRaw, evidenceRaw, registryRaw, approvedBytes, audit, approvedShadowAudit] = await Promise.all([readJson<unknown>(paths.normalized), readJson<unknown>(paths.candidates), readJson<unknown>(paths.evidence), readJson<unknown>(paths.registry), readFile(paths.approved), readFile(paths.audit, "utf8"), auditApprovedShadowGuides(root)]);
  const normalized = BatchThreeNormalizedDatasetSchema.parse(normalizedRaw);
  const bundle = BatchThreeCandidateBundleSchema.parse(candidatesRaw);
  const evidence = BatchThreeEvidenceSchema.parse(evidenceRaw);
  const registry = EvidenceRegistrySchema.parse(registryRaw);
  const issues: Issue[] = [];
  const ids = bundle.candidates.map((item) => item.pokemonId);
  if (new Set(ids).size !== 5 || BATCH_THREE_TARGETS.some((id) => !ids.includes(id))) issues.push({ code: "target_mismatch", message: "Batch 3는 고정된 5종만 포함해야 합니다.", severity: "error" });
  const originalD = countOriginalD(audit);
  const completedBeforeBatchThree = 10;
  const remainingBeforeBatchThree = originalD - completedBeforeBatchThree;
  if (originalD !== 30 || remainingBeforeBatchThree !== 20) issues.push({ code: "audit_count_mismatch", message: `D=${originalD}, remaining=${remainingBeforeBatchThree}`, severity: "error" });
  if (bundle.sourceSnapshotHash !== normalized.sourceSnapshotHash) issues.push({ code: "snapshot_mismatch", message: "스냅샷 해시 불일치", severity: "error" });
  const packageHash = sha256(normalized);
  const knownEvidence = new Set([...registry.records, ...evidence.records].map((record) => record.id));
  const readiness = bundle.candidates.map((candidate) => {
    const issueStart = issues.length;
    const pokemon = normalized.pokemon.find((item) => item.id === candidate.pokemonId);
    if (!pokemon) issues.push({ pokemonId: candidate.pokemonId, code: "missing_normalized", message: "정규화 데이터 누락", severity: "error" });
    else validateMoves(candidate, pokemon, issues);
    validateGuards(candidate, issues);
    if (candidate.pokemonId.startsWith("shadow-") && pokemon) {
      for (const issue of validateShadowGuideGuard(candidate.guide, pokemon.evolutionTargets.length)) issues.push({ pokemonId: candidate.pokemonId, code: issue.code, message: issue.message, severity: issue.severity });
    }
    if (candidate.generatedBy.sourcePackageHash !== packageHash) issues.push({ pokemonId: candidate.pokemonId, code: "package_hash_mismatch", message: "입력 패키지 해시 불일치", severity: "error" });
    for (const evidenceId of candidate.evidenceIds) if (!knownEvidence.has(evidenceId)) issues.push({ pokemonId: candidate.pokemonId, code: "missing_evidence", message: evidenceId, severity: "error" });
    const blockers = editorialBlockers(candidate);
    blockers.push(...issues.slice(issueStart).filter((issue) => issue.severity === "error").map((issue) => issue.code));
    return { pokemonId: candidate.pokemonId, structuralComplete: true, editorialReady: blockers.length === 0, blockers };
  });
  const reportBase = { schemaVersion: 1, generatedAt: bundle.generatedAt, normalizedHash: packageHash, candidateHash: sha256(bundle), approvedOverlayHashBefore: sha256(approvedBytes), originalD, completedBeforeBatchThree, remainingBeforeBatchThree, remainingP2: [...REMAINING_P2], targets: [...BATCH_THREE_TARGETS], structuralComplete: issues.every((issue) => issue.severity !== "error"), editorialReadiness: readiness, issues, approvedShadowAudit, releaseBlockedByApprovedShadowAudit: approvedShadowAudit.releaseBlockers.length > 0, approvalPerformed: false, publicationPerformed: false };
  return { normalized, bundle, evidence, report: { ...reportBase, validationHash: sha256(reportBase) } };
}
