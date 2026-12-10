# AI Code Reviewer — Interview Guide

A walkthrough of this repository you can study, recite, and defend in an interview. It describes the code that actually runs, then the design choices and the gaps you should volunteer before the interviewer finds them.

---

## 1. Thirty-second pitch

“I built a full-stack AI code reviewer. You paste a GitHub pull request URL. An Express server fetches the diff and runs a LangGraph workflow: one node loads the diff, one classifies the files, then three specialist agents — security, logic, and style — review the same diff in parallel. A lead agent turns their findings into a markdown summary. The Next.js dashboard streams each node’s completion over Server-Sent Events, shows findings as they arrive, and only calls the model again for a deep explanation when the user expands a card. The model is swappable because it goes through LangChain’s OpenAI-compatible client pointed at OpenRouter.”

## 2. Two-minute pitch

A single prompt that says “review this PR” mixes security, bugs, and style, and it hides which part of the review failed. This project splits the job into a graph.

The user submits a URL on a Next.js page (port 3002). The browser `POST`s it to Express (port 3001) at `/api/analyze` and keeps the connection open as an event stream. The server compiles a LangGraph `StateGraph` and calls `graph.stream()`.

The graph is:

1. **Fetch Diff** — parse `github.com/{owner}/{repo}/pull/{n}`, request the diff from the GitHub API, fall back to the public `.diff` URL, and use an optional `GITHUB_TOKEN` for private repos. With no URL, a small sample diff is used so the CLI demo still runs.
2. **Classify** — scan the diff text for extensions (`.tsx`, `.py`, `.sql`, and so on) and store categories such as `frontend`, `backend`, or `database`.
3. **Fan-out** — a conditional edge returns three node names, so LangGraph runs Security, Logic, and Style at the same time. Each agent gets the same truncated diff and a role prompt, and must return a JSON array of findings with a 0–100 confidence score.
4. **Fan-in** — the aggregate node waits until all three finish. Findings are merged by a concat reducer, not overwritten. The lead prompt writes one markdown summary grouped by category.
5. **END**.

While this runs, every finished node is sent as a `node_complete` SSE event. The UI lights up the graph, appends findings, then switches to a results dashboard. Expanding a finding calls `/api/explain`, which is a second, structured LLM call. That keeps the first pass cheap and avoids generating long write-ups for issues the user never opens.

---

## 3. Problem and who it is for

Manual review is slow, and a generic chatbot review is unstructured: no file, no confidence, no separation of “this will get you hacked” from “rename this variable.”

This tool is for a developer who wants a first pass on a pull request before a human reviewer. It does not post comments back to GitHub. It does not replace review. It produces a structured, categorized report the author can act on.

What “good” looks like for one run:

- The diff is the real PR, not the whole repository.
- Security, logic, and style do not talk over each other.
- Findings survive parallel execution and show up live.
- A bad model response (invalid JSON) drops that agent’s findings and does not crash the graph.
- Deep explanations are on demand.

---

## 4. What the user sees

| Screen | What happens |
| --- | --- |
| Hero | User pastes a URL. The client only enables Analyze when the string matches `https://github.com/{owner}/{repo}/pull/{number}`. |
| Live workspace | A graph visualizer moves nodes from pending → running → completed. Findings stream into cards underneath. |
| Results | Summary markdown, finding cards, severity derived on the client, confidence ring from the model’s score. |
| Expanded card | Spinner, then problem, impact, example failure, improved snippet, optional OWASP note, and High/Medium/Low confidence. |
| Error toast | GitHub 404, missing token, lost SSE connection, or a graph exception. Dismiss returns to idle. |

Ports: frontend `3002`, backend `3001`. The frontend calls `NEXT_PUBLIC_API_URL` or `http://localhost:3001`.

---

## 5. Architecture

