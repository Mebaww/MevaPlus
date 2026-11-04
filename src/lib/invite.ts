const LOOPBACK_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

/**
 * Build the public registration URL for an invite token.
 */
export function buildInviteLink(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/invite/register?token=${encodeURIComponent(
    token
  )}`;
}

/**
 * Resolve the app origin used in invite links.
 *
 * Prefers an explicitly configured URL. Otherwise it uses the forwarded
 * host/protocol when present and falls back to the protocol of the incoming
 * request. The old implementation always defaulted to `https`, which produced
 * `https://localhost:3000/...` links during local development.
 */
export function resolveInviteBaseUrl(
  requestUrl: string,
  headers: Headers,
  configuredUrl?: string | null
): string {
  const configured = configuredUrl?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const url = new URL(requestUrl);
  const forwardedHost = headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || headers.get("host")?.trim() || url.host;
  const forwardedProto = headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  const hostname = host.replace(/:\d+$/, "").toLowerCase();
  const protocol =
    forwardedProto ||
    (url.protocol
      ? url.protocol.replace(":", "")
      : LOOPBACK_HOSTNAMES.has(hostname)
        ? "http"
        : "https");

  return `${protocol}://${host}`;
}
