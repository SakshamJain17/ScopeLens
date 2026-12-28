import { randomBytes } from "node:crypto";
import { isSameOrigin } from "../api-origin";
import { WorkspaceError, tokenDigest } from "./workspace-store";
import { readJson as boundedJson } from "../processing/http";
import { JobError } from "../processing/store";
export async function readJson(request: Request, limit = 32768) {
  try {
    return await boundedJson(request, limit);
  } catch (e) {
    if (e instanceof JobError) throw new WorkspaceError(e.message, e.status);
    throw e;
  }
}
export const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export function originGuard(request: Request) {
  if (
    !isSameOrigin(request) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new WorkspaceError("Open ScopeLens from the same origin.", 403);
}
export function ownerSession(request: Request, create = false) {
  originGuard(request);
  let token = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)scopelens_workspace=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token && !create)
    throw new WorkspaceError(
      "Open the workspace to establish a private session.",
      401,
    );
  const fresh = !token;
  token ||= randomBytes(32).toString("hex");
  return {
    owner: tokenDigest(token),
    cookie: fresh
      ? `scopelens_workspace=${token}; HttpOnly; SameSite=Strict; Path=/api/projects; Max-Age=2592000${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`
      : null,
  };
}
export function workspaceError(error: unknown) {
  return Response.json(
    {
      error:
        error instanceof WorkspaceError
          ? error.message
          : "The request is invalid or could not be completed. Your working draft is unchanged.",
    },
    {
      status: error instanceof WorkspaceError ? error.status : 400,
      headers: privateHeaders,
    },
  );
}
