export type EcosystemUiState = "ok" | "degraded" | "down";

export interface EcosystemStatusView {
  id: string;
  state: EcosystemUiState;
  latencyMs: number | null;
}

export interface EcosystemStatusApiPayload {
  services?: Array<{
    id?: string;
    state?: string;
    latencyMs?: number | null;
  }>;
}

export function toEcosystemStatusMap(
  payload: EcosystemStatusApiPayload | null | undefined,
): Record<string, EcosystemStatusView> {
  const map: Record<string, EcosystemStatusView> = {};
  for (const service of payload?.services ?? []) {
    if (!service?.id) continue;
    if (
      service.state !== "ok" &&
      service.state !== "degraded" &&
      service.state !== "down"
    ) {
      continue;
    }
    map[service.id] = {
      id: service.id,
      state: service.state,
      latencyMs:
        typeof service.latencyMs === "number" && Number.isFinite(service.latencyMs)
          ? Math.max(0, Math.round(service.latencyMs))
          : null,
    };
  }
  return map;
}

export function ecosystemStatusDotClass(
  state: EcosystemUiState | undefined,
): string {
  if (state === "ok") return "bg-emerald-500";
  if (state === "degraded") return "bg-amber-500";
  if (state === "down") return "bg-red-500";
  return "";
}

export function formatEcosystemLatency(
  view: EcosystemStatusView | undefined,
): string | null {
  if (!view || view.state !== "ok" || view.latencyMs == null) return null;
  return `${view.latencyMs}ms`;
}
