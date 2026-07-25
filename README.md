# Argentum Demo

Public, no-API-keys demo of the [Argentum](https://github.com/AG064/argentum) agent framework. Embedded at https://ag064.eu/argentum.

## What it is

A tiny Node.js service that serves a self-contained dashboard of what Argentum looks like in action, without needing an actual LLM, database, or API keys. Every chat reply is hard-coded. Every agent status, log line, memory entry is static.

## What's real

- The look and feel: dark theme, red accent, monospace labels — matches the personal site.
- The endpoint shape: `/api/agents`, `/api/skills`, `/api/memory`, `/api/channels`, `/api/logs`, `/api/chat`, `/api/stats`, `/api/settings`.
- The chat simulator responds to keywords with Argentum-flavored answers.

## What's mocked

- Agent status, tasks, success rates.
- Log buffer (rolling, but seeded).
- Chat replies (canned, not an LLM).
- No real persistence. Server restart = fresh data.

## Local run

```bash
npm install   # nothing to install, but keeps the contract
npm start
# open http://localhost:3000
```

## Deploy to Render

This repo has a `render.yaml`. Connect it on Render dashboard:

1. New > Blueprint
2. Point it at this repo
3. Render reads `render.yaml` and creates the service.
4. After deploy, copy the URL (e.g. `https://argentum-demo.onrender.com`).
5. Paste it into `Website/argentum/index.html` as the iframe `src`.

Free tier. Cold starts (~30s) on first request after idle.
