import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { approveBatchThree, publishBatchThree } from "../batch-3/release";
import { BatchThreeCandidateBundleSchema } from "../batch-3/schemas";
import { BATCH_THREE_TARGETS, getBatchThreePaths, validateBatchThree } from "../batch-3/validate";
import { readJson, writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";

const QA_COMMIT = "9fe7ae90bead488310d58b9916d4e9095dc8b44c";
const APPROVED_AT = "2026-12-02T15:00:00+09:00";

async function isolatedRoot() {
  const root = await mkdtemp(path.join(tmpdir(), "pokoweek-batch3-release-"));
  for (const dir of ["normalized", "candidates", "evidence", "preview", "approved", "manifests", "validation"]) await cp(path.join(process.cwd(), "data", dir), path.join(root, dir), { recursive: true });
  await rm(getBatchThreePaths(root).approval, { force: true });
  const approved = await readJson<{ id: string }[]>(getBatchThreePaths(root).approved);
  await writeJsonAtomic(getBatchThreePaths(root).approved, approved.filter((item) => !BATCH_THREE_TARGETS.includes(item.id as typeof BATCH_THREE_TARGETS[number])));
  return root;
}

async function options(root: string) {
  const { report } = await validateBatchThree(root);
  return { reviewer: "boxkwon", qaCommitSha: QA_COMMIT, expectedCandidateHash: report.candidateHash, targets: BATCH_THREE_TARGETS, dataRoot: root, approvedAt: APPROVED_AT } as const;
}

test("Batch 3 release requires exact allowlist and resolved Shadow guards", async () => {
  const root = await isolatedRoot();
  const { report } = await validateBatchThree(root);
  assert.equal(report.structuralComplete, true);
  assert.equal(report.releaseBlockedByApprovedShadowAudit, false);
  assert.deepEqual(report.approvedShadowAudit.releaseBlockers, []);
  assert.ok(report.editorialReadiness.every((item) => item.editorialReady));
  const opts = await options(root);
  await assert.rejects(() => approveBatchThree({ ...opts, targets: BATCH_THREE_TARGETS.slice(0, 4), dryRun: true }), /Targets must be exactly/);
});

test("Batch 3 dry-run preserves 21 guides and projects exactly five", async () => {
  const root = await isolatedRoot();
  const before = await readFile(getBatchThreePaths(root).approved, "utf8");
  const current = await readJson<{ id: string }[]>(getBatchThreePaths(root).approved);
  const hashes = new Map(current.map((item) => [item.id, sha256(item)]));
  const opts = await options(root);
  const approval = await approveBatchThree({ ...opts, dryRun: true });
  const publication = await publishBatchThree({ targets: BATCH_THREE_TARGETS, dataRoot: root, dryRun: true, virtualApproval: opts });
  assert.equal(approval.existingApprovedCount, 21);
  assert.equal(approval.newApprovedCount, 5);
  assert.equal(approval.expectedTotalApprovedCount, 26);
  assert.deepEqual(publication.changedIds, [...BATCH_THREE_TARGETS]);
  assert.deepEqual(publication.deletedIds, []);
  assert.equal(publication.preservedCount, 21);
  assert.equal(publication.overlays.length, 26);
  for (const [id, hash] of hashes) assert.equal(sha256(publication.overlays.find((item) => item.id === id)), hash);
  assert.equal(await readFile(getBatchThreePaths(root).approved, "utf8"), before);
});

test("Batch 3 approval/publication are idempotent and retain Shadow revision history", async () => {
  const root = await isolatedRoot();
  const revisionBefore = await readFile(getBatchThreePaths(root).shadowRevisionManifest);
  const opts = await options(root);
  assert.equal((await approveBatchThree({ ...opts, dryRun: false })).noOp, false);
  assert.equal((await approveBatchThree({ ...opts, dryRun: false })).noOp, true);
  assert.equal((await publishBatchThree({ targets: BATCH_THREE_TARGETS, dataRoot: root, dryRun: false })).noOp, false);
  const bytes = await readFile(getBatchThreePaths(root).approved);
  assert.equal((await approveBatchThree({ ...opts, dryRun: false })).noOp, true);
  assert.equal((await publishBatchThree({ targets: BATCH_THREE_TARGETS, dataRoot: root, dryRun: false })).noOp, true);
  assert.deepEqual(await readFile(getBatchThreePaths(root).approved), bytes);
  assert.deepEqual(await readFile(getBatchThreePaths(root).shadowRevisionManifest), revisionBefore);
  const bundle = BatchThreeCandidateBundleSchema.parse(await readJson(getBatchThreePaths(root).candidates));
  bundle.candidates[0].guide.summary += " stale";
  await writeJsonAtomic(getBatchThreePaths(root).candidates, bundle);
  await assert.rejects(() => publishBatchThree({ targets: BATCH_THREE_TARGETS, dataRoot: root, dryRun: false }), /stale|validation/i);
  assert.deepEqual(await readFile(getBatchThreePaths(root).approved), bytes);
});
