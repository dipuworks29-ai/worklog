// Dipraj OS v3.0 - Calm Life & Work SuperApp + Web Studio
import {
  AI_MODELS,
  CLOUD_PROVIDERS,
  answerQuestionOffline,
  classifyUniversalCapture,
  clearLLMCache,
  draftFollowUpMessage,
  generateReportWithAI,
  getLoadedModelId,
  getStorageInfo,
  importTrainedMemory,
  isWebGPUAvailable,
  learnFromEntry,
  loadWebLLM,
  polishResumeBulletWithAI,
  runLLMCompletion,
  seedMemoryFromSheet
} from './ai-engine.js';

const $ = id => document.getElementById(id);

const store = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem('wl.' + k);
      return v === null ? d : JSON.parse(v);
    } catch { return d; }
  },
  set: (k, v) => localStorage.setItem('wl.' + k, JSON.stringify(v))
};

const FALLBACK = {
  projects: [
    'SFIC - Seva First Innovation Challenge',
    'Saksham Skill Census (H-West, Mumbai Suburban)',
    'Dharavi - DLTP & Employer Survey (NMDPL / Adani)',
    'Custom Intelligence & Real-Estate Data (Lodha, Vida)',
    'ARC Platform & Tech Coordination',
    'MSSU / RTMSSU Programmes (CMYKPY, RAMP, NAVYAM, PMKUVA)',
    'Dr. Babasaheb Ambedkar Essay Competition',
    'AI Calling & Data Procurement',
    'CEO Office - Investor Outreach & Brand',
    'Team, Interns, Admin & Events',
    'Personal Notes'
  ],
  pillars: [],
  statuses: ['Done', 'In progress', 'Open', 'Blocked', 'Info', 'Note'],
  roles: [
    'Assigned to Dipraj',
    'Sent by Dipraj (update / report / file)',
    'Self-initiated by Dipraj',
    'Raised / followed up by Dipraj',
    'Team task (Dipraj involved)',
    'Other team member',
    'Project event / decision',
    'Personal note'
  ]
};

const DEFAULT_RESUME = {
  name: 'DIPRAJ MANDAGE',
  headline: 'Operations Lead & Business Analyst | Data Pipelines · AI Workflows · Strategy Execution',
  contact: '+91 8483031523 | Prabhadevi, Mumbai | dipraj4510@gmail.com | linkedin.com/in/diprajmandage',
  summary: 'Results-driven Operations Lead and Business Analyst (MBA in Business Analytics, RTMSSU) scaling AI-enabled data pipelines, large-scale government & enterprise analytics, and multi-city field operations at Sapio Analytics. Delivered 19.9M+ city-level intelligence records, automated AI evaluation for 58,000+ essays, audited 54,500+ census households, and executed 1,400+ tracked deliverables.',
  expBullets: [
    'Saksham Skill Census (H-West, DSDEEGC): Operated daily area-coverage pipelines & data audits across 54,568+ households (56,511 mapped, 2,977 societies, 141 localities), processing up to 25,529 rows/file and tracking 2,000+ enrollments.',
    'Seva First Innovation Challenge (Govt. of Maharashtra, 4 States/UTs): Led tech & ops execution across 632 deliverables (sevainnovationchallenge.in, AI evaluation, jury shortlisting, billing).',
    'Dr. Babasaheb Ambedkar Essay Competition (DVET): Directed AI-assisted evaluation pipeline for 58,069 essay PDFs (eligibility filtering, OCR, rubric scoring, ranking dashboards, certificates).',
    'Custom Intelligence & Real-Estate Data (Lodha, Vida): Delivered person-level intelligence datasets across Mumbai (3.7M rows), Bangalore (6.23M rows), and Pune (~10M rows), plus electoral-roll OCR.',
    'Dharavi DLTP & MSME Employer Survey (NMDPL / Adani): Built SOP cleaning pipelines, master dataset, and final client dashboard covering 1,010 MSME employers.',
    'Govt. Skill Programmes & Job Fairs (Curion / PM SHRI, MSSU, MahaSwayam): Managed 120 trainers across CSN Division (96% coverage, 93% attendance) and enabled 300+ placements at Dharavi Job Fair.'
  ].join('\n'),
  otherExp: [
    'Residence Manager | Stanza Living, Bangalore | Jun 2023 – Feb 2024 | Analyzed micro-market ops across 3,000+ residents, standardized cluster SOPs, resolved escalations.',
    'Industrial Trainee | Indian Hotels Company Limited (Taj), Goa | Dec 2021 – May 2022 | Supported 5-star bakery ops, inventory control, and SOP quality assurance.'
  ].join('\n'),
  education: [
    'Ratan Tata Maharashtra State Skills University (RTMSSU), Kharghar — MBA in Business Analytics (2024–2026 | CGPA: 8.1)',
    'IHMCT Goa — B.Sc. in Hospitality & Hotel Administration (2020–2023 | 73%)',
    'The New College, Kolhapur — HSC Science (2018–2020 | 70%)'
  ].join('\n'),
  skills: [
    'Data & Analytics: Python (Pandas), SQL, Advanced Excel, Power BI, Tableau, Data Auditing, ETL Pipelines, Regression & ARIMA',
    'AI & Automation: LLM Workflows (Gemini, Groq, Claude, WebGPU), OCR Pipelines, AI Rubric Scoring, Google Apps Script, Offline-First PWA',
    'Operations & Tools: MIS Architecture, Stakeholder Management, Google Workspace, Microsoft 365, Notion, ClickUp'
  ].join('\n'),
  projects: [
    'Dipraj OS / Work Log AI: Offline-first SuperApp PWA with Google Sheets sync, voice logging, personal finance, goals & hybrid Cloud/WebGPU AI.',
    'Analytics Portfolio: MahaSwayam job-fair pipelines, ARIMA ice-cream forecasting, taxi-fare regression, and Zomato EDA.'
  ].join('\n'),
  awards: [
    '1st Prize — National Essay Competition on Ekta Divas (Ministry of Culture, Govt. of India)',
    '1st Place — College Case Study Analysis | 2nd Place — Business Quiz | 3rd Place — Taj Millet Baking Competition',
    'Certifications: IT Specialist Databases (Certiport, Jun 2025) · Data Science & Analytics (HP LIFE) · Intro to Data Analytics (Microsoft) · Python & Excel (Udemy)'
  ].join('\n')
};

// ============================================================================
// Helpers & Theme
// ============================================================================

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(toast.h);
  toast.h = setTimeout(() => { t.style.display = 'none'; }, 2800);
}

function todayStr() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function shiftDate(ymd, delta) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fmtINR(n) {
  return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
}

function fillSelect(sel, items, value) {
  sel.innerHTML = items.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (value && items.includes(value)) sel.value = value;
}

function statusPillClass(status) {
  const s = String(status || '').toLowerCase();
  if (s.startsWith('done') || s === 'achieved' || s === 'income') return 'done';
  if (s.includes('progress')) return 'prog';
  if (s.includes('block') || s === 'expense') return 'blk';
  return 'open';
}

function shortProj(name) {
  return String(name || '').split(' - ')[0].split(' (')[0].slice(0, 22);
}

const PROJ_COLORS = ['#e06d3b', '#2563eb', '#059669', '#7c3aed', '#db2777', '#0891b2', '#d97706', '#4f46e5'];
function projColor(name) {
  let h = 0;
  const s = String(name || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PROJ_COLORS[h % PROJ_COLORS.length];
}

function meta() {
  const m = store.get('meta', FALLBACK);
  return {
    ...FALLBACK,
    ...m,
    projects: (m.projects && m.projects.length) ? m.projects : FALLBACK.projects,
    statuses: (m.statuses && m.statuses.length) ? m.statuses : FALLBACK.statuses,
    roles: (m.roles && m.roles.length) ? m.roles : FALLBACK.roles,
    pillars: m.pillars || []
  };
}

function getAiContext() {
  const localCloud = store.get('cloudAI', {});
  const serverCfg = store.get('serverAiConfig', {});
  const provider = localCloud.provider || serverCfg.provider || 'none';
  const model = localCloud.model || serverCfg.model || '';
  return {
    online: navigator.onLine,
    cloud: {
      provider,
      model,
      apiKey: localCloud.apiKey || '',
      storageMode: localCloud.storageMode || 'account',
      serverConfigured: Boolean(serverCfg.configured && (!localCloud.provider || localCloud.provider === serverCfg.provider))
    },
    cloudProxy: payload => api('POST', null, { action: 'ai', ...payload })
  };
}

function flashAiFields(ids) {
  ids.forEach(id => {
    const el = $(id);
    if (!el) return;
    el.classList.add('ai-flash');
    setTimeout(() => el.classList.remove('ai-flash'), 1400);
  });
}

function applyTheme() {
  const d = store.get('defaults', {});
  const palette = d.palette || 'sand';
  const mode = d.theme || 'light';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = palette === 'midnight' || mode === 'dark' || (mode === 'auto' && prefersDark);
  document.documentElement.setAttribute('data-palette', palette);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

  const metaColors = { sand: '#faf7f2', minimal: '#fafafa', aurora: '#f2f8f5', ocean: '#f0f5fc', midnight: '#080c15' };
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', dark ? '#0c111b' : (metaColors[palette] || '#faf7f2'));

  const hr = new Date().getHours();
  $('hdrGreeting').textContent = hr < 12 ? 'Good morning, Dipraj' : hr < 17 ? 'Good afternoon, Dipraj' : 'Good evening, Dipraj';
  if ($('hsTitle')) {
    $('hsTitle').textContent = hr < 12 ? 'Take a calm morning breath' : hr < 17 ? 'Steady & mindful afternoon' : 'Wind down & capture your wins';
  }
}
if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

// ============================================================================
// Headspace Breathing Guide + Duolingo Streak / XP + Confetti Engine
// ============================================================================

let breatheTimer = null;
$('btnBreathe').addEventListener('click', () => {
  if (breatheTimer) {
    clearInterval(breatheTimer);
    breatheTimer = null;
    $('hsOrb').classList.remove('breathing');
    $('breatheCue').style.display = 'none';
    $('btnBreathe').textContent = '☀ 1-Min Calm Breathe';
    return;
  }
  $('hsOrb').classList.add('breathing');
  $('breatheCue').style.display = 'block';
  $('btnBreathe').textContent = '■ Stop Breathing';
  const cues = ['Breathe in slowly (4s)…', 'Hold gently…', 'Breathe out slowly (4s)…', 'Rest & reset…'];
  let step = 0;
  $('breatheCue').textContent = cues[0];
  breatheTimer = setInterval(() => {
    step = (step + 1) % cues.length;
    $('breatheCue').textContent = cues[step];
  }, 3000);
  setTimeout(() => {
    if (breatheTimer) $('btnBreathe').click();
  }, 60000);
});

function launchConfetti() {
  const canvas = $('confettiCanvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#F47D31', '#FFCB39', '#58CC02', '#1CB0F6', '#EC4899', '#8B7CFF'];
  const parts = Array.from({ length: 65 }, () => ({
    x: canvas.width * (0.2 + Math.random() * 0.6),
    y: canvas.height * 0.35,
    vx: (Math.random() - 0.5) * 11,
    vy: -Math.random() * 11 - 3,
    size: 5 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * 360,
    vr: (Math.random() - 0.5) * 12
  }));
  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.32;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    frame++;
    if (frame < 75) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(tick);
}

function getAllActiveDatesSet() {
  const set = new Set();
  for (const e of store.get('queue', [])) if (e.date) set.add(e.date);
  for (const f of store.get('finance', [])) if (!f.archived && f.date) set.add(f.date);
  for (const h of store.get('habitLogs', [])) if (h.done && h.date) set.add(h.date);
  for (const n of store.get('notes', [])) if (!n.archived && n.date) set.add(n.date);
  const s = store.get('stats', {}) || {};
  for (const d of (s.last14 || [])) if (d.count > 0 && d.date) set.add(d.date);
  for (const r of (s.recent || [])) if (r.date) set.add(r.date);
  for (const d of (store.get('gamify', {}).activeDates || [])) set.add(d);
  return set;
}

function renderStreakCard() {
  const today = todayStr();
  const activeSet = getAllActiveDatesSet();
  const g = store.get('gamify', { xpTotal: 0, xpDay: today, xpToday: 0, freezes: 2, frozenDates: [] });
  if (g.xpDay !== today) {
    g.xpDay = today;
    g.xpToday = 0;
    store.set('gamify', g);
  }

  // Compute consecutive streak (with automatic 1-day Freeze protection if freezes > 0)
  let streak = 0;
  let freezesLeft = Number(g.freezes ?? 2);
  const frozenSet = new Set(g.frozenDates || []);
  let cur = activeSet.has(today) ? today : shiftDate(today, -1);

  for (let i = 0; i < 365; i++) {
    if (activeSet.has(cur)) {
      streak++;
      cur = shiftDate(cur, -1);
    } else if (frozenSet.has(cur)) {
      streak++;
      cur = shiftDate(cur, -1);
    } else if (freezesLeft > 0 && streak > 0 && activeSet.has(shiftDate(cur, -1))) {
      // Auto-apply streak freeze if user missed exactly 1 day
      freezesLeft--;
      frozenSet.add(cur);
      streak++;
      cur = shiftDate(cur, -1);
    } else {
      break;
    }
  }

  const level = Math.floor((Number(g.xpTotal) || 0) / 150) + 1;
  const dailyGoal = 50;
  const xpToday = Number(g.xpToday) || 0;
  const pct = Math.min(100, Math.round((xpToday / dailyGoal) * 100));

  $('hdrStreakBadge').textContent = `🔥 ${streak}d`;
  $('hdrXpBadge').textContent = `⚡ ${xpToday}/${dailyGoal}`;
  $('duoStreakTitle').textContent = `${streak} Day Streak`;
  $('duoLevelText').textContent = `Level ${level} · ${xpToday} / ${dailyGoal} XP today`;
  $('duoFreezeBadge').textContent = `❄️ ${freezesLeft} Freeze${freezesLeft === 1 ? '' : 's'}`;
  $('duoXpBar').style.width = `${pct}%`;

  // Render 7-day week strip (Mon..Sun or last 7 days ending today)
  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const nodes = [];
  for (let i = -6; i <= 0; i++) {
    const dt = shiftDate(today, i);
    const dObj = new Date(dt + 'T00:00:00');
    const lbl = dayLetters[dObj.getDay()];
    const isDone = activeSet.has(dt);
    const isFrozen = !isDone && frozenSet.has(dt);
    const isToday = dt === today;
    const cls = `${isDone ? 'done' : isFrozen ? 'frozen' : ''} ${isToday ? 'today' : ''}`;
    const icon = isDone ? '🔥' : isFrozen ? '❄️' : (isToday ? '●' : '');
    nodes.push(`<div class="day-node ${cls}" title="${dt}"><div class="day-circle">${icon}</div><span>${lbl}</span></div>`);
  }
  $('weekStreakStrip').innerHTML = nodes.join('');
}

function awardXP(points, label, celebrate = false) {
  const today = todayStr();
  const prevDates = getAllActiveDatesSet();
  const firstToday = !prevDates.has(today);
  const g = store.get('gamify', { xpTotal: 0, xpDay: today, xpToday: 0, freezes: 2, frozenDates: [], activeDates: [] });
  if (g.xpDay !== today) { g.xpDay = today; g.xpToday = 0; }
  const prevTodayXP = g.xpToday;
  g.xpToday += points;
  g.xpTotal = (Number(g.xpTotal) || 0) + points;
  const activeDates = new Set(g.activeDates || []);
  activeDates.add(today);
  g.activeDates = Array.from(activeDates).slice(-60);
  store.set('gamify', g);
  renderStreakCard();

  const hitGoal = prevTodayXP < 50 && g.xpToday >= 50;
  if (celebrate || firstToday || hitGoal) {
    launchConfetti();
    toast(hitGoal ? `🎉 Daily 50 XP Goal hit! +${points} XP` : firstToday ? `🔥 Streak extended! +${points} XP` : `🏆 ${label} +${points} XP`);
  } else {
    toast(`${label} · +${points} XP`);
  }
}

$('hdrStreakBadge').addEventListener('click', () => switchView('home'));
$('hdrXpBadge').addEventListener('click', () => switchView('life', 'focus'));

// ============================================================================
// Apps Script API Client
// ============================================================================

async function api(method, params, body) {
  const s = store.get('settings', {});
  if (!s.url || !s.token) throw new Error('Sign in under Studio > Login & Data first');
  if (method === 'GET') {
    const q = new URLSearchParams({ ...params, token: s.token });
    const r = await fetch(s.url + '?' + q.toString());
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Server error');
    return j;
  }
  const r = await fetch(s.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, token: s.token })
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Server error');
  return j;
}

