import {
  workspaceOperation,
  storageKind,
} from "@/lib/server/workspace-runtime";
import {
  ownerSession,
  readJson,
  privateHeaders,
  workspaceError,
} from "@/lib/server/workspace-http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const session = ownerSession(request, true);
    return Response.json(
      {
        projects: await workspaceOperation(false, (store) =>
          store.list(session.owner),
        ),
        storage: storageKind(),
      },
      {
        headers: {
          ...privateHeaders,
          ...(session.cookie ? { "Set-Cookie": session.cookie } : {}),
        },
      },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
export async function POST(request: Request) {
  try {
    const { owner } = ownerSession(request);
    const input = await readJson(request, 1_000_000);
    return Response.json(
      {
        project: await workspaceOperation(true, (store) =>
          store.save(owner, input),
        ),
      },
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
