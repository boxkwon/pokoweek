import { readFile } from "node:fs/promises";
import { fileExists, readJson, writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot as defaultDataRoot } from "../lib/paths";
import type { GuideOverlay } from "../standardization/release";
import { BatchThreeApprovalManifestSchema, type BatchThreePokemonId } from "./schemas";
import { BATCH_THREE_TARGETS, getBatchThreePaths, validateBatchThree } from "./validate";

type ApprovalOptions = { reviewer: string; qaCommitSha: string; expectedCandidateHash: string; targets: readonly string[]; dataRoot?: string; approvedAt?: string };
type PublicationOptions = { targets: readonly string[]; dataRoot?: string; dryRun: boolean; virtualApproval?: ApprovalOptions };

export function batchThreeFileHash(value: unknown) { return sha256(`${JSON.stringify(value, null, 2)}\n`); }

function assertExactTargets(targets: readonly string[]): asserts targets is readonly BatchThreePokemonId[] {
  const unique = [...new Set(targets)];
  const allowed = new Set<string>(BATCH_THREE_TARGETS);
  if (unique.length !== BATCH_THREE_TARGETS.length || unique.some((id) => !allowed.has(id)) || BATCH_THREE_TARGETS.some((id) => !unique.includes(id))) throw new Error(`Targets must be exactly: ${BATCH_THREE_TARGETS.join(",")}`);
}

function assertReleasable(report: Awaited<ReturnType<typeof validateBatchThree>>["report"]) {
  if (!report.structuralComplete || report.issues.some((issue) => issue.severity === "error")) throw new Error("Structural validation errors block approval or publication.");
  if (report.editorialReadiness.some((item) => !item.structuralComplete || !item.editorialReady)) throw new Error("Editorially unready guides block approval or publication.");
  if (report.releaseBlockedByApprovedShadowAudit || report.approvedShadowAudit.releaseBlockers.length) throw new Error("Approved Shadow Guide audit still blocks Batch 3 release.");
}

export function batchThreeValidationFingerprint(report: Awaited<ReturnType<typeof validateBatchThree>>["report"]) {
  return sha256({ normalizedHash: report.normalizedHash, candidateHash: report.candidateHash, structuralComplete: report.structuralComplete, issues: report.issues, editorialReadiness: report.editorialReadiness, approvedShadowAudit: { targets: report.approvedShadowAudit.targets, results: report.approvedShadowAudit.results, remediationRequired: report.approvedShadowAudit.remediationRequired, releaseBlockers: report.approvedShadowAudit.releaseBlockers }, releaseBlockedByApprovedShadowAudit: report.releaseBlockedByApprovedShadowAudit });
}

async function assertPreviewMatches(bundle: Awaited<ReturnType<typeof validateBatchThree>>["bundle"], previewPath: string) {
  const previews = await readJson<GuideOverlay[]>(previewPath);
  if (previews.length !== 5 || new Set(previews.map((item) => item.id)).size !== 5) throw new Error("QA Preview target count or IDs differ from candidates.");
  for (const candidate of bundle.candidates) {
    const preview = previews.find((item) => item.id === candidate.pokemonId);
    if (!preview || preview.previewOnly !== true || sha256(preview.guide) !== sha256(candidate.guide)) throw new Error(`${candidate.pokemonId} differs from the final QA Preview.`);
  }
}

