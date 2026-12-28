import type { Draft } from "./types";
export async function workspaceRequest(
  path = "",
  method = "GET",
  body?: unknown,
) {
  const response = await fetch(`/api/projects${path}`, {
    method,
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Workspace request failed.");
  return result;
}
export async function persistProject(draft: Draft): Promise<Draft> {
  return (await workspaceRequest("", "POST", draft)).project;
}
export async function projectCommand(
  draft: Draft,
  payload: Record<string, unknown>,
) {
  return workspaceRequest(`/${draft.id}`, "POST", {
    revision: draft.serverRevision,
    requestId: crypto.randomUUID(),
    payload,
  });
}
