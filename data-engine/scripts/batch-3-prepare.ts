import { prepareBatchThree } from "../batch-3/prepare";

prepareBatchThree().then(({ bundle }) => console.log(JSON.stringify({ stage: "d_grade_batch_3_prepare", targets: bundle.candidates.map((item) => item.pokemonId), statuses: bundle.candidates.map((item) => item.review.status), paidApiCalls: 0 }, null, 2))).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