export async function planBatchThreeApproval(options: ApprovalOptions) {
  assertExactTargets(options.targets);
  const root = options.dataRoot ?? defaultDataRoot;
  const paths = getBatchThreePaths(root);
  const { bundle, report } = await validateBatchThree(root);
  assertReleasable(report);
  if (bundle.candidates.some((item) => item.review.status !== "pending")) throw new Error("All Batch 3 candidates must remain pending before approval.");
  if (report.candidateHash !== options.expectedCandidateHash) throw new Error(`Candidate hash mismatch: expected ${options.expectedCandidateHash}, got ${report.candidateHash}`);
  await assertPreviewMatches(bundle, paths.preview);
  const current = await readJson<GuideOverlay[]>(paths.approved);
  if (new Set(current.map((item) => item.id)).size !== current.length) throw new Error("Existing approved overlays contain duplicate Pokemon IDs.");
  const sourceApprovedOverlayHash = sha256(await readFile(paths.approved));
  const sourceShadowRevisionManifestHash = sha256(await readFile(paths.shadowRevisionManifest));
  const existing = await fileExists(paths.approval) ? BatchThreeApprovalManifestSchema.parse(await readJson(paths.approval)) : undefined;
  const guideHashes = new Map(bundle.candidates.map((item) => [item.pokemonId, sha256(item.guide)]));
  if (existing) {
    assertExactTargets(existing.targets);
    const currentById = new Map(current.map((item) => [item.id, item]));
    const preservedMatch = existing.preservedGuides.every((entry) => sha256(currentById.get(entry.id)) === entry.overlayHash);
    const targetsAbsentOrPublished = existing.guides.every((entry) => {
      const overlay = currentById.get(entry.pokemonId);
      return !overlay || (sha256(overlay.guide) === entry.publicationGuideHash && overlay.approvedAt === existing.approvedAt);
    });
    if (existing.candidateHash !== report.candidateHash || existing.sourceSnapshotHash !== bundle.sourceSnapshotHash || existing.validationHash !== batchThreeValidationFingerprint(report) || existing.qaCommitSha !== options.qaCommitSha || existing.approvedBy !== options.reviewer || !preservedMatch || !targetsAbsentOrPublished || existing.sourceShadowRevisionManifestHash !== sourceShadowRevisionManifestHash || existing.guides.some((entry) => guideHashes.get(entry.pokemonId) !== entry.candidateGuideHash || entry.publicationGuideHash !== entry.candidateGuideHash)) throw new Error("Existing approval does not match candidate, Production baseline, QA commit, or reviewer.");
    return { manifest: existing, report, bundle, noOp: true, existingApprovedCount: current.length, newApprovedCount: 0, expectedTotalApprovedCount: current.length };
  }
  const collisions = current.filter((item) => BATCH_THREE_TARGETS.includes(item.id as BatchThreePokemonId));
  if (collisions.length) throw new Error(`Batch 3 targets already exist without dataset approval: ${collisions.map((item) => item.id).join(",")}`);
  const manifest = BatchThreeApprovalManifestSchema.parse({ schemaVersion: 1, dataset: "pokemon-guide-coverage-batch-3", targets: [...BATCH_THREE_TARGETS], candidateHash: report.candidateHash, sourceSnapshotHash: bundle.sourceSnapshotHash, validationHash: batchThreeValidationFingerprint(report), sourceApprovedOverlayHash, sourceShadowRevisionManifestHash, approvedAt: options.approvedAt ?? new Date().toISOString(), approvedBy: options.reviewer, qaCommitSha: options.qaCommitSha, preservedGuides: current.map((item) => ({ id: item.id, overlayHash: sha256(item) })), guides: bundle.candidates.map((item) => ({ pokemonId: item.pokemonId, candidateGuideHash: sha256(item.guide), publicationGuideHash: sha256(item.guide) })) });
  return { manifest, report, bundle, noOp: false, existingApprovedCount: current.length, newApprovedCount: 5, expectedTotalApprovedCount: current.length + 5 };
}

export async function approveBatchThree(options: ApprovalOptions & { dryRun: boolean }) {
  const result = await planBatchThreeApproval(options);
  if (!options.dryRun && !result.noOp) await writeJsonAtomic(getBatchThreePaths(options.dataRoot ?? defaultDataRoot).approval, result.manifest);
  return { ...result, manifestSemanticHash: sha256(result.manifest), manifestFileHash: batchThreeFileHash(result.manifest) };
}

