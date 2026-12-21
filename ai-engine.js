// Work Log v2.0 - Hybrid Offline AI Engine
// Combines:
//   1. Instant Smart Engine (0 MB): deterministic NLP + TF-IDF/learned memory from your Google Sheet
//   2. Optional Tiny WebGPU LLM (@mlc-ai/web-llm): SmolLM2-135M / SmolLM2-360M / Qwen2.5-0.5B / Llama-3.2-1B

const WEBLLM_CDN = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';

export const AI_MODELS = [
  {
    id: 'smart-0mb',
    label: 'Instant Smart AI (0 MB)',
    size: '0 MB · Works on all phones',
    kind: 'smart'
  },
  {
    id: 'SmolLM2-135M-Instruct-q0f16-MLC',
    label: 'SmolLM2 135M (Ultra-Tiny LLM)',
    size: '~160–260 MB · WebGPU',
    kind: 'webllm'
  },
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    label: 'SmolLM2 360M (Compact LLM)',
    size: '~210 MB · WebGPU',
    kind: 'webllm'
  },
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 0.5B (Sharpest Compact)',
    size: '~280 MB · WebGPU',
    kind: 'webllm'
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 1B (High Accuracy)',
    size: '~700+ MB · WebGPU',
    kind: 'webllm'
  }
];

let llmEngine = null;
let loadedModelId = null;
let loadingPromise = null;

export function getLoadedModelId() {
  return loadedModelId;
}

export function isWebGPUAvailable() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export async function getStorageInfo() {
  if (!navigator.storage || !navigator.storage.estimate) {
    return { supported: false };
  }
  const est = await navigator.storage.estimate();
  const usedMB = Math.round((est.usage || 0) / (1024 * 1024));
  const quotaMB = Math.round((est.quota || 0) / (1024 * 1024));
  let cachedModels = [];
  if ('caches' in window) {
    const keys = await caches.keys();
    cachedModels = keys.filter(k => k.toLowerCase().includes('webllm'));
  }
  return { supported: true, usedMB, quotaMB, hasWebLLMCache: cachedModels.length > 0, cacheCount: cachedModels.length };
}

export async function clearLLMCache() {
  if (llmEngine && typeof llmEngine.unload === 'function') {
    try { await llmEngine.unload(); } catch { /* ignore */ }
  }
  llmEngine = null;
  loadedModelId = null;
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.toLowerCase().includes('webllm')).map(k => caches.delete(k)));
  }
  if ('indexedDB' in window && indexedDB.databases) {
    try {
      const dbs = await indexedDB.databases();
      for (const db of dbs) {
        if (db.name && db.name.toLowerCase().includes('webllm')) {
          indexedDB.deleteDatabase(db.name);
        }
      }
    } catch { /* some browsers disallow databases() */ }
  }
}

export async function loadWebLLM(modelId, onProgress) {
  if (!isWebGPUAvailable()) {
    throw new Error('WebGPU is not supported in this browser. Instant Smart AI (0 MB) will be used instead.');
  }
  if (llmEngine && loadedModelId === modelId) return llmEngine;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      onProgress?.({ progress: 0.02, text: 'Loading WebLLM runtime…' });
      const webllm = await import(WEBLLM_CDN);
      if (llmEngine && typeof llmEngine.unload === 'function') {
        try { await llmEngine.unload(); } catch { /* ignore */ }
      }
      const engine = await webllm.CreateMLCEngine(modelId, {
        initProgressCallback: p => onProgress?.(p)
      });
      llmEngine = engine;
      loadedModelId = modelId;
      return engine;
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

// ============================================================================
// Self-Learning Token Memory (0 MB footprint, stored in localStorage)
// ============================================================================

const MEMORY_KEY = 'wl.aiMemory';

function loadMemory() {
  try {
    return JSON.parse(localStorage.getItem(MEMORY_KEY)) || { tokens: {} };
  } catch {
    return { tokens: {} };
  }
}

function saveMemory(mem) {
  // Keep memory compact (< ~500 tokens) so localStorage stays tiny
  const entries = Object.entries(mem.tokens || {});
  if (entries.length > 500) {
    entries.sort((a, b) => {
      const sumA = Object.values(a[1]).reduce((x, y) => x + y, 0);
      const sumB = Object.values(b[1]).reduce((x, y) => x + y, 0);
      return sumB - sumA;
    });
    mem.tokens = Object.fromEntries(entries.slice(0, 450));
  }
  localStorage.setItem(MEMORY_KEY, JSON.stringify(mem));
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'have', 'has',
  'had', 'was', 'were', 'are', 'been', 'will', 'would', 'could', 'should', 'sent',
  'done', 'pending', 'today', 'yesterday', 'sir', 'team', 'work', 'task', 'note'
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !STOPWORDS.has(w));
}

export function learnFromEntry(entry) {
  if (!entry || !entry.description || !entry.project) return;
  const mem = loadMemory();
  const tokens = tokenize(entry.description + ' ' + (entry.pillar || '') + ' ' + (entry.output || ''));
  for (const tok of tokens) {
    if (!mem.tokens[tok]) mem.tokens[tok] = {};
    mem.tokens[tok][entry.project] = (mem.tokens[tok][entry.project] || 0) + 1;
  }
  saveMemory(mem);
}