```
Browser (Next.js, :3002)
    |  POST /api/analyze   { prUrl }     text/event-stream
    |  POST /api/explain   { finding }   JSON, only when a card expands
    v
Express (src/server.ts, :3001)
    |
    v
LangGraph StateGraph
    START
      -> fetchDiffNode
      -> classifyNode
      -> routeReviewers() returns 3 names
           |-> securityReviewNode  \
           |-> logicReviewNode      } parallel
           |-> styleReviewNode     /
      -> aggregateNode   (waits for all three)
    END
    |
    v
OpenRouter chat model via LangChain ChatOpenAI
GitHub diff via fetch() (API, then .diff URL)
```

Two entry points share `buildGraph()`:

- `npm run serve` → `src/server.ts` (the product).
- `src/index.ts` → `graph.invoke()` for a CLI run that prints the summary. Optional PR URL is `process.argv[2]`.

---

## 6. Stack and why each piece is there

| Piece | Role | Why this, in an interview answer |
| --- | --- | --- |
| TypeScript | Backend and frontend | Shared shapes for findings; fewer “the model returned a number as a string” surprises at the boundary. |
| LangGraph (`StateGraph`, `Annotation`, `START`/`END`) | Orchestration | The workflow is a graph with parallel branches and a shared state object. A chain of `await` calls would not express fan-out and fan-in as clearly, and would make the UI’s per-node stream awkward. |
| LangChain `ChatOpenAI` | Model client | OpenRouter speaks the OpenAI API. Point `baseURL` at `https://openrouter.ai/api/v1` and the same code can target another OpenAI-compatible model by changing `modelName`. |
| Zod | Schemas | `ExplanationSchema` is passed to `withStructuredOutput` so the deep-dive endpoint returns typed fields. There is also a `ReviewOutputSchema`, but the three review nodes currently parse JSON by hand (see limitations). |
| Express 5 | HTTP | Two routes. SSE is just `res.write` with `text/event-stream`. No extra socket server. |
| Next.js (App Router) + React 19 | UI | One client page (`page.tsx`) owns the run. Components are presentational. |
| Tailwind 4, Framer Motion | Look and motion | Graph and cards animate as SSE events arrive. |
| `gitdiff-parser`, Prism, `react-markdown`, Recharts | Results UI | Render the diff, highlight code, render the summary, chart results. |
| Pino, dotenv | Ops | Logger dependency and env loading. The live server mostly uses `console`. |

Environment the running server actually reads:

- `OPENROUTER_API_KEY` — required for any LLM call.
- `GITHUB_TOKEN` — optional. Public PRs work without it. Private PRs need a token with access to that repo.
- `PORT` — defaults to `3001`.
- `NEXT_PUBLIC_API_URL` — frontend override for the API origin.

Model in `src/core/llm/client.ts`: `tencent/hy3:free`, temperature `0.1`. Low temperature because review should be stable, not creative.

---

## 7. Request lifecycle, step by step

Use this if they say “walk me through one request.”

1. User types `https://github.com/owner/repo/pull/42` and submits. `Hero` rejects anything that is not exactly that shape (no query string, no `/files` suffix). The backend parser is looser: it strips `/files`, `/commits`, `.diff`, query, and hash. Worth saying out loud — client and server validation are not identical.
2. `handleAnalyze` sets state to `running`, resets logs and findings, marks Fetch Diff as running, and `fetch`es `POST /api/analyze`.
3. Express checks `prUrl`, sets SSE headers (`Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`), and sends `event: start`.
4. `graph.stream(initialState)` yields one chunk per completed node. The shape is `{ [nodeName]: partialState }`.
5. The server merges that partial into a local `finalState` (diff, categories, and summary replace; findings and timeline append) and sends `event: node_complete`.
6. The browser splits the byte stream on `\n\n`, reads `event:` and `data:`, `JSON.parse`s the payload, and updates React state. It does not trust the server to say which node is “running” next. It infers it: after fetch, start classify; after classify, start all three reviewers; after all three are completed, start aggregate.
7. On `event: complete`, the UI waits one second so the user can see the finished graph, then stores `finalState` and switches to the dashboard.
8. If the stream ends without `complete` or `error`, the UI shows “Connection to server was lost.”

SSE was chosen over polling because each node is a natural event, and over WebSockets because the client never sends mid-run messages. One HTTP response is enough.

