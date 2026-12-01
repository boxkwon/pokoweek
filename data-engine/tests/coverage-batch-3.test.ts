import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { applyApprovedGuideOverlays } from "../../app/_data/approved-guide-adapter";
import { BatchThreeCandidateBundleSchema, BatchThreeNormalizedDatasetSchema } from "../batch-3/schemas";
import { BATCH_THREE_TARGETS, REMAINING_P2, validateBatchThree } from "../batch-3/validate";
import { auditApprovedShadowGuides } from "../validation/approved-shadow-guide-audit";
import { validateShadowGuideGuard } from "../validation/shadow-guide-guard";

const root = process.cwd();
async function json(file: string) { return JSON.parse(await readFile(path.join(root, file), "utf8")); }

test("audit recomputes 30 original D guides, 10 completed, and 20 remaining", async () => {
  const { report } = await validateBatchThree();
  assert.equal(report.originalD, 30);
  assert.equal(report.completedBeforeBatchThree, 10);
  assert.equal(report.remainingBeforeBatchThree, 20);
  assert.equal(REMAINING_P2.length, 11);
});

test("Batch 3 contains exactly five selected P2 candidates and all remain pending", async () => {
  const bundle = BatchThreeCandidateBundleSchema.parse(await json("data/candidates/pokemon-guide-coverage-batch-3.json"));
  assert.deepEqual(bundle.candidates.map((item) => item.pokemonId), [...BATCH_THREE_TARGETS]);
  assert.ok(bundle.candidates.every((item) => item.review.status === "pending"));
});

test("Batch 3 is structurally complete, editorial ready, and evidence linked", async () => {
  const { report } = await validateBatchThree();
  assert.equal(report.structuralComplete, true);
  assert.equal(report.issues.filter((issue) => issue.severity === "error").length, 0);
  assert.ok(report.editorialReadiness.every((item) => item.structuralComplete && item.editorialReady));
  assert.equal(report.approvalPerformed, false);
  assert.equal(report.publicationPerformed, false);
});

test("Shadow candidates use evolution data but never expose ordinary power-up costs", async () => {
  const normalized = BatchThreeNormalizedDatasetSchema.parse(await json("data/normalized/pokemon-guide-coverage-batch-3.json"));
  for (const id of ["shadow-larvitar", "shadow-prinplup", "shadow-poliwhirl"] as const) {
    const pokemon = normalized.pokemon.find((item) => item.id === id)!;
    assert.equal(pokemon.progressionBasis, "evolution_target_shadow");
    assert.ok(pokemon.progression.every((stage) => stage.cumulativeCost === null));
    assert.ok(pokemon.evolutionTargets.length >= 1);
  }
  assert.equal(normalized.pokemon.find((item) => item.id === "shadow-poliwhirl")!.evolutionTargets.length, 2);
  const bundle = BatchThreeCandidateBundleSchema.parse(await json("data/candidates/pokemon-guide-coverage-batch-3.json"));
  for (const candidate of bundle.candidates.filter((item) => item.pokemonId.startsWith("shadow-"))) {
    const expectedBranches = normalized.pokemon.find((item) => item.id === candidate.pokemonId)!.evolutionTargets.length;
    assert.deepEqual(validateShadowGuideGuard(candidate.guide, expectedBranches), []);
    assert.equal(candidate.guide.shadowTraining?.frustration.removalAvailability, "event_only_check_current");
    assert.equal(candidate.guide.shadowTraining?.frustration.secondMoveIsNotReplacement, true);
  }
});

test("limited moves remain conditional and Mega/PvP guards stay explicit", async () => {
  const bundle = BatchThreeCandidateBundleSchema.parse(await json("data/candidates/pokemon-guide-coverage-batch-3.json"));
  const text = Object.fromEntries(bundle.candidates.map((item) => [item.pokemonId, JSON.stringify(item.guide)]));
  assert.match(text["shadow-larvitar"], /현재 대단한 기술머신노말 습득 가능 여부를 게임에서 확인/);
  assert.match(text["shadow-larvitar"], /떨어뜨리기 습득 조건은 스페셜 기술인 화풀이 제거와 직접적인 관계가 없습니다/);
  assert.match(text["shadow-prinplup"], /진화로 하이드로캐논을 얻으려면 지정 이벤트에서 화풀이를 미리 제거/);
  assert.match(text["shadow-poliwhirl"], /왕의징표석 1개/);
  assert.match(text["shadow-poliwhirl"], /왕구리로 진화해 냉동빔을 얻으려면 화풀이를 지정 이벤트에서 미리 제거/);
  assert.match(text["mega-houndoom"], /일시적인 메가 전투 CP가 아닙니다/);
  assert.match(text["alolan-marowak"], /최적 IV 순위는 생성하지 않았/);
});

test("common Shadow guard blocks missing structured instructions and audits approved guides separately", async () => {
  const missing = validateShadowGuideGuard({ movesets: { raid: { chargedMove: { name: "하이드로캐논", tags: ["event_limited"] } } } }, 1);
  assert.ok(missing.some((issue) => issue.code === "missing_shadow_training" && issue.critical));
  const audit = await auditApprovedShadowGuides();
  assert.deepEqual(audit.targets, ["shadow-cranidos", "shadow-tornadus-incarnate", "shadow-piloswine", "shadow-mudkip"]);
  assert.ok(audit.remediationRequired.length >= 4);
  assert.ok(audit.releaseBlockers.includes("shadow-mudkip"));
});

test("candidate flag controls Batch 3 visibility without changing the approved 21 guides", { concurrency: false }, async () => {
  const approvedBytes = await readFile(path.join(root, "data/approved/app-guide-overlays.json"));
  assert.equal(createHash("sha256").update(approvedBytes).digest("hex"), "d12581d560314069a849e671e5bcce95577d9e68b161c011789d720bae8e72f3");
  assert.equal((JSON.parse(approvedBytes.toString()) as unknown[]).length, 21);
  const oldFlag = process.env.NEXT_PUBLIC_ENABLE_CANDIDATE_GUIDES;
  const oldEnv = process.env.VERCEL_ENV;
  try {
    process.env.NEXT_PUBLIC_ENABLE_CANDIDATE_GUIDES = "false";
    process.env.VERCEL_ENV = "production";
    const production = applyApprovedGuideOverlays([{ id: "kyurem", name: "큐레무" }]);
    for (const id of BATCH_THREE_TARGETS) assert.equal(production.some((item) => item.id === id), false);
    process.env.NEXT_PUBLIC_ENABLE_CANDIDATE_GUIDES = "true";
    process.env.VERCEL_ENV = "preview";
    const preview = applyApprovedGuideOverlays([{ id: "kyurem", name: "큐레무" }]);
    for (const id of BATCH_THREE_TARGETS) assert.equal(preview.some((item) => item.id === id), true);
  } finally {
    process.env.NEXT_PUBLIC_ENABLE_CANDIDATE_GUIDES = oldFlag;
    process.env.VERCEL_ENV = oldEnv;
  }
});
