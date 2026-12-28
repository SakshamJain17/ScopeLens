/** Compare the browser Origin with the incoming Host header. Next may rebuild
 * request.url with "localhost" even when the browser uses 127.0.0.1. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const supplied = new URL(origin);
    const internal = new URL(request.url);
    const protocol =
      request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
      internal.protocol.replace(":", "");
    if (!["http", "https"].includes(protocol)) return false;
    const host = request.headers.get("host") || internal.host;
    const expected = new URL(`${protocol}://${host}`);
    return supplied.origin === expected.origin && supplied.origin === origin;
  } catch {
    return false;
  }
}
