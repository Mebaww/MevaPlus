"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  formatSocketLogTime,
  getSocketDiagnostics,
  getSocketDiagnosticsServerSnapshot,
  isSocketDebugEnabled,
  requestSocketReconnect,
  subscribeSocketDiagnostics,
  type SocketDiagnosticsState,
  type SocketLogEntry,
} from "@/lib/socket-diagnostics";
import type {
  RealtimeDiagnosticsReport,
} from "@/types/socket-diagnostics";

const STATUS_STYLES: Record<
  SocketDiagnosticsState["status"],
  { dot: string; label: string; text: string }
> = {
  idle: { dot: "bg-zinc-400", label: "Idle", text: "text-zinc-300" },
  connecting: { dot: "bg-amber-400 animate-pulse", label: "Connecting", text: "text-amber-300" },
  connected: { dot: "bg-emerald-400", label: "Connected", text: "text-emerald-300" },
  disconnected: { dot: "bg-amber-500", label: "Disconnected", text: "text-amber-300" },
  error: { dot: "bg-red-500", label: "Error", text: "text-red-300" },
};

const LEVEL_STYLES: Record<SocketLogEntry["level"], string> = {
  info: "text-zinc-400",
  success: "text-emerald-400",
  warn: "text-amber-400",
  error: "text-red-400",
};

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex gap-2 text-[11px] leading-4">
      <span className="w-24 shrink-0 text-zinc-500">{label}</span>
      <span
        className={`min-w-0 flex-1 break-all ${mono ? "font-mono" : ""} text-zinc-200`}
      >
        {value}
      </span>
    </div>
  );
}

export default function SocketDebugPanel() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<RealtimeDiagnosticsReport | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLDivElement | null>(null);

  const state = useSyncExternalStore(
    subscribeSocketDiagnostics,
    getSocketDiagnostics,
    getSocketDiagnosticsServerSnapshot
  );

  useEffect(() => {
    setMounted(true);
    if (isSocketDebugEnabled()) setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [open, state.entries.length]);

  const runServerCheck = useCallback(async () => {
    setLoading(true);
    setReportError(null);
    try {
      const params = new URLSearchParams();
      if (state.url) params.set("url", state.url);
      if (typeof window !== "undefined") params.set("origin", window.location.origin);

      const response = await fetch(`/api/socket/diagnostics?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as
        | { success: true; data: RealtimeDiagnosticsReport }
        | { success: false; error: string };

      if (!payload.success) {
        setReport(null);
        setReportError(`${response.status}: ${payload.error}`);
        return;
      }
      setReport(payload.data);
    } catch (error) {
      setReport(null);
      setReportError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [state.url]);

  const copyReport = useCallback(async () => {
    const lines: string[] = [
      "MevaPlus realtime diagnostics",
      `generated: ${new Date().toISOString()}`,
      `page: ${typeof window !== "undefined" ? window.location.href : "n/a"}`,
      `socket url: ${state.url || "(empty → page origin)"}`,
      `status: ${state.status}`,
      `last error: ${state.lastError ?? "none"}`,
      `token: ${state.token.status}${state.token.detail ? ` — ${state.token.detail}` : ""}`,
      "",
      "--- lifecycle log ---",
      ...state.entries.map(
        (entry) =>
          `${formatSocketLogTime(entry.at)} [${entry.level.toUpperCase()}] ${entry.event}${
            entry.detail ? ` — ${entry.detail}` : ""
          }`
      ),
    ];

    if (report) {
      lines.push("", "--- server report ---", JSON.stringify(report, null, 2));
    } else if (reportError) {
      lines.push("", `--- server report unavailable ---`, reportError);
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be denied in insecure contexts; show the log instead.
      setOpen(true);
    }
  }, [report, reportError, state]);

  if (!mounted || !isSocketDebugEnabled()) return null;

  const style = STATUS_STYLES[state.status];

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-[9999] flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900/95 px-3 py-2 text-xs font-medium text-zinc-200 shadow-lg backdrop-blur"
        title="Open realtime diagnostics (?socketDebug=1)"
      >
        <span className={`h-2 w-2 rounded-full ${style.dot}`} />
        Realtime: {style.label}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex max-h-[85vh] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950/98 text-zinc-200 shadow-2xl backdrop-blur">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Realtime diagnostics
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void copyReport()}
            className="rounded px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-zinc-800"
            aria-label="Close diagnostics"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="space-y-1.5 border-b border-zinc-800 px-3 py-2">
        <Row label="Status" value={`${style.label}${state.lastError ? ` — ${state.lastError}` : ""}`} />
        <Row label="Socket URL" value={state.url || "(empty → page origin)"} mono />
        <Row label="Token" value={`${state.token.status}${state.token.detail ? ` — ${state.token.detail}` : ""}`} />
        <Row
          label="Page origin"
          value={typeof window !== "undefined" ? window.location.origin : "n/a"}
          mono
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => requestSocketReconnect()}
            className="rounded border border-zinc-700 px-2 py-1 text-[11px] font-medium hover:bg-zinc-800"
          >
            Reconnect
          </button>
          <button
            type="button"
            onClick={() => void runServerCheck()}
            disabled={loading}
            className="rounded border border-zinc-700 px-2 py-1 text-[11px] font-medium hover:bg-zinc-800 disabled:opacity-50"
          >
            {loading ? "Checking…" : "Run server check"}
          </button>
        </div>
      </div>

      {(report || reportError) && (
        <div className="max-h-56 space-y-1 overflow-y-auto border-b border-zinc-800 px-3 py-2">
          {reportError && (
            <p className="text-[11px] text-red-400">Server check failed: {reportError}</p>
          )}
          {report && (
            <>
              <p
                className={`text-[11px] font-semibold ${
                  report.checks.every((c) => c.ok) ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {report.verdict}
              </p>
              <div className="space-y-0.5 pt-1">
                {report.checks.map((check) => (
                  <div key={check.id} className="flex gap-1.5 text-[11px] leading-4">
                    <span className={check.ok ? "text-emerald-400" : "text-red-400"}>
                      {check.ok ? "✓" : "✗"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-zinc-200">{check.label}</span>
                      <span className="block break-words text-zinc-400">{check.detail}</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div ref={logRef} className="min-h-24 flex-1 overflow-y-auto px-3 py-2 font-mono text-[10.5px] leading-4">
        {state.entries.length === 0 && (
          <p className="text-zinc-500">No connection activity recorded yet.</p>
        )}
        {state.entries.map((entry) => (
          <div key={entry.id} className="flex gap-1.5">
            <span className="shrink-0 text-zinc-600">{formatSocketLogTime(entry.at)}</span>
            <span className={`shrink-0 ${LEVEL_STYLES[entry.level]}`}>{entry.event}</span>
            {entry.detail && (
              <span className="min-w-0 break-all text-zinc-400">{entry.detail}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
