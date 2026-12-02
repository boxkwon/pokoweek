import { fileExists, readJson, writeJsonAtomic } from "../lib/files";
import { sha256 } from "../lib/hash";
import { dataRoot as defaultDataRoot } from "../lib/paths";
import type { GuideOverlay } from "../standardization/release";
import { getShadowHotfixPaths, SHADOW_HOTFIX_TARGETS } from "./prepare";
import { ShadowHotfixRevisionManifestSchema, type ShadowHotfixPokemonId } from "./schemas";
import { validateShadowHotfix } from "./validate";

type ApprovalOptions = { reviewer: string; releaseCommitSha: string; expectedCandidateHash: string; targets: readonly string[]; reason: string; dataRoot?: string; revisedAt?: string };
type PublicationOptions = { targets: readonly string[]; dataRoot?: string; dryRun: boolean; virtualApproval?: ApprovalOptions };
type RevisionOverlay = GuideOverlay & { revision?: { revisionId: string; revisedAt: string; revisedBy: string; reason: string; validationHash: string; previousOverlayHash: string; previousGuideHash: string } };

function assertTargets(targets: readonly string[]): asserts targets is readonly ShadowHotfixPokemonId[] {
  const unique = [...new Set(targets)];
  if (unique.length !== 4 || unique.some((id) => !SHADOW_HOTFIX_TARGETS.includes(id as ShadowHotfixPokemonId)) || SHADOW_HOTFIX_TARGETS.some((id) => !unique.includes(id))) throw new Error(`Targets must be exactly: ${SHADOW_HOTFIX_TARGETS.join(",")}`);
}

function assertReady(report: Awaited<ReturnType<typeof validateShadowHotfix>>["report"]) {
  if (!report.structuralComplete || report.editorialReadiness.some((item) => !item.editorialReady)) throw new Error("Shadow Hotfix validation blocks revision approval.");
}

async function assertPreview(root: string, bundle: Awaited<ReturnType<typeof validateShadowHotfix>>["bundle"]) {
  const preview = await readJson<GuideOverlay[]>(getShadowHotfixPaths(root).preview);
  if (preview.length !== 4) throw new Error("Hotfix Preview must contain exactly four guides.");
  for (const candidate of bundle.candidates) {
    const item = preview.find((overlay) => overlay.id === candidate.pokemonId);
    if (!item || item.previewOnly !== true || sha256(item.guide) !== sha256(candidate.guide)) throw new Error(`${candidate.pokemonId} differs from the Hotfix Preview.`);
  }
}

export async function planShadowHotfixApproval(options: ApprovalOptions) {
  assertTargets(options.targets);
  const root = options.dataRoot ?? defaultDataRoot;
  const paths = getShadowHotfixPaths(root);
  const { bundle, evidence, report } = await validateShadowHotfix(root);
  assertReady(report);
  if (report.candidateHash !== options.expectedCandidateHash) throw new Error(`Candidate hash mismatch: expected ${options.expectedCandidateHash}, got ${report.candidateHash}`);
  await assertPreview(root, bundle);
  const existing = await fileExists(paths.manifest) ? ShadowHotfixRevisionManifestSchema.parse(await readJson(paths.manifest)) : undefined;
  if (existing) {
    if (existing.candidateHash !== report.candidateHash || existing.evidenceHash !== report.evidenceHash || existing.validationHash !== report.validationHash || existing.releaseCommitSha !== options.releaseCommitSha || existing.revisedBy !== options.reviewer) throw new Error("Existing revision approval is stale.");
    return { manifest: existing, report, bundle, noOp: true };
  }
  const current = await readJson<RevisionOverlay[]>(paths.approved);
  const revisedAt = options.revisedAt ?? new Date().toISOString();
  const revisions = bundle.candidates.map((candidate) => {
    const previous = current.find((item) => item.id === candidate.pokemonId);
    if (!previous || sha256(previous) !== candidate.beforeOverlayHash || sha256(previous.guide) !== candidate.beforeGuideHash || !previous.approvedAt) throw new Error(`${candidate.pokemonId} revision source is stale.`);
    return { pokemonId: candidate.pokemonId, previousOverlayHash: candidate.beforeOverlayHash, previousGuideHash: candidate.beforeGuideHash, revisedGuideHash: sha256(candidate.guide), previousApprovedAt: previous.approvedAt, previousValidationHash: previous.validationHash };
  });
  const manifest = ShadowHotfixRevisionManifestSchema.parse({ schemaVersion: 1, dataset: "approved-shadow-guide-hotfix-v1", revisionId: "shadow-guide-hotfix-v1", targets: [...SHADOW_HOTFIX_TARGETS], candidateHash: report.candidateHash, evidenceHash: sha256(evidence), validationHash: report.validationHash, sourceApprovedOverlayHash: bundle.sourceApprovedOverlayHash, batchThreeCandidateHash: bundle.batchThreeCandidateHash, revisedAt, revisedBy: options.reviewer, reason: options.reason, releaseCommitSha: options.releaseCommitSha, revisions });
  return { manifest, report, bundle, noOp: false };
}

