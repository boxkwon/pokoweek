import { writeJsonAtomic } from "../lib/files";
import { getShadowHotfixPaths } from "../shadow-hotfix/prepare";
import { validateShadowHotfix } from "../shadow-hotfix/validate";

validateShadowHotfix().then(async ({ report }) => {
  await writeJsonAtomic(getShadowHotfixPaths().validation, report);
  console.log(JSON.stringify(report, null, 2));
  if (!report.structuralComplete || report.editorialReadiness.some((item) => !item.editorialReady)) process.exitCode = 1;
}).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });

