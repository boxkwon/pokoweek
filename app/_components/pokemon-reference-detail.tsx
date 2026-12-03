"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { GuideMode, GuideMoveset, InvestmentLevel, PokemonGuide } from "../_data/guide-data";
import { crossWeekEvents, eventsById, typeColors } from "../_data/guide-data";
import { APP_SUBTITLE } from "../_config/app";
import { getDateContextFromSearch } from "../_lib/internal-url";
import { derivePokemonGuideView, getActionEventPhase } from "../_lib/pokemon-detail-view-model";
import { getAppNow } from "../_lib/time";
import { AppHeader } from "./app-header";
import { BottomNavigation } from "./bottom-nav";
import { CategoryBadge, PrimaryCTA, RatingStars, SectionHeader, TypeBadge } from "./design-system";
import { DetailBackButton } from "./detail-back-button";
import { BagIcon, ChartIcon, CheckIcon, StarOutlineIcon, SwordsIcon, TargetIcon } from "./icons";
import { PokemonArtwork } from "./pokemon-artwork";
import { PokemonActionGuide } from "./pokemon-action-guide";
import { PokemonLeagueGuide } from "./pokemon-league-guide";
import { PokemonCounterSection, PokemonRecommendationSection, PokemonWeaknessSection } from "./pokemon-guide-shared-sections";
import { PokemonWeekSchedule } from "./pokemon-week-schedule";

const modeDefinitions = [
  { key: "raid", label: "레이드" },
  { key: "mega", label: "메가" },
  { key: "max", label: "맥스배틀" },
  { key: "pvp", label: "PvP" },
  { key: "special", label: "특수 콘텐츠" },
] as const;

const investmentDefinitions = [
  { key: "powerUp", label: "강화" },
  { key: "stardust", label: "별의모래" },
  { key: "candy", label: "일반 사탕" },
  { key: "xlCandy", label: "XL 사탕" },
  { key: "secondMove", label: "기술 해방" },
  { key: "maxMove", label: "맥스기술" },
  { key: "megaEnergy", label: "메가 에너지" },
  { key: "rareCandy", label: "이상한사탕" },
] as const;

const investmentLabels: Record<InvestmentLevel, string> = {
  high: "적극 투자",
  recommended: "투자 추천",
  conditional: "조건부",
  hold: "보류",
  low: "우선순위 낮음",
};

const eliteTmLabels = {
  required: "필수",
  recommended: "추천",
  conditional: "조건부",
  not_needed: "필요 없음",
} as const;

const moveTagLabels = {
  fast_tm: "일반 기술머신",
  charged_tm: "스페셜 기술머신",
  elite_tm: "대단한 기술머신 필요",
  elite_tm_check: "대단한 기술머신스페셜 습득 가능 여부 확인",
  event_limited: "이벤트 한정 기술",
} as const;

function ratingLabel(value: number | null) {
  if (value === null) return "성능 미평가";
  if (value === 5) return "매우 좋음";
  if (value === 4) return "좋음";
  if (value === 3) return "조건부";
  if (value === 2) return "낮음";
  return "매우 낮음";
}

export function GuideUseCases({ guide }: { guide: PokemonGuide }) {
  const items = modeDefinitions.flatMap((mode) => {
    const value = guide.useCases?.[mode.key];
    return value ? [{ ...mode, ...value }] : [];
  });
  return <section className="decision-guide-board guide-use-board">
    <SectionHeader icon={<ChartIcon />} title="어디에 쓰나요?" />
    {items.length > 0 ? <div className="guide-use-list">{items.map((item) => <article key={item.key}>
      <b>{item.label}</b>
      <div><RatingStars value={item.rating} /><strong>{ratingLabel(item.rating)}</strong></div>
      <p>{item.reason}</p>
    </article>)}</div> : <p className="guide-data-missing">검증된 활용도 정보를 준비 중이에요.</p>}
  </section>;
}

function MovesetRows({ moveset }: { moveset: GuideMoveset }) {
  const rows = [
    ["일반 기술", moveset.fastMove],
    ["스페셜 기술", moveset.chargedMove],
    ["스페셜 기술 2", moveset.chargedMove2],
    ["맥스 기술", moveset.maxMove],
  ] as const;
  return <div className="moveset-rows">{rows.flatMap(([label, move]) => move ? [<div key={label}>
    <span>{label}</span>
    <div><b>{move.name}</b>{move.tags?.length ? <small>{move.tags.map((tag) => <em key={tag}>{moveTagLabels[tag]}</em>)}</small> : null}</div>
  </div>] : [])}</div>;
}

