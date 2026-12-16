import type { LatLng, Route, RouteProfile } from '../nav/types';

/**
 * Thin HTTP client for the О.Ч.К.О. server. All agent logic and external
 * integrations (LLM/GigaChat, geocoding Nominatim, routing OSRM, STT) live on
 * the server; the client only calls these endpoints, keeps the session alive,
 * and executes the structured actions the server returns.
 */

export const DEFAULT_PROXY_URL = process.env.EXPO_PUBLIC_AGENT_PROXY_URL ?? 'http://localhost:8787';

export class ServerError extends Error {
  readonly status: number;
  readonly cause?: unknown;
  constructor(message: string, status = 0, cause?: unknown) {
    super(message);
    this.name = 'ServerError';
    this.status = status;
    if (cause !== undefined) this.cause = cause;
  }
}

export interface ServerGeocodeResult {
  displayName: string;
  lat: number;
  lon: number;
  type: string;
  importance: number;
}

export interface ServerGeocodeParams {
  query: string;
  position?: LatLng | null;
  limit?: number;
}

export async function geocode(
  baseUrl: string,
  params: ServerGeocodeParams,
): Promise<ServerGeocodeResult[]> {
  const res = await fetch(`${trimTrailingSlash(baseUrl)}/geocode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    results?: ServerGeocodeResult[];
    error?: string;
  };
  if (!res.ok || !data.results) {
    throw new ServerError(data.error ?? `Геокодинг не удался (${res.status})`, res.status);
  }
  return data.results;
}

export async function reverseGeocode(
  baseUrl: string,
  position: LatLng,
): Promise<ServerGeocodeResult | null> {
  const res = await fetch(`${trimTrailingSlash(baseUrl)}/reverse-geocode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(position),
  });
  const data = (await res.json().catch(() => ({}))) as {
    result?: ServerGeocodeResult | null;
    error?: string;
  };
  if (!res.ok || !('result' in data)) {
    throw new ServerError(data.error ?? `Не удалось определить адрес (${res.status})`, res.status);
  }
  return data.result ?? null;
}

export interface ServerRouteParams {
  from: LatLng;
  to: LatLng;
  profile?: RouteProfile;
}

export async function buildRoute(baseUrl: string, params: ServerRouteParams): Promise<Route> {
  const res = await fetch(`${trimTrailingSlash(baseUrl)}/route`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    route?: Route;
    error?: string;
  };
  if (!res.ok || !data.route) {
    throw new ServerError(data.error ?? `Маршрут не удался (${res.status})`, res.status);
  }
  return data.route;
}

/** Structured, client-executable action returned by the server /agent. */
export type ServerAgentAction =
  | { type: 'start_route'; destination: ServerGeocodeResult; route: Route }
  | { type: 'stop_navigation' };

export interface ServerAgentActionResult {
  type: ServerAgentAction['type'];
  status: 'applied' | 'failed';
  error?: string;
}

export interface ServerAgentReply {
  display: string;
  full: string;
  candidates: ServerGeocodeResult[];
  actions: ServerAgentAction[];
}

export interface ServerAgentNavStatus {
  status: string;
  destinationName?: string;
  remainingDistanceMeters?: number;
  remainingDurationSeconds?: number;
  nextManeuver?: {
    kind: string;
    streetNames: string[];
    distanceToManeuverMeters: number;
  };
  routeProfile?: RouteProfile;
  gpsOk: boolean;
}

export interface ServerAgentContext {
  position: LatLng | null;
  nav_status: ServerAgentNavStatus;
  action_results?: ServerAgentActionResult[];
}

export interface ServerAgentParams {
  session_id?: string | null;
  user_text: string;
  context: ServerAgentContext;
}

export interface ServerAgentResult {
  session_id: string;
  reply: ServerAgentReply;
}

/** Разделитель — перевод строки. HTTP может разбить и запись, и символ UTF-8. */
export async function readAgentStream(
  body: ReadableStream<Uint8Array>,
  onDelta: (delta: string) => void,
): Promise<ServerAgentResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (typeof event.delta === 'string') onDelta(event.delta);
        else if (event.error) throw new ServerError(event.error, 502);
        else if (event.session_id && typeof event.reply?.full === 'string') return event;
      }
      if (done) throw new ServerError('Ответ ассистента прерван.', 502);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function agentTurn(
  baseUrl: string,
  params: ServerAgentParams,
  signal?: AbortSignal,
  onDelta?: (delta: string) => void,
): Promise<ServerAgentResult> {
  const send = onDelta ? (await import('expo/fetch')).fetch : fetch;
  const res = await send(`${trimTrailingSlash(baseUrl)}/agent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(onDelta ? { Accept: 'application/x-ndjson' } : {}),
    },
    body: JSON.stringify(params),
    signal,
  });
  if (
    onDelta &&
    res.ok &&
    res.body &&
    res.headers.get('content-type')?.includes('application/x-ndjson')
  ) {
    return readAgentStream(res.body, onDelta);
  }
  const data = (await res.json().catch(() => ({}))) as ServerAgentResult | { error?: string };
  if (!res.ok || !('session_id' in data) || !data.session_id) {
    const msg = 'error' in data && data.error ? data.error : `Ошибка сервера (${res.status})`;
    throw new ServerError(msg, res.status);
  }
  return data as ServerAgentResult;
}

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export async function transcribeGlasses(
  baseUrl: string,
  pcm: ArrayBuffer,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch(`${trimTrailingSlash(baseUrl)}/stt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Sample-Rate': '16000' },
    body: pcm,
    signal,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.text !== 'string') {
    throw new ServerError(result.error || 'Сервер не распознал звук с очков.', response.status);
  }
  return result.text.trim();
}
