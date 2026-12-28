import { sourceCoverage } from "@/lib/domain/coverage";
import { nextAction, pendingAnswerCount } from "@/lib/domain/journey";
import { z } from "zod";
import { workspaceOperation } from "@/lib/server/workspace-runtime";
import {
  ownerSession,
  readJson,
  privateHeaders,
  workspaceError,
} from "@/lib/server/workspace-http";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
const Command = z.object({
  revision: z.number().int().positive(),
  requestId: z.uuid(),
  payload: z.record(z.string(), z.unknown()),
});
export async function GET(request: Request, context: Context) {
  try {
    const { owner } = ownerSession(request);
    const { id } = await context.params;
    const result = await workspaceOperation(false, (store) => {
      const project = store.get(id, owner);
      const inbox = store.inbox(owner, id);
      return {
        project,
        coverage: sourceCoverage(project),
        nextAction: nextAction(project, pendingAnswerCount(inbox)),
        ...inbox,
      };
    });
    return Response.json(result, { headers: privateHeaders });
  } catch (e) {
    return workspaceError(e);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    const { owner } = ownerSession(request);
    const { id } = await context.params;
    const body = Command.parse(await readJson(request, 1_000_000));
    return Response.json(
      await workspaceOperation(true, (store) =>
        store.command(owner, id, body.revision, body.requestId, body.payload),
      ),
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    const { owner } = ownerSession(request);
    const { id } = await context.params;
    const body = z
      .object({ revision: z.number().int().positive() })
      .parse(await readJson(request));
    await workspaceOperation(true, (store) =>
      store.remove(owner, id, body.revision),
    );
    return Response.json({ deleted: true }, { headers: privateHeaders });
  } catch (e) {
    return workspaceError(e);
  }
}