export function GuideMovesets({ guide, excludeModes = [] }: { guide: PokemonGuide; excludeModes?: readonly GuideMode[] }) {
  const items = modeDefinitions.flatMap((mode) => {
    if (excludeModes.includes(mode.key)) return [];
    const value = guide.movesets?.[mode.key];
    return value ? [{ ...mode, value }] : [];
  });
  if (items.length === 0 && excludeModes.length > 0) return null;
  return <section className="decision-guide-board guide-moves-board">
    <SectionHeader icon={<SwordsIcon />} title="추천 기술" />
    {items.length > 0 ? <div className="moveset-mode-list">{items.map((item) => <article key={item.key}>
      <h3>{item.label}</h3>
      <MovesetRows moveset={item.value} />
      {item.value.conditions?.length ? <div className="moveset-conditions"><b>습득 조건</b><ul>{item.value.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul></div> : null}
      {item.value.reason ? <p className="moveset-reason">{item.value.reason}</p> : null}
    </article>)}</div> : <p className="guide-data-missing">검증된 추천 기술 정보를 준비 중이에요.</p>}
  </section>;
}

function GuideQuickDecisions({ guide }: { guide: PokemonGuide }) {
  const investment = guide.investment;
  const items = [
    ["강화", investment?.powerUp],
    ["기술 해방", investment?.secondMove],
    ["맥스기술", investment?.maxMove],
    ["XL 사탕", investment?.xlCandy],
  ] as const;
  const available = items.flatMap(([label, level]) => level ? [{ label, level }] : []);
  if (available.length === 0) return null;
  return <div className="guide-quick-decisions" aria-label="빠른 판단">{available.map(({ label, level }) => <div key={label}>
    <b>{label}</b><strong className={`investment-${level}`}>{investmentLabels[level]}</strong>
  </div>)}</div>;
}

export function GuideTrainingOrder({ guide, title = "뭘 먼저 해야 하나요?" }: { guide: PokemonGuide; title?: string }) {
  const order = guide.investment?.order ?? [];
  return <section className="decision-guide-board guide-order-board">
    <SectionHeader icon={<TargetIcon />} title={title} />
    {order.length > 0 ? <ol className="guide-order-list">{order.map((step, index) => <li key={step.id}>
      <b>{index + 1}</b><div><strong>{step.label}</strong>{step.reason ? <p>{step.reason}</p> : null}</div>
    </li>)}</ol> : <p className="guide-data-missing">검증된 육성 순서를 준비 중이에요.</p>}
    <GuideQuickDecisions guide={guide} />
  </section>;
}

export function GuideInvestment({ guide }: { guide: PokemonGuide }) {
  const investment = guide.investment;
  const rows = investmentDefinitions.flatMap((item) => {
    const level = investment?.[item.key];
    return level ? [{ ...item, level }] : [];
  });
  const eliteTm = investment?.eliteTm;
  return <section className="decision-guide-board guide-investment-board">
    <SectionHeader icon={<BagIcon />} title="자원 투자" />
    {rows.length > 0 || eliteTm ? <div className="investment-list">
      {rows.map((item) => <div key={item.key}>
        <b>{item.label}</b>
        <strong className={`investment-${item.level}`}>{investmentLabels[item.level]}</strong>
        {guide.investmentReasons?.[item.key] ? <p>{guide.investmentReasons[item.key]}</p> : null}
      </div>)}
      {eliteTm ? <div><b>대단한 기술머신</b><strong>{eliteTmLabels[eliteTm]}</strong></div> : null}
    </div> : <p className="guide-data-missing">검증된 자원 투자 우선순위를 준비 중이에요.</p>}
  </section>;
}

const progressionDecisionLabels = {
  recommended: "추천",
  conditional: "조건부",
  hold: "보류",
  not_evaluated: "미평가",
} as const;

function resourceCostLabel(cost: { stardust: number; candy: number; xlCandy: number }) {
  const parts = [`별의모래 ${cost.stardust.toLocaleString("ko-KR")}`];
  if (cost.candy > 0) parts.push(`사탕 ${cost.candy.toLocaleString("ko-KR")}`);
  if (cost.xlCandy > 0) parts.push(`XL ${cost.xlCandy.toLocaleString("ko-KR")}`);
  return parts.join(" · ");
}

export function GuideProgression({ guide }: { guide: PokemonGuide }) {
  const progression = guide.progression;
  if (!progression?.stages.length) return null;
  const progressionContext = guide.progressionContext;
  const referenceOnly = progressionContext?.mode === "reference";
  return <section className={`decision-guide-board guide-progression-board${referenceOnly ? " progression-reference" : ""}`}>
    <SectionHeader icon={<ChartIcon />} title={progressionContext?.title ?? "단계별 CP 강화"} />
    {progressionContext?.notice ? <p className="progression-context-notice">{progressionContext.notice}</p> : null}
    <p className="progression-assumption"><b>{progression.ivLabel}</b><span>{progression.costBaselineLabel}</span></p>
    <div className="progression-stage-list">{progression.stages.map((stage, index) => <article key={stage.level}>
      <header>
        <div><b>Lv.{stage.level}</b><strong>CP {stage.cp.toLocaleString("ko-KR")}</strong></div>
        {!referenceOnly ? <span className={`progression-${stage.decision}`}>{progressionDecisionLabels[stage.decision]}</span> : null}
      </header>
      <p>{stage.reason}</p>
      <dl>
        <div><dt>누적 비용</dt><dd>{stage.cumulativeCost ? resourceCostLabel(stage.cumulativeCost) : "게임 내 개체 화면에서 확인"}</dd></div>
        {index > 0 ? <div><dt>이전 목표에서 추가</dt><dd>{stage.incrementalCost ? resourceCostLabel(stage.incrementalCost) : "게임 내 개체 화면에서 확인"}</dd></div> : null}
      </dl>
      <small>{stage.stopCondition}</small>
    </article>)}</div>
    {progression.costNote ? <p className={`progression-cost-note cost-${progression.costStatus ?? "verified"}`}>{progression.costNote}</p> : null}
  </section>;
}

export function GuideLeagueTargets({
  guide,
  selectedLeague,
  onSelect,
}: {
  guide: PokemonGuide;
  selectedLeague: "great" | "ultra" | "master";
  onSelect: (league: "great" | "ultra" | "master") => void;
}) {
  const targets = guide.pvpLeagueTargets ?? [];
  if (targets.length === 0) return null;
  return <PokemonLeagueGuide targets={targets} selectedLeague={selectedLeague} onSelect={onSelect} />;
}

function getActionEventWindow(guide: PokemonGuide) {
  const eventId = guide.actionGuide?.eventId;
  if (!eventId) return undefined;
  const schedule = crossWeekEvents.find((event) => event.featuredEventId === eventId);
  const event = eventsById[eventId as keyof typeof eventsById];
  if (!schedule?.startAt || !schedule.endAt || !event) return undefined;
  return { id: eventId, label: event.dateLabel, startAt: schedule.startAt, endAt: schedule.endAt, claimEndAt: guide.actionGuide?.claimEndAt };
}

export function GuideFusionSummary({ guide }: { guide: PokemonGuide }) {
  const summary = guide.fusionSummary;
  if (!summary) return null;
  return <>
    <details className="decision-guide-board fusion-summary-board">
      <summary><TargetIcon /><span><b>융합 방법 요약</b><small>필요할 때만 펼쳐 보세요</small></span></summary>
      <div className="fusion-summary-content">
        <h3>융합 자체에 필요한 것</h3>
        <ul className="fusion-material-list">{summary.materials.map((material) => <li key={material.label}><span>{material.label}</span><b>×{material.amount.toLocaleString("ko-KR")}</b></li>)}</ul>
        <h3>특별 기술 확인</h3>
        <p><b>{summary.specialMove.sourceMove}</b>를 알고 있으면 융합 후 <b>{summary.specialMove.targetMove}</b>로 변화해요.</p>
        <p>{summary.specialMove.note}</p>
        <h3>파트너 상태</h3>
        <p>{summary.partnerNote}</p>
        <h3>{summary.fieldEffect.move} 필드 효과</h3>
        <p>{summary.fieldEffect.effect}</p>
        <ul className="fusion-field-list"><li>{summary.fieldEffect.cost}</li><li>{summary.fieldEffect.extension}</li><li>{summary.fieldEffect.exclusivity}</li></ul>
        {summary.source ? <a className="fusion-summary-source" href={summary.source.url} target="_blank" rel="noreferrer">{summary.source.name} 공식 근거 보기</a> : null}
      </div>
    </details>
    <div className="fusion-guide-return"><PrimaryCTA className="event-action-link" href="/pokemon/kyurem" leading={<TargetIcon />}>전체 융합 가이드로 돌아가기</PrimaryCTA></div>
  </>;
}

export function GuideIvAdvice({ guide }: { guide: PokemonGuide }) {
  const advice = guide.ivAdvice;
  const rows = [
    ["공통", advice?.general],
    ["레이드용", advice?.raid],
    ["메가용", advice?.mega],
    ["맥스배틀용", advice?.max],
    ["PvP용", advice?.pvp],
  ].filter((item): item is string[] => Boolean(item[1]));
  return <section className="decision-guide-board guide-iv-board">
    <SectionHeader icon={<StarOutlineIcon />} title="어떤 개체를 키울까요?" />
    {rows.length > 0 ? <div className="iv-advice-list">{rows.map(([label, value]) => <div key={label}><b>{label}</b><p>{value}</p></div>)}</div> : <p className="guide-data-missing">검증된 개체 선택 기준을 준비 중이에요.</p>}
  </section>;
}

export function PokemonGuideDetail({ guide, scheduleDate }: { guide: PokemonGuide; scheduleDate: string }) {
  const defaultLeague = guide.pvpLeagueTargets?.[0]?.league ?? "great";
  const [selectedLeague, setSelectedLeague] = useState<"great" | "ultra" | "master">(defaultLeague);
  const [ownershipId, setOwnershipId] = useState<string>();
  const actionEventWindow = getActionEventWindow(guide);
  const [eventPhase, setEventPhase] = useState<"unknown" | "upcoming" | "active" | "claim_only" | "ended">(actionEventWindow ? "unknown" : "active");
  const ownershipStorageKey = `pokoweek:action-guide:${guide.actionGuide?.id ?? guide.id}:ownership:${guide.actionGuide?.ownershipCondition?.id ?? "none"}`;

  useEffect(() => {
    const condition = guide.actionGuide?.ownershipCondition;
    if (!condition) return;
    try {
      const stored = window.localStorage.getItem(ownershipStorageKey) ?? undefined;
      setOwnershipId(condition.options.some((option) => option.id === stored) ? stored : undefined);
    } catch {
      setOwnershipId(undefined);
    }
  }, [guide.actionGuide?.ownershipCondition, ownershipStorageKey]);

  useEffect(() => {
    const now = getAppNow(getDateContextFromSearch(window.location.search));
    setEventPhase(getActionEventPhase(now, actionEventWindow));
  }, [actionEventWindow?.startAt, actionEventWindow?.endAt, actionEventWindow?.claimEndAt]);

  function selectOwnership(nextId: string) {
    setOwnershipId(nextId);
    try {
      window.localStorage.setItem(ownershipStorageKey, nextId);
    } catch {
      // The selection still works for this session when storage is unavailable.
    }
  }

  const contextualGuide = derivePokemonGuideView({ guide, selectedLeague, ownershipId, eventPhase });
  const useCases = modeDefinitions.flatMap((mode) => {
    const value = contextualGuide.useCases?.[mode.key];
    return value ? [{ ...mode, ...value }] : [];
  });
  const displayedRating = contextualGuide.overallRating === undefined ? contextualGuide.rating : contextualGuide.overallRating;
  const presentationMode = contextualGuide.presentationMode ?? "default";
  const movesetExclusions: readonly GuideMode[] = contextualGuide.pvpLeagueTargets?.length ? ["pvp"] : [];
  const modeSummary = useCases.length > 0 ? <section className={`guide-mode-summary mode-count-${Math.min(useCases.length, 4)}`} aria-label="활용도 요약">{useCases.map((item) => <div key={item.key}><b>{item.label}</b>{item.rating === null ? <span>성능 미평가</span> : <RatingStars value={item.rating} />}</div>)}</section> : null;
  const commonClosingSections = <>
    <PokemonWeaknessSection guide={contextualGuide} />
    {contextualGuide.dataStatus.counters === "ready" ? <PokemonCounterSection guide={contextualGuide} /> : null}
    <GuideIvAdvice guide={contextualGuide} />
    <PokemonWeekSchedule pokemonId={contextualGuide.id} selectedDate={scheduleDate} />
    <PokemonRecommendationSection guide={contextualGuide} showSummary={false} />
  </>;
  const actionSection = contextualGuide.actionGuide ? <PokemonActionGuide
    guideId={contextualGuide.id}
    actionGuide={contextualGuide.actionGuide}
    eventWindow={actionEventWindow}
    eventPhase={eventPhase}
    ownershipId={ownershipId}
    onOwnershipChange={selectOwnership}
  /> : null;
  const leagueSection = <GuideLeagueTargets guide={contextualGuide} selectedLeague={selectedLeague} onSelect={setSelectedLeague} />;

  return <main className="fresh-screen boss-screen generic-guide-screen decision-guide-screen">
    <AppHeader subtitle={APP_SUBTITLE} />

    <section className="reference-raid-hero generic-guide-hero decision-guide-hero">
      <Image className="raid-hero-backdrop" src={contextualGuide.heroBackground ?? "/images/events/dialgaraids.jpg"} alt="" fill sizes="430px" priority />
      <span className="raid-hero-shade" />
      <DetailBackButton />
      <PokemonArtwork className="guide-hero-art" image={contextualGuide.image} alt={contextualGuide.image.alt} size="hero" priority />
      <div className="raid-hero-copy">
        <CategoryBadge className="max-label" icon={<SwordsIcon />}>{contextualGuide.formName ?? contextualGuide.categoryLabel}</CategoryBadge>
        <h1>{contextualGuide.name}</h1>
        <div className="hero-types">{contextualGuide.types.map((type, index) => <span className="type-with-divider" key={type}>{index > 0 ? <em>/</em> : null}<TypeBadge type={type} color={typeColors[type]} /></span>)}</div>
        {contextualGuide.summary ? <p className="hero-decision-summary">{contextualGuide.summary}</p> : null}
        <div className="must-catch"><RatingStars value={displayedRating} /><strong>{contextualGuide.verdictLabel ?? contextualGuide.reason}</strong></div>
      </div>
    </section>

    {presentationMode === "fusion-first" ? <>
      {actionSection}
      {modeSummary}
      <GuideUseCases guide={contextualGuide} />
      <GuideMovesets guide={contextualGuide} excludeModes={movesetExclusions} />
      {leagueSection}
      <GuideTrainingOrder guide={contextualGuide} />
      <GuideProgression guide={contextualGuide} />
      <GuideInvestment guide={contextualGuide} />
      {commonClosingSections}
    </> : presentationMode === "training-first" ? <>
      <GuideTrainingOrder guide={contextualGuide} title="지금 가장 먼저 할 일" />
      <GuideMovesets guide={contextualGuide} excludeModes={movesetExclusions} />
      {leagueSection}
      <GuideProgression guide={contextualGuide} />
      <GuideInvestment guide={contextualGuide} />
      {actionSection}
      {modeSummary}
      <GuideUseCases guide={contextualGuide} />
      {commonClosingSections}
      <GuideFusionSummary guide={contextualGuide} />
    </> : presentationMode === "action-first" ? <>
      {actionSection}
      <GuideTrainingOrder guide={contextualGuide} title="지금 가장 먼저 할 일" />
      <GuideMovesets guide={contextualGuide} excludeModes={movesetExclusions} />
      {leagueSection}
      <GuideProgression guide={contextualGuide} />
      <GuideInvestment guide={contextualGuide} />
      {modeSummary}
      <GuideUseCases guide={contextualGuide} />
      {commonClosingSections}
    </> : <>
      {modeSummary}
      {actionSection}
      <GuideUseCases guide={contextualGuide} />
      <GuideMovesets guide={contextualGuide} excludeModes={movesetExclusions} />
      {leagueSection}
      <GuideTrainingOrder guide={contextualGuide} />
      <GuideProgression guide={contextualGuide} />
      <GuideInvestment guide={contextualGuide} />
      {commonClosingSections}
    </>}

    <BottomNavigation active="guide" effectiveDate={scheduleDate} />
  </main>;
}
