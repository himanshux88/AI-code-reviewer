/**
 * Build an absolute URL for the separately deployed Express API.
 *
 * Set NEXT_PUBLIC_API_URL to the API origin in the frontend deployment.
 * Local development defaults to the Express server on port 3001.
 */
export function apiUrl(path: string): string {
  const apiOrigin = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (apiOrigin) {
    return `${apiOrigin}${normalizedPath}`;
  }

  if (process.env.NODE_ENV !== "production") {
    return `http://localhost:3001${normalizedPath}`;
  }

  throw new Error(
    "NEXT_PUBLIC_API_URL is missing. Set it to your deployed backend URL in the frontend environment."
  );
}
