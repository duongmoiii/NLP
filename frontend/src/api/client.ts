import type {
  CheckResponse,
  HealthResponse,
  MetricsResponse,
  ModelChoice,
  SampleCase,
} from "../types/api";

const API_BASE = "/api";

async function parseJson<T>(resp: Response): Promise<T> {
  if (!resp.ok) {
    let message = `Yêu cầu thất bại (${resp.status})`;
    try {
      const body = (await resp.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // ignore parse error
    }
    throw new Error(message);
  }
  return (await resp.json()) as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const resp = await fetch(`${API_BASE}/health`);
  return parseJson<HealthResponse>(resp);
}

export async function fetchSamples(): Promise<SampleCase[]> {
  const resp = await fetch(`${API_BASE}/samples`);
  return parseJson<SampleCase[]>(resp);
}

export async function fetchMetrics(): Promise<MetricsResponse> {
  const resp = await fetch(`${API_BASE}/metrics`);
  return parseJson<MetricsResponse>(resp);
}

export async function checkVietnameseText(
  text: string,
  model: ModelChoice,
  allowFallback: boolean
): Promise<CheckResponse> {
  const resp = await fetch(`${API_BASE}/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model,
      allow_fallback: allowFallback,
    }),
  });
  return parseJson<CheckResponse>(resp);
}