// ============================================================================
// Home: Story Strip, Glance, Universal Smart Capture & Today's Feed
// ============================================================================

$('storyStrip').addEventListener('click', ev => {
  const btn = ev.target.closest('[data-story]');
  if (!btn) return;
  const s = btn.dataset.story;
  if (s === 'work') switchView('work', 'log');
  else if (s === 'expense') { $('finType').value = 'Expense'; switchView('life', 'money'); $('finAmount').focus(); }
  else if (s === 'income') { $('finType').value = 'Income'; switchView('life', 'money'); $('finAmount').focus(); }
  else if (s === 'goal') { $('goalType').value = 'Goal'; switchView('life', 'goals'); $('goalTitle').focus(); }
  else if (s === 'milestone') { $('goalType').value = 'Milestone'; $('goalProgress').value = 100; switchView('life', 'goals'); $('goalTitle').focus(); }
  else if (s === 'habit') switchView('life', 'focus');
  else if (s === 'resume') switchView('studio', 'resume');
});

document.querySelectorAll('.glance-btn[data-jump]').forEach(btn => {
  btn.addEventListener('click', () => {
    const [v, sub] = btn.dataset.jump.split(':');
    switchView(v, sub);
  });
});

function renderGlance() {
  const today = todayStr();
  const ym = today.slice(0, 7);
  const s = store.get('stats', {}) || {};
  const queuedToday = store.get('queue', []).filter(e => e.date === today).length;
  $('glToday').textContent = Number(s.today || 0) + queuedToday;
  $('glOpen').textContent = applyQueuedTaskUpdates(store.get('openTasks', [])).length || (s.open ?? 0);

  const fin = store.get('finance', []).filter(f => !f.archived && (f.date || '').startsWith(ym));
  const inc = fin.filter(f => f.type === 'Income').reduce((a, b) => a + Number(b.amount || 0), 0);
  const exp = fin.filter(f => f.type === 'Expense').reduce((a, b) => a + Number(b.amount || 0), 0);
  $('glNet').textContent = fmtINR(inc - exp);

  const habits = store.get('habits', []).filter(h => h.active !== false);
  const doneIds = new Set(store.get('habitLogs', []).filter(l => l.date === today && l.done).map(l => l.habitId));
  $('glHabits').textContent = `${habits.filter(h => doneIds.has(h.id)).length}/${habits.length}`;
}

function renderTodayFeed() {
  const today = todayStr();
  $('todayFeedDate').textContent = today;
  const items = [];

  for (const e of store.get('queue', []).filter(x => x.date === today)) {
    items.push({ kind: 'Work (Queued)', title: e.description, sub: `${shortProj(e.project)} · ${e.status}`, color: projColor(e.project) });
  }
  for (const e of (store.get('stats', {})?.recent || []).filter(x => x.date === today)) {
    items.push({ kind: 'Work', title: e.desc, sub: `${e.id} · ${shortProj(e.project)} · ${e.status}`, color: projColor(e.project) });
  }
  for (const f of store.get('finance', []).filter(x => !x.archived && x.date === today)) {
    items.push({ kind: f.type, title: `${fmtINR(f.amount)} — ${f.category}`, sub: `${f.mode}${f.note ? ' · ' + f.note : ''}`, color: f.type === 'Income' ? '#169869' : '#d94343' });
  }
  for (const g of store.get('goals', []).filter(x => !x.archived && (x.completedOn === today || (x.updatedAt || '').startsWith(today)))) {
    items.push({ kind: g.type, title: g.title, sub: `${g.category} · ${g.progress}% (${g.status})`, color: '#7c3aed' });
  }
  for (const n of store.get('notes', []).filter(x => !x.archived && x.date === today)) {
    items.push({ kind: 'Note', title: n.title || n.content.slice(0, 60), sub: n.category, color: '#d98218' });
  }

  $('todayFeed').innerHTML = items.length
    ? items.slice(0, 12).map(it => `
      <div class="item" style="--pcolor:${it.color}">
        <div><b>${esc(it.title)}</b> <span class="pill">${esc(it.kind)}</span></div>
        <small>${esc(it.sub)}</small>
      </div>
    `).join('')
    : '<p class="muted">Nothing logged yet today — capture your first moment above.</p>';
}

// Universal Smart Capture
$('presetChips').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-preset]');
  if (!btn) return;
  const box = $('aiRaw');
  box.value = btn.dataset.preset + box.value;
  box.focus();
});

let pendingSmartRoute = null;

async function runUniversalAI() {
  const raw = $('aiRaw').value.trim();
  if (!raw) return toast('Type or speak something first');
  const btn = $('btnAiFill');
  btn.disabled = true;
  btn.textContent = 'Thinking…';
  $('aiErrBanner').style.display = 'none';
  $('smartRouteCard').style.display = 'none';
  $('batchPreviewCard').style.display = 'none';

  try {
    const d = store.get('defaults', {});
    const res = await classifyUniversalCapture(
      raw,
      meta(),
      { ...d, lastProject: store.get('lastProject', meta().projects[0]) },
      d.aiModel || 'smart-0mb',
      p => { $('aiParseMeta').textContent = p.text || 'Loading AI…'; },
      getAiContext(),
      todayStr()
    );

    if (res.kind === 'finance') {
      pendingSmartRoute = res;
      $('srTitle').textContent = `Detected ${res.type} (${res.engine})`;
      $('srSummary').innerHTML = `<b>${fmtINR(res.amount)}</b> · ${esc(res.category)} · ${esc(res.mode)}<br><span class="muted">${esc(res.note)}</span>`;
      $('smartRouteCard').style.display = 'block';
      $('aiParseMeta').textContent = `${res.engine} · Finance`;
      return;
    }

    if (res.kind === 'goal') {
      pendingSmartRoute = res;
      $('srTitle').textContent = `Detected ${res.type}`;
      $('srSummary').innerHTML = `<b>${esc(res.title)}</b> · ${esc(res.category)} (${res.progress}%)`;
      $('smartRouteCard').style.display = 'block';
      $('aiParseMeta').textContent = `${res.engine} · ${res.type}`;
      return;
    }

    if (res.kind === 'note') {
      pendingSmartRoute = res;
      $('srTitle').textContent = 'Detected Quick Note';
      $('srSummary').textContent = res.data.description;
      $('smartRouteCard').style.display = 'block';
      $('aiParseMeta').textContent = `${res.engine} · Note`;
      return;
    }

    // Work Log (Single or Batch)
    const batch = res.batch;
    if (batch.isBatch) {
      $('aiParseMeta').textContent = `${batch.items[0].engine} · Split into ${batch.items.length} entries`;
      renderBatchPreview(batch.items);
      toast(`Split into ${batch.items.length} work drafts`);
      return;
    }

    const parsed = batch.items[0];
    if (parsed.warning) {
      $('aiErrBanner').textContent = `Cloud/Local AI note: ${parsed.warning} (used 0 MB Smart AI fallback)`;
      $('aiErrBanner').style.display = 'block';
    }
    fillWorkFormFromAI(parsed);
    switchView('work', 'log');
    toast(`Filled by ${parsed.engine}`);
  } catch (err) {
    $('aiErrBanner').textContent = 'AI error: ' + (err?.message || err);
    $('aiErrBanner').style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = '✦ Smart Route & Fill';
  }
}

function fillWorkFormFromAI(parsed) {
  $('desc').value = parsed.description || '';
  if (parsed.project && meta().projects.includes(parsed.project)) {
    $('project').value = parsed.project;
    renderPillars();
    renderRecentProjChips();
  }
  if (parsed.pillar) $('pillar').value = parsed.pillar;
  if (parsed.status && meta().statuses.includes(parsed.status)) $('status').value = parsed.status;
  if (parsed.role && meta().roles.includes(parsed.role)) $('role').value = parsed.role;
  $('raisedBy').value = parsed.raisedBy || '';
  $('input').value = parsed.input || '';
  $('action').value = parsed.action || '';
  $('output').value = parsed.output || '';
  $('remarks').value = parsed.remarks || '';
  if (parsed.raisedBy || parsed.action || parsed.output || parsed.remarks) $('moreDetails').open = true;
  flashAiFields(['desc', 'project', 'status']);
  $('aiParseMeta').textContent = `${parsed.engine} · Work Log`;
}

$('btnAiFill').addEventListener('click', runUniversalAI);
$('btnCancelSmartRoute').addEventListener('click', () => { pendingSmartRoute = null; $('smartRouteCard').style.display = 'none'; });

$('btnConfirmSmartRoute').addEventListener('click', async () => {
  if (!pendingSmartRoute) return;
  const r = pendingSmartRoute;
  if (r.kind === 'finance') {
    await saveFinanceItem({
      id: uid('FIN-'),
      clientId: uid('fc-'),
      date: r.date || todayStr(),
      type: r.type,
      category: r.category,
      amount: r.amount,
      mode: r.mode,
      note: r.note,
      archived: false,
      updatedAt: new Date().toISOString()
    });
  } else if (r.kind === 'goal') {
    await saveGoalItem({
      id: uid('GL-'),
      clientId: uid('gc-'),
      type: r.type,
      category: r.category,
      title: r.title,
      targetDate: todayStr(),
      progress: r.progress,
      status: r.status,
      notes: '',
      completedOn: r.progress >= 100 ? todayStr() : '',
      archived: false,
      updatedAt: new Date().toISOString()
    });
  } else if (r.kind === 'note') {
    saveNoteObject({
      id: uid('N-'),
      clientId: uid('nc-'),
      date: todayStr(),
      category: 'Idea',
      project: r.data.project || '',
      title: r.data.description.slice(0, 48),
      content: r.data.description,
      pinned: false,
      archived: false,
      updatedAt: new Date().toISOString()
    });
  }
  pendingSmartRoute = null;
  $('smartRouteCard').style.display = 'none';
  $('aiRaw').value = '';
});

