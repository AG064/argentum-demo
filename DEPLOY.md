# Argentum Demo - Deploy Guide

This is a standalone, public, **no-API-keys** demo of the Argentum agent framework. It runs as a small Node.js service. The dashboard, chat, and all "agent" data are scripted. The whole thing fits in <30KB and serves in milliseconds.

## What you get

- 8 working tabs: Overview, Agents, Skills, Channels, Memory, Logs, Chat, Settings
- 4 agents, 7 skills, 6 channels, 5 memory entries, 200-line rolling log buffer
- A chat that answers in Argentum's voice with no LLM call behind it
- CORS pre-configured to be embedded from `https://ag064.eu` (and localhost for dev)

## 1. Push to a new GitHub repo (one-time)

You do not need the GitHub CLI. Just use the web UI.

1. Open https://github.com/new
2. Repository name: `argentum-demo` (or whatever you want)
3. Public
4. **Do not** add a README, .gitignore, or license (we have them)
5. Click "Create repository"
6. From `C:\ag064\argentum-demo`, run:

```powershell
powershell -ExecutionPolicy Bypass -File setup-github.ps1 -RepoUrl "https://github.com/AG064/argentum-demo.git"
```

(Replace with whatever repo name you used. Keep `AG064/...` if it lives under your account.)

## 2. Deploy on Render

1. Open https://dashboard.render.com/
2. Click **New** > **Blueprint**
3. Connect the `argentum-demo` repo
4. Render reads `render.yaml` and shows one service:
   - Name: `argentum-demo`
   - Plan: Free
   - Region: Frankfurt
   - Start command: `node src/server.js`
5. Click **Apply**
6. Wait ~2 minutes for the first deploy
7. Render gives you a URL like `https://argentum-demo.onrender.com`

Note: the Render service name IS the URL. If you named the service something else, the URL will be different. Update the iframe URL in `build-projects.cjs` (see step 3).

Free tier cold start: the first request after 15 min of idle takes ~30s. After that it's instant.

## 3. Wire it into the website

The website is already set up. The Argentum project page (`ag064.eu/argentum/`) has an iframe pointing at `https://argentum-demo.onrender.com`.

If you used a different service name, edit `C:\ag064\Website\build-projects.cjs`, find the Argentum entry, change `liveUrl: 'https://argentum-demo.onrender.com'` to your real URL, then:

```bash
cd C:\ag064\Website
node build-projects.cjs
git add argentum/index.html
git commit -m "Point Argentum iframe at deployed demo URL"
git push
```

The FTP deploy action ships it to `ag064.eu`.

## What the user sees

When someone visits `https://ag064.eu/argentum/`, they see the project page with a 720px-tall embedded dashboard. The dashboard has its own "DEMO MODE" banner at the top. The iframe wrapper has a "LIVE" status pill with a red dot. Click the open-in-new-tab icon to see the demo full-screen.

## Local dev

```bash
cd C:\ag064\argentum-demo
node src/server.js
# open http://localhost:3000
```

The dashboard CORS-allow-origins includes `http://localhost` and `http://127.0.0.1`, so you can embed the local build in the local website build for testing.

To verify with puppeteer (uses Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe`):

```bash
$env:NODE_PATH = "C:\ag064\Website\node_modules"
$env:PUPPETEER_EXECUTABLE_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node verify.cjs
```

## That's it

No API keys, no DB, no persistent storage. Push, deploy, share. The whole project is MIT-compatible.