export function seedMemoryFromSheet(entries) {
  if (!Array.isArray(entries) || !entries.length) return;
  const mem = loadMemory();
  if (Object.keys(mem.tokens).length > 30) return; // already trained
  for (const item of entries.slice(0, 60)) {
    if (!item.desc || !item.project) continue;
    for (const tok of tokenize(item.desc)) {
      if (!mem.tokens[tok]) mem.tokens[tok] = {};
      mem.tokens[tok][item.project] = (mem.tokens[tok][item.project] || 0) + 1;
    }
  }
  saveMemory(mem);
}

export function importTrainedMemory(aiMemoryObj, overwrite = false) {
  if (!aiMemoryObj || !aiMemoryObj.tokens) return 0;
  const mem = overwrite ? { tokens: {} } : loadMemory();
  for (const [tok, pmap] of Object.entries(aiMemoryObj.tokens)) {
    if (!mem.tokens[tok]) mem.tokens[tok] = {};
    for (const [proj, cnt] of Object.entries(pmap || {})) {
      mem.tokens[tok][proj] = Math.max(mem.tokens[tok][proj] || 0, Number(cnt) || 1);
    }
  }
  saveMemory(mem);
  return Object.keys(mem.tokens).length;
}

// ============================================================================
// Instant Smart Parser (0 MB, Zero Latency)
// ============================================================================

const PROJECT_ALIASES = {
  sfic: 'SFIC',
  seva: 'SFIC',
  jury: 'SFIC',
  saksham: 'Saksham',
  census: 'Saksham',
  'h-west': 'Saksham',
  hwest: 'Saksham',
  dharavi: 'Dharavi',
  dltp: 'Dharavi',
  nmdpl: 'Dharavi',
  adani: 'Dharavi',
  lodha: 'Lodha',
  vida: 'Vida',
  'real-estate': 'Real-Estate',
  arc: 'ARC',
  mssu: 'MSSU',
  rtmssu: 'RTMSSU',
  cmykpy: 'CMYKPY',
  ramp: 'RAMP',
  navyam: 'NAVYAM',
  pmkuva: 'PMKUVA',
  ambedkar: 'Ambedkar',
  essay: 'Essay',
  calling: 'AI Calling',
  procurement: 'Procurement',
  ceo: 'CEO',
  investor: 'Investor',
  brand: 'Brand',
  intern: 'Interns',
  admin: 'Admin',
  personal: 'Personal'
};

function scoreProject(rawText, projects, pillars) {
  const lower = rawText.toLowerCase();
  const tokens = tokenize(rawText);
  const mem = loadMemory();
  const scores = {};

  for (const p of projects) scores[p] = 0;

  // 1. Direct alias & project name token overlap
  for (const p of projects) {
    const pLower = p.toLowerCase();
    const pTokens = tokenize(p);
    for (const tok of tokens) {
      if (pLower.includes(tok)) scores[p] += tok.length >= 4 ? 5 : 3;
      const alias = PROJECT_ALIASES[tok];
      if (alias && pLower.includes(alias.toLowerCase())) scores[p] += 8;
    }
    for (const pt of pTokens) {
      if (lower.includes(pt) && pt.length >= 3) scores[p] += 3;
    }
  }

  // 2. Pillar keyword boost
  for (const item of pillars || []) {
    if (!item.project || !item.pillar || !(item.project in scores)) continue;
    for (const tok of tokenize(item.pillar)) {
      if (tokens.includes(tok)) scores[item.project] += 3;
    }
  }

  // 3. Learned history boost
  for (const tok of tokens) {
    const map = mem.tokens[tok];
    if (!map) continue;
    for (const [proj, count] of Object.entries(map)) {
      if (proj in scores) scores[proj] += Math.min(6, count * 1.5);
    }
  }

  let best = null;
  let bestScore = 0;
  for (const [p, sc] of Object.entries(scores)) {
    if (sc > bestScore) {
      best = p;
      bestScore = sc;
    }
  }
  return { project: best, score: bestScore };
}

function pickPillar(rawText, project, pillars) {
  const list = (pillars || []).filter(x => x.project === project).map(x => x.pillar);
  if (!list.length) return '';
  const tokens = tokenize(rawText);
  let best = '';
  let bestScore = 0;
  for (const pil of list) {
    const pLow = pil.toLowerCase();
    let sc = 0;
    for (const t of tokens) {
      if (pLow.includes(t)) sc += 2;
    }
    if (sc > bestScore) {
      bestScore = sc;
      best = pil;
    }
  }
  return bestScore > 0 ? best : '';
}

