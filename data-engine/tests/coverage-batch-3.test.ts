import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { applyApprovedGuideOverlays } from "../../app/_data/approved-guide-adapter";
import { BatchThreeCandidateBundleSchema, BatchThreeNormalizedDatasetSchema } from "../batch-3/schemas";
import { BATCH_THREE_TARGETS, REMAINING_P2, validateBatchThree } from "../batch-3/validate";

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
});

test("limited moves remain conditional and Mega/PvP guards stay explicit", async () => {
  const bundle = BatchThreeCandidateBundleSchema.parse(await json("data/candidates/pokemon-guide-coverage-batch-3.json"));
  const text = Object.fromEntries(bundle.candidates.map((item) => [item.pokemonId, JSON.stringify(item.guide)]));
  assert.match(text["shadow-larvitar"], /현재 대단한 기술머신노말 습득 가능 여부를 게임에서 확인/);
  assert.match(text["shadow-prinplup"], /현재 이벤트 진화 또는 대단한 기술머신스페셜 습득 가능 여부를 확인/);
  assert.match(text["shadow-poliwhirl"], /강챙이와 왕구리 중 목표를 선택/);
  assert.match(text["mega-houndoom"], /일시적인 메가 전투 CP가 아닙니다/);
  assert.match(text["alolan-marowak"], /최적 IV 순위는 생성하지 않았/);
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
