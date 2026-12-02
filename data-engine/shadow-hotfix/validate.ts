import { readFile } from "node:fs/promises";
import { readJson } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot } from "../lib/paths";
import type { GuideOverlay } from "../standardization/release";
import { validateShadowGuideGuard } from "../validation/shadow-guide-guard";
import { getShadowHotfixPaths, SHADOW_HOTFIX_TARGETS } from "./prepare";
import { ShadowHotfixBundleSchema, ShadowHotfixEvidenceSchema } from "./schemas";

const EXPECTED_BRANCHES = new Map<string, number>([["shadow-mudkip", 1], ["shadow-cranidos", 1], ["shadow-piloswine", 1], ["shadow-tornadus-incarnate", 0]]);
type Issue = { pokemonId?: string; code: string; message: string; severity: "error" | "review" };

export async function validateShadowHotfix(root = dataRoot) {
  const paths = getShadowHotfixPaths(root);
  const [candidateRaw, evidenceRaw, approvedBytes, approved, batchThree] = await Promise.all([
    readJson<unknown>(paths.candidate), readJson<unknown>(paths.evidence), readFile(paths.approved), readJson<GuideOverlay[]>(paths.approved), readJson<any>(paths.batchThreeValidation),
  ]);
  const bundle = ShadowHotfixBundleSchema.parse(candidateRaw);
  const evidence = ShadowHotfixEvidenceSchema.parse(evidenceRaw);
  const issues: Issue[] = [];
  const ids = bundle.candidates.map((item) => item.pokemonId);
  if (new Set(ids).size !== 4 || SHADOW_HOTFIX_TARGETS.some((id) => !ids.includes(id))) issues.push({ code: "target_mismatch", message: "Hotfix는 지정된 Shadow 4종만 포함해야 합니다.", severity: "error" });
  if (new Set(approved.map((item) => item.id)).size !== approved.length || approved.length !== 21) issues.push({ code: "approved_count", message: "기존 승인 21종 또는 ID 무결성이 깨졌습니다.", severity: "error" });
  if (batchThree.candidateHash !== bundle.batchThreeCandidateHash) issues.push({ code: "batch3_changed", message: "Batch 3 Candidate semantic hash가 변경됐습니다.", severity: "error" });
  const evidenceIds = new Set(evidence.records.map((item) => item.id));
  const readiness = bundle.candidates.map((candidate) => {
    const start = issues.length;
    const before = approved.find((item) => item.id === candidate.pokemonId);
    const alreadyRevised = before && sha256(before.guide) === sha256(candidate.guide) && (before as any).revision?.revisionId === "shadow-guide-hotfix-v1";
    if (!alreadyRevised && (!before || sha256(before) !== candidate.beforeOverlayHash || sha256(before.guide) !== candidate.beforeGuideHash)) issues.push({ pokemonId: candidate.pokemonId, code: "stale_revision_source", message: "개정 전 승인 객체 해시가 일치하지 않습니다.", severity: "error" });
    for (const evidenceId of candidate.evidenceIds) if (!evidenceIds.has(evidenceId)) issues.push({ pokemonId: candidate.pokemonId, code: "missing_evidence", message: evidenceId, severity: "error" });
    for (const issue of validateShadowGuideGuard(candidate.guide, EXPECTED_BRANCHES.get(candidate.pokemonId) ?? 0)) issues.push({ pokemonId: candidate.pokemonId, code: issue.code, message: issue.message, severity: issue.severity });
    const text = JSON.stringify(candidate.guide);
    if (!/화풀이/.test(text) || !/지정 이벤트/.test(text) || !/대체.*(?:아닙니다|수단이 아닙니다)|대신하지/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "shadow_copy_guard", message: "화풀이·이벤트·기술 해방 관계 안내가 불완전합니다.", severity: "error" });
    if (/정화를 (?:권장|추천)/.test(text) && !/정화를 (?:일괄|자동).*권장하지/.test(text)) issues.push({ pokemonId: candidate.pokemonId, code: "purification_guard", message: "일괄 정화를 권장할 수 없습니다.", severity: "error" });
    if (candidate.pokemonId === "shadow-mudkip" && (!/진화 전에.*화풀이/.test(text) || !/대단한 기술머신스페셜 가능 여부.*확인/.test(text))) issues.push({ pokemonId: candidate.pokemonId, code: "hydro_cannon_guard", message: "하이드로캐논 진화와 Elite TM 경로가 안전하게 분리되지 않았습니다.", severity: "error" });
    if (candidate.pokemonId === "shadow-piloswine" && (!/사탕 100개/.test(text) || !/신오의돌 1개/.test(text) || !/눈싸라기/.test(text) || !/진흙뿌리기/.test(text))) issues.push({ pokemonId: candidate.pokemonId, code: "mamoswine_guard", message: "맘모꾸리 자원 또는 얼음·땅 역할이 불완전합니다.", severity: "error" });
    if (candidate.pokemonId === "shadow-tornadus-incarnate" && ((candidate.guide.shadowTraining as any).evolutionBranches.length !== 0 || /진화|폼 변경/.test((candidate.guide.shadowTraining as any).investmentSequence.join(" ")))) issues.push({ pokemonId: candidate.pokemonId, code: "tornadus_form_guard", message: "토네로스에 존재하지 않는 진화·폼 변경을 추가할 수 없습니다.", severity: "error" });
    return { pokemonId: candidate.pokemonId, structuralComplete: true, editorialReady: issues.slice(start).every((issue) => issue.severity !== "error") };
  });
  const candidateHash = sha256(bundle);
  const evidenceHash = sha256(evidence);
  const reportBase = { schemaVersion: 1, generatedAt: bundle.generatedAt, targets: [...SHADOW_HOTFIX_TARGETS], existingApprovedCount: approved.length, sourceApprovedOverlayHash: bundle.sourceApprovedOverlayHash, currentApprovedOverlayHash: sha256(approvedBytes), candidateHash, evidenceHash, batchThreeCandidateHash: bundle.batchThreeCandidateHash, structuralComplete: issues.every((issue) => issue.severity !== "error"), editorialReadiness: readiness, issues, approvalPerformed: false, publicationPerformed: false };
  const validationHash = sha256({ candidateHash, evidenceHash, batchThreeCandidateHash: bundle.batchThreeCandidateHash, structuralComplete: reportBase.structuralComplete, editorialReadiness: readiness, issues });
  return { bundle, evidence, report: { ...reportBase, validationHash } };
}