function cleanDescription(text) {
  let s = String(text || '').trim();
  s = s.replace(/^(note:|idea:|todo:|log:|task:)\s*/i, '');
  s = s.replace(/\s+/g, ' ');
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function smartParseNote(rawText, meta, defaults = {}) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  // Detect if user wrote an idea/note rather than a task log
  let suggestedKind = 'worklog';
  if (/^(idea|note|remember|personal note|thought)\b[:\- ]/i.test(text)) {
    suggestedKind = 'note';
  }

  // Project + Pillar
  const { project: matchedProj, score } = scoreProject(text, meta.projects || [], meta.pillars || []);
  const project = matchedProj || defaults.lastProject || (meta.projects && meta.projects[0]) || '';
  const pillar = pickPillar(text, project, meta.pillars || []);

  // Status inference
  let status = defaults.status || 'Done';
  const statuses = meta.statuses || ['Done', 'In progress', 'Open', 'Blocked', 'Info', 'Note'];
  const pickStatus = target => statuses.find(s => s.toLowerCase() === target.toLowerCase()) || target;

  if (/\b(blocked|stuck|waiting on|blocker|error|failed|halted)\b/i.test(lower)) {
    status = pickStatus('Blocked');
  } else if (/\b(pending|awaiting|todo|to do|need to|will do|follow up|waiting for|in progress|working on|wip)\b/i.test(lower)) {
    status = /\b(in progress|working on|wip|drafting)\b/i.test(lower) ? pickStatus('In progress') : pickStatus('Open');
  } else if (/\b(note|idea|info|fyi)\b/i.test(lower) && score < 5) {
    status = pickStatus('Note');
  } else if (/\b(sent|shared|completed|finished|done|submitted|uploaded|created|fixed|updated|called|emailed|deployed)\b/i.test(lower)) {
    status = pickStatus('Done');
  }

  // Role inference
  const roles = meta.roles || [];
  const findRole = sub => roles.find(r => r.toLowerCase().includes(sub.toLowerCase()));
  let role = defaults.role || 'Self-initiated by Dipraj';
  if (project.toLowerCase().includes('personal') || suggestedKind === 'note') {
    role = findRole('personal') || role;
  } else if (/\b(sent|shared|emailed|forwarded|submitted|dispatched)\b/i.test(lower)) {
    role = findRole('sent by dipraj') || role;
  } else if (/\b(followed up|reminded|pinged|chased|asked for|requested)\b/i.test(lower)) {
    role = findRole('followed up') || role;
  } else if (/\b(assigned to me|asked me|sir asked|told me to|received from)\b/i.test(lower)) {
    role = findRole('assigned to dipraj') || role;
  } else if (/\b(meeting|call with|discussed|synced|team)\b/i.test(lower)) {
    role = findRole('team task') || role;
  }

  // Raised by extraction (e.g. "hardik sir", "from ananya")
  let raisedBy = '';
  const sirMatch = text.match(/\b([A-Z][a-z]{2,15}\s+(?:sir|ma'am|mam|ji))\b/i);
  const fromMatch = text.match(/\b(?:from|by)\s+([A-Z][a-z]{2,15})\b/);
  if (sirMatch && !/dipraj/i.test(sirMatch[1])) {
    raisedBy = sirMatch[1].replace(/\b\w/g, c => c.toUpperCase());
  } else if (fromMatch && !/dipraj/i.test(fromMatch[1])) {
    raisedBy = fromMatch[1];
  }

  // Action / Output / Remarks extraction
  let action = '';
  if (/\b(sent|shared|emailed|mailed)\b/i.test(lower)) action = 'Sent / shared update';
  else if (/\b(called|phone|meeting|synced|discussed)\b/i.test(lower)) action = 'Call / coordination';
  else if (/\b(built|created|updated|edited|fixed|prepared|drafted)\b/i.test(lower)) action = 'Prepared / updated';
  else if (/\b(reviewed|checked|analyzed|verified)\b/i.test(lower)) action = 'Reviewed / verified';

  const artifactMatch = text.match(/\b([a-z0-9-]+\s+(?:list|shortlist|report|sheet|deck|ppt|pdf|doc|file|form|script|dashboard|summary|data|proposal|mail|email))\b/i);
  const output = artifactMatch ? artifactMatch[1] : '';

  let remarks = '';
  const remMatch = text.match(/\b(pending[^.!;\n]*|waiting[^.!;\n]*|next[^.!;\n]*|follow\s*up[^.!;\n]*)/i);
  if (remMatch) {
    remarks = remMatch[1].trim();
    remarks = remarks.charAt(0).toUpperCase() + remarks.slice(1);
  }

  return {
    engine: 'Instant Smart AI (0 MB)',
    confidence: score >= 8 ? 'high' : score >= 3 ? 'medium' : 'low',
    suggestedKind,
    description: cleanDescription(text),
    project,
    pillar,
    status,
    role,
    raisedBy,
    input: '',
    action,
    output,
    remarks
  };
}

// ============================================================================
// Unified AI Completion Router: Cloud (Gemini/ChatGPT/Claude) -> WebLLM -> 0 MB
// ============================================================================

export const CLOUD_PROVIDERS = [
  { id: 'none', label: 'Off (Free Offline AI only)', defaultModel: '' },
  { id: 'gemini', label: 'Google Gemini (Free API Key)', defaultModel: 'gemini-2.5-flash' },
  { id: 'groq', label: 'Groq Llama 3.3 (Free API Key)', defaultModel: 'llama-3.3-70b-versatile' },
  { id: 'openai', label: 'OpenAI ChatGPT', defaultModel: 'gpt-4o-mini' },
  { id: 'claude', label: 'Anthropic Claude', defaultModel: 'claude-haiku-4-5' }
];

async function directBrowserCloudCall({ provider, model, apiKey, systemPrompt, userPrompt, temperature, maxTokens }) {
  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens }
      })
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error?.message || `Gemini HTTP ${r.status}`);
    return j.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }
  if (provider === 'openai' || provider === 'groq') {
    const endpoint = provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: model || (provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini'),
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
        temperature,
        max_tokens: maxTokens
      })
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error?.message || `${provider} HTTP ${r.status}`);
    return j.choices?.[0]?.message?.content || '';
  }
  throw new Error('Claude requires your Apps Script bridge (re-deploy Code.gs once)');
}