$('btnEditSmartRoute').addEventListener('click', () => {
  if (!pendingSmartRoute) return;
  const r = pendingSmartRoute;
  $('smartRouteCard').style.display = 'none';
  if (r.kind === 'finance') {
    $('finType').value = r.type;
    $('finAmount').value = r.amount || '';
    if ([...$('finCat').options].some(o => o.value === r.category)) $('finCat').value = r.category;
    $('finMode').value = r.mode;
    $('finDate').value = r.date || todayStr();
    $('finNote').value = r.note || '';
    switchView('life', 'money');
  } else if (r.kind === 'goal') {
    $('goalType').value = r.type;
    $('goalCat').value = r.category;
    $('goalTitle').value = r.title;
    $('goalProgress').value = r.progress;
    switchView('life', 'goals');
  } else if (r.kind === 'note') {
    $('noteBody').value = r.data.description;
    switchView('life', 'notes');
  }
  pendingSmartRoute = null;
});

$('btnAsNote').addEventListener('click', () => {
  const raw = $('aiRaw').value.trim() || $('desc').value.trim();
  if (!raw) return toast('Write or speak a note first');
  saveNoteObject({
    id: uid('N-'),
    clientId: uid('nc-'),
    date: todayStr(),
    category: 'Idea',
    project: $('project').value || '',
    title: raw.slice(0, 48),
    content: raw,
    pinned: false,
    archived: false,
    updatedAt: new Date().toISOString()
  });
  $('aiRaw').value = '';
  toast('Saved to Notes');
});

// Voice Input
let recognition = null;
let listening = false;
$('btnVoice').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Voice input not supported in this browser');
  if (listening && recognition) { recognition.stop(); return; }
  recognition = new SR();
  recognition.lang = 'en-IN';
  recognition.interimResults = true;
  const baseText = $('aiRaw').value.trim();
  listening = true;
  $('btnVoice').classList.add('mic-on');
  $('btnVoice').textContent = '■ Stop';
  recognition.onresult = ev => {
    let txt = '';
    for (let i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
    $('aiRaw').value = (baseText ? baseText + ' ' : '') + txt.trim();
  };
  recognition.onerror = ev => toast('Voice error: ' + ev.error);
  recognition.onend = () => {
    listening = false;
    $('btnVoice').classList.remove('mic-on');
    $('btnVoice').textContent = '🎤 Speak';
    if ($('aiRaw').value.trim()) runUniversalAI();
  };
  recognition.start();
});

// Batch Drafts
let pendingBatch = [];
function renderBatchPreview(items) {
  pendingBatch = items;
  $('batchCount').textContent = items.length;
  const m = meta();
  $('batchList').innerHTML = items.map((it, idx) => `
    <div class="batch-item" data-bidx="${idx}">
      <input class="b-desc" value="${esc(it.description)}" style="margin-bottom:6px;font-weight:600">
      <div class="row">
        <select class="b-proj">${m.projects.map(p => `<option ${p === it.project ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select class="b-status">${m.statuses.map(s => `<option ${s === it.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      </div>
    </div>
  `).join('');
  $('batchPreviewCard').style.display = 'block';
}
$('btnCancelBatch').addEventListener('click', () => { pendingBatch = []; $('batchPreviewCard').style.display = 'none'; });
$('btnSaveBatch').addEventListener('click', async () => {
  const cards = Array.from($('batchList').querySelectorAll('.batch-item'));
  const q = store.get('queue', []);
  const dateVal = $('date').value || todayStr();
  cards.forEach((card, idx) => {
    const base = pendingBatch[idx] || {};
    const desc = card.querySelector('.b-desc').value.trim();
    const project = card.querySelector('.b-proj').value;
    const status = card.querySelector('.b-status').value;
    if (!desc) return;
    const entry = {
      clientId: uid('wl-'), description: desc, project, pillar: base.pillar || '', status, date: dateVal,
      role: base.role || store.get('defaults', {}).role || 'Self-initiated by Dipraj',
      raisedBy: base.raisedBy || '', input: base.input || '', action: base.action || '', output: base.output || '', remarks: base.remarks || ''
    };
    learnFromEntry(entry);
    recordRecentProject(entry.project);
    q.push(entry);
  });
  store.set('queue', q);
  pendingBatch = [];
  $('batchPreviewCard').style.display = 'none';
  $('aiRaw').value = '';
  renderRecentProjChips();
  renderQueue();
  renderGlance();
  renderTodayFeed();
  await syncAllQueues(false);
});

// ============================================================================
// Work Tab (Log Form, Open Tasks, Direct Web Entry Editor)
// ============================================================================

function switchWorkSub(sub) {
  $('segWork').querySelectorAll('button[data-wsub]').forEach(b => b.classList.toggle('on', b.dataset.wsub === sub));
  $('wsub-log').style.display = sub === 'log' ? 'block' : 'none';
  $('wsub-tasks').style.display = sub === 'tasks' ? 'block' : 'none';
  $('wsub-editor').style.display = sub === 'editor' ? 'block' : 'none';
  if (sub === 'tasks') renderTasks();
  if (sub === 'editor') renderEditableLogs();
}
$('segWork').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-wsub]');
  if (b) switchWorkSub(b.dataset.wsub);
});

function recordRecentProject(project) {
  if (!project) return;
  const list = [project, ...store.get('recentProjects', []).filter(p => p !== project)].slice(0, 4);
  store.set('recentProjects', list);
}

function renderRecentProjChips() {
  const m = meta();
  const recents = store.get('recentProjects', m.projects.slice(0, 3)).filter(p => m.projects.includes(p));
  const current = $('project').value;
  $('recentProjChips').innerHTML = recents.map(p =>
    `<button type="button" class="chip ${p === current ? 'on' : ''}" data-rproj="${esc(p)}">${esc(shortProj(p))}</button>`
  ).join('');
}

$('recentProjChips').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-rproj]');
  if (!btn) return;
  $('project').value = btn.dataset.rproj;
  renderPillars();
  renderRecentProjChips();
});

function renderForm() {
  const m = meta();
  const d = store.get('defaults', {});
  const lastProject = store.get('lastProject', m.projects[0]);
  fillSelect($('project'), m.projects, lastProject);
  fillSelect($('timerProj'), m.projects, lastProject);
  fillSelect($('edProj'), m.projects, lastProject);
  fillSelect($('status'), m.statuses, d.status || 'Done');
  fillSelect($('edStatus'), m.statuses, 'Done');
  fillSelect($('role'), m.roles, d.role || 'Self-initiated by Dipraj');
  fillSelect($('edRole'), m.roles, d.role || 'Self-initiated by Dipraj');
  fillSelect($('dStatus'), m.statuses, d.status || 'Done');
  fillSelect($('dRole'), m.roles, d.role || 'Self-initiated by Dipraj');
  fillSelect($('noteProj'), ['', ...m.projects], '');
  fillSelect($('taskFilterProject'), ['', ...m.projects], $('taskFilterProject').value);
  if ($('taskFilterProject').options[0]) $('taskFilterProject').options[0].textContent = 'All projects';
  if ($('noteProj').options[0]) $('noteProj').options[0].textContent = 'General / No project';

  renderPillars();
  renderRecentProjChips();
  if (!$('date').value) $('date').value = todayStr();
  if (!$('finDate').value) $('finDate').value = todayStr();
  if (!$('finMonthFilter').value) $('finMonthFilter').value = todayStr().slice(0, 7);
  if (!$('goalTargetDate').value) $('goalTargetDate').value = todayStr();
  $('nextId').textContent = m.nextTaskId ? `Next ID in sheet: ${m.nextTaskId}` : '';
}

function renderPillars() {
  const p = $('project').value;
  const list = meta().pillars.filter(x => x.project === p).map(x => x.pillar);
  fillSelect($('pillar'), ['', ...list], store.get('lastPillar', {})[p]);
}
$('project').addEventListener('change', () => { renderPillars(); renderRecentProjChips(); });

$('form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const entry = {
    clientId: uid('wl-'),
    description: $('desc').value.trim(),
    project: $('project').value,
    pillar: $('pillar').value,
    status: $('status').value,
    date: $('date').value || todayStr(),
    role: $('role').value,
    raisedBy: $('raisedBy').value.trim(),
    input: $('input').value.trim(),
    action: $('action').value.trim(),
    output: $('output').value.trim(),
    remarks: $('remarks').value.trim()
  };
  if (!entry.description) return toast('Write what you did first');

  store.set('lastProject', entry.project);
  const lp = store.get('lastPillar', {}); lp[entry.project] = entry.pillar; store.set('lastPillar', lp);
  recordRecentProject(entry.project);
  learnFromEntry(entry);

  const q = store.get('queue', []); q.push(entry); store.set('queue', q);
  ['aiRaw', 'desc', 'raisedBy', 'input', 'action', 'output', 'remarks'].forEach(id => { $(id).value = ''; });
  $('moreDetails').open = false;
  renderRecentProjChips();
  renderQueue();
  renderGlance();
  renderTodayFeed();
  renderRecentHistory();
  awardXP(15, 'Work logged');
  await syncAllQueues(false);
});

// Open Tasks & Follow-ups
let taskMode = 'all';
function applyQueuedTaskUpdates(tasks) {
  const tq = store.get('taskQueue', []);
  if (!tq.length) return tasks;
  const byId = {};
  for (const u of tq) byId[u.taskId] = u;
  return tasks.map(t => byId[t.id] ? { ...t, status: byId[t.id].status, remarks: byId[t.id].remarks || t.remarks } : t)
    .filter(t => !/^done/i.test(t.status || ''));
}

