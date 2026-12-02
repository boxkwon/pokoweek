export type ShadowEvolutionBranch = {
  target: string;
  candyRequired: number;
  itemRequired: string | null;
  role: string;
  targetMoves: string[];
  checkCpBeforeEvolution: boolean;
};

export type ShadowTrainingData = {
  frustration: {
    checkRequired: true;
    removalAvailability: "event_only_check_current";
    currentAvailability: "unverified";
    secondMoveIsNotReplacement: true;
  };
  limitedChargedMove: {
    targetMove: string | null;
    requiresFrustrationRemovedBeforeEvolution: boolean;
  };
  evolutionBranches: ShadowEvolutionBranch[];
  investmentSequence: string[];
};

type GuideLike = {
  movesets?: Record<string, {
    fastMove?: { name?: string; tags?: string[] };
    chargedMove?: { name?: string; tags?: string[] };
    chargedMove2?: { name?: string; tags?: string[] };
  } | undefined>;
  progression?: { costStatus?: string; stages?: { cumulativeCost?: unknown }[] };
  shadowTraining?: ShadowTrainingData;
  [key: string]: unknown;
};

export type ShadowGuardIssue = {
  code: string;
  message: string;
  severity: "error" | "review";
  critical: boolean;
};

function hasLimitedChargedMove(guide: GuideLike) {
  return Object.values(guide.movesets ?? {}).some((moveset) => [moveset?.chargedMove, moveset?.chargedMove2].some((move) => move?.tags?.some((tag) => tag === "event_limited" || tag === "elite_tm_check" || tag === "elite_tm")));
}

export function validateShadowGuideGuard(guideValue: unknown, expectedEvolutionBranches: number): ShadowGuardIssue[] {
  const guide = guideValue as GuideLike;
  const issues: ShadowGuardIssue[] = [];
  const training = guide.shadowTraining;
  const limitedCharged = hasLimitedChargedMove(guide);
  if (!training) {
    issues.push({ code: "missing_shadow_training", message: "구조화된 Shadow 육성 조건이 없습니다.", severity: "error", critical: limitedCharged });
    return issues;
  }
  if (!training.frustration.checkRequired || training.frustration.removalAvailability !== "event_only_check_current" || training.frustration.currentAvailability !== "unverified") issues.push({ code: "invalid_frustration_availability", message: "화풀이 확인 및 이벤트 기간 조건이 안전하게 표현되지 않았습니다.", severity: "error", critical: limitedCharged });
  if (!training.frustration.secondMoveIsNotReplacement) issues.push({ code: "second_move_substitution", message: "기술 해방을 화풀이 제거 대체 수단으로 안내할 수 없습니다.", severity: "error", critical: true });
  if (limitedCharged && !training.limitedChargedMove.requiresFrustrationRemovedBeforeEvolution) issues.push({ code: "limited_charged_without_frustration_guard", message: "진화 한정 스페셜 기술 전에 화풀이 제거 조건이 필요합니다.", severity: "error", critical: true });
  if (!limitedCharged && training.limitedChargedMove.requiresFrustrationRemovedBeforeEvolution) issues.push({ code: "overgeneralized_frustration_rule", message: "노말 기술 조건에 화풀이 제거를 직접 연결하면 안 됩니다.", severity: "error", critical: false });
  if (training.evolutionBranches.length !== expectedEvolutionBranches) issues.push({ code: "evolution_branch_count", message: `진화 분기 ${expectedEvolutionBranches}개에 대한 자원·역할 정보가 필요합니다.`, severity: "error", critical: true });
  for (const branch of training.evolutionBranches) {
    if (branch.candyRequired <= 0 || !branch.role || branch.targetMoves.length === 0) issues.push({ code: "incomplete_evolution_branch", message: `${branch.target} 진화 분기의 자원·역할·기술이 불완전합니다.`, severity: "error", critical: true });
  }
  const progression = guide.progression;
  if (progression?.costStatus !== "check_in_game" || progression.stages?.some((stage) => stage.cumulativeCost !== null)) issues.push({ code: "shadow_cost", message: "일반 포켓몬 비용을 Shadow 확정 비용으로 사용할 수 없습니다.", severity: "error", critical: true });
  const needsEvolutionStep = expectedEvolutionBranches > 0;
  if (training.investmentSequence.length < 5 || (needsEvolutionStep && !training.investmentSequence.some((step) => step.includes("진화"))) || !training.investmentSequence.some((step) => step.includes("강화"))) issues.push({ code: "investment_sequence", message: needsEvolutionStep ? "진화 전후 투자 순서가 구조화되어 있지 않습니다." : "기술 확인과 강화 투자 순서가 구조화되어 있지 않습니다.", severity: "error", critical: false });
  return issues;
}

export function guideHasLimitedChargedMove(guide: unknown) {
  return hasLimitedChargedMove(guide as GuideLike);
}