export async function publishBatchThree(options: PublicationOptions) {
  assertExactTargets(options.targets);
  const root = options.dataRoot ?? defaultDataRoot;
  const paths = getBatchThreePaths(root);
  const { bundle, report } = await validateBatchThree(root);
  assertReleasable(report);
  const manifest = await fileExists(paths.approval) ? BatchThreeApprovalManifestSchema.parse(await readJson(paths.approval)) : options.dryRun && options.virtualApproval ? (await planBatchThreeApproval({ ...options.virtualApproval, dataRoot: root })).manifest : undefined;
  if (!manifest) throw new Error("No explicit Batch 3 approval manifest exists.");
  const currentBytes = await readFile(paths.approved);
  const current = await readJson<GuideOverlay[]>(paths.approved);
  const currentHash = sha256(current);
  const alreadyPublished = manifest.guides.every((entry) => current.some((item) => item.id === entry.pokemonId && sha256(item.guide) === entry.publicationGuideHash && item.approvedAt === manifest.approvedAt));
  if (!alreadyPublished && manifest.sourceApprovedOverlayHash !== sha256(currentBytes)) throw new Error("Approval is stale: approved Production overlay changed after Batch 3 approval.");
  if (manifest.sourceShadowRevisionManifestHash !== sha256(await readFile(paths.shadowRevisionManifest))) throw new Error("Approval is stale: Shadow revision history changed after Batch 3 approval.");
  if (manifest.candidateHash !== report.candidateHash || manifest.sourceSnapshotHash !== bundle.sourceSnapshotHash || manifest.validationHash !== batchThreeValidationFingerprint(report)) throw new Error("Approval is stale: Batch 3 changed after approval.");
  if (new Set(current.map((item) => item.id)).size !== current.length) throw new Error("Existing approved overlays contain duplicate Pokemon IDs.");
  const currentByIdForGuard = new Map(current.map((item) => [item.id, item]));
  for (const entry of manifest.preservedGuides) if (sha256(currentByIdForGuard.get(entry.id)) !== entry.overlayHash) throw new Error(`Existing approved overlay no longer matches the approval baseline: ${entry.id}`);
  const preserved = new Map(current.filter((item) => !BATCH_THREE_TARGETS.includes(item.id as BatchThreePokemonId)).map((item) => [item.id, sha256(item)]));
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const entry of manifest.guides) {
    const candidate = bundle.candidates.find((item) => item.pokemonId === entry.pokemonId);
    if (!candidate || sha256(candidate.guide) !== entry.candidateGuideHash || entry.publicationGuideHash !== entry.candidateGuideHash) throw new Error(`${entry.pokemonId} approval is stale or not semantically equal.`);
    byId.set(entry.pokemonId, { id: entry.pokemonId, validationHash: manifest.validationHash, approvedAt: manifest.approvedAt, standalone: true, guide: candidate.guide } as GuideOverlay);
  }
  const overlays = [...byId.values()];
  for (const [id, hash] of preserved) if (sha256(overlays.find((item) => item.id === id)) !== hash) throw new Error(`Existing approved overlay changed or was removed: ${id}`);
  if (new Set(overlays.map((item) => item.id)).size !== overlays.length) throw new Error("Publication result contains duplicate Pokemon IDs.");
  if (!options.dryRun && sha256(overlays) !== currentHash) await writeJsonAtomic(paths.approved, overlays);
  const currentById = new Map(current.map((item) => [item.id, item]));
  const changedIds = overlays.filter((item) => !currentById.has(item.id) || sha256(currentById.get(item.id)) !== sha256(item)).map((item) => item.id);
  const deletedIds = current.filter((item) => !byId.has(item.id)).map((item) => item.id);
  return { overlays, manifest, noOp: currentHash === sha256(overlays), existingHash: currentHash, resultHash: sha256(overlays), resultFileHash: batchThreeFileHash(overlays), changedIds, deletedIds, preservedCount: preserved.size };
}
