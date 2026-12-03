import { notFound } from "next/navigation";
import { PokemonGuideDetail } from "../../_components/pokemon-guide-detail";
import { PokemonGuideLegacyDetail } from "../../_components/pokemon-guide-legacy-detail";
import { pokemonGuides } from "../../_data/guide-data";
import { getPokemonGuide } from "../../_data/queries";
import { resolveScheduleDateContext } from "../../_lib/daily-schedule";

export function generateStaticParams() {
  return pokemonGuides.map((guide) => ({ id: guide.id }));
}

export default async function PokemonGuidePage({ params, searchParams }: PageProps<"/pokemon/[id]">) {
  const { id } = await params;
  const guide = getPokemonGuide(id);
  if (!guide) notFound();
  if (guide.overallRating !== undefined || guide.actionGuide) {
    const { date } = resolveScheduleDateContext(await searchParams);
    return <PokemonGuideDetail guide={guide} scheduleDate={date} />;
  }
  return <PokemonGuideLegacyDetail guide={guide} />;
}