export async function approveShadowHotfix(options: ApprovalOptions & { dryRun: boolean }) {
  const plan = await planShadowHotfixApproval(options);
  if (!options.dryRun && !plan.noOp) await writeJsonAtomic(getShadowHotfixPaths(options.dataRoot ?? defaultDataRoot).manifest, plan.manifest);
  return { ...plan, manifestHash: sha256(plan.manifest) };
}

export async function publishShadowHotfix(options: PublicationOptions) {
  assertTargets(options.targets);
  const root = options.dataRoot ?? defaultDataRoot;
  const paths = getShadowHotfixPaths(root);
  const { bundle, report } = await validateShadowHotfix(root);
  assertReady(report);
  const manifest = await fileExists(paths.manifest) ? ShadowHotfixRevisionManifestSchema.parse(await readJson(paths.manifest)) : options.dryRun && options.virtualApproval ? (await planShadowHotfixApproval({ ...options.virtualApproval, dataRoot: root })).manifest : undefined;
  if (!manifest) throw new Error("No explicit Shadow Hotfix revision approval exists.");
  if (manifest.candidateHash !== report.candidateHash || manifest.validationHash !== report.validationHash || manifest.batchThreeCandidateHash !== bundle.batchThreeCandidateHash) throw new Error("Revision approval is stale.");
  const current = await readJson<RevisionOverlay[]>(paths.approved);
  if (current.length !== 21 || new Set(current.map((item) => item.id)).size !== 21) throw new Error("Approved overlay count or IDs changed.");
  const targetSet = new Set<string>(SHADOW_HOTFIX_TARGETS);
  const preserved = new Map(current.filter((item) => !targetSet.has(item.id)).map((item) => [item.id, sha256(item)]));
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const revision of manifest.revisions) {
    const candidate = bundle.candidates.find((item) => item.pokemonId === revision.pokemonId)!;
    if (sha256(candidate.guide) !== revision.revisedGuideHash) throw new Error(`${revision.pokemonId} revised guide is stale.`);
    const existing = byId.get(revision.pokemonId) as RevisionOverlay | undefined;
    const alreadyRevised = existing && sha256(existing.guide) === revision.revisedGuideHash && existing.revision?.revisionId === manifest.revisionId;
    if (alreadyRevised) continue;
    if (!existing || sha256(existing) !== revision.previousOverlayHash || sha256(existing.guide) !== revision.previousGuideHash) throw new Error(`${revision.pokemonId} existing approved object no longer matches revision source.`);
    byId.set(revision.pokemonId, { ...existing, guide: candidate.guide, revision: { revisionId: manifest.revisionId, revisedAt: manifest.revisedAt, revisedBy: manifest.revisedBy, reason: manifest.reason, validationHash: manifest.validationHash, previousOverlayHash: revision.previousOverlayHash, previousGuideHash: revision.previousGuideHash } });
  }
  const overlays = [...byId.values()];
  for (const [id, hash] of preserved) if (sha256(overlays.find((item) => item.id === id)) !== hash) throw new Error(`Non-target approved guide changed: ${id}`);
  const beforeHash = sha256(current); const resultHash = sha256(overlays);
  if (!options.dryRun && beforeHash !== resultHash) await writeJsonAtomic(paths.approved, overlays);
  const changedIds = overlays.filter((item) => sha256(item) !== sha256(current.find((old) => old.id === item.id))).map((item) => item.id);
  return { manifest, overlays, noOp: beforeHash === resultHash, existingCount: current.length, resultCount: overlays.length, existingHash: beforeHash, resultHash, changedIds, deletedIds: current.filter((item) => !byId.has(item.id)).map((item) => item.id), preservedCount: preserved.size };
}

