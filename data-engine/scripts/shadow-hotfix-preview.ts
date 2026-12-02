import { writeJsonAtomic } from "../lib/files";
import { getShadowHotfixPaths } from "../shadow-hotfix/prepare";
import { validateShadowHotfix } from "../shadow-hotfix/validate";

validateShadowHotfix().then(async ({ bundle, report }) => {
  if (!report.structuralComplete || report.editorialReadiness.some((item) => !item.editorialReady)) throw new Error("Validation blocks Shadow Hotfix Preview.");
  const overlays = bundle.candidates.map((candidate) => ({ id: candidate.pokemonId, validationHash: report.validationHash, previewOnly: true, guide: candidate.guide }));
  await writeJsonAtomic(getShadowHotfixPaths().preview, overlays);
  console.log(JSON.stringify({ stage: "shadow_hotfix_preview", targets: overlays.map((item) => item.id), approved: false, published: false }, null, 2));
}).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });

