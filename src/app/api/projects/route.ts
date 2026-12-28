import { workspaceStore } from "@/lib/server/workspace-store";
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
        projects: workspaceStore().list(session.owner),
        storage: "persistent-local-sqlite",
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
    return Response.json(
      {
        project: workspaceStore().save(
          owner,
          await readJson(request, 1_000_000),
        ),
      },
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