function isWaitingOnTask(t) {
  const hay = `${t.status || ''} ${t.desc || ''} ${t.remarks || ''}`.toLowerCase();
  const nonDipraj = t.raisedBy && !/^dipraj$/i.test(t.raisedBy.trim());
  return nonDipraj || /\b(pending|waiting|awaiting|follow|ok|approval|blocked|sir|ma'am|mam)\b/.test(hay);
}

function renderTasks() {
  const all = applyQueuedTaskUpdates(store.get('openTasks', []));
  const followups = all.filter(isWaitingOnTask);
  $('openTasksCount').textContent = all.length;
  $('followupCount').textContent = followups.length;
  const baseList = taskMode === 'followup' ? followups : all;
  const q = ($('taskSearch').value || '').trim().toLowerCase();
  const fp = $('taskFilterProject').value;
  const fs = $('taskFilterStatus').value.toLowerCase();
  const filtered = baseList.filter(t => {
    if (fp && t.project !== fp) return false;
    if (fs && String(t.status || '').toLowerCase() !== fs) return false;
    if (q && !`${t.id} ${t.desc} ${t.project} ${t.remarks} ${t.raisedBy || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const el = $('tasksList');
  if (!filtered.length) {
    el.innerHTML = `<p class="muted">${baseList.length ? 'No matching tasks.' : 'No open tasks loaded.'}</p>`;
    return;
  }
  el.innerHTML = filtered.map(t => `
    <div class="item" style="--pcolor:${projColor(t.project)}">
      <div><b>${esc(t.desc)}</b></div>
      <small>${esc(t.id)} · ${esc(t.date)} · ${esc(shortProj(t.project))}${t.raisedBy && !/^dipraj$/i.test(t.raisedBy) ? ` · 👤 ${esc(t.raisedBy)}` : ''}<span class="pill ${statusPillClass(t.status)}">${esc(t.status)}</span></small>
      ${t.remarks ? `<small>Next: ${esc(t.remarks)}</small>` : ''}
      <div class="row" style="margin-top:8px">
        <button type="button" class="ok sm" data-act="done" data-id="${esc(t.id)}">✓ Done</button>
        <button type="button" class="ghost sm" data-act="followup" data-id="${esc(t.id)}">✉ Follow-up</button>
        <button type="button" class="ghost sm" data-act="prog" data-id="${esc(t.id)}">${t.status === 'In progress' ? 'Blocked' : 'In prog'}</button>
        <button type="button" class="ghost sm" data-act="note" data-id="${esc(t.id)}">Remark</button>
      </div>
    </div>
  `).join('');
}

$('segTasks').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-tmode]');
  if (!btn) return;
  taskMode = btn.dataset.tmode;
  $('segTasks').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
  $('tasksHeader').textContent = taskMode === 'followup' ? 'Waiting On / Follow-ups' : 'Open Items';
  renderTasks();
});

$('tasksList').addEventListener('click', async ev => {
  const btn = ev.target.closest('button[data-act]');
  if (!btn) return;
  const taskId = btn.dataset.id;
  const act = btn.dataset.act;
  const tasks = store.get('openTasks', []);
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  if (act === 'followup') {
    const res = await draftFollowUpMessage(task, store.get('defaults', {}).aiModel || 'smart-0mb', getAiContext());
    $('followUpText').value = res.message;
    $('followUpBox').style.display = 'block';
    return;
  }
  let newStatus = task.status, newRemarks = task.remarks || '';
  if (act === 'done') newStatus = 'Done';
  else if (act === 'prog') newStatus = task.status === 'In progress' ? 'Blocked' : 'In progress';
  else if (act === 'note') {
    const input = prompt(`Remark for ${taskId}:`, newRemarks);
    if (input === null) return;
    newRemarks = input.trim();
  }
  const tq = store.get('taskQueue', []);
  tq.push({ clientId: uid('tu-'), taskId, status: newStatus, closedOn: /^done/i.test(newStatus) ? todayStr() : '', remarks: newRemarks });
  store.set('taskQueue', tq);
  store.set('openTasks', applyQueuedTaskUpdates(tasks));
  renderTasks(); renderQueue(); renderGlance();
  toast(act === 'done' ? `Marked ${taskId} Done` : `Updated ${taskId}`);
  await syncAllQueues(false);
});
$('btnCloseFollowUp').addEventListener('click', () => { $('followUpBox').style.display = 'none'; });
$('btnCopyFollowUp').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('followUpText').value); toast('Copied!'); } catch { toast('Copy manually'); }
});
['taskSearch', 'taskFilterProject', 'taskFilterStatus'].forEach(id => { $(id).addEventListener('input', renderTasks); $(id).addEventListener('change', renderTasks); });
$('btnRefreshTasks').addEventListener('click', async () => {
  if (!navigator.onLine) return toast('Offline — showing cached tasks');
  try { const res = await api('GET', { action: 'tasks' }); store.set('openTasks', applyQueuedTaskUpdates(res.openTasks || [])); renderTasks(); renderGlance(); toast('Updated'); }
  catch (e) { toast(e.message); }
});

// Direct Web Entry Editor
function renderEditableLogs() {
  const q = ($('editorSearch').value || '').trim().toLowerCase();
  const logs = store.get('allLogs', []);
  const fallbackRecent = store.get('stats', {})?.recent || [];
  const list = logs.length ? logs : fallbackRecent.map(r => ({ ...r, description: r.desc }));
  const filtered = q ? list.filter(r => `${r.id} ${r.description || r.desc} ${r.project} ${r.date} ${r.status}`.toLowerCase().includes(q)) : list.slice(0, 60);

  $('editorList').innerHTML = filtered.length
    ? filtered.map((r, i) => `
      <div class="item" style="--pcolor:${projColor(r.project)}">
        <div class="subhdr" style="margin:0 0 2px">
          <b>${esc(r.id || '')} · ${esc(r.date || '')}</b>
          <button type="button" class="ghost sm" data-editidx="${i}">✎ Edit</button>
        </div>
        <div>${esc(r.description || r.desc)}</div>
        <small>${esc(shortProj(r.project))} <span class="pill ${statusPillClass(r.status)}">${esc(r.status)}</span></small>
      </div>
    `).join('')
    : '<p class="muted">No entries loaded yet. Tap Sync Sheet.</p>';
  $('editorList').dataset.items = JSON.stringify(filtered);
}

$('editorSearch').addEventListener('input', renderEditableLogs);
$('btnLoadEditableLogs').addEventListener('click', async () => {
  if (!navigator.onLine) return toast('Offline — cannot fetch live sheet rows');
  try {
    const res = await api('GET', { action: 'logs', limit: 250 });
    store.set('allLogs', res.logs || []);
    renderEditableLogs();
    toast(`Loaded ${(res.logs || []).length} sheet rows`);
  } catch (e) { toast(e.message); }
});

$('editorList').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-editidx]');
  if (!btn) return;
  const list = JSON.parse($('editorList').dataset.items || '[]');
  const item = list[Number(btn.dataset.editidx)];
  if (!item) return;
  $('edId').value = item.id || '';
  $('editModalTitle').textContent = `Edit ${item.id || 'Entry'}`;
  $('edDesc').value = item.description || item.desc || '';
  fillSelect($('edProj'), meta().projects, item.project);
  $('edPillar').value = item.pillar || '';
  fillSelect($('edStatus'), meta().statuses, item.status);
  $('edDate').value = item.date || todayStr();
  fillSelect($('edRole'), meta().roles, item.role || meta().roles[0]);
  $('edRemarks').value = item.remarks || '';
  $('pinModalCard').style.display = 'none';
  $('editModalCard').style.display = 'block';
  $('modalBackdrop').classList.add('open');
});

$('btnCloseEditModal').addEventListener('click', () => $('modalBackdrop').classList.remove('open'));
$('btnSaveEditedEntry').addEventListener('click', async () => {
  if (!navigator.onLine) return toast('Connect to internet to update row in Google Sheets');
  const entry = {
    id: $('edId').value,
    description: $('edDesc').value.trim(),
    project: $('edProj').value,
    pillar: $('edPillar').value.trim(),
    status: $('edStatus').value,
    date: $('edDate').value,
    role: $('edRole').value,
    remarks: $('edRemarks').value.trim()
  };
  try {
    await api('POST', null, { action: 'editLogEntry', entry });
    const logs = store.get('allLogs', []).map(x => x.id === entry.id ? { ...x, ...entry } : x);
    store.set('allLogs', logs);
    renderEditableLogs();
    $('modalBackdrop').classList.remove('open');
    toast(`Updated ${entry.id} in Google Sheet!`);
    refreshMeta();
  } catch (e) { toast(e.message); }
});

$('btnDeleteEditedEntry').addEventListener('click', async () => {
  const id = $('edId').value;
  if (!id || !confirm(`Delete row ${id} from Microtasks_Activity_Log?`)) return;
  try {
    await api('POST', null, { action: 'deleteLogEntry', taskId: id });
    store.set('allLogs', store.get('allLogs', []).filter(x => x.id !== id));
    renderEditableLogs();
    $('modalBackdrop').classList.remove('open');
    toast(`Deleted ${id}`);
    refreshMeta();
  } catch (e) { toast(e.message); }
});

// ============================================================================
// Life Tab: Money, Goals & Milestones, Habits & Focus, Notes
// ============================================================================

function switchLifeSub(sub) {
  $('segLife').querySelectorAll('button[data-lsub]').forEach(b => b.classList.toggle('on', b.dataset.lsub === sub));
  ['money', 'goals', 'focus', 'notes'].forEach(k => { $('lsub-' + k).style.display = k === sub ? 'block' : 'none'; });
  if (sub === 'money') renderFinance();
  if (sub === 'goals') renderGoals();
  if (sub === 'focus') { renderHabits(); loadTodayCheckinUI(); }
  if (sub === 'notes') renderNotes();
}
$('segLife').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-lsub]');
  if (b) switchLifeSub(b.dataset.lsub);
});

// Finance
function mergeQueuedFinance(remote) {
  const fq = store.get('financeQueue', []);
  const map = new Map();
  for (const f of remote) map.set(f.id, f);
  for (const f of fq) {
    if (f.archived) map.delete(f.id);
    else map.set(f.id, f);
  }
  return Array.from(map.values()).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

async function saveFinanceItem(item) {
  const list = store.get('finance', []).filter(x => x.id !== item.id);
  if (!item.archived) list.unshift(item);
  list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  store.set('finance', list);
  const fq = store.get('financeQueue', []).filter(x => x.id !== item.id);
  fq.push(item);
  store.set('financeQueue', fq);
  renderFinance(); renderQueue(); renderGlance(); renderTodayFeed();
  if (item.archived) toast('Transaction deleted');
  else awardXP(10, `${item.type} ${fmtINR(item.amount)}`);
  await syncAllQueues(false);
}

const BUDGET_FIELDS = [
  ['budFood', 'Food & Dining'], ['budTransport', 'Transport'], ['budBills', 'Bills & Rent'],
  ['budShopping', 'Shopping'], ['budHealth', 'Health'], ['budLearning', 'Learning & Tools'], ['budOther', 'Other']
];

function renderBudgets(ym, monthItems) {
  const budgets = store.get('budgets', {});
  BUDGET_FIELDS.forEach(([id, cat]) => { if ($(id)) $(id).value = budgets[cat] || ''; });

  const entries = Object.entries(budgets).filter(([, cap]) => Number(cap) > 0);
  if (!entries.length) {
    $('budgetTotalLbl').textContent = 'Set caps below';
    $('budgetBars').innerHTML = '<p class="muted">No budget caps set yet.</p>';
    return;
  }
  const spentByCat = {};
  for (const x of monthItems.filter(i => i.type === 'Expense')) {
    spentByCat[x.category] = (spentByCat[x.category] || 0) + Number(x.amount || 0);
  }
  const totalCap = entries.reduce((s, [, c]) => s + Number(c), 0);
  const totalSpent = entries.reduce((s, [cat]) => s + (spentByCat[cat] || 0), 0);
  $('budgetTotalLbl').textContent = `${fmtINR(totalSpent)} / ${fmtINR(totalCap)}`;

  $('budgetBars').innerHTML = entries.map(([cat, cap]) => {
    const spent = spentByCat[cat] || 0;
    const pct = Math.round((spent / cap) * 100);
    const barColor = pct >= 100 ? 'var(--bad)' : pct >= 75 ? 'var(--warn)' : 'var(--ok)';
    const tag = pct >= 100 ? 'Over cap' : pct >= 75 ? 'Near cap' : 'On track';
    return `
      <div class="hbar">
        <div class="t">
          <span>${esc(cat)} <span class="pill ${pct >= 100 ? 'blk' : pct >= 75 ? 'prog' : 'done'}">${tag}</span></span>
          <b>${fmtINR(spent)} / ${fmtINR(cap)} (${pct}%)</b>
        </div>
        <div class="b"><i style="width:${Math.min(100, pct)}%;background:${barColor}"></i></div>
      </div>
    `;
  }).join('');
}

$('btnSaveBudgets').addEventListener('click', async () => {
  const b = {};
  BUDGET_FIELDS.forEach(([id, cat]) => {
    const val = Number($(id).value);
    if (val > 0) b[cat] = val;
  });
  store.set('budgets', b);
  store.set('budgetPending', true);
  renderFinance();
  renderQueue();
  toast('Monthly budget targets saved');
  await syncAllQueues(false);
});

// Recurring Bills & SIPs
function mergeQueuedRecurring(remote) {
  const rq = store.get('recurringQueue', []);
  const m = new Map();
  for (const r of remote) m.set(r.id, r);
  for (const r of rq) {
    if (r.active === false) m.delete(r.id);
    else m.set(r.id, r);
  }
  return Array.from(m.values());
}

function getDueRecurring() {
  const now = new Date();
  const curDay = now.getDate();
  const curYM = todayStr().slice(0, 7);
  return store.get('recurring', []).filter(r => r.active !== false && Number(r.dueDay || 1) <= curDay && r.lastLoggedMonth !== curYM);
}

function renderRecurring() {
  const all = store.get('recurring', []).filter(r => r.active !== false);
  const due = getDueRecurring();
  const curYM = todayStr().slice(0, 7);

  $('recDueCountLbl').textContent = `${due.length} due`;
  if (due.length) {
    $('recurringHomeBanner').style.display = 'block';
    $('recurringHomeList').innerHTML = due.map(r => `
      <div class="subhdr" style="margin:6px 0">
        <span style="font-size:13.5px"><b>${esc(r.title)}</b> · ${fmtINR(r.amount)} (${esc(r.type)})</span>
        <button type="button" class="ok sm" data-rlog="${esc(r.id)}">Log Now</button>
      </div>
    `).join('');
  } else {
    $('recurringHomeBanner').style.display = 'none';
  }

  $('recurringList').innerHTML = all.length ? all.map(r => {
    const logged = r.lastLoggedMonth === curYM;
    const isDue = !logged && Number(r.dueDay || 1) <= new Date().getDate();
    return `
      <div class="item" style="--pcolor:${r.type === 'Income' ? '#169869' : r.type === 'Investment' ? '#2563eb' : '#d98218'}">
        <div class="subhdr" style="margin:0">
          <b>${esc(r.title)} · ${fmtINR(r.amount)}</b>
          <div class="row-tight">
            ${!logged ? `<button type="button" class="ok sm" data-rlog="${esc(r.id)}">Log</button>` : '<span class="pill done">Logged</span>'}
            <button type="button" class="danger sm" data-rdel="${esc(r.id)}">✕</button>
          </div>
        </div>
        <small>Every ${r.dueDay}th · ${esc(r.category)} · ${esc(r.mode)} ${isDue ? '<span class="pill blk">Due</span>' : ''}</small>
      </div>
    `;
  }).join('') : '<p class="muted">Add Rent, Wi-Fi, Subscriptions, or monthly SIPs below.</p>';
}

async function logRecurringNow(recId) {
  const list = store.get('recurring', []);
  const rec = list.find(x => x.id === recId);
  if (!rec) return;
  const curYM = todayStr().slice(0, 7);
  rec.lastLoggedMonth = curYM;
  rec.updatedAt = new Date().toISOString();
  store.set('recurring', list);
  store.set('recurringQueue', [...store.get('recurringQueue', []).filter(x => x.id !== rec.id), { ...rec, clientId: uid('rc-') }]);

  await saveFinanceItem({
    id: uid('FIN-'), clientId: uid('fc-'), date: todayStr(),
    type: rec.type, category: rec.category, amount: rec.amount, mode: rec.mode,
    note: `${rec.title} (Recurring)`, archived: false, updatedAt: new Date().toISOString()
  });
  renderRecurring();
}

$('btnGoRecurring').addEventListener('click', () => switchView('life', 'money'));
$('recurringHomeList').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-rlog]');
  if (b) logRecurringNow(b.dataset.rlog);
});
$('recurringList').addEventListener('click', async ev => {
  const logBtn = ev.target.closest('button[data-rlog]');
  if (logBtn) return logRecurringNow(logBtn.dataset.rlog);
  const delBtn = ev.target.closest('button[data-rdel]');
  if (!delBtn) return;
  const list = store.get('recurring', []);
  const rec = list.find(x => x.id === delBtn.dataset.rdel);
  if (!rec) return;
  rec.active = false;
  store.set('recurring', list.filter(x => x.id !== rec.id));
  store.set('recurringQueue', [...store.get('recurringQueue', []).filter(x => x.id !== rec.id), { ...rec, clientId: uid('rc-') }]);
  renderRecurring(); renderQueue(); toast('Recurring rule removed');
  await syncAllQueues(false);
});
$('recForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const title = $('recTitle').value.trim();
  const amount = Number($('recAmount').value);
  if (!title || !(amount > 0)) return;
  const rec = {
    id: uid('REC-'), clientId: uid('rc-'), title, type: $('recType').value,
    category: $('recCat').value, amount, mode: $('recMode').value,
    dueDay: Math.min(31, Math.max(1, Number($('recDay').value) || 1)),
    lastLoggedMonth: '', active: true, updatedAt: new Date().toISOString()
  };
  store.set('recurring', [...store.get('recurring', []), rec]);
  store.set('recurringQueue', [...store.get('recurringQueue', []), rec]);
  $('recTitle').value = ''; $('recAmount').value = '';
  renderRecurring(); renderQueue(); toast('Recurring rule saved');
  await syncAllQueues(false);
});

function renderFinance() {
  const ym = $('finMonthFilter').value || todayStr().slice(0, 7);
  const all = store.get('finance', []).filter(x => !x.archived);
  const monthItems = all.filter(x => (x.date || '').startsWith(ym));

  const inc = monthItems.filter(x => x.type === 'Income').reduce((s, x) => s + Number(x.amount || 0), 0);
  const exp = monthItems.filter(x => x.type === 'Expense').reduce((s, x) => s + Number(x.amount || 0), 0);
  const inv = monthItems.filter(x => x.type === 'Investment').reduce((s, x) => s + Number(x.amount || 0), 0);
  $('finInc').textContent = fmtINR(inc);
  $('finExp').textContent = fmtINR(exp);
  $('finInv').textContent = fmtINR(inv);
  $('finNet').textContent = fmtINR(inc - exp);

  const cats = {};
  for (const x of monthItems.filter(i => i.type === 'Expense')) cats[x.category] = (cats[x.category] || 0) + Number(x.amount || 0);
  const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const mx = Math.max(1, ...catList.map(c => c[1]));
  $('finCatBars').innerHTML = catList.length
    ? catList.map(([c, v]) => `<div class="hbar"><div class="t"><span>${esc(c)}</span><b>${fmtINR(v)}</b></div><div class="b"><i style="width:${(v / mx) * 100}%"></i></div></div>`).join('')
    : '<p class="muted">No expenses this month yet.</p>';

  $('finList').innerHTML = monthItems.length
    ? monthItems.slice(0, 40).map(x => `
      <div class="item" style="--pcolor:${x.type === 'Income' ? '#169869' : x.type === 'Investment' ? '#2563eb' : '#d94343'}">
        <div class="subhdr" style="margin:0">
          <b>${esc(x.category)} · ${fmtINR(x.amount)}</b>
          <button type="button" class="danger sm" data-fdel="${esc(x.id)}">✕</button>
        </div>
        <small>${esc(x.date)} · ${esc(x.mode)} <span class="pill ${statusPillClass(x.type)}">${esc(x.type)}</span>${x.note ? ' · ' + esc(x.note) : ''}</small>
      </div>
    `).join('')
    : '<p class="muted">No transactions for this month.</p>';

  renderBudgets(ym, monthItems);
  renderRecurring();
}

$('finMonthFilter').addEventListener('change', renderFinance);
$('finForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const amount = Number($('finAmount').value);
  if (!(amount > 0)) return toast('Enter an amount');
  await saveFinanceItem({
    id: uid('FIN-'), clientId: uid('fc-'), date: $('finDate').value || todayStr(),
    type: $('finType').value, category: $('finCat').value, amount, mode: $('finMode').value,
    note: $('finNote').value.trim(), archived: false, updatedAt: new Date().toISOString()
  });
  $('finAmount').value = ''; $('finNote').value = '';
});
$('finList').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-fdel]');
  if (!b) return;
  const item = store.get('finance', []).find(x => x.id === b.dataset.fdel);
  if (item) saveFinanceItem({ ...item, archived: true, clientId: uid('fc-'), updatedAt: new Date().toISOString() });
});

// Goals & Personal Milestones
function mergeQueuedGoals(remote) {
  const gq = store.get('goalQueue', []);
  const map = new Map();
  for (const g of remote) map.set(g.id, g);
  for (const g of gq) {
    if (g.archived) map.delete(g.id);
    else map.set(g.id, g);
  }
  return Array.from(map.values());
}

async function saveGoalItem(g) {
  const list = store.get('goals', []).filter(x => x.id !== g.id);
  if (!g.archived) list.unshift(g);
  store.set('goals', list);
  const gq = store.get('goalQueue', []).filter(x => x.id !== g.id);
  gq.push(g);
  store.set('goalQueue', gq);
  renderGoals(); renderQueue(); renderTodayFeed();
  if (g.archived) toast('Removed');
  else if (g.progress >= 100) awardXP(30, `Milestone: ${g.title}`, true);
  else awardXP(10, 'Goal saved');
  await syncAllQueues(false);
}

function renderGoals() {
  const all = store.get('goals', []).filter(g => !g.archived);
  const active = all.filter(g => g.type === 'Goal' && g.progress < 100 && g.status !== 'Achieved');
  const achieved = all.filter(g => g.type === 'Milestone' || g.progress >= 100 || g.status === 'Achieved');
  $('activeGoalsCount').textContent = active.length;
  $('milestonesCount').textContent = achieved.length;

  $('goalsList').innerHTML = active.length
    ? active.map(g => `
      <div class="item" style="--pcolor:#7c3aed">
        <div class="subhdr" style="margin:0 0 4px">
          <b>${esc(g.title)}</b>
          <span class="pill">${g.progress}%</span>
        </div>
        <div class="hbar" style="margin:4px 0 6px"><div class="b"><i style="width:${g.progress}%"></i></div></div>
        <small>${esc(g.category)}${g.targetDate ? ' · Target ' + esc(g.targetDate) : ''}${g.notes ? ' · ' + esc(g.notes) : ''}</small>
        <div class="row" style="margin-top:8px">
          <button type="button" class="ghost sm" data-gact="plus" data-gid="${esc(g.id)}">+20%</button>
          <button type="button" class="ok sm" data-gact="done" data-gid="${esc(g.id)}">🏆 Complete</button>
          <button type="button" class="danger sm" data-gact="del" data-gid="${esc(g.id)}">✕</button>
        </div>
      </div>
    `).join('')
    : '<p class="muted">No active goals yet.</p>';

  $('milestonesList').innerHTML = achieved.length
    ? achieved.map(g => `
      <div class="item" style="--pcolor:#169869">
        <div class="subhdr" style="margin:0">
          <b>🏆 ${esc(g.title)}</b>
          <button type="button" class="danger sm" data-gact="del" data-gid="${esc(g.id)}">✕</button>
        </div>
        <small>${esc(g.category)} · ${esc(g.completedOn || g.targetDate || '')}${g.notes ? ' · ' + esc(g.notes) : ''}</small>
      </div>
    `).join('')
    : '<p class="muted">Completed goals and milestones appear here.</p>';
}

$('goalForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const title = $('goalTitle').value.trim();
  if (!title) return;
  const type = $('goalType').value;
  const prog = type === 'Milestone' ? 100 : Math.min(100, Math.max(0, Number($('goalProgress').value) || 0));
  await saveGoalItem({
    id: uid('GL-'), clientId: uid('gc-'), type, category: $('goalCat').value, title,
    targetDate: $('goalTargetDate').value || todayStr(), progress: prog,
    status: prog >= 100 ? 'Achieved' : 'Active', notes: $('goalNotes').value.trim(),
    completedOn: prog >= 100 ? todayStr() : '', archived: false, updatedAt: new Date().toISOString()
  });
  $('goalTitle').value = ''; $('goalNotes').value = ''; $('goalProgress').value = 0;
});

[$('goalsList'), $('milestonesList')].forEach(el => el.addEventListener('click', ev => {
  const b = ev.target.closest('button[data-gact]');
  if (!b) return;
  const g = store.get('goals', []).find(x => x.id === b.dataset.gid);
  if (!g) return;
  const act = b.dataset.gact;
  if (act === 'del') saveGoalItem({ ...g, archived: true, clientId: uid('gc-'), updatedAt: new Date().toISOString() });
  else if (act === 'plus') {
    const p = Math.min(100, (Number(g.progress) || 0) + 20);
    saveGoalItem({ ...g, progress: p, status: p >= 100 ? 'Achieved' : 'Active', completedOn: p >= 100 ? todayStr() : '', clientId: uid('gc-'), updatedAt: new Date().toISOString() });
  } else if (act === 'done') {
    saveGoalItem({ ...g, type: 'Milestone', progress: 100, status: 'Achieved', completedOn: todayStr(), clientId: uid('gc-'), updatedAt: new Date().toISOString() });
  }
}));

// Focus Timer, Habits & Check-ins
let timerInterval = null;
function renderTimer() {
  const t = store.get('timer', null);
  if (!t) {
    $('timerDisplay').textContent = '25:00'; $('timerStateLbl').textContent = 'Ready';
    $('timerBadge').style.display = 'none'; $('btnTimerStop').style.display = 'none'; $('btnTimerLog').style.display = 'none';
    return;
  }
  const leftMs = Math.max(0, t.endAt - Date.now());
  const secs = Math.ceil(leftMs / 1000);
  const txt = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  $('timerDisplay').textContent = txt; $('timerBadge').textContent = `⏱ ${txt}`;
  $('timerBadge').style.display = 'inline-block'; $('btnTimerStop').style.display = 'inline-block';
  if (leftMs <= 0) {
    $('timerStateLbl').textContent = `${t.durationMin}m complete!`; $('btnTimerLog').style.display = 'block';
    clearInterval(timerInterval); timerInterval = null;
  } else {
    $('timerStateLbl').textContent = `Focusing: ${shortProj(t.project)}`; $('btnTimerLog').style.display = 'none';
  }
}
function startTimer(minutes) {
  store.set('timer', { endAt: Date.now() + minutes * 60000, durationMin: minutes, project: $('timerProj').value || meta().projects[0] });
  if (!timerInterval) timerInterval = setInterval(renderTimer, 1000);
  renderTimer(); toast(`${minutes}m focus started`);
}
$('btnTimer15').addEventListener('click', () => startTimer(15));
$('btnTimer25').addEventListener('click', () => startTimer(25));
$('btnTimer45').addEventListener('click', () => startTimer(45));
$('btnTimerStop').addEventListener('click', () => { localStorage.removeItem('wl.timer'); if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } renderTimer(); });
$('timerBadge').addEventListener('click', () => switchView('life', 'focus'));
$('btnTimerLog').addEventListener('click', () => {
  const t = store.get('timer', null);
  if (!t) return;
  $('desc').value = `${t.durationMin}m deep focus work on ${shortProj(t.project)}`;
  $('project').value = t.project; renderPillars(); renderRecentProjChips();
  $('action').value = `${t.durationMin}m Focus Timer`; $('moreDetails').open = true;
  localStorage.removeItem('wl.timer'); renderTimer(); switchView('work', 'log');
});

let selectedMood = 0, selectedEnergy = 0;
function mergeQueuedCheckins(remote) {
  const m = new Map(); for (const c of remote) m.set(c.date, c);
  for (const c of store.get('checkinQueue', [])) m.set(c.date, c);
  return Array.from(m.values());
}
function renderScale(id, v) { $(id).querySelectorAll('.scale-btn').forEach(b => b.classList.toggle('on', Number(b.dataset.val) === v)); }
$('moodScale').addEventListener('click', ev => { const b = ev.target.closest('.scale-btn'); if (b) { selectedMood = Number(b.dataset.val); renderScale('moodScale', selectedMood); } });
$('energyScale').addEventListener('click', ev => { const b = ev.target.closest('.scale-btn'); if (b) { selectedEnergy = Number(b.dataset.val); renderScale('energyScale', selectedEnergy); } });
function loadTodayCheckinUI() {
  const c = store.get('checkins', []).find(x => x.date === todayStr()) || {};
  const p = c.priorities || [];
  $('mit1').value = p[0]?.text || ''; $('mit1Done').checked = !!p[0]?.done;
  $('mit2').value = p[1]?.text || ''; $('mit2Done').checked = !!p[1]?.done;
  $('mit3').value = p[2]?.text || ''; $('mit3Done').checked = !!p[2]?.done;
  selectedMood = Number(c.mood) || 0; selectedEnergy = Number(c.energy) || 0;
  renderScale('moodScale', selectedMood); renderScale('energyScale', selectedEnergy);
  $('dayReflection').value = c.reflection || '';
}
$('btnSaveCheckin').addEventListener('click', async () => {
  const today = todayStr();
  const entry = {
    clientId: uid('ci-'), date: today, mood: selectedMood, energy: selectedEnergy,
    priorities: [{ text: $('mit1').value.trim(), done: $('mit1Done').checked }, { text: $('mit2').value.trim(), done: $('mit2Done').checked }, { text: $('mit3').value.trim(), done: $('mit3Done').checked }].filter(x => x.text),
    reflection: $('dayReflection').value.trim(), updatedAt: new Date().toISOString()
  };
  store.set('checkins', [entry, ...store.get('checkins', []).filter(x => x.date !== today)]);
  store.set('checkinQueue', [entry, ...store.get('checkinQueue', []).filter(x => x.date !== today)]);
  renderQueue(); toast('Check-in saved'); await syncAllQueues(false);
});

function mergeQueuedHabits(remote) {
  const m = new Map(); for (const h of remote) m.set(h.id, h);
  for (const h of store.get('habits', [])) { if (h.active === false) m.delete(h.id); else if (!m.has(h.id)) m.set(h.id, h); }
  return Array.from(m.values());
}
function mergeQueuedHabitLogs(remote) {
  const m = new Map(); for (const l of remote) m.set(`${l.date}|||${l.habitId}`, l);
  for (const l of store.get('habitLogQueue', [])) m.set(`${l.date}|||${l.habitId}`, l);
  return Array.from(m.values());
}
function renderHabits() {
  const today = todayStr(); $('habitDateLbl').textContent = today;
  const habits = store.get('habits', []).filter(h => h.active !== false);
  const logSet = new Set(store.get('habitLogs', []).filter(l => l.done).map(l => `${l.date}|||${l.habitId}`));
  const el = $('habitsList');
  if (!habits.length) { el.innerHTML = '<p class="muted">No habits yet. Add one below.</p>'; renderGlance(); return; }
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  el.innerHTML = habits.map(h => {
    const doneToday = logSet.has(`${today}|||${h.id}`);
    let streak = 0, cur = doneToday ? today : shiftDate(today, -1);
    while (logSet.has(`${cur}|||${h.id}`)) { streak++; cur = shiftDate(cur, -1); }
    return `<div class="habit-row"><div><b>${esc(h.name)}</b><div class="muted">${streak}d streak${h.reminderTime ? ' · ⏰ ' + esc(h.reminderTime) : ''}</div><div class="dots">${last7.map(d => `<span class="dot ${logSet.has(`${d}|||${h.id}`) ? 'on' : ''}"></span>`).join('')}</div></div><div class="row-tight"><button type="button" class="${doneToday ? 'ok' : 'ghost'} sm" data-hact="toggle" data-hid="${esc(h.id)}">${doneToday ? '✓ Done' : 'Check in'}</button><button type="button" class="danger sm" data-hact="del" data-hid="${esc(h.id)}">✕</button></div></div>`;
  }).join('');
  renderGlance();
}
$('habitForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const name = $('habitName').value.trim(); if (!name) return;
  const h = { id: uid('H-'), name, target: $('habitTarget').value.trim() || 'Daily', reminderTime: $('habitTime').value || '', active: true, createdAt: new Date().toISOString() };
  store.set('habits', [...store.get('habits', []), h]);
  store.set('habitQueue', [...store.get('habitQueue', []), h]);
  $('habitName').value = ''; $('habitTime').value = '';
  renderHabits(); renderQueue(); toast('Habit added'); await syncAllQueues(false);
});
$('habitsList').addEventListener('click', async ev => {
  const b = ev.target.closest('button[data-hact]'); if (!b) return;
  const hid = b.dataset.hid, habits = store.get('habits', []), h = habits.find(x => x.id === hid); if (!h) return;
  if (b.dataset.hact === 'del') {
    h.active = false; store.set('habits', habits.filter(x => x.id !== hid));
    store.set('habitQueue', [...store.get('habitQueue', []), h]); renderHabits(); renderQueue(); await syncAllQueues(false); return;
  }
  const today = todayStr(), logs = store.get('habitLogs', []), idx = logs.findIndex(l => l.date === today && l.habitId === hid);
  const entry = { clientId: `${today}|||${hid}`, date: today, habitId: hid, habitName: h.name, done: idx >= 0 ? !logs[idx].done : true, note: '', loggedAt: new Date().toISOString() };
  if (idx >= 0) logs[idx] = entry; else logs.push(entry);
  store.set('habitLogs', logs);
  store.set('habitLogQueue', [...store.get('habitLogQueue', []).filter(l => l.clientId !== entry.clientId), entry]);
  renderHabits(); renderQueue();
  if (entry.done) awardXP(10, `${h.name} checked`);
  await syncAllQueues(false);
});

// Notes
function mergeQueuedNotes(remote) {
  const m = new Map(); for (const n of remote) m.set(n.id, n);
  for (const n of store.get('noteQueue', [])) { if (n.archived) m.delete(n.id); else m.set(n.id, n); }
  return Array.from(m.values()).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
}
function saveNoteObject(note) {
  const notes = store.get('notes', []).filter(n => n.id !== note.id);
  if (!note.archived) notes.unshift(note);
  notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  store.set('notes', notes);
  store.set('noteQueue', [...store.get('noteQueue', []).filter(n => n.id !== note.id), note]);
  renderNotes(); renderQueue(); renderTodayFeed(); syncAllQueues(false);
}
function renderNotes() {
  const cat = $('noteFilterCat').value, all = store.get('notes', []).filter(n => !n.archived);
  $('notesCount').textContent = all.length;
  const list = cat ? all.filter(n => n.category === cat) : all;
  $('notesList').innerHTML = list.length ? list.map(n => `
    <div class="item" style="--pcolor:#d98218">
      <div>${n.pinned ? '📌 ' : ''}<b>${esc(n.title || n.category)}</b></div>
      <div style="margin-top:3px;white-space:pre-wrap">${esc(n.content)}</div>
      <small>${esc(n.date)} · ${esc(n.category)}</small>
      <div class="row" style="margin-top:8px">
        <button type="button" class="ghost sm" data-nact="toLog" data-nid="${esc(n.id)}">→ Work Log</button>
        <button type="button" class="ghost sm" data-nact="pin" data-nid="${esc(n.id)}">${n.pinned ? 'Unpin' : 'Pin'}</button>
        <button type="button" class="danger sm" data-nact="del" data-nid="${esc(n.id)}">Delete</button>
      </div>
    </div>
  `).join('') : '<p class="muted">No notes yet.</p>';
}
$('noteForm').addEventListener('submit', ev => {
  ev.preventDefault(); const c = $('noteBody').value.trim(); if (!c) return;
  saveNoteObject({ id: uid('N-'), clientId: uid('nc-'), date: todayStr(), category: $('noteCat').value, project: $('noteProj').value, title: $('noteTitle').value.trim(), content: c, pinned: false, archived: false, updatedAt: new Date().toISOString() });
  $('noteTitle').value = ''; $('noteBody').value = ''; toast('Note saved');
});
$('noteFilterCat').addEventListener('change', renderNotes);
$('notesList').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-nact]'); if (!b) return;
  const n = store.get('notes', []).find(x => x.id === b.dataset.nid); if (!n) return;
  if (b.dataset.nact === 'pin') saveNoteObject({ ...n, pinned: !n.pinned, clientId: uid('nc-'), updatedAt: new Date().toISOString() });
  else if (b.dataset.nact === 'del') { saveNoteObject({ ...n, archived: true, clientId: uid('nc-'), updatedAt: new Date().toISOString() }); toast('Deleted'); }
  else if (b.dataset.nact === 'toLog') { $('aiRaw').value = n.content; switchView('home'); runUniversalAI(); }
});

// ============================================================================
// Insights Tab (Ask AI + Reports + Charts + Month-wise + History)
// ============================================================================

async function runAskAI(qText) {
  const q = (qText ?? $('aiAskInput').value).trim();
  if (!q) return toast('Type a question first');
  $('aiAskInput').value = q;
  $('aiAskMeta').textContent = 'Thinking…';
  const s = store.get('stats', {}) || {};
  const entries = [...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })), ...(s.weekEntries || s.recent || [])];
  const res = await answerQuestionOffline(q, {
    entries,
    openTasks: applyQueuedTaskUpdates(store.get('openTasks', [])),
    notes: store.get('notes', []),
    habits: store.get('habits', []),
    habitLogs: store.get('habitLogs', []),
    checkins: store.get('checkins', []),
    finance: store.get('finance', []).filter(x => !x.archived),
    goals: store.get('goals', []).filter(x => !x.archived),
    todayStr: todayStr()
  }, store.get('defaults', {}).aiModel || 'smart-0mb', getAiContext());
  $('aiAskMeta').textContent = res.warning ? `${res.engine} (${res.warning})` : res.engine;
  $('aiAskOutput').textContent = res.answer;
  $('aiAskOutput').style.display = 'block';
}
$('btnAskAI').addEventListener('click', () => runAskAI());
$('aiAskInput').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); runAskAI(); } });
$('aiAskChips').addEventListener('click', ev => { const b = ev.target.closest('button[data-q]'); if (b) runAskAI(b.dataset.q); });

async function generateReport(kind) {
  const s = store.get('stats', {}) || {};
  const combined = [...store.get('queue', []).map(e => ({ date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })), ...(s.weekEntries || s.recent || [])];
  $('reportEngineLbl').textContent = 'Generating…';
  const res = await generateReportWithAI(kind, {
    entries: combined, openTasks: applyQueuedTaskUpdates(store.get('openTasks', [])),
    habits: store.get('habits', []), habitLogs: store.get('habitLogs', []), todayStr: todayStr()
  }, store.get('defaults', {}).aiModel || 'smart-0mb', getAiContext());
  $('reportEngineLbl').textContent = res.engine;
  $('reportOutput').textContent = res.text; $('reportOutput').style.display = 'block'; $('reportActions').style.display = 'flex';
}
$('btnDailySummary').addEventListener('click', () => generateReport('daily'));
$('btnWeeklyReport').addEventListener('click', () => generateReport('weekly'));
$('btnRefreshStats').addEventListener('click', () => loadStats(true));
$('btnCopyReport').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('reportOutput').textContent); toast('Copied!'); } catch { toast('Copy manually'); } });
$('btnSaveReportNote').addEventListener('click', () => {
  const t = $('reportOutput').textContent; if (!t) return;
  saveNoteObject({ id: uid('N-'), clientId: uid('nc-'), date: todayStr(), category: 'Reference', project: '', title: 'AI Report ' + todayStr(), content: t, pinned: false, archived: false, updatedAt: new Date().toISOString() });
  toast('Saved to Notes');
});

async function loadStats(force) {
  const cached = store.get('stats', null);
  if (cached) renderStats(cached); else { renderRecentHistory(); renderMonthwise(); }
  if (!navigator.onLine) { $('statsAge').textContent = cached ? 'Offline: showing cached stats' : 'Offline'; return; }
  try {
    const s = await api('GET', { action: 'stats' });
    store.set('stats', s);
    if (Array.isArray(s.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(s.openTasks));
    if (Array.isArray(s.recent)) seedMemoryFromSheet(s.recent);
    renderStats(s); renderGlance();
    if (force) toast('Updated');
  } catch (e) { if (force) toast(e.message); }
}

function renderRecentHistory() {
  const s = store.get('stats', {}) || {};
  const q = ($('historySearch').value || '').trim().toLowerCase();
  const combined = [...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })), ...(s.recent || [])];
  const filtered = q ? combined.filter(r => `${r.id} ${r.desc} ${r.project} ${r.status} ${r.remarks || ''}`.toLowerCase().includes(q)) : combined.slice(0, 15);
  $('recent').innerHTML = filtered.length ? filtered.map((r, i) => `
    <div class="item" style="--pcolor:${projColor(r.project)}">
      <div>${esc(r.desc)}</div>
      <small>${esc(r.id)} · ${esc(r.date)} · ${esc(shortProj(r.project))}<span class="pill ${statusPillClass(r.status)}">${esc(r.status)}</span></small>
      <div style="margin-top:6px"><button type="button" class="ghost sm" data-relog="${i}">↻ Re-log</button></div>
    </div>
  `).join('') : '<p class="muted">No matching entries.</p>';
  $('recent').dataset.items = JSON.stringify(filtered);
}
$('historySearch').addEventListener('input', renderRecentHistory);
$('recent').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-relog]'); if (!b) return;
  const r = JSON.parse($('recent').dataset.items || '[]')[Number(b.dataset.relog)]; if (!r) return;
  $('desc').value = r.desc || ''; if (r.project && meta().projects.includes(r.project)) { $('project').value = r.project; renderPillars(); renderRecentProjChips(); }
  if (r.status && meta().statuses.includes(r.status)) $('status').value = r.status; $('remarks').value = r.remarks || '';
  switchView('work', 'log'); toast('Loaded as template');
});

function renderMonthwise() {
  const list = store.get('monthwise', []), el = $('monthwiseList');
  if (!list.length) { el.innerHTML = '<p class="muted">Load Master Seed in Studio > Login & Data.</p>'; return; }
  const active = list.filter(m => m.total > 0).slice().reverse();
  $('monthwiseTotalLbl').textContent = `${active.reduce((s, m) => s + m.total, 0)} tasks · ${active.length} months`;
  const maxTot = Math.max(1, ...active.map(m => m.total));
  el.innerHTML = active.slice(0, 14).map(m => `<div class="hbar"><div class="t"><span><b>${esc(m.label)}</b> · ${esc(shortProj(m.topProject || 'Mixed'))}</span><span>${m.done}/${m.total} (${m.completionPct}%)</span></div><div class="b"><i style="width:${(m.total / maxTot) * 100}%"></i></div></div>`).join('');
}

function renderStats(s) {
  $('kToday').textContent = s.today ?? '–'; $('kWeek').textContent = s.week ?? '–';
  $('kOpen').textContent = s.open ?? '–'; $('kStreak').textContent = s.streak ?? '–';
  if (Array.isArray(s.last14) && s.last14.length) {
    const max = Math.max(1, ...s.last14.map(d => d.count));
    $('bars14').innerHTML = s.last14.map((d, i) => `<div class="${i === s.last14.length - 1 ? 'today' : ''}" style="height:${(d.count / max) * 100}%"></div>`).join('');
    const lbl = ds => new Date(ds + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    $('axis14').innerHTML = `<span>${lbl(s.last14[0].date)}</span><span>Today (${s.last14[s.last14.length - 1].count})</span>`;
  }
  const hbars = (list, el) => {
    const top = (list || []).slice(0, 8), mx = Math.max(1, ...top.map(x => x.count));
    $(el).innerHTML = top.length ? top.map(x => `<div class="hbar"><div class="t"><span>${esc(x.name)}</span><b>${x.count}</b></div><div class="b"><i style="width:${(x.count / mx) * 100}%"></i></div></div>`).join('') : '<p class="muted">Nothing yet</p>';
  };
  hbars(s.byProject30, 'byProject'); hbars(s.openByProject, 'openByProject');
  renderRecentHistory(); renderMonthwise();
  $('statsAge').textContent = s.generatedAt ? 'Updated ' + new Date(s.generatedAt).toLocaleString() : '';
}

// ============================================================================
// Studio Tab: Live Resume Studio, Login & Data, AI & Themes
// ============================================================================

function switchStudioSub(sub) {
  $('segStudio').querySelectorAll('button[data-ssub]').forEach(b => b.classList.toggle('on', b.dataset.ssub === sub));
  ['resume', 'account', 'ai'].forEach(k => { $('ssub-' + k).style.display = k === sub ? 'block' : 'none'; });
  if (sub === 'resume') loadResumeUI();
  if (sub === 'account' || sub === 'ai') loadSettingsUI();
}
$('segStudio').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-ssub]');
  if (b) switchStudioSub(b.dataset.ssub);
});

// Resume Studio
function getResumeFormObj() {
  return {
    name: $('resName').value,
    headline: $('resHeadline').value,
    contact: $('resContact').value,
    summary: $('resSummary').value,
    expBullets: $('resExpBullets').value,
    otherExp: $('resOtherExp').value,
    education: $('resEducation').value,
    skills: $('resSkills').value,
    projects: $('resProjects').value,
    awards: $('resAwards').value
  };
}

function renderResumePreview() {
  const r = getResumeFormObj();
  const lines = txt => String(txt || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  $('resumePrintArea').innerHTML = `
    <h1>${esc(r.name)}</h1>
    <div class="r-sub">${esc(r.headline)}</div>
    <div class="r-contact">${esc(r.contact)}</div>
    <h4>Professional Summary</h4>
    <p style="margin:0 0 6px">${esc(r.summary)}</p>
    <h4>Work Experience — Sapio Analytics (Operations Lead &amp; Business Analyst · Feb 2025 – Present)</h4>
    <ul>${lines(r.expBullets).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    <ul>${lines(r.otherExp).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    <h4>Education</h4>
    <ul>${lines(r.education).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    <h4>Skills &amp; Tools</h4>
    <ul>${lines(r.skills).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    <h4>Key Projects</h4>
    <ul>${lines(r.projects).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
    <h4>Awards &amp; Certifications</h4>
    <ul>${lines(r.awards).map(b => `<li>${esc(b)}</li>`).join('')}</ul>
  `;
}

function loadResumeUI() {
  const r = store.get('resume', DEFAULT_RESUME);
  $('resName').value = r.name ?? DEFAULT_RESUME.name;
  $('resHeadline').value = r.headline ?? DEFAULT_RESUME.headline;
  $('resContact').value = r.contact ?? DEFAULT_RESUME.contact;
  $('resSummary').value = r.summary ?? DEFAULT_RESUME.summary;
  $('resExpBullets').value = r.expBullets ?? DEFAULT_RESUME.expBullets;
  $('resOtherExp').value = r.otherExp ?? DEFAULT_RESUME.otherExp;
  $('resEducation').value = r.education ?? DEFAULT_RESUME.education;
  $('resSkills').value = r.skills ?? DEFAULT_RESUME.skills;
  $('resProjects').value = r.projects ?? DEFAULT_RESUME.projects;
  $('resAwards').value = r.awards ?? DEFAULT_RESUME.awards;
  renderResumePreview();
}

['resName', 'resHeadline', 'resContact', 'resSummary', 'resExpBullets', 'resOtherExp', 'resEducation', 'resSkills', 'resProjects', 'resAwards'].forEach(id => {
  $(id).addEventListener('input', () => {
    store.set('resume', getResumeFormObj());
    $('resSaveState').textContent = 'Unsaved draft';
    renderResumePreview();
  });
});

$('btnSaveResume').addEventListener('click', async () => {
  const obj = getResumeFormObj();
  store.set('resume', obj);
  if (!navigator.onLine || !store.get('settings', {}).url) {
    $('resSaveState').textContent = 'Saved on device';
    return toast('Resume saved locally (connect sheet to sync)');
  }
  try {
    await api('POST', null, { action: 'saveResume', resume: obj });
    $('resSaveState').textContent = 'Saved to Google Sheet';
    toast('Resume saved to Google Sheet!');
  } catch (e) { toast(e.message); }
});

$('btnPrintResume').addEventListener('click', () => window.print());
$('btnExportPortfolio').addEventListener('click', async () => {
  const milestones = store.get('goals', []).filter(g => !g.archived && (g.type === 'Milestone' || g.progress >= 100 || g.status === 'Achieved'));
  const payload = {
    generatedAt: new Date().toISOString(),
    resume: getResumeFormObj(),
    milestones: milestones.map(m => ({ title: m.title, category: m.category, date: m.completedOn || m.targetDate || '', notes: m.notes || '' })),
    monthwise: store.get('monthwise', [])
  };
  const jsonText = JSON.stringify(payload, null, 2);
  downloadFile('portfolio-data.json', jsonText, 'application/json');
  try { await navigator.clipboard.writeText(jsonText); } catch { /* ignore */ }
  toast(`Synced ${milestones.length} milestones + resume into portfolio-data.json!`);
});
$('btnResetResume').addEventListener('click', () => {
  if (!confirm('Reset resume fields to verified 2026 baseline?')) return;
  store.set('resume', DEFAULT_RESUME);
  loadResumeUI();
  toast('Reset to verified 2026 baseline');
});

$('btnPolishSummary').addEventListener('click', async () => {
  const cur = $('resSummary').value.trim();
  if (!cur) return;
  $('btnPolishSummary').disabled = true;
  const res = await polishResumeBulletWithAI(cur, 'Operations Lead & Business Analyst', store.get('defaults', {}).aiModel || 'smart-0mb', getAiContext());
  $('btnPolishSummary').disabled = false;
  $('resSummary').value = res.text;
  store.set('resume', getResumeFormObj());
  renderResumePreview();
  toast(`Polished via ${res.engine}`);
});

// Login, PIN, Settings, AI Keys & Calm Themes
function loadSettingsUI() {
  const s = store.get('settings', {}), d = store.get('defaults', {}), localCloud = store.get('cloudAI', {}), serverCfg = store.get('serverAiConfig', {});
  $('sUrl').value = s.url || ''; $('sToken').value = s.token || '';
  $('dReminder').value = d.reminderTime || '19:30'; $('themeSelect').value = d.theme || 'light';
  const pal = d.palette || 'sand';
  $('paletteSwatches').querySelectorAll('.swatch-btn').forEach(b => b.classList.toggle('on', b.dataset.pal === pal));
  const activeProv = localCloud.provider || serverCfg.provider || 'none';
  $('cloudProvider').value = activeProv;
  $('cloudModel').value = localCloud.model || serverCfg.model || CLOUD_PROVIDERS.find(p => p.id === activeProv)?.defaultModel || '';
  $('cloudKey').value = localCloud.apiKey || '';
  $('cloudStorageMode').value = localCloud.storageMode || 'account';
  const sel = $('aiModelSelect');
  sel.innerHTML = AI_MODELS.map(m => `<option value="${esc(m.id)}">${esc(m.label)} (${esc(m.size)})</option>`).join('');
  sel.value = d.aiModel || 'smart-0mb';
  const seedInfo = store.get('seedInfo', null);
  $('seedStatusLbl').textContent = seedInfo ? `Trained on ${seedInfo.totalRecords} tasks (${seedInfo.tokens} AI tokens)` : 'Master data ready to load.';
  updateAIStatusUI();
}

async function updateAIStatusUI() {
  const d = store.get('defaults', {}), loaded = getLoadedModelId(), ctx = getAiContext();
  const cloudActive = ctx.cloud.provider && ctx.cloud.provider !== 'none' && (ctx.cloud.serverConfigured || ctx.cloud.apiKey);
  if (cloudActive) {
    const pname = ctx.cloud.provider === 'openai' ? 'ChatGPT' : ctx.cloud.provider === 'claude' ? 'Claude' : ctx.cloud.provider === 'groq' ? 'Groq' : 'Gemini';
    $('aiBadge').textContent = `${pname} + Offline`; $('aiBadge').className = 'badge ai-cloud';
    $('cloudStatus').textContent = `Connected: ${pname} (${ctx.cloud.model})`;
  } else {
    $('aiBadge').textContent = loaded ? 'Local LLM Ready' : 'Smart AI · 0 MB'; $('aiBadge').className = 'badge';
    $('cloudStatus').textContent = 'Using free built-in offline AI.';
  }
  const info = await getStorageInfo();
  $('storageStatus').textContent = `${isWebGPUAvailable() ? 'WebGPU supported' : 'Standard browser'}${info.supported ? ` · Storage: ${info.usedMB} MB` : ''}`;
  $('aiStatusText').textContent = loaded ? `Loaded: ${loaded}` : 'Instant 0 MB Smart AI is always active offline.';
}

$('btnSaveSettings').addEventListener('click', async () => {
  store.set('settings', { url: $('sUrl').value.trim(), token: $('sToken').value.trim() });
  $('sResult').textContent = 'Connecting…';
  try {
    await refreshMeta(true);
    $('sResult').textContent = 'Signed in & synced!';
    toast('Connected to Google Sheet!');
  } catch (e) { $('sResult').textContent = 'Error: ' + e.message; }
});
$('btnSignOut').addEventListener('click', () => {
  if (!confirm('Sign out of Google Sheet on this browser?')) return;
  localStorage.removeItem('wl.settings');
  $('sUrl').value = ''; $('sToken').value = ''; $('sResult').textContent = 'Signed out.';
  toast('Signed out');
});

$('btnSavePin').addEventListener('click', () => {
  const pin = $('pinInput').value.trim();
  if (pin) { store.set('pin', pin); toast('App PIN enabled'); }
  else { localStorage.removeItem('wl.pin'); toast('App PIN removed'); }
  $('pinInput').value = '';
});
$('btnUnlockPin').addEventListener('click', () => {
  if ($('pinUnlockInput').value === store.get('pin', '')) {
    $('pinModalCard').style.display = 'none'; $('modalBackdrop').classList.remove('open');
  } else toast('Wrong PIN');
});

$('cloudProvider').addEventListener('change', () => {
  const p = CLOUD_PROVIDERS.find(x => x.id === $('cloudProvider').value);
  if (p) $('cloudModel').value = p.defaultModel;
});
$('btnSaveCloudAI').addEventListener('click', async () => {
  const provider = $('cloudProvider').value, model = $('cloudModel').value.trim(), apiKey = $('cloudKey').value.trim(), storageMode = $('cloudStorageMode').value;
  $('cloudErr').style.display = 'none';
  if (provider === 'none') { store.set('cloudAI', { provider: 'none' }); updateAIStatusUI(); return toast('Cloud AI off'); }
  if (storageMode === 'account') {
    try {
      const res = await api('POST', null, { action: 'saveAiConfig', provider, model, apiKey });
      store.set('serverAiConfig', res.aiConfig); store.set('cloudAI', { provider, model: res.aiConfig.model, apiKey: '', storageMode: 'account' });
      $('cloudKey').value = ''; updateAIStatusUI(); toast('Saved to Google account!');
    } catch (e) { $('cloudErr').textContent = e.message; $('cloudErr').style.display = 'block'; }
  } else {
    store.set('cloudAI', { provider, model, apiKey: apiKey || store.get('cloudAI', {}).apiKey, storageMode: 'phone' });
    updateAIStatusUI(); toast('Saved in browser!');
  }
});
$('btnTestCloudAI').addEventListener('click', async () => {
  $('cloudErr').style.display = 'none';
  const res = await runLLMCompletion({ systemPrompt: 'Reply: AI ready.', userPrompt: 'Ping', preferredModelId: 'smart-0mb', aiContext: getAiContext() });
  if (res.text) { $('cloudStatus').textContent = `Working: ${res.engine}`; toast(`Connected: ${res.engine}`); }
  else { $('cloudErr').textContent = res.warning || 'Not configured'; $('cloudErr').style.display = 'block'; }
});

$('btnLoadLLM').addEventListener('click', async () => {
  const modelId = $('aiModelSelect').value, d = store.get('defaults', {}); d.aiModel = modelId; store.set('defaults', d);
  if (modelId === 'smart-0mb') { await updateAIStatusUI(); return toast('Using Instant Smart AI (0 MB)'); }
  $('btnLoadLLM').disabled = true; $('aiErrBox').style.display = 'none'; $('aiProgWrap').style.display = 'block';
  try {
    await loadWebLLM(modelId, p => { $('aiProgBar').style.width = Math.max(5, Math.round((p.progress || 0) * 100)) + '%'; $('aiStatusText').textContent = p.text || 'Loading…'; });
    toast('Offline LLM ready!');
  } catch (e) {
    d.aiModel = 'smart-0mb'; store.set('defaults', d); $('aiModelSelect').value = 'smart-0mb';
    $('aiErrBox').textContent = e.message; $('aiErrBox').style.display = 'block';
  } finally { $('btnLoadLLM').disabled = false; $('aiProgWrap').style.display = 'none'; updateAIStatusUI(); }
});
$('btnClearLLM').addEventListener('click', async () => { await clearLLMCache(); const d = store.get('defaults', {}); d.aiModel = 'smart-0mb'; store.set('defaults', d); updateAIStatusUI(); toast('Space freed'); });

$('paletteSwatches').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-pal]'); if (!b) return;
  const d = store.get('defaults', {}); d.palette = b.dataset.pal; store.set('defaults', d);
  $('paletteSwatches').querySelectorAll('.swatch-btn').forEach(x => x.classList.toggle('on', x === b)); applyTheme();
});
$('themeSelect').addEventListener('change', () => { const d = store.get('defaults', {}); d.theme = $('themeSelect').value; store.set('defaults', d); applyTheme(); });
$('btnSaveDefaults').addEventListener('click', () => {
  const d = store.get('defaults', {});
  store.set('defaults', { ...d, theme: $('themeSelect').value, role: $('dRole').value, status: $('dStatus').value, reminderTime: $('dReminder').value || '19:30' });
  applyTheme(); renderForm(); checkDailyReminderBanner(); toast('Defaults saved');
});
$('btnEnableNotifs').addEventListener('click', async () => { if ('Notification' in window) toast('Permission: ' + await Notification.requestPermission()); });

function checkDailyReminderBanner() {
  const rem = store.get('defaults', {}).reminderTime; if (!rem) return;
  const now = new Date(), hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), today = todayStr();
  if (hhmm >= rem && store.get('dismissedReminder', '') !== today && !store.get('queue', []).some(e => e.date === today) && !(store.get('stats', {})?.today > 0)) {
    $('reminderBannerText').textContent = `Gentle check-in (${rem}): take 15s to log today.`;
    $('reminderBanner').style.display = 'block';
  } else $('reminderBanner').style.display = 'none';
}
$('btnDismissReminder').addEventListener('click', () => { store.set('dismissedReminder', todayStr()); $('reminderBanner').style.display = 'none'; });

// ============================================================================
// Sync Engine, Seed Loader, Import / Export
// ============================================================================

let syncing = false;
function totalPendingCount() {
  return ['queue', 'taskQueue', 'noteQueue', 'habitQueue', 'habitLogQueue', 'checkinQueue', 'financeQueue', 'goalQueue', 'recurringQueue']
    .reduce((sum, k) => sum + store.get(k, []).length, 0) + (store.get('budgetPending', false) ? 1 : 0);
}
function renderQueue() {
  const n = totalPendingCount();
  $('queueCard').style.display = n ? 'block' : 'none';
  $('queueText').textContent = `${n} item${n === 1 ? '' : 's'} waiting to sync`;
}

async function syncAllQueues(manual) {
  const total = totalPendingCount();
  if (!total) { if (manual) toast('Everything is synced'); return; }
  if (!navigator.onLine) { if (manual) toast(`Offline (${total} waiting)`); return; }
  const s = store.get('settings', {}); if (!s.url || !s.token) return;
  if (syncing) return;
  syncing = true;
  let count = 0;
  try {
    const push = async (key, action, payloadKey, mergeFn, storeKey) => {
      const list = store.get(key, []);
      if (!list.length) return;
      const res = await api('POST', null, { action, [payloadKey]: list });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId || r.id));
      store.set(key, store.get(key, []).filter(x => !done.has(x.clientId || x.id)));
      if (mergeFn && Array.isArray(res[storeKey])) store.set(storeKey, mergeFn(res[storeKey]));
      count += done.size;
    };
    await push('queue', 'log', 'entries');
    await push('taskQueue', 'closeTask', 'updates');
    await push('noteQueue', 'syncNotes', 'notes', mergeQueuedNotes, 'notes');
    await push('checkinQueue', 'syncCheckins', 'checkins', mergeQueuedCheckins, 'checkins');
    await push('financeQueue', 'syncFinance', 'finance', mergeQueuedFinance, 'finance');
    await push('goalQueue', 'syncGoals', 'goals', mergeQueuedGoals, 'goals');
    await push('recurringQueue', 'syncRecurring', 'recurring', mergeQueuedRecurring, 'recurring');

    if (store.get('budgetPending', false)) {
      const res = await api('POST', null, { action: 'saveBudgets', budgets: store.get('budgets', {}) });
      if (res.budgets) store.set('budgets', res.budgets);
      store.set('budgetPending', false);
      count += 1;
    }

    const hq = store.get('habitQueue', []), hlq = store.get('habitLogQueue', []);
    if (hq.length || hlq.length) {
      const res = await api('POST', null, { action: 'syncHabits', habits: hq, habitLogs: hlq });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId || r.id));
      store.set('habitQueue', store.get('habitQueue', []).filter(h => !done.has(h.id)));
      store.set('habitLogQueue', store.get('habitLogQueue', []).filter(l => !done.has(l.clientId)));
      count += done.size;
    }
    if (count > 0) { toast(`Synced ${count} updates`); refreshMeta(); }
  } catch (e) { toast(`Kept offline: ${e.message}`); }
  finally { syncing = false; renderQueue(); renderGlance(); }
}
$('btnSyncNow').addEventListener('click', () => syncAllQueues(true));

async function refreshMeta(throwOnError = false) {
  if (!navigator.onLine || !store.get('settings', {}).url) return;
  try {
    const m = await api('GET', { action: 'meta' });
    store.set('meta', { projects: m.projects, pillars: m.pillars, statuses: m.statuses, roles: m.roles, nextTaskId: m.nextTaskId });
    if (Array.isArray(m.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(m.openTasks));
    if (Array.isArray(m.notes)) store.set('notes', mergeQueuedNotes(m.notes));
    if (Array.isArray(m.habits) && m.habits.length) store.set('habits', mergeQueuedHabits(m.habits));
    if (Array.isArray(m.habitLogs)) store.set('habitLogs', mergeQueuedHabitLogs(m.habitLogs));
    if (Array.isArray(m.checkins)) store.set('checkins', mergeQueuedCheckins(m.checkins));
    if (Array.isArray(m.finance)) store.set('finance', mergeQueuedFinance(m.finance));
    if (Array.isArray(m.goals)) store.set('goals', mergeQueuedGoals(m.goals));
    if (Array.isArray(m.recurring)) store.set('recurring', mergeQueuedRecurring(m.recurring));
    if (m.budgets && !store.get('budgetPending', false)) store.set('budgets', m.budgets);
    if (Array.isArray(m.allLogs)) store.set('allLogs', m.allLogs);
    if (m.resume) store.set('resume', m.resume);
    if (m.aiConfig) store.set('serverAiConfig', m.aiConfig);
    renderForm(); renderTasks(); renderEditableLogs(); renderFinance(); renderGoals(); renderNotes(); renderHabits(); loadTodayCheckinUI(); renderGlance(); renderTodayFeed(); renderStreakCard(); updateAIStatusUI();
  } catch (e) { if (throwOnError) throw e; }
}

async function loadMasterSeed(force = false) {
  try {
    const existingInfo = store.get('seedInfo', null);
    if (!force && existingInfo && existingInfo.version === 'MT-1414') return;
    const r = await fetch('seed-data.json'); if (!r.ok) return;
    const seed = await r.json();
    const tokenCount = importTrainedMemory(seed.aiMemory, force);
    if (Array.isArray(seed.monthwise)) store.set('monthwise', seed.monthwise);
    if (force || !store.get('settings', {}).url) {
      store.set('meta', seed.meta);
      store.set('openTasks', applyQueuedTaskUpdates(seed.openTasks || []));
      store.set('stats', { today: 0, week: 0, open: (seed.openTasks || []).length, streak: 0, last14: [], byProject30: seed.byProjectAll || [], openByProject: seed.openByProject || [], recent: seed.recent || [], weekEntries: (seed.recent || []).slice(0, 30), generatedAt: new Date().toISOString() });
    }
    store.set('seedInfo', { version: seed.meta?.nextTaskId || 'MT-1414', totalRecords: seed.totalRecords, tokens: tokenCount, dateRange: seed.dateRange });
    renderForm(); renderTasks(); renderRecentHistory(); renderMonthwise(); renderGlance();
    if (force) toast(`Loaded ${seed.totalRecords} tasks & trained ${tokenCount} AI tokens`);
  } catch { /* ignore */ }
}
$('btnReloadSeed').addEventListener('click', () => loadMasterSeed(true));
$('btnImportFile').addEventListener('click', () => $('importFileInput').click());
$('importFileInput').addEventListener('change', async ev => {
  const f = ev.target.files?.[0]; if (!f) return;
  try {
    const txt = await f.text();
    if (f.name.toLowerCase().endsWith('.json')) {
      const d = JSON.parse(txt);
      if (d.aiMemory) importTrainedMemory(d.aiMemory, false);
      if (d.finance) store.set('finance', mergeQueuedFinance(d.finance));
      if (d.goals) store.set('goals', mergeQueuedGoals(d.goals));
      if (d.resume) store.set('resume', d.resume);
      toast('Imported JSON backup!');
    }
    renderForm(); renderFinance(); renderGoals(); loadResumeUI(); renderGlance();
  } catch (e) { toast('Import failed: ' + e.message); }
  finally { ev.target.value = ''; }
});

function downloadFile(name, text, mime) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
$('btnExportJson').addEventListener('click', () => {
  downloadFile(`dipraj-os-backup-${todayStr()}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), finance: store.get('finance', []), goals: store.get('goals', []), notes: store.get('notes', []), habits: store.get('habits', []), checkins: store.get('checkins', []), resume: store.get('resume', DEFAULT_RESUME), stats: store.get('stats', null) }, null, 2), 'application/json');
});
$('btnExportCsv').addEventListener('click', () => {
  const rows = [...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })), ...(store.get('stats', {})?.recent || [])];
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  downloadFile(`worklog-${todayStr()}.csv`, ['ID,Date,Project,Status,Description,Remarks'].concat(rows.map(r => [r.id, r.date, r.project, r.status, r.desc, r.remarks].map(cell).join(','))).join('\n'), 'text/csv');
});
$('btnForceUpdate').addEventListener('click', async () => {
  if ('caches' in window) { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('worklog')).map(k => caches.delete(k))); }
  if ('serviceWorker' in navigator) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.update())); }
  location.reload();
});

