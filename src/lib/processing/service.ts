import { extractWithAdaption, ProviderFailure } from "./adaption";
import { validateExtraction, mockExtraction } from "./validate";
import { JobStore } from "./store";
export async function runJob(
  store: JobStore,
  id: string,
  extract = extractWithAdaption,
) {
  const { job, claimed } = store.claim(id);
  if (!claimed) return job;
  const start = performance.now();
  try {
    if (job.provider === "adaption" && !job.externalConsent)
      throw new ProviderFailure(false);
    const result =
      job.provider === "mock"
        ? {
            extraction: mockExtraction(job.text),
            metrics: {
              latencyMs: 0,
              inputTokens: 0,
              outputTokens: 0,
              costUsd: 0,
            },
          }
        : await extract(job.text);
    const analysis = validateExtraction(job.text, result.extraction);
    analysis.mode = job.provider === "adaption" ? "adaption" : "local";
    analysis.warning =
      job.provider === "mock"
        ? "Mock extraction — no external model or n8n execution occurred."
        : null;
    result.metrics.latencyMs = performance.now() - start;
    return store.complete(id, job.attempts, analysis, result.metrics);
  } catch (error) {
    return store.fail(
      id,
      job.attempts,
      error instanceof ProviderFailure && error.retryable,
    );
  }
}
export async function dispatchJob(id: string, fetcher: typeof fetch = fetch) {
  const url = new URL(
    process.env.N8N_WEBHOOK_URL || "https://unconfigured.invalid",
  );
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".app.n8n.cloud") ||
    !process.env.N8N_WEBHOOK_SECRET
  )
    throw new Error(
      "Configure the n8n Cloud production webhook and its Header Auth secret.",
    );
  const response = await fetcher(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    headers: {
      "Content-Type": "application/json",
      "X-ScopeLens-Webhook": process.env.N8N_WEBHOOK_SECRET,
    },
    body: JSON.stringify({ jobId: id }),
  });
  if (!response.ok)
    throw new Error(
      "n8n did not acknowledge the job. You can safely redispatch it.",
    );
}
