import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { sha256 } from "../lib/hash";
import { approveShadowHotfix, publishShadowHotfix } from "../shadow-hotfix/release";
import { SHADOW_HOTFIX_TARGETS } from "../shadow-hotfix/prepare";
import { validateShadowHotfix } from "../shadow-hotfix/validate";
import { BATCH_THREE_TARGETS } from "../batch-3/validate";

const root = process.cwd();
const QA_COMMIT = "9fe7ae90bead488310d58b9916d4e9095dc8b44c";
const REASON = "Shadow 화풀이 및 진화 한정 스페셜 기술 선행 조건 보완";

async function isolatedData() {
  const folder = await mkdtemp(path.join(tmpdir(), "pokoweek-shadow-hotfix-"));
  await cp(path.join(root, "data"), folder, { recursive: true });
  const approvedPath = path.join(folder, "approved", "app-guide-overlays.json");
  const current = JSON.parse(await readFile(approvedPath, "utf8"));
  const history = JSON.parse(await readFile(path.join(folder, "history", "approved-shadow-guide-hotfix-v1-before.json"), "utf8"));
  const previousById = new Map(history.overlays.map((item: any) => [item.id, item]));
  const baseline = current.filter((item: any) => !BATCH_THREE_TARGETS.includes(item.id)).map((item: any) => previousById.get(item.id) ?? item);
  await writeFile(approvedPath, `${JSON.stringify(baseline, null, 2)}\n`);
  await unlink(path.join(folder, "manifests", "approved-shadow-guide-hotfix-v1.json")).catch(() => undefined);
  return folder;
}

test("Shadow Hotfix validates exactly four pending revisions and preserves Batch 3", async () => {
  const { bundle, report } = await validateShadowHotfix();
  assert.deepEqual(bundle.candidates.map((item) => item.pokemonId), [...SHADOW_HOTFIX_TARGETS]);
  assert.ok(bundle.candidates.every((item) => item.status === "pending"));
  assert.equal(report.structuralComplete, true);
  assert.ok(report.editorialReadiness.every((item) => item.editorialReady));
  assert.equal(report.batchThreeCandidateHash, "f08e278b716f8c45a42a87f5a0542aaf2196cae4a6ac049f4075bb7a81e7b8e0");
});

test("revision dry-run updates four existing IDs without adding or deleting guides", async () => {
  const dataRoot = await isolatedData();
  const { report } = await validateShadowHotfix(dataRoot);
  const options = { reviewer: "boxkwon", releaseCommitSha: QA_COMMIT, expectedCandidateHash: report.candidateHash, targets: SHADOW_HOTFIX_TARGETS, reason: REASON, dataRoot, revisedAt: "2026-12-02T08:00:00.000Z" } as const;
  const approval = await approveShadowHotfix({ ...options, dryRun: true });
  const publication = await publishShadowHotfix({ targets: SHADOW_HOTFIX_TARGETS, dataRoot, dryRun: true, virtualApproval: options });
  assert.equal(approval.noOp, false);
  assert.deepEqual(publication.changedIds.sort(), [...SHADOW_HOTFIX_TARGETS].sort());
  assert.equal(publication.resultCount, 21);
  assert.equal(publication.deletedIds.length, 0);
  assert.equal(publication.preservedCount, 17);
});

test("actual revision is idempotent, preserves original approval metadata, and rejects stale sources", async () => {
  const dataRoot = await isolatedData();
  const before = JSON.parse(await readFile(path.join(dataRoot, "approved", "app-guide-overlays.json"), "utf8"));
  const { report } = await validateShadowHotfix(dataRoot);
  const options = { reviewer: "boxkwon", releaseCommitSha: QA_COMMIT, expectedCandidateHash: report.candidateHash, targets: SHADOW_HOTFIX_TARGETS, reason: REASON, dataRoot, revisedAt: "2026-12-02T08:00:00.000Z" } as const;
  await approveShadowHotfix({ ...options, dryRun: false });
  const first = await publishShadowHotfix({ targets: SHADOW_HOTFIX_TARGETS, dataRoot, dryRun: false });
  const firstBytes = await readFile(path.join(dataRoot, "approved", "app-guide-overlays.json"));
  const secondApproval = await approveShadowHotfix({ ...options, dryRun: false });
  const second = await publishShadowHotfix({ targets: SHADOW_HOTFIX_TARGETS, dataRoot, dryRun: false });
  const secondBytes = await readFile(path.join(dataRoot, "approved", "app-guide-overlays.json"));
  assert.equal(first.changedIds.length, 4);
  assert.equal(secondApproval.noOp, true);
  assert.equal(second.noOp, true);
  assert.equal(sha256(firstBytes), sha256(secondBytes));
  const after = JSON.parse(secondBytes.toString());
  for (const id of SHADOW_HOTFIX_TARGETS) {
    const oldItem = before.find((item: any) => item.id === id); const newItem = after.find((item: any) => item.id === id);
    assert.equal(newItem.approvedAt, oldItem.approvedAt);
    assert.equal(newItem.revision.revisedBy, "boxkwon");
  }
  for (const oldItem of before.filter((item: any) => !SHADOW_HOTFIX_TARGETS.includes(item.id))) assert.equal(sha256(after.find((item: any) => item.id === oldItem.id)), sha256(oldItem));

  const staleRoot = await isolatedData();
  const staleReport = (await validateShadowHotfix(staleRoot)).report;
  const staleOptions = { ...options, dataRoot: staleRoot, expectedCandidateHash: staleReport.candidateHash };
  await approveShadowHotfix({ ...staleOptions, dryRun: false });
  const staleFile = path.join(staleRoot, "approved", "app-guide-overlays.json");
  const stale = JSON.parse(await readFile(staleFile, "utf8")); stale.find((item: any) => item.id === "shadow-mudkip").guide.summary += " stale";
  await writeFile(staleFile, `${JSON.stringify(stale, null, 2)}\n`);
  await assert.rejects(() => publishShadowHotfix({ targets: SHADOW_HOTFIX_TARGETS, dataRoot: staleRoot, dryRun: false }), /blocks revision approval|stale|no longer matches/);
});

