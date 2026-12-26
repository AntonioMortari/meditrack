import { getToken, logout } from "./auth";

export const BASE_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  readonly status: number;
  /** Seconds to wait before retrying (429 only), when the server says so. */
  readonly retryAfter?: number;

  constructor(message: string, status: number, retryAfter?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** Registered once by the app root: where to send the user when the session is gone. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

const FALLBACKS: Record<number, string> = {
  400: "Dados inválidos. Revise os campos e tente novamente.",
  401: "Sua sessão expirou. Entre novamente.",
  403: "Você não tem permissão para realizar esta ação.",
  404: "Registro não encontrado.",
  409: "Já existe um registro com estes dados.",
  429: "Muitas tentativas. Aguarde um pouco e tente novamente.",
};

export function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} segundos`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

async function toApiError(res: Response): Promise<ApiError> {
  let serverMessage = "";
  try {
    const body = await res.json();
    const raw = body?.message;
    serverMessage = Array.isArray(raw) ? raw.join(", ") : typeof raw === "string" ? raw : "";
  } catch {
    // Non-JSON body (proxy error page, etc.): fall back to the generic message.
  }

  if (res.status === 429) {
    const header = Number(res.headers.get("retry-after"));
    const fromBody = Number(/(\d+)\s*seconds?/i.exec(serverMessage)?.[1]);
    const retryAfter = [header, fromBody].find((n) => Number.isFinite(n) && n > 0);
    const wait = retryAfter ? ` Tente novamente em ${formatWait(retryAfter)}.` : "";
    return new ApiError(`Muitas tentativas.${wait}`, 429, retryAfter);
  }

  // Show the server's message for 400/409 (validation and business rules such as "dose already registered");
  // for other statuses its text is technical English, so use the friendly fallback.
  const message =
    (res.status === 400 || res.status === 409) && serverMessage
      ? serverMessage
      : (FALLBACKS[res.status] ?? "Falha ao comunicar com o servidor.");
  return new ApiError(message, res.status);
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  /** Login must not trigger the "session expired" flow on a 401. */
  skipAuthRedirect?: boolean;
  /** "text" returns the raw body (CSV downloads). */
  responseType?: "json" | "text";
  /** Inspect successful response headers without bypassing shared auth/error handling. */
  onResponse?: (response: Response) => void;
};

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const url = `${BASE_URL}${path}${qs.toString() ? `?${qs}` : ""}`;

  const token = getToken();
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError("Sem conexão com o servidor. Verifique sua internet.", 0);
  }

  if (!res.ok) {
    const error = await toApiError(res);
    // A delayed response from an earlier session must not end a newer session.
    if (error.status === 401 && !opts.skipAuthRedirect && getToken() === token) {
      logout();
      onUnauthorized?.();
    }
    throw error;
  }

  opts.onResponse?.(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (opts.responseType === "text") return text as T;
  return (text ? JSON.parse(text) : undefined) as T;
}
