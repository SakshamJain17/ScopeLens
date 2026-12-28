import {
  workspaceOperation,
  storageKind,
} from "@/lib/server/workspace-runtime";
export const runtime = "nodejs";
export async function GET() {
  try {
    await workspaceOperation(false, (store) => {
      store.db.prepare("SELECT 1").get();
    });
    return Response.json(
      {
        status: "ok",
        application: "ScopeLens",
        schemaVersion: 4,
        localAnalysis: true,
        database: "available",
        storage: storageKind(),
        optionalGeminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        status: "degraded",
        localAnalysis: true,
        database: "unavailable",
        notice:
          "Local analysis and browser backups remain available. Shared projects need a persistent backend.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
