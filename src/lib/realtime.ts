import { randomUUID } from "crypto";
import { getInternalBroadcastKey } from "@/lib/socket-token";
import { signBroadcastPayload } from "@/lib/realtime-signature";
import type { RealtimeEvent, RealtimeEventPayloads } from "@/types/socket";

/**
 * Events the realtime service accepts from trusted backend processes.
 * Derived from the shared contract so a new event cannot be added on one side
 * only. Keep `webssocket/src/types.ts` in sync (separate CommonJS package).
 */
export type { RealtimeEvent, RealtimeEventPayloads };

const BROADCAST_TIMEOUT_MS = 1_200;
const BROADCAST_MAX_ATTEMPTS = 2;
const BROADCAST_RETRY_DELAY_MS = 150;

export function resolveRealtimeBaseUrl(): string | null {
  // Local development must talk to the local socket server by default, even
  // when NEXT_PUBLIC_SOCKET_URL/SOCKET_SERVER_URL point at a hosted deployment.
  const configured =
    process.env.NODE_ENV === "development"
      ? process.env.REALTIME_BROADCAST_URL
      : process.env.REALTIME_BROADCAST_URL ||
        process.env.SOCKET_SERVER_URL ||
        process.env.NEXT_PUBLIC_SOCKET_URL;

  if (configured) {
    return configured
      .replace(/^ws(s?):\/\//i, "http$1://")
      .replace(/\/+$/, "");
  }

  const port = process.env.REALTIME_PORT || "4000";
  return `http://127.0.0.1:${port}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Publishes an authoritative realtime event to every socket in a tenant room.
 *
 * Reliability model:
 * - the payload is validated by the socket service before it reaches a client;
 * - the request is signed over `timestamp + rawBody`, so captured requests
 *   cannot be replayed or tampered with;
 * - transient network / 5xx failures are retried once with a short backoff;
 * - a failed broadcast never fails a business transaction that already
 *   committed. Clients converge through their normal refetch path (and now also
 *   refetch on reconnect).
 */
export async function broadcastToTenant<E extends RealtimeEvent>(
  restaurantId: number,
  event: E,
  payload: RealtimeEventPayloads[E]
): Promise<void> {
  const key = getInternalBroadcastKey();
  if (!key) {
    console.warn(
      `[realtime] Skipping "${event}" broadcast: no internal broadcast key configured.`
    );
    return;
  }

  const baseUrl = resolveRealtimeBaseUrl();
  if (!baseUrl) return;

  const timestamp = Date.now().toString();
  const eventId = randomUUID();
  const body = JSON.stringify({ event, restaurantId, payload });
  const signature = signBroadcastPayload(key, timestamp, body);

  for (let attempt = 1; attempt <= BROADCAST_MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/internal/broadcast`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cache-control": "no-store",
          "x-internal-key": key,
          "x-meva-timestamp": timestamp,
          "x-meva-signature": signature,
          "x-meva-event-id": eventId,
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(BROADCAST_TIMEOUT_MS),
      });

      if (response.ok) return;

      // 4xx means the request itself is invalid; retrying cannot help.
      if (response.status < 500) {
        console.warn(
          `[realtime] Broadcast "${event}" for tenant ${restaurantId} rejected with status ${response.status}.`
        );
        return;
      }

      console.warn(
        `[realtime] Broadcast "${event}" for tenant ${restaurantId} failed with status ${response.status} (attempt ${attempt}/${BROADCAST_MAX_ATTEMPTS}).`
      );
    } catch (error) {
      console.warn(
        `[realtime] Broadcast "${event}" for tenant ${restaurantId} failed (attempt ${attempt}/${BROADCAST_MAX_ATTEMPTS}):`,
        error instanceof Error ? error.message : error
      );
    }

    if (attempt < BROADCAST_MAX_ATTEMPTS) {
      await delay(BROADCAST_RETRY_DELAY_MS);
    }
  }
}
