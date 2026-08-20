/**
 * Token storage for the dashboard session.
 *
 * OPEN QUESTION (flagged in sendrplus-web-MILESTONE.md, not decided silently): the API team
 * hasn't confirmed whether sessions should be an httpOnly cookie (set by sendrplus-api) or a
 * bearer token owned by this app. This app is a pure client of a separate-origin API
 * (sendrplus-web-CLAUDE.md §4), so a bearer token in localStorage, sent as an
 * `Authorization: Bearer <token>` header, is the simplest thing that works without backend
 * changes — that's what's implemented here. It is NOT resistant to XSS the way an httpOnly
 * cookie would be. Swap this module for cookie-based storage if the backend team decides to
 * issue one instead; nothing outside this file should need to change.
 */

const TOKEN_KEY = "sendrplus_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}
