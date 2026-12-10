/**
 * Base URL for the Express API.
 * Local `next dev` talks to port 3001. On Vercel, `/api` is rewritten to the
 * backend service, so production requests stay on the same origin.
 * Set NEXT_PUBLIC_API_URL (no trailing slash) to point at a separately deployed API.
 */
export function apiUrl(path: string): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (configured) return `${configured}${path}`;
  if (process.env.NODE_ENV === "production") return path;
  return `http://localhost:3001${path}`;
}