export async function runLLMCompletion({
  systemPrompt,
  userPrompt,
  temperature = 0.2,
  maxTokens = 350,
  preferredModelId = 'smart-0mb',
  aiContext = {},
  onProgress
}) {
  const { online = true, cloud = {}, cloudProxy = null } = aiContext || {};
  const wantCloud = online && !cloud.offlineOnly && cloud.provider && cloud.provider !== 'none' &&
    (cloud.serverConfigured || cloud.apiKey);

  let cloudErr = '';
  if (wantCloud) {
    try {
      const overrideConfig = (!cloud.serverConfigured && cloud.apiKey)
        ? { provider: cloud.provider, model: cloud.model, apiKey: cloud.apiKey }
        : (cloud.apiKey && cloud.storageMode === 'phone' ? { provider: cloud.provider, model: cloud.model, apiKey: cloud.apiKey } : null);

      if (cloudProxy) {
        try {
          const res = await cloudProxy({ systemPrompt, userPrompt, temperature, maxTokens, overrideConfig });
          if (res?.text) {
            const label = res.provider === 'openai' ? 'ChatGPT' : res.provider === 'claude' ? 'Claude' : res.provider === 'groq' ? 'Groq' : 'Gemini';
            return { text: res.text, engine: `${label} (${res.model || cloud.model})` };
          }
        } catch (proxyErr) {
          if (String(proxyErr.message || '').includes('Unknown POST action') && cloud.apiKey) {
            const txt = await directBrowserCloudCall({
              provider: cloud.provider,
              model: cloud.model,
              apiKey: cloud.apiKey,
              systemPrompt,
              userPrompt,
              temperature,
              maxTokens
            });
            if (txt) return { text: txt.trim(), engine: `${cloud.provider.toUpperCase()} (${cloud.model})` };
          }
          throw proxyErr;
        }
      } else if (cloud.apiKey) {
        const txt = await directBrowserCloudCall({
          provider: cloud.provider,
          model: cloud.model,
          apiKey: cloud.apiKey,
          systemPrompt,
          userPrompt,
          temperature,
          maxTokens
        });
        if (txt) return { text: txt.trim(), engine: `${cloud.provider.toUpperCase()} (${cloud.model})` };
      }
    } catch (err) {
      cloudErr = err?.message || 'Cloud AI failed';
    }
  }

  if (preferredModelId && preferredModelId !== 'smart-0mb') {
    try {
      const engine = await loadWebLLM(preferredModelId, onProgress);
      const res = await engine.chat.completions.create({
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
        temperature,
        max_tokens: maxTokens
      });
      const content = res?.choices?.[0]?.message?.content?.trim();
      if (content) return { text: content, engine: `Local LLM (${preferredModelId.split('-')[0]})` };
    } catch (err) {
      if (!cloudErr) cloudErr = err?.message || 'Local LLM unavailable';
    }
  }

  return { text: '', engine: 'Instant Smart AI (0 MB)', warning: cloudErr };
}

// ============================================================================
// Hybrid Parser: Cloud AI -> WebLLM -> Instant Smart AI (0 MB)
// ============================================================================

function normalizeParsedItem(parsed, rawChunk, meta, defaults, engineLabel) {
  const baseline = smartParseNote(rawChunk, meta, defaults);
  const projStr = String(parsed?.project || '').toLowerCase();
  const validProj = (meta.projects || []).find(p => p.toLowerCase() === projStr)
    || (projStr ? (meta.projects || []).find(p => p.toLowerCase().includes(projStr.slice(0, 8))) : null)
    || baseline.project;

  const validStatus = (meta.statuses || []).find(s => s.toLowerCase() === String(parsed?.status || '').toLowerCase())
    || baseline.status;

  const validRole = (meta.roles || []).find(r => r.toLowerCase() === String(parsed?.role || '').toLowerCase())
    || baseline.role;

  const pillar = (meta.pillars || []).find(x => x.project === validProj && x.pillar.toLowerCase() === String(parsed?.pillar || '').toLowerCase())?.pillar
    || pickPillar(rawChunk, validProj, meta.pillars || [])
    || baseline.pillar;

  return {
    engine: engineLabel,
    confidence: 'high',
    suggestedKind: baseline.suggestedKind,
    description: cleanDescription(parsed?.description || baseline.description),
    project: validProj,
    pillar,
    status: validStatus,
    role: validRole,
    raisedBy: String(parsed?.raisedBy ?? baseline.raisedBy ?? '').trim(),
    input: String(parsed?.input ?? baseline.input ?? '').trim(),
    action: String(parsed?.action ?? baseline.action ?? '').trim(),
    output: String(parsed?.output ?? baseline.output ?? '').trim(),
    remarks: String(parsed?.remarks ?? baseline.remarks ?? '').trim()
  };
}

export async function parseNoteWithAI(rawText, meta, defaults = {}, preferredModelId = 'smart-0mb', onProgress, aiContext = {}) {
  const baseline = smartParseNote(rawText, meta, defaults);
  const projectList = (meta.projects || []).map((p, i) => `${i + 1}. ${p}`).join('\n');
  const statuses = (meta.statuses || []).join(', ');
  const roles = (meta.roles || []).join(', ');

  const systemPrompt =
    'Extract structured work-log JSON from a short note. Return ONLY valid JSON with keys: ' +
    'description, project, pillar, status, role, raisedBy, input, action, output, remarks. ' +
    'Pick project EXACTLY from the provided list, status from statuses, role from roles.';
  const userPrompt =
    `Note: "${rawText}"\n\nProjects:\n${projectList}\n\nStatuses: ${statuses}\nRoles: ${roles}\n\nJSON:`;

  const llm = await runLLMCompletion({
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 280,
    preferredModelId,
    aiContext,
    onProgress
  });

  if (!llm.text) {
    return llm.warning ? { ...baseline, warning: llm.warning } : baseline;
  }

  try {
    const jsonMatch = llm.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return baseline;
    const parsed = JSON.parse(jsonMatch[0]);
    return normalizeParsedItem(parsed, rawText, meta, defaults, llm.engine);
  } catch {
    return baseline;
  }
}

