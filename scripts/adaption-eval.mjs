import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
const cases = JSON.parse(
  readFileSync("eval/brief-extraction.json", "utf8"),
).cases;
const inputRate = Number(process.env.ADAPTION_INPUT_USD_PER_MILLION);
const outputRate = Number(process.env.ADAPTION_OUTPUT_USD_PER_MILLION);
const priced =
  Number.isFinite(inputRate) &&
  inputRate > 0 &&
  Number.isFinite(outputRate) &&
  outputRate > 0;
const estimate = priced
  ? (cases.length * 2 * (6800 * inputRate + 6000 * outputRate)) / 1e6
  : null;
console.log(
  JSON.stringify(
    {
      mode: "estimate_only_unless_--run",
      syntheticCases: cases.length,
      maxCalls: cases.length * 2,
      estimatedUsd: estimate,
      tokenAllowancePerCall: { input: 6800, output: 6000 },
      note: "Planning allowance, not a provider quote or hard billing guarantee. No training. No calls without --run and approval variables.",
    },
    null,
    2,
  ),
);
if (!process.argv.includes("--run")) process.exit(0);
if (
  !priced ||
  process.env.SCOPELENS_PAID_EVAL_APPROVED !== "true" ||
  !process.env.ADAPTION_API_KEY ||
  !process.env.ADAPTION_MODEL ||
  !Number.isFinite(Number(process.env.SCOPELENS_EVAL_MAX_USD)) ||
  Number(process.env.SCOPELENS_EVAL_MAX_USD) <= 0 ||
  Number(process.env.SCOPELENS_EVAL_MAX_USD) < estimate
) {
  console.error(
    "Blocked: configure rates, key, model, explicit paid evaluation approval and reviewed budget. See docs/PROCESSING_SETUP.md.",
  );
  process.exit(1);
}
mkdirSync("output", { recursive: true });
if (existsSync("output/adaption-live-evaluation.json")) {
  console.error(
    "A paid-run checkpoint already exists. Review and archive it before starting a new run.",
  );
  process.exit(1);
}
const run = spawnSync(
  "npx",
  [
    "--no-install",
    "vitest",
    "run",
    "src/lib/processing/live-evaluation.test.ts",
  ],
  { stdio: "inherit", env: { ...process.env, SCOPELENS_LIVE_EVAL: "true" } },
);
process.exit(run.status ?? 1);
