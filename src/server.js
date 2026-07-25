/**
 * Argentum Demo Server
 *
 * Self-contained public demo of the Argentum agent framework.
 * 100% mock data, no LLM, no DB, no API keys.
 * Designed to be embedded in https://ag064.eu/argentum via iframe.
 *
 * Endpoints:
 *   GET  /                  -> dashboard HTML
 *   GET  /api/health        -> liveness
 *   GET  /api/stats         -> system stats
 *   GET  /api/agents        -> list agents
 *   GET  /api/agents/:id    -> single agent
 *   POST /api/agents/:id/start
 *   POST /api/agents/:id/stop
 *   GET  /api/skills        -> installed + available skills
 *   GET  /api/memory        -> knowledge graph memory
 *   GET  /api/channels      -> messaging channels status
 *   GET  /api/logs          -> rolling log buffer
 *   POST /api/chat          -> canned agent response (the demo's main feature)
 *   GET  /api/settings      -> runtime settings
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// CORS: allow the personal site to embed us in an iframe.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ||
  'https://ag064.eu,http://localhost,http://127.0.0.1'
).split(',').map((s) => s.trim()).filter(Boolean);

// ─── Mock data ──────────────────────────────────────────────────────────────

const AGENTS = [
  {
    id: 'coder',
    name: 'Coder',
    role: 'Code generation, refactors, bug hunts',
    status: 'online',
    tasksCompleted: 1247,
    successRate: 99.2,
    avgLatencyMs: 1840,
    memory: '890MB',
    uptime: '99.9%',
  },
  {
    id: 'researcher',
    name: 'Researcher',
    role: 'Deep research, fact checking, synthesis',
    status: 'online',
    tasksCompleted: 843,
    successRate: 98.7,
    avgLatencyMs: 5210,
    memory: '456MB',
    uptime: '99.5%',
  },
  {
    id: 'foreman',
    name: 'Foreman',
    role: 'Coordinates agents, plans, dispatches work',
    status: 'online',
    tasksCompleted: 432,
    successRate: 99.8,
    avgLatencyMs: 320,
    memory: '234MB',
    uptime: '99.9%',
  },
  {
    id: 'writer',
    name: 'Writer',
    role: 'Docs, READMEs, commit messages, summaries',
    status: 'idle',
    tasksCompleted: 156,
    successRate: 97.4,
    avgLatencyMs: 2640,
    memory: '178MB',
    uptime: '98.2%',
  },
];

const SKILLS = [
  { id: 'github', name: 'GitHub Integration', installed: true, rating: 4.8, description: 'Issues, PRs, releases, code search.' },
  { id: 'deep-research-pro', name: 'Deep Research Pro', installed: true, rating: 4.9, description: 'Multi-source research with citations.' },
  { id: 'telegram', name: 'Telegram Bot', installed: true, rating: 4.7, description: 'Bidirectional chat via Telegram Bot API.' },
  { id: 'discord', name: 'Discord Bot', installed: true, rating: 4.6, description: 'Slash commands, threads, voice channel hooks.' },
  { id: 'weather', name: 'Weather Forecast', installed: false, rating: 4.5, description: 'Open-Meteo wrapper, no API key needed.' },
  { id: 'docker', name: 'Docker Manager', installed: true, rating: 4.4, description: 'Container lifecycle, logs, restarts.' },
  { id: 'cron', name: 'Cron Scheduler', installed: true, rating: 4.8, description: 'Persistent scheduled tasks.' },
];

const CHANNELS = [
  { id: 'cli', name: 'CLI', enabled: true, lastActivity: '2 min ago', messages: 1240 },
  { id: 'http', name: 'HTTP API', enabled: true, lastActivity: '12 sec ago', messages: 8432 },
  { id: 'discord', name: 'Discord', enabled: true, lastActivity: '4 min ago', messages: 312 },
  { id: 'telegram', name: 'Telegram', enabled: true, lastActivity: '1 hour ago', messages: 87 },
  { id: 'slack', name: 'Slack', enabled: false, lastActivity: 'never', messages: 0 },
  { id: 'webchat', name: 'WebChat', enabled: true, lastActivity: 'live', messages: 0 },
];

const MEMORIES = [
  { id: 'mem_001', type: 'semantic', title: 'User Preferences', content: 'Timezone: Europe/Tallinn. Prefers concise answers. Communicates in English.' },
  { id: 'mem_002', type: 'episodic', title: 'Recent Refactor', content: 'Migrated knowledge graph to hierarchical memory on 2026-07-19. 1.2x faster queries.' },
  { id: 'mem_003', type: 'procedural', title: 'Backup Routine', content: '847 files backed up nightly to /var/backups/argentum. Last verified 2026-07-25.' },
  { id: 'mem_004', type: 'semantic', title: 'Project: Argentum', content: 'TypeScript-first modular agent framework. 59 features. MIT license. Self-hosted.' },
  { id: 'mem_005', type: 'episodic', title: 'First Public Demo', content: 'ag064.eu/argentum/ embedded demo launched 2026-07-26. No API keys, all responses scripted.' },
];

const SETTINGS = {
  theme: 'dark',
  language: 'en',
  autoUpdate: true,
  llmProvider: 'demo',
  llmModel: 'mock-script-responder',
  demoMode: true,
  rateLimits: { perMinute: 60, perHour: 1000 },
  corsOrigins: ALLOWED_ORIGINS,
};

// Rolling log buffer (newest last). Pre-seed with some history.
const LOG_LEVELS = ['DEBUG', 'INFO', 'INFO', 'INFO', 'INFO', 'WARN', 'ERROR'];
const LOG_SOURCES = ['core', 'agent:coder', 'agent:researcher', 'agent:foreman', 'agent:writer', 'skills:github', 'skills:docker', 'channel:http', 'channel:discord', 'memory:graph'];
const LOG_MESSAGES = [
  'Processing request',
  'Task completed in 1.2s',
  'Cache hit (memory graph)',
  'Skill executed: github.search',
  'Heartbeat sent',
  'Connection established',
  'Configuration loaded',
  'Tool call: web.fetch',
  'Reasoning step 3/5',
  'Token usage: 1240 in / 480 out',
  'Knowledge graph updated',
  'Workspace switched',
  'Plugin registered',
  'Memory persisted',
  'Rate limit check passed',
];

const logs = [];
const now = Date.now();
for (let i = 0; i < 60; i++) {
  logs.push({
    timestamp: new Date(now - i * 7000 - Math.random() * 3000).toISOString(),
    level: LOG_LEVELS[Math.floor(Math.random() * LOG_LEVELS.length)],
    source: LOG_SOURCES[Math.floor(Math.random() * LOG_SOURCES.length)],
    message: LOG_MESSAGES[Math.floor(Math.random() * LOG_MESSAGES.length)],
  });
}
logs.reverse();

function pushLog(level, source, message) {
  logs.push({ timestamp: new Date().toISOString(), level, source, message });
  if (logs.length > 200) logs.shift();
}

// ─── Chat simulator ─────────────────────────────────────────────────────────

// Canned responses by keyword. Keep them short, in-character, in the
// "despite everything" voice of the rest of the site.
const CHAT_RULES = [
  { match: /^\s*(hi|hello|hey|yo|hola|terv(e|is))\b/i, reply: "Online. What do you need." },
  { match: /\b(who are you|what are you|your name)\b/i, reply: "Argentum. Modular agent framework. I'm the no-keys demo build - every response you see is hard-coded, not a real LLM call." },
  { match: /\b(feature|capabilit|what can you)\b/i, reply: "59 pluggable features. Discord, Telegram, HTTP, CLI. Memory, tool routing, eval harness. Production-grade security. Real Argentum is MIT and self-hosted - this demo is the public tour." },
  { match: /\b(api ?key|llm|model|openai|anthropic|claude|gpt)\b/i, reply: "No API keys in this build. Real Argentum lets you plug in any OpenAI-compatible endpoint - Anthropic, OpenRouter, NVIDIA NIM, local llama. Demo mode = all responses scripted." },
  { match: /\b(install|run|self[- ]?host|docker|deploy)\b/i, reply: "git clone https://github.com/AG064/argentum && cd argentum && ./install.sh. One command. Brings up Docker, sets up the dashboard, prompts for keys. MIT license, your box, your data." },
  { match: /\b(github|repo|source|code)\b/i, reply: "github.com/AG064/argentum. TypeScript. 59 features, 8+ channels, 100% MIT. Star it if it's useful." },
  { match: /\b(price|cost|free|paid|subscription)\b/i, reply: "Free. MIT licensed. No SaaS, no telemetry, no cloud lock-in. You bring the API keys, you bring the box, you own the whole stack." },
  { match: /\b(channel|discord|telegram|slack|webchat)\b/i, reply: "Discord, Telegram, Slack, WebChat, CLI, HTTP. 8+ built in. This dashboard is just one of them - the HTTP API serves the others." },
  { match: /\b(agent|coder|researcher|foreman|writer)\b/i, reply: "Coder, Researcher, Foreman, Writer. Foreman plans, dispatches, tracks. Coder writes code. Researcher does deep dives. Writer does docs. They share memory." },
  { match: /\b(memory|knowledge|graph|persist)\b/i, reply: "Hierarchical memory + knowledge graph. SQLite default, Postgres if you scale. Episodic, semantic, procedural layers. Survives restarts." },
  { match: /\b(security|audit|hardening|owasp)\b/i, reply: "DCO, semgrep, trivy, OSV scans in CI. Argon2 password hashes, encrypted secrets at rest, per-agent capability tokens, rate limiting on every public endpoint." },
  { match: /\b(demo|preview|tour)\b/i, reply: "You are inside the demo. Click through the tabs - Agents, Skills, Memory, Channels, Logs, Settings. The chat is fully scripted. Real Argentum calls an actual LLM." },
  { match: /\b(thanks|thank you|ty|thx)\b/i, reply: "Anytime. Despite everything." },
  { match: /\b(bye|exit|quit|goodbye)\b/i, reply: "Logging off. Despite everything." },
];

function cannedReply(input) {
  const text = (input || '').trim();
  if (!text) return "Send something.";

  for (const rule of CHAT_RULES) {
    if (rule.match.test(text)) {
      return rule.reply;
    }
  }

  // Fallback by intent
  const lower = text.toLowerCase();
  if (lower.endsWith('?')) {
    return "Good question. The real Argentum would route this to the Researcher agent and come back with sources. Demo mode just nods.";
  }
  if (text.length < 12) {
    return "Got it. Real Argentum would log that as a memory entry.";
  }
  return "Acknowledged. In production, Foreman would assign this to whichever agent fits best. Demo mode just stores it in the rolling log buffer.";
}

// ─── HTTP helpers ───────────────────────────────────────────────────────────

function getCorsOrigin(reqOrigin) {
  if (!reqOrigin) return '';
  if (ALLOWED_ORIGINS.includes('*')) return '*';
  // Allow any localhost / 127.0.0.1 origin for dev convenience
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(reqOrigin)) return reqOrigin;
  if (ALLOWED_ORIGINS.includes(reqOrigin)) return reqOrigin;
  return '';
}

function setCommonHeaders(res, req, contentType) {
  const origin = getCorsOrigin(req.headers.origin);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (contentType) res.setHeader('Content-Type', contentType);
  // Allow iframe embedding from the personal site
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self' https://ag064.eu http://localhost http://127.0.0.1");
}

function sendJson(res, req, status, payload) {
  setCommonHeaders(res, req, 'application/json; charset=utf-8');
  res.writeHead(status);
  res.end(JSON.stringify(payload));
}

function sendError(res, req, status, message) {
  sendJson(res, req, status, { error: message });
}

function readBody(req, maxBytes = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// ─── Route table ────────────────────────────────────────────────────────────

const routes = {
  'GET /api/health': (_req, res, _req2) => {
    sendJson(res, _req2, 200, {
      status: 'healthy',
      mode: 'demo',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      version: '0.1.0',
    });
  },

  'GET /api/stats': (req, res, _req2) => {
    const cpu = 10 + Math.random() * 30;
    const mem = 0.5 + Math.random() * 1.5;
    sendJson(res, _req2, 200, {
      uptime: '99.9%',
      activeAgents: AGENTS.filter((a) => a.status === 'online').length,
      totalAgents: AGENTS.length,
      cpuUsage: cpu.toFixed(1) + '%',
      memoryUsage: mem.toFixed(2) + ' GB',
      requestsPerMinute: 100 + Math.floor(Math.random() * 500),
      tasksCompleted: AGENTS.reduce((s, a) => s + a.tasksCompleted, 0),
      channelsOnline: CHANNELS.filter((c) => c.enabled).length,
    });
  },

  'GET /api/agents': (req, res, _req2) => sendJson(res, _req2, 200, { agents: AGENTS }),

  'GET /api/agents/:id': (req, res, _req2, params) => {
    const agent = AGENTS.find((a) => a.id === params.id);
    if (!agent) return sendError(res, _req2, 404, 'Agent not found');
    sendJson(res, _req2, 200, agent);
  },

  'POST /api/agents/:id/start': (req, res, _req2, params) => {
    const agent = AGENTS.find((a) => a.id === params.id);
    if (!agent) return sendError(res, _req2, 404, 'Agent not found');
    agent.status = 'online';
    pushLog('INFO', `agent:${agent.id}`, 'Agent started');
    sendJson(res, _req2, 200, { ok: true, agent });
  },

  'POST /api/agents/:id/stop': (req, res, _req2, params) => {
    const agent = AGENTS.find((a) => a.id === params.id);
    if (!agent) return sendError(res, _req2, 404, 'Agent not found');
    agent.status = 'offline';
    pushLog('WARN', `agent:${agent.id}`, 'Agent stopped');
    sendJson(res, _req2, 200, { ok: true, agent });
  },

  'GET /api/skills': (req, res, _req2) => sendJson(res, _req2, 200, { skills: SKILLS }),

  'GET /api/memory': (req, res, _req2) => sendJson(res, _req2, 200, { memories: MEMORIES, total: MEMORIES.length }),

  'GET /api/channels': (req, res, _req2) => sendJson(res, _req2, 200, { channels: CHANNELS }),

  'GET /api/logs': (req, res, _req2) => {
    const url = new URL(req.url, 'http://x');
    const level = url.searchParams.get('level');
    const source = url.searchParams.get('source');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '60', 10), 200);
    let filtered = logs;
    if (level && level !== 'all') filtered = filtered.filter((l) => l.level === level);
    if (source) filtered = filtered.filter((l) => l.source === source);
    const tail = filtered.slice(-limit);
    sendJson(res, _req2, 200, { logs: tail, total: filtered.length });
  },

  'POST /api/chat': async (req, res, _req2) => {
    let body;
    try { body = await readBody(req); }
    catch (e) { return sendError(res, _req2, 400, e.message); }

    const text = (body.message || '').toString();
    const reply = cannedReply(text);

    pushLog('INFO', 'channel:webchat', `Incoming message: ${text.slice(0, 60)}${text.length > 60 ? '...' : ''}`);
    pushLog('INFO', 'agent:foreman', 'Dispatched to coder (demo reply)');

    // Simulated latency so the UI feels alive
    setTimeout(() => {
      pushLog('INFO', 'agent:coder', 'Reply sent');
      sendJson(res, _req2, 200, {
        reply,
        agent: 'coder',
        mode: 'demo',
        latencyMs: 800 + Math.floor(Math.random() * 1200),
        timestamp: new Date().toISOString(),
      });
    }, 600 + Math.random() * 900);
  },

  'GET /api/settings': (req, res, _req2) => sendJson(res, _req2, 200, SETTINGS),
};

function matchRoute(method, pathname) {
  for (const key of Object.keys(routes)) {
    const [m, p] = key.split(' ');
    if (m !== method) continue;
    const parts = p.split('/');
    const pathParts = pathname.split('/');
    if (parts.length !== pathParts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].startsWith(':')) params[parts[i].slice(1)] = pathParts[i];
      else if (parts[i] !== pathParts[i]) { ok = false; break; }
    }
    if (ok) return { handler: routes[key], params };
  }
  return null;
}

// ─── Static file serving (public/) ──────────────────────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(pathname, req, res) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try { rel = decodeURIComponent(rel); } catch { return sendError(res, req, 400, 'Bad request'); }
  if (rel.indexOf('..') !== -1) return sendError(res, req, 403, 'Forbidden');
  const full = path.join(PUBLIC_DIR, rel);
  if (!full.startsWith(PUBLIC_DIR)) return sendError(res, req, 403, 'Forbidden');
  fs.readFile(full, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') return sendError(res, req, 404, 'Not found');
      return sendError(res, req, 500, 'Read error');
    }
    const ext = path.extname(full).toLowerCase();
    setCommonHeaders(res, req, MIME[ext] || 'application/octet-stream');
    res.writeHead(200);
    res.end(data);
  });
}

// ─── Server ─────────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  setCommonHeaders(res, req);

  if (method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (pathname.startsWith('/api/')) {
    const match = matchRoute(method, pathname);
    if (!match) return sendError(res, req, 404, 'API endpoint not found');
    try {
      await match.handler(req, res, req, match.params);
    } catch (e) {
      console.error('[api] handler error', e);
      sendError(res, req, 500, 'Internal error');
    }
    return;
  }

  return serveStatic(pathname, req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`[argentum-demo] listening on http://${HOST}:${PORT}`);
  console.log(`[argentum-demo] CORS allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
  pushLog('INFO', 'core', 'Argentum demo server online');
  pushLog('INFO', 'core', 'Demo mode active - no LLM, no API keys, all responses scripted');
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
