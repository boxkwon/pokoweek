"use client";

import { getWeekByStartDate, getPokemonEventsForWeek, resolveWeekEventAction } from "../_data/queries";
import { getWeekStartForDate } from "../_lib/daily-schedule";
import { CategoryBadge, SectionHeader } from "./design-system";
import { CalendarIcon, ChevronIcon } from "./icons";
import { ContextLink } from "./context-link";

export function PokemonWeekSchedule({ pokemonId, selectedDate }: { pokemonId: string; selectedDate: string }) {
  const week = getWeekByStartDate(getWeekStartForDate(selectedDate));
  const events = getPokemonEventsForWeek(week, pokemonId, selectedDate);

  return <section className="decision-guide-board pokemon-week-board">
    <SectionHeader icon={<CalendarIcon />} title="이번 주" />
    {events.length > 0 ? <div className="pokemon-week-list">{events.map((event) => {
      const action = resolveWeekEventAction(event, event.date);
      const isUpcoming = (event.startAt?.slice(0, 10) ?? event.date) > selectedDate;
      const content = <><CategoryBadge className={`schedule-category-badge category-${event.category}`}>{event.categoryLabel}</CategoryBadge>{isUpcoming ? <CategoryBadge className="schedule-date-cue starting">예정</CategoryBadge> : null}
      <div>
        <h3>{event.title}</h3>
        <time>{event.dayLabel}{event.availabilityTime ? ` · ${event.availabilityTime}` : ""}</time>
        <p><b>추천 행동</b>{event.reason}</p>
      </div>
      {action.href ? <ChevronIcon /> : <span className="schedule-guide-unavailable compact">{action.label}</span>}</>;
      return action.href ? <ContextLink href={action.href} key={event.id}>
      {content}
    </ContextLink> : <article key={event.id}>{content}</article>;
    })}</div> : <p className="guide-data-missing">이번 주에 확인된 등장 일정이 없어요.</p>}
  </section>;
}
