import { z } from "zod";
import {
  workerAccess,
  readJson,
  errorResponse,
  responseHeaders,
} from "@/lib/processing/http";
import { jobStore } from "@/lib/processing/store";
import { runJob } from "@/lib/processing/service";
export const runtime = "nodejs";
export const maxDuration = 45;
export async function POST(request: Request) {
  try {
    workerAccess(request);
    const { jobId } = z
      .object({ jobId: z.uuid() })
      .strict()
      .parse(await readJson(request, 1024));
    const job = await runJob(jobStore(), jobId);
    // n8n gets no source text, extraction, owner cookie, credentials or baseline authority.
    return Response.json(
      { jobId, status: job.status, attempts: job.attempts },
      {
        status: job.status === "retrying" ? 503 : 200,
        headers: responseHeaders,
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
