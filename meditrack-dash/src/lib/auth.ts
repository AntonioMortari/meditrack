import { redirect } from "@tanstack/react-router";

export const TOKEN_KEY = "meditrack_token";

export function getToken(): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  if (typeof localStorage !== "undefined") localStorage.setItem(TOKEN_KEY, token);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export function logout() {
  if (typeof localStorage !== "undefined") localStorage.removeItem(TOKEN_KEY);
}

// Client-side auth guard for protected routes.
//
// The token lives in localStorage, which is unavailable during SSR — so on the
// server this check is a no-op and the redirect is deferred to client hydration,
// where beforeLoad runs again and bounces unauthenticated users to the login page.
export function requireAuth() {
  if (typeof window !== "undefined" && !getToken()) {
    throw redirect({ to: "/" });
  }
}
