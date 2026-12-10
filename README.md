# AI Code Reviewer

A full-stack AI Code Review platform that analyzes GitHub Pull Requests using parallel AI agents. The backend uses **LangGraph** for multi-agent orchestration, and the dashboard uses **Next.js**.

## Features

- **Multi-agent review:** Security, logic, and style reviewers analyze a pull request.
- **Live progress:** Server-Sent Events stream graph progress to the dashboard.
- **Findings and confidence:** Findings include explanations, file references, and confidence scores.
- **On-demand explanations:** Detailed explanations are generated only when a finding is expanded.
- **Model flexibility:** The backend uses LangChain with OpenRouter's OpenAI-compatible API.

## Repository layout

```text
AI-code-reviewer/
├── src/                 # Express + LangGraph API (backend)
├── frontend/            # Next.js dashboard (frontend)
├── package.json         # Backend dependencies and scripts
├── package-lock.json    # Backend lockfile
└── vercel.json          # Backend Vercel function settings
```

The frontend and backend remain in one Git repository, but they are deployed as **two independent Vercel projects**.

## Local development

Requirements: Node.js 20 or newer.

### 1. Clone the repository

```bash
git clone https://github.com/himanshux88/AI-code-reviewer.git
cd AI-code-reviewer
```

### 2. Start the backend

Install backend dependencies from the repository root:

```bash
npm install
```

Create a root `.env` file:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
GITHUB_TOKEN=your_github_token
PORT=3001
```

`GITHUB_TOKEN` is optional for public pull requests. It is useful for private repositories and helps avoid GitHub API rate limits.

Start the API:

```bash
npm run dev
```

The API runs at `http://localhost:3001`. Health check: `http://localhost:3001/health`.

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Start Next.js:

```bash
npm run dev
```

The dashboard runs at `http://localhost:3002`.

## Deploy frontend and backend separately on Vercel

Import the same GitHub repository twice in Vercel. Do not move either folder or create a second repository.

### Backend project

1. Create a Vercel project and import this repository.
2. Set **Root Directory** to the repository root (`.`).
3. Keep the detected Express framework and default build settings.
4. Add these environment variables:

| Variable | Required | Value |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | Your OpenRouter API key |
| `GITHUB_TOKEN` | Optional | GitHub token with access to private PRs, if needed |
| `CORS_ORIGINS` | Yes in production | Frontend production URL; comma-separate additional allowed preview/custom origins |

5. Deploy and copy the backend deployment URL, for example `https://your-api.vercel.app`.
6. Verify `https://your-api.vercel.app/health` returns JSON with `"status": "ok"`.

The Express app is exported from `src/server.ts`; Vercel detects it as the backend entry point. The root `vercel.json` only configures the function duration. It does not combine the frontend and backend into one deployment.

### Frontend project

1. Create another Vercel project and import the **same** GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Keep the detected Next.js framework and default build settings.
4. Add this environment variable for Production, Preview, and Development as appropriate:

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Backend deployment origin, e.g. `https://your-api.vercel.app` (no path suffix) |

5. Deploy the frontend.

### Connect the two projects

- In the backend project's `CORS_ORIGINS`, add the frontend's exact origin, such as `https://your-frontend.vercel.app`.
- If you use preview deployments, add the relevant preview origin(s) too, or use a stable custom domain for the frontend.
- In the frontend project's `NEXT_PUBLIC_API_URL`, use the backend origin only. Do not append `/api`.
- Redeploy the frontend after changing `NEXT_PUBLIC_API_URL`, because Next.js exposes this variable to browser code at build time.

Each project now builds and deploys independently from its own root directory. The frontend calls the backend over HTTPS, and the backend allows browser requests only from the configured origins.

## Backend environment variables

| Variable | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | Required for LLM requests |
| `OPENROUTER_MODEL` | Optional primary model override |
| `OPENROUTER_FALLBACK_MODELS` | Optional comma-separated fallback model list |
| `GITHUB_TOKEN` | Optional GitHub token for private PRs / higher API limits |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `FRONTEND_URL` | Alternative to `CORS_ORIGINS` when only one frontend origin is used |
| `PORT` | Local server port; defaults to `3001` |

Never put backend secrets in `NEXT_PUBLIC_*` variables. Those variables are exposed to the browser.

## API endpoints

- `GET /health` — health check.
- `POST /api/analyze` — starts a review and streams Server-Sent Events.
- `POST /api/explain` — generates a detailed explanation for a finding.