---

## 8. LangGraph, the part they will probe

### State

`GraphState` is `Annotation.Root` in `src/core/graph/state.ts`. Every node returns a `Partial<AgentState>`. LangGraph merges it with a reducer per field.

| Field | Reducer | Why |
| --- | --- | --- |
| `prUrl`, `diff`, `fileCategories`, `summary` | `(x, y) => y ?? x` | Last write wins. Only one node should own each of these. |
| `findings` | `(x, y) => x.concat(y)` | Three reviewers write at once. Concat appends. A replace reducer would keep whichever node finished last and drop the other two. |
| `timeline` | concat | Same reason. Each wrapped node appends its own timing row. |

Initial state from the server: empty diff, empty categories, empty findings, empty summary, empty timeline, plus the URL.

A finding is:

```ts
{
  title: string
  suggestion: string
  file?: string
  reviewer: string          // "Security" | "Logic" | "Style", set by the node, not the model
  confidenceScore?: number  // 0–100, from the model
  confidenceReason?: string
}
```

The node stamps `reviewer`. That way the model cannot mislabel a security finding as style.

### Graph edges

Built in `src/core/graph/builder.ts`.

- `START → fetchDiffNode → classifyNode` are normal edges.
- `classifyNode` uses `addConditionalEdges`. The router function `routeReviewers` returns an **array** of node names. LangGraph treats an array as “run these in parallel.”
- Each reviewer has an edge to `aggregateNode`. LangGraph waits until every branch that was actually started has arrived, then runs aggregate once. That is the fan-in. You do not write a lock yourself.
- `aggregateNode → END`.

### Timeline wrapper

`withTimeline(name, fn)` records `start`, `end`, `duration`, and `status: "Completed"`. On throw, it logs the duration and rethrows. The metric is attached as `timeline` on the node’s return value, and the concat reducer collects them. The UI also times nodes on the client from `startTime` to the `node_complete` event. Those two clocks are not the same: server time is model latency; client time includes network delay and is only as good as the order of SSE events.

### `stream` vs `invoke`

The HTTP server uses `stream` so the UI can paint after each node. The CLI uses `invoke`, which returns only the final state. Same graph.

### What is compiled once

`const graph = buildGraph()` sits at module scope in `server.ts`. One compiled graph serves every request. State is passed per `stream()` call, so runs do not share findings. There is no checkpointer on this compile, so a crashed run cannot be resumed, and there is no human-in-the-loop interrupt on the live path.

### Parallelism caveat you should mention

`routeReviewers` currently always pushes all three reviewers. `fileCategories` is computed and stored, and the comment says routing will use it, but the router ignores `state`. Say that directly: “Classification is implemented and visible in state. Dynamic routing is the next step, not the current behavior. I kept the conditional edge so routing can become category-based without changing the graph shape.”

Also, `setMaxListeners(20)` is there because parallel LLM calls attach many abort listeners and Node warns once the default of 10 is passed.

---

## 9. Node by node

### Fetch Diff — `src/core/graph/nodes/fetchDiffNode.ts`

- `parsePullRequestUrl` cleans trailing slashes, tab suffixes (`/files`, `/commits`, `/checks`, `/changes`), `.diff` / `.patch`, query, and hash, then matches `github.com/{owner}/{repo}/pull/{n}`.
- `fetchPullRequestDiff` tries, in order:
  1. `https://api.github.com/repos/{owner}/{repo}/pulls/{n}` with `Accept: application/vnd.github.diff`
  2. `https://github.com/{owner}/{repo}/pull/{n}.diff`
- Headers always include a User-Agent. `Authorization: Bearer` is added only when `GITHUB_TOKEN` is set.
- If the body is an HTML login page, it throws a clear “add a token” error. A 404 message differs based on whether a token was present.
- No URL → return `DUMMY_DIFF`, a tiny `auth.ts` patch with a hardcoded JWT secret, `pw == "admin"`, and an off-by-one loop. That sample is enough for every agent to find something, which is why the CLI demo works offline from GitHub.

