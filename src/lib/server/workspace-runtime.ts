import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import {
  workspaceStore,
  WorkspaceError,
  type WorkspaceStore,
} from "./workspace-store";
import { SnapshotWorkspace, type SnapshotIO } from "./snapshot-workspace";

export function hostedWorkspace() {
  return Boolean(
    process.env.VERCEL || process.env.SCOPELENS_STORAGE === "vercel-blob",
  );
}
export function storageKind() {
  return hostedWorkspace()
    ? "private-vercel-blob-snapshot"
    : "persistent-local-sqlite";
}
// Production and preview records must never share one database object.
export function snapshotPath() {
  return process.env.VERCEL_ENV === "production"
    ? "scopelens/v1/production.json"
    : `scopelens/v1/preview-${(process.env.VERCEL_GIT_COMMIT_REF || "local").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 100)}.json`;
}
export function blobSnapshotIO(): SnapshotIO {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID)
    throw new WorkspaceError(
      "Private hosted storage is not connected. Local analysis and browser backups remain available.",
      503,
    );
  const pathname = snapshotPath();
  return {
    async read() {
      try {
        const result = await get(pathname, {
          access: "private",
          useCache: false,
          // Compression can turn the representation ETag into a weak validator.
          // CAS must use the original object's strong ETag, not W/"...".
          headers: { "Accept-Encoding": "identity" },
        });
        if (!result) return null;
        if (result.statusCode !== 200)
          throw new Error("Unexpected storage response");
        if (!result.blob.etag || result.blob.etag.startsWith("W/")) {
          await result.stream.cancel();
          throw new WorkspaceError(
            "Hosted storage did not return a stable object version. Retry after reloading.",
            503,
          );
        }
        const reader = result.stream.getReader();
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 12_000_000) {
            await reader.cancel();
            throw new WorkspaceError("Hosted snapshot is too large.", 503);
          }
          chunks.push(value);
        }
        return { bytes: Buffer.concat(chunks), etag: result.blob.etag };
      } catch (e) {
        if (e instanceof WorkspaceError) throw e;
        throw new WorkspaceError(
          "Hosted storage is temporarily unavailable. Your saved data has not been replaced.",
          503,
        );
      }
    },
    async commit(bytes, expectedETag) {
      try {
        await put(pathname, Buffer.from(bytes), {
          access: "private",
          addRandomSuffix: false,
          contentType: "application/octet-stream",
          allowOverwrite: expectedETag !== null,
          ...(expectedETag ? { ifMatch: expectedETag } : {}),
        });
      } catch (e) {
        if (
          e instanceof BlobPreconditionFailedError ||
          (e instanceof Error && /already exists|precondition/i.test(e.message))
        )
          throw new WorkspaceError(
            "Another request updated hosted storage. Reload the saved project before retrying.",
            409,
          );
        throw new WorkspaceError(
          "Hosted save was not confirmed. Reload before retrying; no success has been reported.",
          503,
        );
      }
    },
  };
}
export async function workspaceOperation<T>(
  write: boolean,
  operation: (store: WorkspaceStore) => T,
): Promise<T> {
  if (!hostedWorkspace()) return operation(workspaceStore());
  return new SnapshotWorkspace(blobSnapshotIO()).run(write, operation);
}