// ============================================================================
// Offline AI Reports: Daily Summary & Weekly Manager Report
// ============================================================================

export function buildSmartReport(kind, { entries = [], openTasks = [], habits = [], habitLogs = [], todayStr }) {
  const todayLogs = entries.filter(e => e.date === todayStr);
  const targetLogs = kind === 'daily' ? todayLogs : entries;

  const byProject = {};
  let doneCount = 0;
  let openCount = 0;

  for (const e of targetLogs) {
    const proj = e.project || 'General';
    if (!byProject[proj]) byProject[proj] = [];
    byProject[proj].push(e);
    if (/^done/i.test(e.status || '')) doneCount++;
    else openCount++;
  }

  const lines = [];
  if (kind === 'daily') {
    lines.push(`Daily Work Summary (${todayStr})`);
    lines.push(`Logged: ${todayLogs.length} · Completed: ${doneCount} · Open/Follow-up: ${openCount}`);
  } else {
    lines.push(`Weekly Project Update (ending ${todayStr})`);
    lines.push(`Total entries: ${targetLogs.length} · Completed: ${doneCount} · Open items across sheet: ${openTasks.length}`);
  }
  lines.push('');

  const projNames = Object.keys(byProject);
  if (!projNames.length) {
    lines.push(kind === 'daily' ? 'No work log entries recorded yet for today.' : 'No entries recorded in the last 7 days.');
  } else {
    for (const proj of projNames) {
      lines.push(`* ${proj} (${byProject[proj].length})`);
      for (const item of byProject[proj].slice(0, 8)) {
        const tag = item.status ? `[${item.status}] ` : '';
        const rem = item.remarks ? ` -> ${item.remarks}` : '';
        lines.push(`  - ${tag}${item.desc || item.description}${rem}`);
      }
    }
  }

  if (kind === 'daily' && habits.length) {
    const doneIds = new Set(habitLogs.filter(l => l.date === todayStr && l.done).map(l => l.habitId));
    const doneHabits = habits.filter(h => doneIds.has(h.id)).map(h => h.name);
    lines.push('');
    lines.push(`Habits (${doneHabits.length}/${habits.length}): ${doneHabits.length ? doneHabits.join(', ') : 'None checked yet'}`);
  }

  if (kind === 'weekly' && openTasks.length) {
    lines.push('');
    lines.push(`Top Pending / Blocked Items (${Math.min(6, openTasks.length)} of ${openTasks.length}):`);
    for (const t of openTasks.slice(0, 6)) {
      lines.push(`  - [${t.id}] ${t.project}: ${t.desc} (${t.status})`);
    }
  }

  return lines.join('\n');
}

export async function generateReportWithAI(kind, payload, preferredModelId = 'smart-0mb', aiContext = {}) {
  const deterministic = buildSmartReport(kind, payload);
  const llm = await runLLMCompletion({
    systemPrompt: 'Polish this structured work report into a concise, executive-ready update with bullet points by project. Keep every fact accurate and do not invent tasks.',
    userPrompt: deterministic,
    temperature: 0.2,
    maxTokens: 420,
    preferredModelId,
    aiContext
  });
  return {
    text: llm.text || deterministic,
    engine: llm.text ? llm.engine : 'Instant Smart AI (0 MB)',
    warning: llm.warning || ''
  };
}

// ============================================================================
// Batch Multi-Entry Splitter
// ============================================================================

export function splitBatchNotes(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return [];
  const rawChunks = text
    .split(/(?:\r?\n|;|\.\s+(?=(?:also|then|and\s+also|next|later)\b))/i)
    .map(s => s.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter(s => s.length >= 6);

  if (rawChunks.length <= 1) return [text];
  return rawChunks.slice(0, 8);
}

export async function parseBatchNotesWithAI(rawText, meta, defaults = {}, preferredModelId = 'smart-0mb', onProgress, aiContext = {}) {
  const chunks = splitBatchNotes(rawText);
  // If multi-item AND Cloud AI is active, parse all items in 1 single API call
  const cloud = aiContext?.cloud || {};
  const canSingleCloudBatch = chunks.length > 1 && aiContext?.online && !cloud.offlineOnly &&
    cloud.provider && cloud.provider !== 'none' && (cloud.serverConfigured || cloud.apiKey);

  if (canSingleCloudBatch) {
    const projectList = (meta.projects || []).map((p, i) => `${i + 1}. ${p}`).join('\n');
    const statuses = (meta.statuses || []).join(', ');
    const roles = (meta.roles || []).join(', ');
    const llm = await runLLMCompletion({
      systemPrompt: 'Split the input note into a JSON array of work-log objects. Each object must have: description, project, pillar, status, role, raisedBy, input, action, output, remarks. Return ONLY a JSON array.',
      userPrompt: `Input:\n"${rawText}"\n\nProjects:\n${projectList}\n\nStatuses: ${statuses}\nRoles: ${roles}\n\nJSON array:`,
      temperature: 0.1,
      maxTokens: 650,
      preferredModelId,
      aiContext,
      onProgress
    });
    if (llm.text) {
      try {
        const arrMatch = llm.text.match(/\[[\s\S]*\]/);
        if (arrMatch) {
          const arr = JSON.parse(arrMatch[0]);
          if (Array.isArray(arr) && arr.length) {
            const items = arr.slice(0, 8).map((obj, idx) =>
              normalizeParsedItem(obj, chunks[idx] || obj.description || rawText, meta, defaults, llm.engine)
            );
            return { items, isBatch: items.length > 1 };
          }
        }
      } catch { /* fall back to chunk-by-chunk */ }
    }
  }

  const items = [];
  for (const chunk of chunks) {
    items.push(await parseNoteWithAI(chunk, meta, defaults, preferredModelId, onProgress, aiContext));
  }
  return { items, isBatch: items.length > 1 };
}

// ============================================================================
// Hybrid AI Q&A ("Ask AI" over Logs, Open Tasks, Notes, Habits & Check-ins)
// ============================================================================

export async function answerQuestionOffline(question, ctx, preferredModelId = 'smart-0mb', aiContext = {}) {
  const q = String(question || '').trim();
  if (!q) return { answer: 'Ask anything about your logs, open tasks, follow-ups, notes, or habits.', engine: 'Instant Smart AI (0 MB)' };

  const ql = q.toLowerCase();
  const qTokens = tokenize(q);
  const { entries = [], openTasks = [], notes = [], habits = [], habitLogs = [], checkins = [], finance = [], goals = [], todayStr = '' } = ctx || {};

  const hits = [];

  for (const e of entries) {
    const text = `${e.id || ''} ${e.date || ''} ${e.project || ''} ${e.status || ''} ${e.desc || e.description || ''} ${e.remarks || ''}`;
    const tl = text.toLowerCase();
    let score = 0;
    for (const tok of qTokens) if (tl.includes(tok)) score += 3;
    if (ql.includes('today') && e.date === todayStr) score += 5;
    if (ql.includes('week') && e.date) score += 2;
    if ((ql.includes('done') || ql.includes('completed')) && /^done/i.test(e.status || '')) score += 2;
    if (score > 0 || (qTokens.length === 0 && e.date === todayStr)) {
      hits.push({ kind: 'Log', score, date: e.date || '', title: `[${e.id || 'QUEUED'}] ${e.project}: ${e.desc || e.description} (${e.status})` });
    }
  }

  for (const t of openTasks) {
    const text = `${t.id || ''} ${t.project || ''} ${t.status || ''} ${t.desc || ''} ${t.remarks || ''} ${t.raisedBy || ''}`;
    const tl = text.toLowerCase();
    let score = 0;
    for (const tok of qTokens) if (tl.includes(tok)) score += 4;
    if (/\b(pending|open|waiting|follow|blocked|todo|focus|priority)\b/i.test(ql)) score += 3;
    if (score > 0) {
      hits.push({ kind: 'Open Task', score, date: t.date || '', title: `[${t.id}] ${t.project}: ${t.desc} (${t.status}${t.remarks ? ' · ' + t.remarks : ''})` });
    }
  }

  for (const n of notes) {
    const text = `${n.category || ''} ${n.project || ''} ${n.title || ''} ${n.content || ''}`;
    const tl = text.toLowerCase();
    let score = 0;
    for (const tok of qTokens) if (tl.includes(tok)) score += 3;
    if (/\b(note|notes|idea|ideas|personal)\b/i.test(ql)) score += 3;
    if (score > 0) {
      hits.push({ kind: 'Note', score, date: n.date || '', title: `${n.title || n.category}: ${n.content.slice(0, 120)}` });
    }
  }

  for (const f of finance) {
    const text = `${f.type || ''} ${f.category || ''} ${f.mode || ''} ${f.note || ''}`;
    const tl = text.toLowerCase();
    let score = 0;
    for (const tok of qTokens) if (tl.includes(tok)) score += 3;
    if (/\b(spend|spent|expense|expenses|income|money|budget|salary|stipend|invest|rupee|rs|inr)\b/i.test(ql)) score += 4;
    if (score > 0) {
      hits.push({ kind: f.type || 'Finance', score, date: f.date || '', title: `₹${f.amount} · ${f.category} (${f.mode}) — ${f.note || 'No note'}` });
    }
  }

  for (const g of goals) {
    const text = `${g.type || ''} ${g.category || ''} ${g.title || ''} ${g.status || ''} ${g.notes || ''}`;
    const tl = text.toLowerCase();
    let score = 0;
    for (const tok of qTokens) if (tl.includes(tok)) score += 4;
    if (/\b(goal|goals|milestone|milestones|target|progress)\b/i.test(ql)) score += 4;
    if (score > 0) {
      hits.push({ kind: g.type || 'Goal', score, date: g.targetDate || '', title: `${g.title} — ${g.progress}% (${g.status})` });
    }
  }

  hits.sort((a, b) => b.score - a.score);
  const topHits = hits.slice(0, 10);

  const lines = [];
  if (/\b(habit|streak|check-?in|mood|energy)\b/i.test(ql) || !topHits.length) {
    if (habits.length) {
      const doneIds = new Set(habitLogs.filter(l => l.date === todayStr && l.done).map(l => l.habitId));
      const doneNames = habits.filter(h => doneIds.has(h.id)).map(h => h.name);
      lines.push(`Habits today (${doneNames.length}/${habits.length}): ${doneNames.length ? doneNames.join(', ') : 'None checked yet'}.`);
    }
    const todayCi = checkins.find(c => c.date === todayStr);
    if (todayCi) {
      lines.push(`Today's check-in: Mood ${todayCi.mood || '-'}/5, Energy ${todayCi.energy || '-'}/5.`);
    }
  }

  if (/\b(spend|spent|expense|income|money|budget|salary|stipend|invest|saving)\b/i.test(ql)) {
    const ym = todayStr.slice(0, 7);
    const mFin = finance.filter(f => (f.date || '').startsWith(ym));
    const inc = mFin.filter(f => f.type === 'Income').reduce((s, f) => s + Number(f.amount || 0), 0);
    const exp = mFin.filter(f => f.type === 'Expense').reduce((s, f) => s + Number(f.amount || 0), 0);
    const inv = mFin.filter(f => f.type === 'Investment').reduce((s, f) => s + Number(f.amount || 0), 0);
    lines.push(`This month (${ym}): Income ₹${inc.toLocaleString('en-IN')} · Expense ₹${exp.toLocaleString('en-IN')} · Invested ₹${inv.toLocaleString('en-IN')} · Net ₹${(inc - exp).toLocaleString('en-IN')}.`);
  }

  if (topHits.length) {
    lines.push(`Found ${topHits.length} matching item${topHits.length === 1 ? '' : 's'}:`);
    for (const h of topHits) {
      lines.push(`• [${h.kind}${h.date ? ' · ' + h.date : ''}] ${h.title}`);
    }
  } else {
    // Provide latest snapshot context for Cloud/Local LLM reasoning
    const snapLogs = entries.slice(0, 6).map(e => `• [Log · ${e.date || ''}] ${e.project}: ${e.desc || e.description} (${e.status})`);
    const snapTasks = openTasks.slice(0, 6).map(t => `• [Open · ${t.id}] ${t.project}: ${t.desc} (${t.status})`);
    if (snapLogs.length || snapTasks.length) {
      lines.push('Recent context:');
      lines.push(...snapLogs, ...snapTasks);
    } else if (!lines.length) {
      lines.push('No logs, tasks, or notes cached yet. Log an entry or tap Sync in Settings.');
    }
  }

  const grounded = lines.join('\n');

  const llm = await runLLMCompletion({
    systemPrompt: 'You are Dipraj’s Work Log AI assistant. Answer concisely and practically using ONLY the provided records. Keep Task IDs accurate and do not invent tasks.',
    userPrompt: `Today is ${todayStr}.\nQuestion: ${q}\n\nRecords:\n${grounded}`,
    temperature: 0.2,
    maxTokens: 320,
    preferredModelId,
    aiContext
  });

  if (llm.text) {
    return { answer: llm.text, engine: llm.engine };
  }
  return {
    answer: topHits.length ? grounded : 'No exact keyword matches in offline cache.\n\n' + grounded,
    engine: 'Instant Smart AI (0 MB)',
    warning: llm.warning || ''
  };
}

// ============================================================================
// Follow-Up Message Drafter
// ============================================================================

export async function draftFollowUpMessage(task, preferredModelId = 'smart-0mb', aiContext = {}) {
  const person = (task.raisedBy && !/dipraj/i.test(task.raisedBy))
    ? task.raisedBy
    : ((task.remarks || '').match(/\b([A-Z][a-z]{2,15}(?:\s+(?:sir|ma'am|mam|ji))?)/)?.[1] || 'there');
  const projShort = String(task.project || '').split(' - ')[0].split(' (')[0];
  const fallbackMsg =
    `Hi ${person}, quick follow-up on ${projShort}: "${task.desc}"` +
    `${task.remarks ? ` (${task.remarks})` : ''}. Could you please share an update when convenient?`;

  const llm = await runLLMCompletion({
    systemPrompt: 'Write a short, polite, clear 2-line WhatsApp follow-up message for this work item. Output only the message text.',
    userPrompt: `Project: ${task.project}\nTask: ${task.desc}\nRemarks: ${task.remarks || 'none'}\nPerson: ${person}`,
    temperature: 0.3,
    maxTokens: 140,
    preferredModelId,
    aiContext
  });

  return {
    message: llm.text || fallbackMsg,
    engine: llm.text ? llm.engine : 'Instant Smart AI (0 MB)',
    warning: llm.warning || ''
  };
}

// ============================================================================
// Universal SuperApp Capture (Work Log | Finance | Goal/Milestone | Note)
// ============================================================================

export function smartParseFinance(rawText, today = '') {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const amtMatch = text.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, '')) : 0;

  let type = 'Expense';
  if (/\b(received|earned|salary|stipend|income|credited|got\s+paid|refund|freelance|bonus)\b/i.test(lower)) {
    type = 'Income';
  } else if (/\b(invested|sip|mutual\s*fund|fd|stocks|nps|ppf|gold|savings)\b/i.test(lower)) {
    type = 'Investment';
  }

  let category = type === 'Income' ? 'Salary / Stipend' : type === 'Investment' ? 'SIP / Savings' : 'Other';
  if (type === 'Expense') {
    if (/\b(uber|ola|auto|cab|metro|train|bus|petrol|fuel|flight|travel|rickshaw|rapido)\b/i.test(lower)) category = 'Transport';
    else if (/\b(lunch|dinner|breakfast|coffee|tea|chai|zomato|swiggy|food|snack|grocery|groceries|meal|restaurant)\b/i.test(lower)) category = 'Food & Dining';
    else if (/\b(rent|wifi|internet|recharge|electricity|bill|gas|water|broadband|mobile)\b/i.test(lower)) category = 'Bills & Rent';
    else if (/\b(amazon|flipkart|clothes|shoes|shirt|shopping|order|gadget)\b/i.test(lower)) category = 'Shopping';
    else if (/\b(doctor|medicine|pharmacy|gym|health|medical|protein)\b/i.test(lower)) category = 'Health';
    else if (/\b(course|book|udemy|chatgpt|claude|gemini|software|domain|hosting)\b/i.test(lower)) category = 'Learning & Tools';
  } else if (type === 'Income') {
    if (/\b(freelance|client|consulting)\b/i.test(lower)) category = 'Freelance';
    else if (/\b(refund|cashback)\b/i.test(lower)) category = 'Refund / Cashback';
  }

  let mode = 'UPI';
  if (/\b(cash)\b/i.test(lower)) mode = 'Cash';
  else if (/\b(card|credit|debit)\b/i.test(lower)) mode = 'Card';
  else if (/\b(bank|neft|imps|transfer|account)\b/i.test(lower)) mode = 'Bank';

  return {
    kind: 'finance',
    type,
    amount,
    category,
    mode,
    date: today,
    note: cleanDescription(text),
    engine: 'Instant Smart AI (0 MB)'
  };
}

export function smartParseGoal(rawText) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const isMilestone = /\b(milestone|achieved|completed|crossed|won|reached|hit)\b/i.test(lower) && !/^goal:/i.test(lower);
  let category = 'Career';
  if (/\b(save|lakhs?|crore|rupee|₹|invest|salary|income|debt|budget)\b/i.test(lower)) category = 'Finance';
  else if (/\b(run|kg|gym|workout|health|weight|sleep|meditat)\b/i.test(lower)) category = 'Health';
  else if (/\b(learn|course|cert|python|sql|power bi|book|read)\b/i.test(lower)) category = 'Learning';
  else if (/\b(home|family|trip|personal|travel)\b/i.test(lower)) category = 'Personal';

  const title = text.replace(/^(goal|milestone)\s*[:\-]\s*/i, '').trim();
  return {
    kind: 'goal',
    type: isMilestone ? 'Milestone' : 'Goal',
    category,
    title: cleanDescription(title),
    progress: isMilestone ? 100 : 0,
    status: isMilestone ? 'Achieved' : 'Active',
    engine: 'Instant Smart AI (0 MB)'
  };
}

export async function classifyUniversalCapture(rawText, meta, defaults = {}, preferredModelId = 'smart-0mb', onProgress, aiContext = {}, today = '') {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();

  // Heuristic fast-path detection
  const looksFinance = /^(expense|income|spent|paid|bought|received|invested)\b/i.test(lower) ||
    (/(?:₹|rs\.?|inr)\s*\d+/i.test(lower) && /\b(spent|paid|bought|uber|ola|lunch|dinner|bill|rent|received|stipend|salary|sip|invested|chai|coffee|auto|cab)\b/i.test(lower)) ||
    (/\b(spent|paid|received|invested)\s+\d+/i.test(lower));

  const looksGoal = /^(goal|milestone)\s*[:\-]/i.test(lower);

  if (looksFinance) {
    const fin = smartParseFinance(text, today);
    const llm = await runLLMCompletion({
      systemPrompt: 'Extract finance transaction JSON: { type: "Expense"|"Income"|"Investment", amount: number, category: string, mode: "UPI"|"Card"|"Cash"|"Bank", note: string }. Return ONLY JSON.',
      userPrompt: text,
      temperature: 0.1,
      maxTokens: 120,
      preferredModelId,
      aiContext,
      onProgress
    });
    if (llm.text) {
      try {
        const m = llm.text.match(/\{[\s\S]*\}/);
        if (m) {
          const p = JSON.parse(m[0]);
          return { ...fin, ...p, amount: Number(p.amount) || fin.amount, kind: 'finance', engine: llm.engine };
        }
      } catch { /* keep deterministic */ }
    }
    return fin;
  }

  if (looksGoal) {
    return smartParseGoal(text);
  }

  const batch = await parseBatchNotesWithAI(text, meta, defaults, preferredModelId, onProgress, aiContext);
  if (!batch.isBatch && batch.items[0]?.suggestedKind === 'note') {
    return { kind: 'note', data: batch.items[0], engine: batch.items[0].engine };
  }
  return { kind: 'worklog', batch };
}

export async function polishResumeBulletWithAI(bulletText, roleContext = '', preferredModelId = 'smart-0mb', aiContext = {}) {
  const clean = cleanDescription(bulletText);
  const llm = await runLLMCompletion({
    systemPrompt: 'Rewrite this resume bullet to be concise, ATS-friendly, impact-driven, starting with a strong action verb and preserving all numbers accurately. Return ONLY the improved single bullet text without quotes.',
    userPrompt: `Role context: ${roleContext}\nBullet: ${clean}`,
    temperature: 0.25,
    maxTokens: 140,
    preferredModelId,
    aiContext
  });
  return {
    text: llm.text ? llm.text.replace(/^[-•*]\s*/, '').trim() : clean,
    engine: llm.text ? llm.engine : 'Instant Smart AI (0 MB)',
    warning: llm.warning || ''
  };
}
