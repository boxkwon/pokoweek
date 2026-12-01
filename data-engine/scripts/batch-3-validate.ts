import { writeFile } from "node:fs/promises";
import { writeJsonAtomic } from "../lib/files";
import { getBatchThreePaths, validateBatchThree } from "../batch-3/validate";
import { auditApprovedShadowGuides } from "../validation/approved-shadow-guide-audit";

validateBatchThree().then(async ({ bundle, report }) => {
  const paths = getBatchThreePaths();
  await auditApprovedShadowGuides(undefined, true);
  await writeJsonAtomic(paths.validation, report);
  const priority = `# D등급 Guide Expansion Batch 3 우선순위\n\n## 남은 D등급\n\n- 최초 D등급: ${report.originalD}종\n- Batch 1·2 처리: ${report.completedBeforeBatchThree}종\n- Batch 3 전 남은 D등급: ${report.remainingBeforeBatchThree}종\n\n## 남은 P2 실제 목록\n\n${report.remainingP2.map((id) => `- \`${id}\``).join("\n")}\n\n## Batch 3 선정\n\n- \`shadow-larvitar\`: 마기라스 진화, 악·바위 역할, 떨어뜨리기 조건, Shadow·XL 판단이 필요하다.\n- \`shadow-prinplup\`: 엠페르트 진화와 하이드로캐논 조건, PvP 리그 투자를 분리해야 한다.\n- \`shadow-poliwhirl\`: 강챙이·왕구리 분기와 각 한정 기술, PvP 해방 판단이 필요하다.\n- \`mega-houndoom\`: 기본형 강화·메가진화·메가 레벨을 구분해야 한다.\n- \`alolan-marowak\`: 슈퍼리그 CP 상한과 섀도본 조건 때문에 오투자 위험이 높다.\n\n골루그와 나머지 메가·코스튬 후보는 역할 판단 복잡도와 현재 Evidence 품질을 비교해 후속 Batch로 유지한다.\n`;
  const editorial = `# Pokemon Guide Coverage Batch 3 검토\n\n${bundle.candidates.map((item) => `## ${item.guide.name}\n\n- 결론: ${item.guide.verdictLabel}\n- 이유: ${item.guide.reason}\n- 요약: ${item.guide.summary}\n- 강화: ${String(item.guide.investment.powerUp)}\n- 해방: ${String(item.guide.investment.secondMove)}\n- XL: ${String(item.guide.investment.xlCandy)}\n- Evidence: ${item.evidenceIds.join(", ")}\n- 상태: pending / Editorial Ready\n`).join("\n")}\n## 검증 결과\n\n- Structural Complete: ${report.structuralComplete ? "5/5" : "실패"}\n- Editorial Ready: ${report.editorialReadiness.filter((item) => item.editorialReady).length}/5\n- 기존 승인 Shadow 감사 출시 차단: ${report.releaseBlockedByApprovedShadowAudit ? report.approvedShadowAudit.releaseBlockers.join(", ") : "없음"}\n- 승인·게시: 미실행\n`;
  await Promise.all([writeFile(paths.priority, priority, "utf8"), writeFile(paths.editorial, editorial, "utf8")]);
  console.log(JSON.stringify(report, null, 2));
  if (!report.structuralComplete || report.editorialReadiness.some((item) => !item.editorialReady)) process.exitCode = 1;
}).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
