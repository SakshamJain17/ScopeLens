import { CreateJobSchema, publicJob } from "@/lib/processing/contracts";
import {
  enabled,
  browserAccess,
  newOwner,
  readJson,
  errorResponse,
  responseHeaders,
} from "@/lib/processing/http";
import { jobStore, JobError } from "@/lib/processing/store";
import { estimateCost, rates } from "@/lib/processing/adaption";
import { isSameOrigin } from "@/lib/api-origin";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    enabled();
    if (
      !isSameOrigin(request) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new JobError("Use the application.", 403);
    let owner: string;
    try {
      owner = browserAccess(request);
    } catch (e) {
      if (!(e instanceof JobError) || e.status !== 401) throw e;
      owner = newOwner();
    }
    const liveEnabled =
      process.env.SCOPELENS_PAID_JOBS_APPROVED === "true" &&
      Boolean(
        rates() &&
        process.env.ADAPTION_API_KEY &&
        process.env.ADAPTION_MODEL &&
        process.env.N8N_WEBHOOK_URL &&
        process.env.N8N_WEBHOOK_SECRET &&
        process.env.SCOPELENS_WORKER_SECRET,
      );
    return Response.json(
      {
        jobs: jobStore().list(owner).map(publicJob),
        liveEnabled,
        estimate: estimateCost(),
      },
      {
        headers: {
          ...responseHeaders,
          "Set-Cookie": `scopelens_owner=${owner}; HttpOnly; SameSite=Strict; Path=/api/jobs; Max-Age=2592000${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`,
        },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function POST(request: Request) {
  try {
    const owner = browserAccess(request);
    const input = CreateJobSchema.parse(await readJson(request));
    if (
      input.provider === "adaption" &&
      (!input.externalConsent ||
        process.env.SCOPELENS_PAID_JOBS_APPROVED !== "true" ||
        !rates())
    )
      throw new JobError(
        "Live extraction requires a reviewed estimate, server approval and permission to send this brief for inference.",
        403,
      );
    return Response.json(
      { job: publicJob(jobStore().create(owner, input)) },
      { status: 202, headers: responseHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
