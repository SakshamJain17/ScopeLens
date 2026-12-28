import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { WorkspaceStore, WorkspaceError } from "./workspace-store";

const Snapshot = z
  .object({
    version: z.literal(1),
    key: z.string().regex(/^[a-f0-9]{64}$/),
    database: z.string().max(12_000_000),
  })
  .strict();
export type SnapshotIO = {
  read: () => Promise<{ bytes: Uint8Array; etag: string } | null>;
  /** Must atomically reject when expectedETag is no longer current, including first creation. */
  commit: (bytes: Uint8Array, expectedETag: string | null) => Promise<void>;
};
/** A small deployment adapter: existing SQLite commands run in an isolated scratch copy,
 * then an atomic compare-and-swap publishes the complete private snapshot before responding.
 * The scratch filesystem is never treated as durable storage. No process cache is authoritative.
 */
export class SnapshotWorkspace {
  constructor(private io: SnapshotIO) {}
  async run<T>(
    write: boolean,
    command: (store: WorkspaceStore) => T,
  ): Promise<T> {
    const current = await this.io.read();
    if (current && current.bytes.byteLength > 12_000_000)
      throw new WorkspaceError(
        "Hosted workspace snapshot exceeds the demo limit.",
        503,
      );
    const dir = mkdtempSync(join(tmpdir(), "scopelens-request-"));
    const path = join(dir, "workspace.sqlite");
    let store: WorkspaceStore | undefined;
    try {
      let previous: Buffer | undefined;
      if (current) {
        let snapshot: z.infer<typeof Snapshot>;
        try {
          snapshot = Snapshot.parse(
            JSON.parse(Buffer.from(current.bytes).toString("utf8")),
          );
        } catch {
          throw new WorkspaceError(
            "Hosted storage could not be verified. Existing data was not overwritten.",
            503,
          );
        }
        previous = Buffer.from(snapshot.database, "base64");
        if (
          previous.length > 8_000_000 ||
          previous.subarray(0, 16).toString() !== "SQLite format 3\u0000"
        )
          throw new WorkspaceError(
            "Hosted database snapshot is invalid. Existing data was not overwritten.",
            503,
          );
        writeFileSync(path, previous, { mode: 0o600 });
        writeFileSync(path + ".key", Buffer.from(snapshot.key, "hex"), {
          mode: 0o600,
        });
      }
      store = new WorkspaceStore(path);
      const result = command(store);
      if (result instanceof Promise)
        throw new Error(
          "Workspace operations must finish synchronously before publication.",
        );
      const key = store.secret.toString("hex");
      store.db.close();
      store = undefined;
      if (write) {
        const database = readFileSync(path);
        if (database.length > 8_000_000)
          throw new WorkspaceError(
            "Hosted demo storage is full. Export and remove older projects before continuing.",
            429,
          );
        if (!previous || !database.equals(previous)) {
          const bytes = Buffer.from(
            JSON.stringify({
              version: 1,
              key,
              database: database.toString("base64"),
            }),
          );
          await this.io.commit(bytes, current?.etag ?? null);
        }
      }
      return result;
    } finally {
      store?.db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
