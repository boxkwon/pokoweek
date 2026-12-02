import { prepareShadowHotfix } from "../shadow-hotfix/prepare";

prepareShadowHotfix().then(({ bundle }) => console.log(JSON.stringify({ stage: "shadow_hotfix_prepare", targets: bundle.candidates.map((item) => item.pokemonId), statuses: bundle.candidates.map((item) => item.status), paidApiCalls: 0 }, null, 2))).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });

