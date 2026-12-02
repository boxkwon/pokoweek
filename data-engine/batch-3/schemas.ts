import { z } from "zod";
import { DateTimeSchema, EditorialStatusSchema, EvidenceConfidenceSchema, EvidenceRecordSchema, Sha256Schema } from "../schemas";
import { StandardAppGuideProjectionSchema } from "../standardization/schemas";

export const BatchThreePokemonIdSchema = z.enum([
  "shadow-larvitar",
  "shadow-prinplup",
  "shadow-poliwhirl",
  "mega-houndoom",
  "alolan-marowak",
]);

const CostSchema = z.object({
  stardust: z.number().int().nonnegative(),
  candy: z.number().int().nonnegative(),
  xlCandy: z.number().int().nonnegative(),
});

const MovePoolSchema = z.object({
  fast: z.array(z.string().min(1)),
  charged: z.array(z.string().min(1)),
  eliteFast: z.array(z.string().min(1)),
  eliteCharged: z.array(z.string().min(1)),
});

export const BatchThreeNormalizedDatasetSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: DateTimeSchema,
  sourceSnapshot: z.string().min(1),
  sourceSnapshotHash: Sha256Schema,
  pokemon: z.array(z.object({
    id: BatchThreePokemonIdSchema,
    dexNumber: z.number().int().positive(),
    displayName: z.string().min(1),
    form: z.string().min(1),
    sourceForm: z.string().min(1),
    types: z.array(z.string().min(1)).min(1).max(2),
    baseStats: z.object({ attack: z.number().int().positive(), defense: z.number().int().positive(), stamina: z.number().int().positive() }),
    moves: MovePoolSchema,
    evolutionTargets: z.array(z.object({
      name: z.string().min(1),
      dexNumber: z.number().int().positive(),
      types: z.array(z.string().min(1)).min(1).max(2),
      baseStats: z.object({ attack: z.number().int().positive(), defense: z.number().int().positive(), stamina: z.number().int().positive() }),
      moves: MovePoolSchema,
    })),
    progressionTarget: z.string().min(1),
    progression: z.array(z.object({
      level: z.union([z.literal(30), z.literal(35), z.literal(40), z.literal(50)]),
      cp: z.number().int().positive(),
      cumulativeCost: CostSchema.nullable(),
    })).length(4),
    progressionBasis: z.enum(["current_form", "owned_base_form", "evolution_target_shadow"]),
    evidenceIds: z.array(z.string().min(1)).min(1),
  })).length(5),
});

const AppGuideSchema = StandardAppGuideProjectionSchema.extend({
  name: z.string().min(1),
  image: z.object({
    src: z.string().min(1),
    alt: z.string().min(1),
    scale: z.number().positive().optional(),
    objectPosition: z.string().min(1).optional(),
    placeholder: z.boolean().optional(),
  }),
  battleTypes: z.array(z.enum(["raid", "mega", "max", "gigantamax", "shadow"])),
  types: z.array(z.enum(["강철", "드래곤", "격투", "땅", "불꽃", "물", "얼음", "전기", "악", "페어리", "에스퍼", "비행", "독", "고스트", "벌레", "바위", "풀", "노말"])).min(1).max(2),
  category: z.enum(["raid", "mega", "max", "shadow"]),
  categoryLabel: z.string().min(1),
  rating: z.number().int().min(1).max(5).nullable(),
  shadowTraining: z.object({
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
    })).min(1),
    investmentSequence: z.array(z.string().min(1)).min(5),
  }).optional(),
});

export const BatchThreeCandidateSchema = z.object({
  pokemonId: BatchThreePokemonIdSchema,
  generationMethod: z.literal("manual_ai"),
  generatedBy: z.object({
    provider: z.literal("codex"),
    model: z.string().min(1),
    promptVersion: z.literal("pokemon-guide-coverage-batch-3-v2"),
    generatedAt: DateTimeSchema,
    sourcePackageHash: Sha256Schema,
  }),
  review: z.object({ status: z.literal("pending") }),
  evidenceConfidence: EvidenceConfidenceSchema,
  editorialStatus: EditorialStatusSchema,
  editorialLimitations: z.array(z.string().min(1)),
  evidenceIds: z.array(z.string().min(1)).min(1),
  guide: AppGuideSchema,
});

export const BatchThreeCandidateBundleSchema = z.object({
  schemaVersion: z.literal(1),
  runId: z.string().min(1),
  generatedAt: DateTimeSchema,
  sourceSnapshotHash: Sha256Schema,
  promptVersion: z.literal("pokemon-guide-coverage-batch-3-v2"),
  usage: z.null(),
  candidates: z.array(BatchThreeCandidateSchema).length(5),
});

export const BatchThreeEvidenceSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: DateTimeSchema,
  records: z.array(EvidenceRecordSchema).min(1),
});

export const BatchThreeApprovalManifestSchema = z.object({
  schemaVersion: z.literal(1),
  dataset: z.literal("pokemon-guide-coverage-batch-3"),
  targets: z.array(BatchThreePokemonIdSchema).length(5),
  candidateHash: Sha256Schema,
  sourceSnapshotHash: Sha256Schema,
  validationHash: Sha256Schema,
  sourceApprovedOverlayHash: Sha256Schema,
  sourceShadowRevisionManifestHash: Sha256Schema,
  approvedAt: DateTimeSchema,
  approvedBy: z.string().min(1),
  qaCommitSha: z.string().regex(/^[0-9a-f]{40}$/),
  preservedGuides: z.array(z.object({ id: z.string().min(1), overlayHash: Sha256Schema })).length(21),
  guides: z.array(z.object({
    pokemonId: BatchThreePokemonIdSchema,
    candidateGuideHash: Sha256Schema,
    publicationGuideHash: Sha256Schema,
  })).length(5),
});

export type BatchThreePokemonId = z.infer<typeof BatchThreePokemonIdSchema>;
export type BatchThreeCandidate = z.infer<typeof BatchThreeCandidateSchema>;
