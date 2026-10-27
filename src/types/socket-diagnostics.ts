import type {
  BroadcastKeyInfo,
  SecretInfo,
} from "@/lib/socket-token";

/** Result of an HTTP probe against the realtime service. */
export interface RealtimeProbeResult {
  url: string;
  ok: boolean;
  status: number | null;
  latencyMs: number | null;
  /** Parsed JSON body when available, otherwise the raw text. */
  body: unknown;
  error: string | null;
}

export interface RealtimeDiagnosticCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface RealtimeHandshakeResult {
  attempted: boolean;
  ok: boolean;
  /** `connected`, `rejected: <message>`, `timeout`, `skipped`. */
  result: string;
  latencyMs: number | null;
}

/**
 * Full report returned by `GET /api/socket/diagnostics`.
 *
 * Never contains a secret: fingerprints are truncated SHA-256 digests, only
 * usable to prove whether two deployments resolved the same value.
 */
export interface RealtimeDiagnosticsReport {
  generatedAt: string;
  app: {
    nodeEnv: string | null;
    /** URL the Next.js server uses for server-to-server broadcasts. */
    serverResolvedUrl: string | null;
    /** Socket URL that was inlined into the browser bundle at build time. */
    buildTimeSocketUrl: string | null;
    /** URL the browser reported it is actually connecting to. */
    browserReportedUrl: string | null;
    browserOrigin: string | null;
    transports: string[];
    socketSecret: SecretInfo;
    broadcastKey: BroadcastKeyInfo;
    tokenSigning: {
      ok: boolean;
      error: string | null;
      restaurantId: string | number | null;
    };
  };
  socketServer: {
    health: RealtimeProbeResult | null;
    diagnostics: RealtimeProbeResult | null;
    secretSource: string | null;
    secretFingerprint: string | null;
    broadcastKeyFingerprint: string | null;
  };
  handshake: RealtimeHandshakeResult;
  /** `null` when either side could not be fingerprinted. */
  secretsMatch: boolean | null;
  broadcastKeysMatch: boolean | null;
  checks: RealtimeDiagnosticCheck[];
  /** One-line, human-readable summary of the most likely cause. */
  verdict: string;
}
