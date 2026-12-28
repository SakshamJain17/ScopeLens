import { afterEach, expect, it, vi } from "vitest";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { blobSnapshotIO, snapshotPath } from "./workspace-runtime";
vi.mock("@vercel/blob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vercel/blob")>()),
  get: vi.fn(),
  put: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
function env() {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "mock-server-only");
  vi.stubEnv("VERCEL_ENV", "production");
}
it("reads current uncompressed private bytes and rejects weak validators before publication", async () => {
  env();
  const stream = () =>
    new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(Buffer.from("synthetic"));
        c.close();
      },
    });
  vi.mocked(get).mockResolvedValue({
    statusCode: 200,
    stream: stream(),
    headers: new Headers(),
    blob: { etag: '"strong"' },
  } as any);
  const result = await blobSnapshotIO().read();
  expect(Buffer.from(result!.bytes).toString()).toBe("synthetic");
  expect(get).toHaveBeenCalledWith(
    "scopelens/v1/production.json",
    expect.objectContaining({
      access: "private",
      useCache: false,
      headers: { "Accept-Encoding": "identity" },
    }),
  );
  vi.mocked(get).mockResolvedValue({
    statusCode: 200,
    stream: stream(),
    headers: new Headers(),
    blob: { etag: 'W/"weak"' },
  } as any);
  await expect(blobSnapshotIO().read()).rejects.toThrow(
    "stable object version",
  );
  expect(put).not.toHaveBeenCalled();
});
it("uses conditional private publication and separates preview state from production", async () => {
  env();
  vi.mocked(put).mockResolvedValue({} as any);
  await blobSnapshotIO().commit(Buffer.from("synthetic"), '"v1"');
  expect(put).toHaveBeenCalledWith(
    "scopelens/v1/production.json",
    expect.any(Buffer),
    expect.objectContaining({
      access: "private",
      allowOverwrite: true,
      ifMatch: '"v1"',
      contentType: "application/octet-stream",
    }),
  );
  vi.mocked(put).mockRejectedValue(new BlobPreconditionFailedError());
  await expect(
    blobSnapshotIO().commit(Buffer.from("x"), '"old"'),
  ).rejects.toMatchObject({ status: 409 });
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "feature/review");
  expect(snapshotPath()).not.toBe("scopelens/v1/production.json");
});
