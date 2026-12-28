import { randomBytes, timingSafeEqual } from "node:crypto";
import { isSameOrigin } from "../api-origin";
import { JobError } from "./store";
export const responseHeaders = { "Cache-Control": "no-store" };
export function enabled() {
  if (
    process.env.SCOPELENS_JOBS_ENABLED !== "true" &&
    process.env.NODE_ENV === "production"
  )
    throw new JobError(
      "Processing jobs are disabled. The local workspace remains available.",
      503,
    );
}
export function browserAccess(request: Request) {
  enabled();
  if (
    !isSameOrigin(request) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new JobError("Use the same-origin application.", 403);
  const value = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)scopelens_owner=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!value)
    throw new JobError("Open the processing page to start a session.", 401);
  return value;
}
export function newOwner() {
  return randomBytes(32).toString("hex");
}
export function workerAccess(request: Request) {
  enabled();
  const secret = process.env.SCOPELENS_WORKER_SECRET || "";
  const supplied =
    request.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  if (
    secret.length < 32 ||
    Buffer.byteLength(secret) !== Buffer.byteLength(supplied) ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(supplied))
  )
    throw new JobError("Unauthorized worker.", 401);
}
export async function readJson(request: Request, limit = 32768) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new JobError("JSON required.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new JobError("Body required.", 400);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limit) {
      await reader.cancel();
      throw new JobError("Request too large.", 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new JobError("Invalid JSON.", 400);
  }
}
export function errorResponse(error: unknown) {
  const known = error instanceof JobError;
  return Response.json(
    {
      error: known
        ? error.message
        : "The processing request could not be completed.",
    },
    { status: known ? error.status : 400, headers: responseHeaders },
  );
}
