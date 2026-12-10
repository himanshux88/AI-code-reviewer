import { AgentState } from "../state";

const DUMMY_DIFF = `
diff --git a/src/auth.ts b/src/auth.ts
index 83a0029..720f8c3 100644
--- a/src/auth.ts
+++ b/src/auth.ts
@@ -10,6 +10,12 @@ export function login(user, pw) {
+  // TODO: remove hardcoded secret before prod
+  const jwtSecret = "SUPER_SECRET_123";
+
+  if (pw == "admin") {
+    return true; 
+  }
+  
+  let arr = [1, 2, 3];
+  for(var i=0; i<=arr.length; i++) {
+    console.log(arr[i]);
+  }
}
`;

interface PullRequestRef {
  owner: string;
  repo: string;
  pullNumber: string;
}

export function parsePullRequestUrl(prUrl: string): PullRequestRef | null {
  const cleaned = prUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/(files|commits|checks|changes)\/?$/, "")
    .replace(/\.(diff|patch)$/, "")
    .split("?")[0]
    .split("#")[0];

  const match = cleaned.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/i);
  if (!match) return null;

  return { owner: match[1], repo: match[2], pullNumber: match[3] };
}

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": "AI-CodeReviewer",
    Accept: "application/vnd.github.diff",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestDiff(url: string): Promise<{ ok: boolean; status: number; statusText: string; body: string }> {
  const response = await fetch(url, { headers: githubHeaders(), redirect: "follow" });
  const body = await response.text();
  return { ok: response.ok, status: response.status, statusText: response.statusText, body };
}

function notFoundMessage(): string {
  const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());
  if (hasToken) {
    return "GitHub returned Not Found. The pull request URL is wrong, or GITHUB_TOKEN cannot access that repository. The token needs the repo scope for private repositories.";
  }
  return "GitHub returned Not Found. This pull request is private or the URL is wrong. Public pull requests work without a token. For a private repository, add GITHUB_TOKEN to .env and restart the server.";
}

export async function fetchPullRequestDiff(prUrl: string): Promise<string> {
  const parsed = parsePullRequestUrl(prUrl);
  if (!parsed) {
    throw new Error("Paste a GitHub pull request URL like https://github.com/owner/repo/pull/1");
  }

  const { owner, repo, pullNumber } = parsed;
  const candidates = [
    `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}`,
    `https://github.com/${owner}/${repo}/pull/${pullNumber}.diff`,
  ];

  let sawNotFound = false;
  let lastStatus = "unknown error";

  for (const url of candidates) {
    console.log(`[fetchDiffNode] Fetching PR diff from ${url}...`);
    const result = await requestDiff(url);
    if (result.ok) {
      if (result.body.trimStart().startsWith("<!DOCTYPE html") || result.body.trimStart().startsWith("<html")) {
        throw new Error("GitHub returned a login page instead of a diff. Add GITHUB_TOKEN to .env for private repositories.");
      }
      console.log(`[fetchDiffNode] Successfully fetched diff (${result.body.length} bytes).`);
      return result.body;
    }

    lastStatus = `${result.status} ${result.statusText}`;
    if (result.status === 404) sawNotFound = true;
    console.error(`[fetchDiffNode] ${url} failed: ${lastStatus}`);
  }

  if (sawNotFound) {
    throw new Error(notFoundMessage());
  }
  throw new Error(`Failed to fetch diff: ${lastStatus}`);
}

/**
 * Node 1: Fetch Diff
 *
 * Uses the GitHub pull request URL when one is provided.
 * The hardcoded sample diff is only used when no URL is passed (local demo).
 */
export async function fetchDiffNode(state: AgentState): Promise<Partial<AgentState>> {
  if (state.prUrl) {
    const diff = await fetchPullRequestDiff(state.prUrl);
    return { diff };
  }

  console.log("[fetchDiffNode] No PR URL provided. Loaded sample PR diff.");
  return { diff: DUMMY_DIFF };
}
