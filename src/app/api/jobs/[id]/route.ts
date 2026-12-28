import { z } from "zod";
import { publicJob } from "@/lib/processing/contracts";
import {
  browserAccess,
  readJson,
  errorResponse,
  responseHeaders,
} from "@/lib/processing/http";
import { jobStore, JobError } from "@/lib/processing/store";
import { runJob, dispatchJob } from "@/lib/processing/service";
export const runtime = "nodejs";
export const maxDuration = 45;
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const owner = browserAccess(request);
    const { id } = await context.params;
    const store = jobStore();
    return Response.json(
      { job: publicJob(store.status(id, owner)) },
      { headers: responseHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dispatch") }).strict(),
  z
    .object({
      action: z.literal("review"),
      version: z.number().int(),
      reviewed: z.array(z.string()).max(200),
      saveBaseline: z.boolean(),
    })
    .strict(),
]);
export async function POST(request: Request, context: Context) {
  try {
    const owner = browserAccess(request);
    const { id } = await context.params;
    const input = ActionSchema.parse(await readJson(request));
    const store = jobStore();
    const job = store.get(id, owner);
    if (input.action === "review")
      return Response.json(
        {
          job: publicJob(
            store.review(
              id,
              owner,
              input.version,
              input.reviewed,
              input.saveBaseline,
            ),
          ),
        },
        { headers: responseHeaders },
      );
    if (job.status !== "queued" && job.status !== "retrying")
      throw new JobError("This job cannot be dispatched again.");
    if (job.provider === "mock")
      return Response.json(
        { job: publicJob(await runJob(store, id)) },
        { headers: responseHeaders },
      );
    await dispatchJob(id);
    return Response.json(
      { job: publicJob(store.get(id, owner)) },
      { status: 202, headers: responseHeaders },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    const owner = browserAccess(request);
    const { id } = await context.params;
    jobStore().delete(id, owner);
    return Response.json({ deleted: true }, { headers: responseHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
