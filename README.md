# 🚀 AI Code Reviewer Dashboard

A sophisticated, full-stack AI Code Review platform that automatically analyzes GitHub Pull Requests using parallel AI agents. This project uses **LangGraph** on the backend for multi-agent orchestration, and a **Next.js** frontend dashboard for real-time visualization.

---

## ✨ Features

- **Multi-Agent Architecture (LangGraph)**: The backend doesn't just use one simple prompt. It parses your code and routes it to 3 specialized parallel agents:
  - 🛡️ **Security Reviewer**: Specializes in finding vulnerabilities and injection vectors.
  - 🧠 **Logic Reviewer**: Focuses on bugs, off-by-one errors, and functional issues.
  - 🎨 **Style Reviewer**: Ensures code readability and consistency.
- **Real-Time Streaming (SSE)**: The frontend connects via Server-Sent Events to stream the LangGraph execution state directly to your UI, ensuring you never stare at a blank loading screen.
- **Dynamic Scoring & Confidence**: The AI generates precise 0-100 Confidence scores for every finding, visually rendered with animated progress rings.
- **Lazy Loading**: The detailed explanations for findings are fetched dynamically to optimize LLM token usage and prevent rate limits.
- **LLM Agnostic**: Currently configured to use **OpenRouter** (`tencent/hy3:free`) via Langchain, but can be instantly swapped to GPT-4, Claude, or Gemini.

---

## 🛠️ Local Development Setup

You will need to run both the Backend (Express) and Frontend (Next.js) servers simultaneously.

### 1. Clone the repository
```bash
git clone https://github.com/sanchitkhthpalia/AI_CodeReviewer.git
cd AI_CodeReviewer
```

### 2. Setup the Backend
The backend runs on Port `3001`.
```bash
npm install
```
Create a `.env` file in the root folder and add your OpenRouter API Key:
```env
OPENROUTER_API_KEY="sk-or-v1-..."
```
Start the backend:
```bash
npm run serve
```

### 3. Setup the Frontend
The frontend runs on Port `3002`. Open a new terminal tab and run:
```bash
cd frontend
npm install
npm run dev
```

Your dashboard will now be accessible at `http://localhost:3002`!