// ============================================================================
// Navigation & Startup
// ============================================================================

function switchView(viewName, subTab) {
  document.querySelectorAll('nav.app-nav button').forEach(x => x.classList.toggle('on', x.dataset.v === viewName));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + viewName));
  if (viewName === 'home') { renderGlance(); renderTodayFeed(); }
  if (viewName === 'work') switchWorkSub(subTab || 'log');
  if (viewName === 'life') switchLifeSub(subTab || 'money');
  if (viewName === 'insights') loadStats(false);
  if (viewName === 'studio') switchStudioSub(subTab || 'resume');
}
document.querySelectorAll('nav.app-nav button').forEach(b => b.addEventListener('click', () => switchView(b.dataset.v)));

function showNet() {
  const on = navigator.onLine;
  $('net').textContent = on ? 'Online' : 'Offline';
  $('net').className = 'badge ' + (on ? 'ok' : 'off');
  if (on) syncAllQueues(false);
}
window.addEventListener('online', showNet);
window.addEventListener('offline', showNet);

applyTheme();
renderForm();
renderQueue();
renderTasks();
renderFinance();
renderGoals();
renderHabits();
renderNotes();
loadTodayCheckinUI();
loadResumeUI();
renderGlance();
renderTodayFeed();
renderStreakCard();
renderMonthwise();
renderTimer();
if (store.get('timer', null)) timerInterval = setInterval(renderTimer, 1000);
showNet();
loadMasterSeed(false);
refreshMeta();
updateAIStatusUI();
checkDailyReminderBanner();
setInterval(checkDailyReminderBanner, 60000);

if (store.get('pin', '')) {
  $('editModalCard').style.display = 'none';
  $('pinModalCard').style.display = 'block';
  $('modalBackdrop').classList.add('open');
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
