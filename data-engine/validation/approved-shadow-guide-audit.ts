import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot } from "../lib/paths";
import { guideHasLimitedChargedMove, validateShadowGuideGuard } from "./shadow-guide-guard";

const APPROVED_SHADOW_IDS = [
  "shadow-cranidos",
  "shadow-tornadus-incarnate",
  "shadow-piloswine",
  "shadow-mudkip",
] as const;

const EXPECTED_BRANCHES: Record<(typeof APPROVED_SHADOW_IDS)[number], number> = {
  "shadow-cranidos": 1,
  "shadow-tornadus-incarnate": 0,
  "shadow-piloswine": 1,
  "shadow-mudkip": 1,
};

type ApprovedOverlay = { id: string; guide: Record<string, unknown> };

export async function auditApprovedShadowGuides(root = dataRoot, write = false) {
  const approvedPath = path.join(root, "approved", "app-guide-overlays.json");
  const approvedBytes = await readFile(approvedPath);
  const overlays = JSON.parse(approvedBytes.toString("utf8")) as ApprovedOverlay[];
  const results = APPROVED_SHADOW_IDS.map((pokemonId) => {
    const overlay = overlays.find((item) => item.id === pokemonId);
    if (!overlay) return { pokemonId, found: false, limitedChargedMove: false, critical: true, issues: [{ code: "missing_approved_overlay", message: "승인 Overlay를 찾을 수 없습니다.", severity: "error" as const, critical: true }] };
    const issues = validateShadowGuideGuard(overlay.guide, EXPECTED_BRANCHES[pokemonId]);
    return { pokemonId, found: true, limitedChargedMove: guideHasLimitedChargedMove(overlay.guide), critical: issues.some((issue) => issue.critical), issues };
  });
  const report = {
    schemaVersion: 1,
    generatedAt: "2026-12-02T12:00:00+09:00",
    approvedOverlayHash: sha256(approvedBytes),
    targets: [...APPROVED_SHADOW_IDS],
    results,
    remediationRequired: results.filter((result) => result.issues.length > 0).map((result) => result.pokemonId),
    releaseBlockers: results.filter((result) => result.critical).map((result) => result.pokemonId),
  };
  if (write) {
    const jsonPath = path.join(root, "validation", "shadow-approved-guide-audit-2026-12-02.json");
    const markdownPath = path.join(root, "validation", "shadow-approved-guide-audit-2026-12-02.md");
    const markdown = `# 승인 Shadow Guide 감사 — 2026-12-02\n\n- 승인 Overlay SHA-256: \`${report.approvedOverlayHash}\`\n- 감사 대상: ${report.targets.length}종\n- 보완 필요: ${report.remediationRequired.length}종\n- 출시 차단: ${report.releaseBlockers.length}종\n\n${results.map((result) => `## ${result.pokemonId}\n\n- 기존 승인 데이터 발견: ${result.found ? "예" : "아니요"}\n- 한정 스페셜 기술 포함: ${result.limitedChargedMove ? "예" : "아니요"}\n- 중대한 출시 차단: ${result.critical ? "예" : "아니요"}\n- 문제: ${result.issues.length ? result.issues.map((issue) => `${issue.code} — ${issue.message}`).join("; ") : "없음"}\n`).join("\n")}\n## 판정\n\n기존 승인 파일은 변경하지 않았다. \`shadow-mudkip\`처럼 진화 한정 스페셜 기술을 안내하면서 구조화된 화풀이 선행 조건이 없는 가이드는 비가역적 기술 습득 오안내 위험이 있으므로 별도 보완 전까지 신규 Batch 출시를 차단한다.\n`;
    await Promise.all([writeJsonAtomic(jsonPath, report), writeFile(markdownPath, markdown, "utf8")]);
  }
  return report;
}

