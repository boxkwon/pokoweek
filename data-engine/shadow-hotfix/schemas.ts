import { z } from "zod";
import { DateTimeSchema, EvidenceRecordSchema, Sha256Schema } from "../schemas";

export const ShadowHotfixPokemonIdSchema = z.enum([
  "shadow-mudkip",
  "shadow-cranidos",
  "shadow-piloswine",
  "shadow-tornadus-incarnate",
]);

const ShadowTrainingSchema = z.object({
  frustration: z.object({
    checkRequired: z.literal(true),
    removalAvailability: z.literal("event_only_check_current"),
    currentAvailability: z.literal("unverified"),
    secondMoveIsNotReplacement: z.literal(true),
  }),
  limitedChargedMove: z.object({
    targetMove: z.string().min(1).nullable(),
    requiresFrustrationRemovedBeforeEvolution: z.boolean(),
  }),
  evolutionBranches: z.array(z.object({
    target: z.string().min(1),
    candyRequired: z.number().int().positive(),
    itemRequired: z.string().min(1).nullable(),
    role: z.string().min(1),
    targetMoves: z.array(z.string().min(1)).min(1),
    checkCpBeforeEvolution: z.boolean(),
  })),
  investmentSequence: z.array(z.string().min(1)).min(5),
});

export const ShadowHotfixCandidateSchema = z.object({
  pokemonId: ShadowHotfixPokemonIdSchema,
  status: z.literal("pending"),
  generationMethod: z.literal("manual_revision"),
  generatedAt: DateTimeSchema,
  beforeOverlayHash: Sha256Schema,
  beforeGuideHash: Sha256Schema,
  evidenceIds: z.array(z.string().min(1)).min(2),
  editorialStatus: z.literal("ready"),
  guide: z.record(z.string(), z.unknown()).and(z.object({ shadowTraining: ShadowTrainingSchema })),
});

export const ShadowHotfixBundleSchema = z.object({
  schemaVersion: z.literal(1),
  dataset: z.literal("approved-shadow-guide-hotfix-v1"),
  generatedAt: DateTimeSchema,
  sourceApprovedOverlayHash: Sha256Schema,
  batchThreeCandidateHash: Sha256Schema,
  candidates: z.array(ShadowHotfixCandidateSchema).length(4),
});

export const ShadowHotfixEvidenceSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: DateTimeSchema,
  records: z.array(EvidenceRecordSchema).min(3),
});

export const ShadowHotfixRevisionManifestSchema = z.object({
  schemaVersion: z.literal(1),
  dataset: z.literal("approved-shadow-guide-hotfix-v1"),
  revisionId: z.literal("shadow-guide-hotfix-v1"),
  targets: z.array(ShadowHotfixPokemonIdSchema).length(4),
  candidateHash: Sha256Schema,
  evidenceHash: Sha256Schema,
  validationHash: Sha256Schema,
  sourceApprovedOverlayHash: Sha256Schema,
  batchThreeCandidateHash: Sha256Schema,
  revisedAt: DateTimeSchema,
  revisedBy: z.string().min(1),
  reason: z.string().min(1),
  releaseCommitSha: z.string().regex(/^[0-9a-f]{40}$/),
  revisions: z.array(z.object({
    pokemonId: ShadowHotfixPokemonIdSchema,
    previousOverlayHash: Sha256Schema,
    previousGuideHash: Sha256Schema,
    revisedGuideHash: Sha256Schema,
    previousApprovedAt: DateTimeSchema,
    previousValidationHash: Sha256Schema,
  })).length(4),
});

export type ShadowHotfixPokemonId = z.infer<typeof ShadowHotfixPokemonIdSchema>;

