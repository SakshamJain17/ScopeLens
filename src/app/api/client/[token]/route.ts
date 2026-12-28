import { z } from "zod";
import { workspaceOperation } from "@/lib/server/workspace-runtime";
import {
  readJson,
  privateHeaders,
  originGuard,
  workspaceError,
} from "@/lib/server/workspace-http";
export const runtime = "nodejs";
type Context = { params: Promise<{ token: string }> };
const Token = z.string().regex(/^[a-f0-9]{64}$/);
export async function GET(_request: Request, context: Context) {
  try {
    const token = Token.parse((await context.params).token);
    return Response.json(
      await workspaceOperation(false, (store) => store.client(token).view),
      {
        headers: privateHeaders,
      },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    originGuard(request);
    const token = Token.parse((await context.params).token);
    const body = z
      .object({
        requestId: z.uuid(),
        answers: z
          .array(
            z
              .object({
                questionId: z.string().max(100),
                answer: z.string().min(1).max(2000),
              })
              .strict(),
          )
          .min(1)
          .max(30),
      })
      .strict()
      .parse(await readJson(request, 100_000));
    return Response.json(
      await workspaceOperation(true, (store) =>
        store.submit(token, body.requestId, body.answers),
      ),
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceError(e);
  }
}