The review is diff-only. The model never sees the rest of the file or the repo. That is a real limitation: a bug whose cause is outside the hunk will be missed.

### Classify — `src/core/graph/nodes/classifyNode.ts`

String `includes` on the raw diff, not a real file list.

- `.tsx` / `.jsx` / `.css` → `frontend`
- `.ts` / `.js` / `.py` / `.go` → `backend`
- `schema.prisma` / `.sql` → `database`
- nothing → `unknown`

A `.tsx` file also contains `.ts` as a substring, so a React diff is often tagged both frontend and backend. Say this if they ask whether classification is precise. It is a heuristic to show where a router would look, not a language detector.

### Three reviewers

`securityReviewNode`, `logicReviewNode`, `styleReviewNode` are the same shape:

1. Truncate `state.diff` to 2500 characters and append `...[TRUNCATED]` if needed.
2. Take a short role prompt (`src/prompts/security.ts`, `logic.ts`, `style.ts`) and append a strict output contract: JSON array only, fields `title`, `suggestion`, `file`, `confidenceScore`, `confidenceReason`, no markdown fences.
3. `llm.invoke(prompt)`.
4. Strip ` ```json ` fences if the model added them anyway, `JSON.parse`.
5. On parse failure, log and return no findings for that agent. The other agents still count.
6. Map `reviewer` onto each object and return `{ findings }`.

Role boundaries in the prompts:

- Security: real vulnerabilities only (secrets, injection, auth bypass). No style, no general bugs.
- Logic: correctness, edge cases, off-by-one. No style, no security.
- Style: naming, types, readability. No security, no logic.

They can still overlap. The prompts ask them not to. There is no second pass that dedupes.

### Aggregate — `src/core/graph/nodes/aggregateNode.ts`

If `findings.length === 0`, return the string `Looks good to me! No issues found.` and skip the model.

Otherwise format findings as text and ask a “Lead Code Reviewer” to write markdown: a greeting, sections per category, bold file and issue, extra weight on security, the suggestion, and a closing line. No JSON. `result.content.toString()` becomes `summary`.

Empty findings can also mean “all three models returned garbage JSON,” not “the code is clean.” That is an important honesty point.

---

## 10. The explain endpoint

`POST /api/explain` with the finding body. `generateDetailedExplanation` in `src/core/llm/explain.ts`:

- Fills a `PromptTemplate` with title, file, line, reviewer, and the short suggestion.
- Uses `llm.withStructuredOutput(ExplanationSchema)`.
- Schema fields: `problem`, `impact`, `exampleExploit` (optional), `improvedCode`, `owaspReference` (optional), `confidence` (`High` | `Medium` | `Low`).

Why a second call:

- The parallel pass asks for short JSON so three calls stay small and parseable.
- Most findings are never opened.
- The expanded card can show exploit narrative and a patched snippet without paying for that on every issue up front.

The card calls this once per finding (`if (nextState && !explanation && !isLoading)`), then caches it in component state.

Severity is **not** from the model. `computeSeverity` in `FindingCard.tsx` is a client heuristic: security or the word “critical” → Critical, “bug” / “error” / “leak” → High, logic reviewer → Medium, style → Suggestion. Confidence is the model’s 0–100 score, colored in bands (95, 80, 60).

---

## 11. APIs

### `POST /api/analyze`

Request: `{ "prUrl": "https://github.com/owner/repo/pull/1" }`

`400` if `prUrl` is missing. After headers are sent, failures go out as SSE, not as HTTP status, because the response has already started.

Events:

| Event | Payload |
| --- | --- |
| `start` | `{ message }` |
| `node_complete` | `{ node, stateUpdate }` |
| `complete` | `{ finalState }` |
| `error` | `{ message }` |

### `POST /api/explain`

Request: a finding object. `400` if `title` is missing. `200` with the explanation object. `500` with `{ error }` if the model call fails.

There is no auth on either route. Fine for a local demo. Not fine if you deploy it: anyone who can reach the port spends your OpenRouter key and can ask the server to fetch arbitrary public PR diffs.

---

## 12. Frontend structure

`frontend/src/app/page.tsx` is the state machine: `idle | running | completed | error`.

- `Hero.tsx` — URL form and feature row.
- `LangGraphVisualizer.tsx` — the six nodes and their status.
- `ProgressLogs.tsx` — timestamped log lines (wired in types; the live layout emphasizes the graph and the finding stream).
- `FindingCard.tsx` — severity, confidence, lazy explain.
- `ResultsDashboard.tsx` — post-run view, reset back to idle.
- `DiffViewer.tsx` — parsed diff display.

Execution state is React `useState` only. Refresh loses the run. There is no database.

---

## 13. Design decisions you should be able to defend

**Specialist agents instead of one prompt.** A single prompt tends to bury security under nits, and you cannot retry just the security pass. Separate prompts make the system instruction shorter and the failure domain smaller. Cost is three completions plus one summary, and possible duplicate findings.

**Diff truncation at 2500 characters.** Protects latency, token cost, and the free-tier model. Hurts large PRs: everything after the cut is invisible. A production version would chunk by file and review the risky files first (auth, SQL, deserialization), not the first 2500 bytes.

**Hand-rolled JSON parse on the hot path, Zod on explain.** Explain uses `withStructuredOutput`, which is the better pattern: the provider is asked for a schema and LangChain validates it. The reviewers strip fences and `JSON.parse` because the free model was unreliable with structured output, and an empty finding list is a safer failure than throwing away the whole review. Tradeoff: less type safety on the path that runs three times.

**Concat reducer.** This is the whole point of parallel nodes sharing one array. If you used the default replace reducer, parallel reviewers would race and delete each other’s work.

**SSE merge on the server is also manual.** `graph.stream` yields deltas. The handler copies fields into `finalState` instead of trusting the client to reduce. The client reduces again for live cards, with a title+reviewer duplicate check, because a reducer replay or a repeated event should not double-render.

**Do not post back to GitHub.** Scope control. Reading a diff is safe. Writing review comments needs a token with write scope, idempotency, and a human confirm step. The repo contains an Octokit-style client and a human-approval node sketch; they are not imported by `server.ts` or `buildGraph()`.

**Graph compiled at startup.** Building the graph is cheap but pointless per request. State is per invocation.

**Temperature 0.1.** Review is closer to extraction than brainstorming. You still will not get bitwise-identical output across runs. Do not claim determinism.

---

## 14. What is in the repo but not on the live path

Say this before they open a random file. Several modules are scaffolding from an earlier or larger design. They are not called by `src/server.ts` or `src/core/graph/builder.ts`.

- `src/nodes/*` — extra nodes (static analysis, rank severity, human approval, post review, error recovery). Not registered on the compiled graph.
- `src/core/github/client.ts` — Octokit client with retry, throttling, and a GitHub App auth stub. The live fetch uses `fetch` in `fetchDiffNode.ts`. `@octokit/rest` is not in `package.json`, so this file is not part of the running install.
- `src/core/memory/checkpointer.ts` — returns `null`. No Postgres saver, no thread resume.
- `src/config/env.ts` — a Zod env schema that requires `GOOGLE_API_KEY`. The server does not import it. The key the process needs is `OPENROUTER_API_KEY`.
- `src/nodes/humanApprovalNode.ts` — a log line about waiting for approval. The live graph has no `interrupt`.

If you claim “human in the loop” or “we persist graph state in Postgres,” that is not true of the running system. The honest line is: “Those were sketched as extension points. The shipping path is stateless per request.”

---

## 15. Failure modes

| Failure | What the code does |
| --- | --- |
| Missing `prUrl` | HTTP 400 before SSE starts. |
| URL is not a GitHub PR | Fetch node throws. SSE `error`. UI toast. |
| Private repo, no token | GitHub 404 or HTML login page. Message tells the user to set `GITHUB_TOKEN`. |
| Model returns prose instead of JSON | That reviewer contributes `[]`. Others continue. Aggregate may say LGTM if everyone failed. |
| Model throws (rate limit, bad key) | `withTimeline` rethrows. Server catches, sends `error`, closes the response. No partial summary. |
| One reviewer slower than the others | Fan-in waits. The UI keeps the other two on completed and starts aggregate only when all three `node_complete` events have arrived. |
| Client disconnects mid-stream | The server does not cancel the graph in the current code. The LLM calls can finish anyway. |
| Explain fails | The card shows the error. The short suggestion from the first pass is already visible. |
| Diff longer than 2500 chars | Silent truncation. The model is told the text was truncated. It cannot see the rest. |

There is no retry, no timeout wrapper, and no queue. One PR, one in-process graph run.

---

## 16. How you would take it further

Pick two or three. Do not recite all of them.

1. **Route on real files.** Parse `diff --git a/... b/...` headers into a file list, classify by path, and have `routeReviewers` skip style-only passes on lockfiles or skip logic on generated code. The conditional edge is already the hook.
2. **Chunk large diffs.** Split by file, cap tokens per call, review high-risk paths first, merge findings with a stable id (`file + title`) so concat does not duplicate across chunks.
3. **Use structured output on the reviewers too**, with one repair retry: if Zod fails, send the raw text back with “fix the JSON” once, then give up.
4. **Cancel on disconnect.** `req.on('close')` plus `AbortSignal` into the LangChain call so a closed tab stops spending tokens.
5. **Auth and a budget.** API key or session in front of Express, per-user rate limit, max diff size.
6. **Checkpointer plus human interrupt** only if the product needs “pause before posting to GitHub.” Compile with a saver, `interrupt` before a post node, resume with `Command`. Do not add it for the read-only dashboard.
7. **Post comments as a separate, confirmed step.** Map a finding to a diff position and use the existing approval idea. Never auto-request-changes.
8. **Eval set.** Ten known-bad diffs (hardcoded secret, off-by-one, SQL string concat) and a score for whether the right agent caught them. That is how you would stop prompt edits from being guesswork.

---

## 17. Questions and answers

**Why LangGraph instead of three `Promise.all` calls?**  
You still could. `Promise.all` of three functions plus a summary function would behave similarly for this DAG. LangGraph pays off because state reducers are explicit, conditional edges can change the set of agents without rewriting the caller, `stream` gives a node-level event for free, and a later interrupt or checkpointer plugs in at compile time. I would not pretend the library is what makes the model smart.

**Why can parallel nodes append findings safely?**  
Because `findings` uses a concat reducer. Each node returns only its own array. LangGraph concatenates onto the current list. The server’s manual merge does the same when it builds `finalState` for the final SSE event.

**What if two nodes return `summary`?**  
Only aggregate writes `summary`. The reducer is last-write-wins. If a second node wrote it, it would replace, not merge. That is why summary is not a concat field.

**Is the review deterministic?**  
No. Temperature is 0.1, not 0, and the provider can still vary. JSON parse failure is handled. Identical PRs can produce different titles.

**How do you avoid hallucinated line numbers?**  
The first-pass schema does not ask for a line number. The explain prompt has a `{line}` slot, but most findings never set `line`, so the prompt often says “Unknown Line.” I would rather omit a line than invent one. A stronger version parses hunk headers (`@@ -10,6 +10,12 @@`) and only attaches a line that appears in the diff.

**How is confidence different from severity?**  
Confidence is the model’s 0–100 certainty that the finding is real. Severity is a frontend label derived from reviewer name and keywords, so a style nit is not painted as critical. They answer different questions: “how sure?” versus “how bad if true?”

**Why truncate to 2500?**  
Latency and the free model’s context. It is a product compromise. I would describe it as a known blind spot, then describe file-level chunking.

**What data leaves the machine?**  
The diff (or the first 2500 characters) and, on expand, the finding text, go to OpenRouter. The GitHub request goes to GitHub, with the token only if set. Nothing is written to a database.

**How would you test this?**  
Pure tests for `parsePullRequestUrl` and the classify heuristic, with fixtures and no network. A fake LLM that returns canned JSON to test reducer merge, fence stripping, and the LGTM branch. One integration test that stubs `fetch` for GitHub and the chat model. I would not unit-test the prose of the summary.

**What is the biggest weakness?**  
The model only sees a short prefix of the diff, classification does not yet drive routing, invalid JSON looks like a clean review, and the API is unauthenticated. The architecture is the right shape; the safety rails around the model and the input size are the unfinished part.

**Why SSE and not WebSockets?**  
The server is the only sender. SSE is a long HTTP response, works with the existing Express route, and the browser already has `fetch` readable streams. WebSockets would add a second protocol for no client-to-server traffic during the run.

**Could this run without the UI?**  
Yes. `src/index.ts` invokes the same graph and prints `finalState.summary`.

**How is the model swapped?**  
Change `modelName` on the `ChatOpenAI` instance, or construct a different LangChain chat model and export it as `llm`. Review nodes and explain both import that single client. Prompts stay put.

**Do you fine-tune?**  
No. Behavior comes from role prompts, a JSON contract, low temperature, and splitting the task. Fine-tuning would need a labeled set of diffs and findings and is not justified for this demo.

**How does fan-in know all branches finished?**  
Each started reviewer has an edge into `aggregateNode`. LangGraph’s scheduler holds that node until every incoming branch that was activated has produced a result. Branches the router did not return are not waited on. Today the router always activates all three.

**What happens on an empty diff?**  
Fetch can still return an empty string for a weird 200. Classify stores `unknown`. Reviewers call the model on an empty diff. Aggregate may emit LGTM. A tighter fetch node would reject an empty body.

---

## 18. Demo script

1. Start backend: `npm install` then `npm run serve` (port 3001). `.env` needs `OPENROUTER_API_KEY`. Add `GITHUB_TOKEN` only for a private PR.
2. Start frontend: `cd frontend && npm install && npm run dev` (port 3002).
3. Open `http://localhost:3002`. Paste a small public PR, not a 200-file one, because of the 2500-character cut.
4. Talk while the graph runs: “Fetch is GitHub I/O. Classify is local string matching, so it should be fast. The three reviewers are the slow parallel part. Aggregate cannot start until the last of them returns.”
5. When cards appear, point at reviewer tags and confidence, then expand one security card and explain that this second request did not happen for the cards you did not open.
6. If the key is missing, the failure is an SSE error, not a blank screen. That is the behavior to show, not to hide.

CLI alternative from the repo root, no URL, uses the sample diff:

```bash
npx tsx src/index.ts
```

With a URL:

```bash
npx tsx src/index.ts https://github.com/owner/repo/pull/1
```

---

## 19. File map (only what to cite)

| Path | Cite it for |
| --- | --- |
| `src/server.ts` | SSE `/api/analyze`, `/api/explain`, stream merge |
| `src/index.ts` | CLI `invoke` entry |
| `src/core/graph/builder.ts` | Edges, router, timeline wrapper, compile |
| `src/core/graph/state.ts` | Annotation reducers and finding type |
| `src/core/graph/nodes/fetchDiffNode.ts` | URL parse and GitHub diff |
| `src/core/graph/nodes/classifyNode.ts` | Heuristic categories |
| `src/core/graph/nodes/*ReviewNode.ts` | Truncation, prompts, JSON parse, reviewer tag |
| `src/core/graph/nodes/aggregateNode.ts` | Fan-in summary and LGTM short-circuit |
| `src/core/llm/client.ts` | Model, temperature, OpenRouter base URL |
| `src/core/llm/explain.ts` | Zod structured output |
| `src/prompts/security.ts`, `logic.ts`, `style.ts` | Role separation |
| `frontend/src/app/page.tsx` | Client state machine and SSE parser |
| `frontend/src/components/FindingCard.tsx` | Lazy explain, client-side severity |
| `frontend/src/components/Hero.tsx` | URL gate |

---

## 20. One-line close

“It is a stateless multi-agent review pipeline: GitHub diff in, three parallel specialist passes coordinated by LangGraph reducers, a lead summary, and a streaming UI that spends extra tokens only when a person asks for the deep dive.”
