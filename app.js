// Work Log AI v2.1 - Offline-first PWA Controller
import {
  AI_MODELS,
  CLOUD_PROVIDERS,
  answerQuestionOffline,
  clearLLMCache,
  draftFollowUpMessage,
  generateReportWithAI,
  getLoadedModelId,
  getStorageInfo,
  importTrainedMemory,
  isWebGPUAvailable,
  learnFromEntry,
  loadWebLLM,
  parseBatchNotesWithAI,
  runLLMCompletion,
  seedMemoryFromSheet
} from './ai-engine.js';

const $ = id => document.getElementById(id);

const store = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem('wl.' + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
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

// ============================================================================
// Utilities & Theme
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

function fillSelect(sel, items, value) {
  sel.innerHTML = items.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (value && items.includes(value)) sel.value = value;
}

function statusPillClass(status) {
  const s = String(status || '').toLowerCase();
  if (s.startsWith('done')) return 'done';
  if (s.includes('progress')) return 'prog';
  if (s.includes('block')) return 'blk';
  return 'open';
}

function shortProj(name) {
  return String(name || '').split(' - ')[0].split(' (')[0].slice(0, 22);
}

const PROJ_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#ea580c', '#4f46e5'];
function projColor(name) {
  let h = 0;
  const s = String(name || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return PROJ_COLORS[h % PROJ_COLORS.length];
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
  const palette = d.palette || 'ocean';
  const mode = d.theme || 'auto';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = palette === 'midnight' || mode === 'dark' || (mode === 'auto' && prefersDark);
  document.documentElement.setAttribute('data-palette', palette);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

  const metaColors = { ocean: '#1e3a8a', aurora: '#065f46', sunset: '#9a3412', plum: '#4c1d95', midnight: '#0f172a' };
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', dark ? '#0f172a' : (metaColors[palette] || '#1e3a8a'));

  const hr = new Date().getHours();
  $('hdrGreeting').textContent = hr < 12 ? 'Good morning · Dipraj' : hr < 17 ? 'Good afternoon · Dipraj' : 'Good evening · Dipraj';
}

if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
}

// ============================================================================
// Apps Script API Client & Metadata
// ============================================================================

async function api(method, params, body) {
  const s = store.get('settings', {});
  if (!s.url || !s.token) throw new Error('Open Settings and connect your sheet first');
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

// ============================================================================
// Glance Strip
// ============================================================================

function renderGlance() {
  const today = todayStr();
  const s = store.get('stats', {}) || {};
  const queuedToday = store.get('queue', []).filter(e => e.date === today).length;
  const remoteToday = (s.generatedAt && s.generatedAt.slice(0, 10) === today) ? Number(s.today || 0) : Number(s.today || 0);
  $('glToday').textContent = remoteToday + queuedToday;

  const openList = applyQueuedTaskUpdates(store.get('openTasks', []));
  $('glOpen').textContent = openList.length || (s.open ?? 0);

  const habits = store.get('habits', []).filter(h => h.active !== false);
  const doneIds = new Set(store.get('habitLogs', []).filter(l => l.date === today && l.done).map(l => l.habitId));
  const doneHabits = habits.filter(h => doneIds.has(h.id)).length;
  $('glHabits').textContent = `${doneHabits}/${habits.length}`;

  $('glStreak').textContent = `${s.streak ?? 0}d`;
}

document.querySelectorAll('.glance-btn[data-jump]').forEach(btn => {
  btn.addEventListener('click', () => {
    const [v, sub] = btn.dataset.jump.split(':');
    switchView(v, sub);
  });
});

// ============================================================================
// Log Form + Recent Project Chips + AI Batch Capture + Voice
// ============================================================================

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
  fillSelect($('status'), m.statuses, d.status || 'Done');
  fillSelect($('role'), m.roles, d.role || 'Self-initiated by Dipraj');
  fillSelect($('dStatus'), m.statuses, d.status || 'Done');
  fillSelect($('dRole'), m.roles, d.role || 'Self-initiated by Dipraj');
  fillSelect($('noteProj'), ['', ...m.projects], '');
  fillSelect($('taskFilterProject'), ['', ...m.projects], $('taskFilterProject').value);
  if ($('taskFilterProject').options[0]) $('taskFilterProject').options[0].textContent = 'All projects';
  if ($('noteProj').options[0]) $('noteProj').options[0].textContent = 'General / No project';

  renderPillars();
  renderRecentProjChips();
  if (!$('date').value) $('date').value = todayStr();
  $('nextId').textContent = m.nextTaskId ? `Next ID in sheet: ${m.nextTaskId}` : '';
}

function renderPillars() {
  const p = $('project').value;
  const list = meta().pillars.filter(x => x.project === p).map(x => x.pillar);
  fillSelect($('pillar'), ['', ...list], store.get('lastPillar', {})[p]);
}

$('project').addEventListener('change', () => {
  renderPillars();
  renderRecentProjChips();
});

$('presetChips').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-preset]');
  if (!btn) return;
  const box = $('aiRaw');
  box.value = btn.dataset.preset + box.value;
  box.focus();
});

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
      ${it.remarks ? `<small class="muted" style="display:block;margin-top:4px">Remarks: ${esc(it.remarks)}</small>` : ''}
    </div>
  `).join('');
  $('batchPreviewCard').style.display = 'block';
}

$('btnCancelBatch').addEventListener('click', () => {
  pendingBatch = [];
  $('batchPreviewCard').style.display = 'none';
});

$('btnSaveBatch').addEventListener('click', async () => {
  const cards = Array.from($('batchList').querySelectorAll('.batch-item'));
  if (!cards.length) return;
  const q = store.get('queue', []);
  const dateVal = $('date').value || todayStr();

  cards.forEach((card, idx) => {
    const base = pendingBatch[idx] || {};
    const desc = card.querySelector('.b-desc').value.trim();
    const project = card.querySelector('.b-proj').value;
    const status = card.querySelector('.b-status').value;
    if (!desc) return;
    const entry = {
      clientId: uid('wl-'),
      description: desc,
      project,
      pillar: base.pillar || '',
      status,
      date: dateVal,
      role: base.role || store.get('defaults', {}).role || 'Self-initiated by Dipraj',
      raisedBy: base.raisedBy || '',
      input: base.input || '',
      action: base.action || '',
      output: base.output || '',
      remarks: base.remarks || ''
    };
    learnFromEntry(entry);
    recordRecentProject(entry.project);
    q.push(entry);
  });

  store.set('queue', q);
  pendingBatch = [];
  $('batchPreviewCard').style.display = 'none';
  $('aiRaw').value = '';
  $('aiParseMeta').textContent = 'Batch saved!';
  renderRecentProjChips();
  renderQueue();
  renderGlance();
  renderRecentHistory();
  await syncAllQueues(false);
});

async function runAIFill() {
  const raw = $('aiRaw').value.trim();
  if (!raw) {
    toast('Type or speak a rough note first');
    return;
  }
  const btn = $('btnAiFill');
  btn.disabled = true;
  btn.textContent = 'Thinking…';
  $('aiErrBanner').style.display = 'none';

  try {
    const d = store.get('defaults', {});
    const aiModel = d.aiModel || 'smart-0mb';
    const result = await parseBatchNotesWithAI(
      raw,
      meta(),
      { ...d, lastProject: store.get('lastProject', meta().projects[0]) },
      aiModel,
      p => { $('aiParseMeta').textContent = p.text || 'Loading AI…'; },
      getAiContext()
    );

    if (result.isBatch) {
      $('aiParseMeta').textContent = `${result.items[0].engine} · Split into ${result.items.length} entries`;
      renderBatchPreview(result.items);
      toast(`Split into ${result.items.length} drafts — review & Save All`);
      return;
    }

    $('batchPreviewCard').style.display = 'none';
    const parsed = result.items[0];
    if (parsed.warning) {
      $('aiErrBanner').textContent = `Cloud/Local AI note: ${parsed.warning} (used 0 MB Smart AI fallback)`;
      $('aiErrBanner').style.display = 'block';
    }
    $('desc').value = parsed.description;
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

    if (parsed.raisedBy || parsed.action || parsed.output || parsed.remarks) {
      $('moreDetails').open = true;
    }

    flashAiFields(['desc', 'project', 'status']);
    $('aiParseMeta').textContent = parsed.suggestedKind === 'note'
      ? `${parsed.engine} · Looks like a Note (or save as Log)`
      : `${parsed.engine} · Filled`;
    toast(`Filled by ${parsed.engine}`);
  } catch (err) {
    $('aiErrBanner').textContent = 'AI error: ' + (err?.message || err);
    $('aiErrBanner').style.display = 'block';
    toast('AI error — check message');
  } finally {
    btn.disabled = false;
    btn.textContent = '✦ AI Fill';
  }
}

$('btnAiFill').addEventListener('click', runAIFill);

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
  toast('Saved to Quick Notes');
});

// Voice Input via Web Speech API
let recognition = null;
let listening = false;

$('btnVoice').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast('Voice input not supported in this browser');
    return;
  }
  if (listening && recognition) {
    recognition.stop();
    return;
  }
  recognition = new SR();
  recognition.lang = 'en-IN';
  recognition.interimResults = true;
  recognition.continuous = false;

  const baseText = $('aiRaw').value.trim();
  listening = true;
  $('btnVoice').classList.add('mic-on');
  $('btnVoice').textContent = '■ Stop';
  $('aiParseMeta').textContent = 'Listening… speak naturally';

  recognition.onresult = ev => {
    let transcript = '';
    for (let i = 0; i < ev.results.length; i++) transcript += ev.results[i][0].transcript;
    $('aiRaw').value = (baseText ? baseText + ' ' : '') + transcript.trim();
  };
  recognition.onerror = ev => toast('Voice error: ' + ev.error);
  recognition.onend = () => {
    listening = false;
    $('btnVoice').classList.remove('mic-on');
    $('btnVoice').textContent = '🎤 Speak';
    if ($('aiRaw').value.trim()) runAIFill();
    else $('aiParseMeta').textContent = 'Type, paste multiple lines, or speak';
  };
  recognition.start();
});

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
  const lp = store.get('lastPillar', {});
  lp[entry.project] = entry.pillar;
  store.set('lastPillar', lp);
  recordRecentProject(entry.project);
  learnFromEntry(entry);

  const q = store.get('queue', []);
  q.push(entry);
  store.set('queue', q);

  ['aiRaw', 'desc', 'raisedBy', 'input', 'action', 'output', 'remarks'].forEach(id => { $(id).value = ''; });
  $('aiParseMeta').textContent = 'Type, paste multiple lines, or speak';
  $('moreDetails').open = false;

  renderRecentProjChips();
  renderQueue();
  renderGlance();
  renderRecentHistory();
  checkDailyReminderBanner();
  await syncAllQueues(false);
});

// ============================================================================
// Offline Queues & Sync Engine
// ============================================================================

let syncing = false;

function totalPendingCount() {
  return (
    store.get('queue', []).length +
    store.get('taskQueue', []).length +
    store.get('noteQueue', []).length +
    store.get('habitQueue', []).length +
    store.get('habitLogQueue', []).length +
    store.get('checkinQueue', []).length
  );
}

function renderQueue() {
  const n = totalPendingCount();
  $('queueCard').style.display = n ? 'block' : 'none';
  $('queueText').textContent = `${n} item${n === 1 ? '' : 's'} waiting to sync`;
}

async function syncAllQueues(manual) {
  const total = totalPendingCount();
  if (!total) {
    if (manual) toast('Everything is synced');
    return;
  }
  if (!navigator.onLine) {
    toast(`Saved offline (${total} waiting)`);
    return;
  }
  if (syncing) return;

  const settings = store.get('settings', {});
  if (!settings.url || !settings.token) {
    if (manual) toast('Connect your Google Sheet in Settings first');
    return;
  }

  syncing = true;
  let syncedAny = 0;
  let lastCreatedId = null;

  try {
    const q = store.get('queue', []);
    if (q.length) {
      const res = await api('POST', null, { action: 'log', entries: q });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId));
      store.set('queue', store.get('queue', []).filter(e => !done.has(e.clientId)));
      const ids = (res.results || []).filter(r => r.ok).map(r => r.taskId);
      syncedAny += ids.length;
      if (ids.length === 1) lastCreatedId = ids[0];
    }

    const tq = store.get('taskQueue', []);
    if (tq.length) {
      const res = await api('POST', null, { action: 'closeTask', updates: tq });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId));
      store.set('taskQueue', store.get('taskQueue', []).filter(u => !done.has(u.clientId)));
      syncedAny += done.size;
    }

    const nq = store.get('noteQueue', []);
    if (nq.length) {
      const res = await api('POST', null, { action: 'syncNotes', notes: nq });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId));
      store.set('noteQueue', store.get('noteQueue', []).filter(n => !done.has(n.clientId)));
      if (Array.isArray(res.notes)) store.set('notes', mergeQueuedNotes(res.notes));
      syncedAny += done.size;
    }

    const hq = store.get('habitQueue', []);
    const hlq = store.get('habitLogQueue', []);
    if (hq.length || hlq.length) {
      const res = await api('POST', null, { action: 'syncHabits', habits: hq, habitLogs: hlq });
      const doneIds = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId || r.id));
      store.set('habitQueue', store.get('habitQueue', []).filter(h => !doneIds.has(h.id)));
      store.set('habitLogQueue', store.get('habitLogQueue', []).filter(l => !doneIds.has(l.clientId)));
      syncedAny += doneIds.size;
    }

    const cq = store.get('checkinQueue', []);
    if (cq.length) {
      const res = await api('POST', null, { action: 'syncCheckins', checkins: cq });
      const done = new Set((res.results || []).filter(r => r.ok).map(r => r.clientId));
      store.set('checkinQueue', store.get('checkinQueue', []).filter(c => !done.has(c.clientId)));
      syncedAny += done.size;
    }

    if (lastCreatedId && syncedAny === 1) toast(`Saved to sheet as ${lastCreatedId}`);
    else if (syncedAny > 0) toast(`Synced ${syncedAny} update${syncedAny === 1 ? '' : 's'}`);
    refreshMeta();
  } catch (e) {
    toast(`Kept on phone: ${e.message}`);
  } finally {
    syncing = false;
    renderQueue();
    renderGlance();
  }
}

$('btnSyncNow').addEventListener('click', () => syncAllQueues(true));

async function refreshMeta() {
  if (!navigator.onLine) return;
  try {
    const m = await api('GET', { action: 'meta' });
    store.set('meta', {
      projects: m.projects,
      pillars: m.pillars,
      statuses: m.statuses,
      roles: m.roles,
      nextTaskId: m.nextTaskId
    });
    if (Array.isArray(m.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(m.openTasks));
    if (Array.isArray(m.notes)) store.set('notes', mergeQueuedNotes(m.notes));
    if (Array.isArray(m.habits) && m.habits.length) store.set('habits', mergeQueuedHabits(m.habits));
    if (Array.isArray(m.habitLogs)) store.set('habitLogs', mergeQueuedHabitLogs(m.habitLogs));
    if (Array.isArray(m.checkins)) store.set('checkins', mergeQueuedCheckins(m.checkins));
    if (m.aiConfig) store.set('serverAiConfig', m.aiConfig);

    const keepDesc = $('desc').value;
    renderForm();
    $('desc').value = keepDesc;
    renderTasks();
    renderNotes();
    renderHabits();
    loadTodayCheckinUI();
    renderGlance();
    updateAIStatusUI();
  } catch { /* offline or unconfigured */ }
}

// ============================================================================
// Tasks & Waiting-On Follow-ups Radar
// ============================================================================

let taskMode = 'all';

function applyQueuedTaskUpdates(tasks) {
  const tq = store.get('taskQueue', []);
  if (!tq.length) return tasks;
  const byId = {};
  for (const u of tq) byId[u.taskId] = u;
  return tasks
    .map(t => {
      const u = byId[t.id];
      return u ? { ...t, status: u.status, remarks: u.remarks || t.remarks } : t;
    })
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
    if (q) {
      const hay = `${t.id} ${t.desc} ${t.project} ${t.remarks} ${t.raisedBy || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const el = $('tasksList');
  if (!filtered.length) {
    el.innerHTML = `<p class="muted">${baseList.length ? 'No tasks match your filter.' : 'No open tasks cached. Tap Refresh when online.'}</p>`;
    return;
  }

  el.innerHTML = filtered.map(t => `
    <div class="item" style="--pcolor:${projColor(t.project)}">
      <div><b>${esc(t.desc)}</b></div>
      <small>
        ${esc(t.id)} · ${esc(t.date)} · ${esc(shortProj(t.project))}
        ${t.raisedBy && !/^dipraj$/i.test(t.raisedBy) ? `· 👤 ${esc(t.raisedBy)}` : ''}
        <span class="pill ${statusPillClass(t.status)}">${esc(t.status)}</span>
      </small>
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
    const aiModel = store.get('defaults', {}).aiModel || 'smart-0mb';
    const res = await draftFollowUpMessage(task, aiModel, getAiContext());
    $('followUpText').value = res.message;
    $('followUpBox').style.display = 'block';
    $('followUpBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  let newStatus = task.status;
  let newRemarks = task.remarks || '';
  if (act === 'done') newStatus = 'Done';
  else if (act === 'prog') newStatus = task.status === 'In progress' ? 'Blocked' : 'In progress';
  else if (act === 'note') {
    const input = prompt(`Remark for ${taskId}:`, newRemarks);
    if (input === null) return;
    newRemarks = input.trim();
  }

  const tq = store.get('taskQueue', []);
  tq.push({
    clientId: uid('tu-'),
    taskId,
    status: newStatus,
    closedOn: /^done/i.test(newStatus) ? todayStr() : '',
    remarks: newRemarks
  });
  store.set('taskQueue', tq);
  store.set('openTasks', applyQueuedTaskUpdates(tasks));
  renderTasks();
  renderQueue();
  renderGlance();
  toast(act === 'done' ? `Marked ${taskId} Done` : `Updated ${taskId}`);
  await syncAllQueues(false);
});

$('btnCloseFollowUp').addEventListener('click', () => { $('followUpBox').style.display = 'none'; });
$('btnCopyFollowUp').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('followUpText').value);
    toast('Follow-up copied!');
  } catch { toast('Select and copy manually'); }
});

['taskSearch', 'taskFilterProject', 'taskFilterStatus'].forEach(id => {
  $(id).addEventListener('input', renderTasks);
  $(id).addEventListener('change', renderTasks);
});

$('btnRefreshTasks').addEventListener('click', async () => {
  if (!navigator.onLine) return toast('Offline — showing cached open tasks');
  try {
    const res = await api('GET', { action: 'tasks' });
    store.set('openTasks', applyQueuedTaskUpdates(res.openTasks || []));
    renderTasks();
    renderGlance();
    toast('Open tasks updated');
  } catch (e) { toast(e.message); }
});

// ============================================================================
// Track Tab: Focus Timer + Top 3 Priorities + Mood/Energy + Habits + Notes
// ============================================================================

function switchTrackSub(sub) {
  $('segTrack').querySelectorAll('button[data-sub]').forEach(b => b.classList.toggle('on', b.dataset.sub === sub));
  $('sub-focus').style.display = sub === 'focus' ? 'block' : 'none';
  $('sub-habits').style.display = sub === 'habits' ? 'block' : 'none';
  $('sub-notes').style.display = sub === 'notes' ? 'block' : 'none';
}

$('segTrack').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-sub]');
  if (btn) switchTrackSub(btn.dataset.sub);
});

// Focus Timer
let timerInterval = null;

function renderTimer() {
  const t = store.get('timer', null);
  if (!t) {
    $('timerDisplay').textContent = '25:00';
    $('timerStateLbl').textContent = 'Ready';
    $('timerBadge').style.display = 'none';
    $('btnTimerStop').style.display = 'none';
    $('btnTimerLog').style.display = 'none';
    return;
  }
  const leftMs = Math.max(0, t.endAt - Date.now());
  const secs = Math.ceil(leftMs / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const txt = `${mm}:${ss}`;
  $('timerDisplay').textContent = txt;
  $('timerBadge').textContent = `⏱ ${txt}`;
  $('timerBadge').style.display = 'inline-block';
  $('btnTimerStop').style.display = 'inline-block';

  if (leftMs <= 0) {
    $('timerStateLbl').textContent = `${t.durationMin}m complete!`;
    $('btnTimerLog').style.display = 'block';
    clearInterval(timerInterval);
    timerInterval = null;
    if ('Notification' in window && Notification.permission === 'granted' && !t.notified) {
      store.set('timer', { ...t, notified: true });
      new Notification('Focus Session Complete!', { body: `${t.durationMin}m on ${shortProj(t.project)}` });
    }
  } else {
    $('timerStateLbl').textContent = `Focusing: ${shortProj(t.project)}`;
    $('btnTimerLog').style.display = 'none';
  }
}

function startTimer(minutes) {
  const proj = $('timerProj').value || meta().projects[0];
  store.set('timer', {
    endAt: Date.now() + minutes * 60 * 1000,
    durationMin: minutes,
    project: proj,
    notified: false
  });
  if (!timerInterval) timerInterval = setInterval(renderTimer, 1000);
  renderTimer();
  toast(`${minutes}m focus started`);
}

$('btnTimer15').addEventListener('click', () => startTimer(15));
$('btnTimer25').addEventListener('click', () => startTimer(25));
$('btnTimer45').addEventListener('click', () => startTimer(45));
$('btnTimerStop').addEventListener('click', () => {
  localStorage.removeItem('wl.timer');
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  renderTimer();
});
$('timerBadge').addEventListener('click', () => switchView('track', 'focus'));

$('btnTimerLog').addEventListener('click', () => {
  const t = store.get('timer', null);
  if (!t) return;
  $('desc').value = `${t.durationMin}m deep focus work on ${shortProj(t.project)}`;
  $('project').value = t.project;
  renderPillars();
  renderRecentProjChips();
  $('action').value = `${t.durationMin}m Focus Timer session`;
  $('moreDetails').open = true;
  localStorage.removeItem('wl.timer');
  renderTimer();
  switchView('log');
  toast('Session loaded into Work Log — edit details & Save');
});

// Daily Priorities & Mood/Energy Check-ins
let selectedMood = 0;
let selectedEnergy = 0;

function mergeQueuedCheckins(remote) {
  const cq = store.get('checkinQueue', []);
  const map = new Map();
  for (const c of remote) map.set(c.date, c);
  for (const c of cq) map.set(c.date, c);
  return Array.from(map.values());
}

function renderScale(containerId, val) {
  $(containerId).querySelectorAll('.scale-btn').forEach(b => {
    b.classList.toggle('on', Number(b.dataset.val) === val);
  });
}

$('moodScale').addEventListener('click', ev => {
  const b = ev.target.closest('.scale-btn');
  if (!b) return;
  selectedMood = Number(b.dataset.val);
  renderScale('moodScale', selectedMood);
});

$('energyScale').addEventListener('click', ev => {
  const b = ev.target.closest('.scale-btn');
  if (!b) return;
  selectedEnergy = Number(b.dataset.val);
  renderScale('energyScale', selectedEnergy);
});

function loadTodayCheckinUI() {
  const today = todayStr();
  const c = store.get('checkins', []).find(x => x.date === today) || {};
  const p = c.priorities || [];
  $('mit1').value = p[0]?.text || '';
  $('mit1Done').checked = !!p[0]?.done;
  $('mit2').value = p[1]?.text || '';
  $('mit2Done').checked = !!p[1]?.done;
  $('mit3').value = p[2]?.text || '';
  $('mit3Done').checked = !!p[2]?.done;
  selectedMood = Number(c.mood) || 0;
  selectedEnergy = Number(c.energy) || 0;
  renderScale('moodScale', selectedMood);
  renderScale('energyScale', selectedEnergy);
  $('dayReflection').value = c.reflection || '';
}

$('btnSaveCheckin').addEventListener('click', async () => {
  const today = todayStr();
  const priorities = [
    { text: $('mit1').value.trim(), done: $('mit1Done').checked },
    { text: $('mit2').value.trim(), done: $('mit2Done').checked },
    { text: $('mit3').value.trim(), done: $('mit3Done').checked }
  ].filter(x => x.text);

  const entry = {
    clientId: uid('ci-'),
    date: today,
    mood: selectedMood,
    energy: selectedEnergy,
    priorities,
    reflection: $('dayReflection').value.trim(),
    updatedAt: new Date().toISOString()
  };

  const list = store.get('checkins', []).filter(x => x.date !== today);
  list.unshift(entry);
  store.set('checkins', list);

  const cq = store.get('checkinQueue', []).filter(x => x.date !== today);
  cq.push(entry);
  store.set('checkinQueue', cq);

  renderQueue();
  toast('Daily check-in saved!');
  await syncAllQueues(false);
});

// Habits
function mergeQueuedHabits(remoteHabits) {
  const local = store.get('habits', []);
  const map = new Map();
  for (const h of remoteHabits) map.set(h.id, h);
  for (const h of local) {
    if (h.active === false) map.delete(h.id);
    else if (!map.has(h.id)) map.set(h.id, h);
  }
  return Array.from(map.values());
}

function mergeQueuedHabitLogs(remoteLogs) {
  const q = store.get('habitLogQueue', []);
  const map = new Map();
  for (const l of remoteLogs) map.set(`${l.date}|||${l.habitId}`, l);
  for (const l of q) map.set(`${l.date}|||${l.habitId}`, l);
  return Array.from(map.values());
}

function renderHabits() {
  const today = todayStr();
  $('habitDateLbl').textContent = today;
  const habits = store.get('habits', []).filter(h => h.active !== false);
  const logs = store.get('habitLogs', []);
  const logSet = new Set(logs.filter(l => l.done).map(l => `${l.date}|||${l.habitId}`));

  const el = $('habitsList');
  if (!habits.length) {
    el.innerHTML = '<p class="muted">No habits yet. Add one below (e.g. Daily Work Log, Deep Work, Reading).</p>';
    renderGlance();
    return;
  }

  const last7 = [];
  for (let i = 6; i >= 0; i--) last7.push(shiftDate(today, -i));

  el.innerHTML = habits.map(h => {
    const doneToday = logSet.has(`${today}|||${h.id}`);
    let streak = 0;
    let cur = doneToday ? today : shiftDate(today, -1);
    while (logSet.has(`${cur}|||${h.id}`)) {
      streak++;
      cur = shiftDate(cur, -1);
    }
    const dots = last7.map(d => `<span class="dot ${logSet.has(`${d}|||${h.id}`) ? 'on' : ''}" title="${d}"></span>`).join('');
    return `
      <div class="habit-row">
        <div>
          <b>${esc(h.name)}</b>
          <div class="muted">${esc(h.target || 'Daily')}${h.reminderTime ? ' · ⏰ ' + esc(h.reminderTime) : ''} · ${streak}d streak</div>
          <div class="dots">${dots}</div>
        </div>
        <div class="row-tight">
          <button type="button" class="${doneToday ? 'ok' : 'ghost'} sm" data-hact="toggle" data-hid="${esc(h.id)}">
            ${doneToday ? '✓ Done' : 'Check in'}
          </button>
          <button type="button" class="danger sm" data-hact="del" data-hid="${esc(h.id)}">✕</button>
        </div>
      </div>
    `;
  }).join('');
  renderGlance();
}

$('habitForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const name = $('habitName').value.trim();
  if (!name) return;
  const habit = {
    id: uid('H-'),
    name,
    target: $('habitTarget').value.trim() || 'Daily',
    reminderTime: $('habitTime').value || '',
    active: true,
    createdAt: new Date().toISOString()
  };
  const habits = store.get('habits', []);
  habits.push(habit);
  store.set('habits', habits);
  const hq = store.get('habitQueue', []);
  hq.push(habit);
  store.set('habitQueue', hq);

  $('habitName').value = '';
  $('habitTime').value = '';
  renderHabits();
  renderQueue();
  toast('Habit added');
  await syncAllQueues(false);
});

$('habitsList').addEventListener('click', async ev => {
  const btn = ev.target.closest('button[data-hact]');
  if (!btn) return;
  const hid = btn.dataset.hid;
  const act = btn.dataset.hact;
  const habits = store.get('habits', []);
  const habit = habits.find(h => h.id === hid);
  if (!habit) return;

  if (act === 'del') {
    habit.active = false;
    store.set('habits', habits.filter(h => h.id !== hid));
    const hq = store.get('habitQueue', []);
    hq.push(habit);
    store.set('habitQueue', hq);
    renderHabits();
    renderQueue();
    await syncAllQueues(false);
    return;
  }

  const today = todayStr();
  const logs = store.get('habitLogs', []);
  const idx = logs.findIndex(l => l.date === today && l.habitId === hid);
  const nextDone = idx >= 0 ? !logs[idx].done : true;
  const entry = {
    clientId: `${today}|||${hid}`,
    date: today,
    habitId: hid,
    habitName: habit.name,
    done: nextDone,
    note: '',
    loggedAt: new Date().toISOString()
  };
  if (idx >= 0) logs[idx] = entry;
  else logs.push(entry);
  store.set('habitLogs', logs);

  const hlq = store.get('habitLogQueue', []).filter(l => l.clientId !== entry.clientId);
  hlq.push(entry);
  store.set('habitLogQueue', hlq);

  renderHabits();
  renderQueue();
  toast(nextDone ? `${habit.name}: Checked in!` : `${habit.name}: Unchecked`);
  await syncAllQueues(false);
});

// Quick Notes / Ideas
function mergeQueuedNotes(remoteNotes) {
  const nq = store.get('noteQueue', []);
  const map = new Map();
  for (const n of remoteNotes) map.set(n.id, n);
  for (const n of nq) {
    if (n.archived) map.delete(n.id);
    else map.set(n.id, n);
  }
  return Array.from(map.values()).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
}

function saveNoteObject(note) {
  const notes = store.get('notes', []).filter(n => n.id !== note.id);
  if (!note.archived) notes.unshift(note);
  notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  store.set('notes', notes);
  const nq = store.get('noteQueue', []).filter(n => n.id !== note.id);
  nq.push(note);
  store.set('noteQueue', nq);
  renderNotes();
  renderQueue();
  syncAllQueues(false);
}

function renderNotes() {
  const cat = $('noteFilterCat').value;
  const all = store.get('notes', []).filter(n => !n.archived);
  $('notesCount').textContent = all.length;
  const list = cat ? all.filter(n => n.category === cat) : all;

  const el = $('notesList');
  if (!list.length) {
    el.innerHTML = '<p class="muted">No notes yet.</p>';
    return;
  }
  el.innerHTML = list.map(n => `
    <div class="item">
      <div>${n.pinned ? '📌 ' : ''}<b>${esc(n.title || n.category)}</b></div>
      <div style="margin-top:3px;white-space:pre-wrap">${esc(n.content)}</div>
      <small>${esc(n.date)} · ${esc(n.category)}${n.project ? ' · ' + esc(shortProj(n.project)) : ''}</small>
      <div class="row" style="margin-top:8px">
        <button type="button" class="ghost sm" data-nact="toLog" data-nid="${esc(n.id)}">→ Log</button>
        <button type="button" class="ghost sm" data-nact="pin" data-nid="${esc(n.id)}">${n.pinned ? 'Unpin' : 'Pin'}</button>
        <button type="button" class="danger sm" data-nact="del" data-nid="${esc(n.id)}">Delete</button>
      </div>
    </div>
  `).join('');
}

$('noteForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const content = $('noteBody').value.trim();
  if (!content) return;
  saveNoteObject({
    id: uid('N-'),
    clientId: uid('nc-'),
    date: todayStr(),
    category: $('noteCat').value,
    project: $('noteProj').value,
    title: $('noteTitle').value.trim(),
    content,
    pinned: false,
    archived: false,
    updatedAt: new Date().toISOString()
  });
  $('noteTitle').value = '';
  $('noteBody').value = '';
  toast('Note saved');
});

$('noteFilterCat').addEventListener('change', renderNotes);

$('notesList').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-nact]');
  if (!btn) return;
  const note = store.get('notes', []).find(n => n.id === btn.dataset.nid);
  if (!note) return;
  if (btn.dataset.nact === 'pin') {
    saveNoteObject({ ...note, pinned: !note.pinned, clientId: uid('nc-'), updatedAt: new Date().toISOString() });
  } else if (btn.dataset.nact === 'del') {
    saveNoteObject({ ...note, archived: true, clientId: uid('nc-'), updatedAt: new Date().toISOString() });
    toast('Note deleted');
  } else if (btn.dataset.nact === 'toLog') {
    $('aiRaw').value = note.content;
    if (note.project && meta().projects.includes(note.project)) {
      $('project').value = note.project;
      renderPillars();
    }
    switchView('log');
    runAIFill();
  }
});

// ============================================================================
// AI & Stats Tab (Ask AI + Reports + Charts + Searchable History)
// ============================================================================

async function runAskAI(questionText) {
  const q = (questionText ?? $('aiAskInput').value).trim();
  if (!q) return toast('Type a question first');
  $('aiAskInput').value = q;
  $('aiAskMeta').textContent = 'Searching offline…';

  const s = store.get('stats', {}) || {};
  const entries = [
    ...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })),
    ...(s.weekEntries || s.recent || [])
  ];
  const aiModel = store.get('defaults', {}).aiModel || 'smart-0mb';
  const res = await answerQuestionOffline(q, {
    entries,
    openTasks: applyQueuedTaskUpdates(store.get('openTasks', [])),
    notes: store.get('notes', []),
    habits: store.get('habits', []),
    habitLogs: store.get('habitLogs', []),
    checkins: store.get('checkins', []),
    todayStr: todayStr()
  }, aiModel, getAiContext());

  $('aiAskMeta').textContent = res.warning ? `${res.engine} (fallback: ${res.warning})` : res.engine;
  $('aiAskOutput').textContent = res.answer;
  $('aiAskOutput').style.display = 'block';
}

$('btnAskAI').addEventListener('click', () => runAskAI());
$('aiAskInput').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); runAskAI(); } });
$('aiAskChips').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-q]');
  if (btn) runAskAI(btn.dataset.q);
});

async function loadStats(force) {
  const cached = store.get('stats', null);
  if (cached) renderStats(cached);
  else renderRecentHistory();

  if (!navigator.onLine) {
    $('statsAge').textContent = cached ? 'Offline: showing last saved numbers' : 'Offline';
    return;
  }
  try {
    const s = await api('GET', { action: 'stats' });
    store.set('stats', s);
    if (Array.isArray(s.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(s.openTasks));
    if (Array.isArray(s.recent)) seedMemoryFromSheet(s.recent);
    renderStats(s);
    renderGlance();
    if (force) toast('Updated');
  } catch (e) {
    if (force) toast(e.message);
  }
}

function renderRecentHistory() {
  const s = store.get('stats', {}) || {};
  const q = ($('historySearch').value || '').trim().toLowerCase();
  const combined = [
    ...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks, queued: true })),
    ...(s.recent || [])
  ];
  const filtered = q
    ? combined.filter(r => `${r.id} ${r.desc} ${r.project} ${r.status} ${r.remarks || ''}`.toLowerCase().includes(q))
    : combined.slice(0, 15);

  $('recent').innerHTML = filtered.length
    ? filtered.map((r, i) => `
      <div class="item" style="--pcolor:${projColor(r.project)}">
        <div>${esc(r.desc)}</div>
        <small>
          ${esc(r.id)} · ${esc(r.date)} · ${esc(shortProj(r.project))}
          <span class="pill ${statusPillClass(r.status)}">${esc(r.status)}</span>
        </small>
        <div style="margin-top:6px">
          <button type="button" class="ghost sm" data-relog="${i}">↻ Re-log as template</button>
        </div>
      </div>
    `).join('')
    : '<p class="muted">No matching entries.</p>';

  $('recent').dataset.items = JSON.stringify(filtered);
}

$('historySearch').addEventListener('input', renderRecentHistory);
$('recent').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-relog]');
  if (!btn) return;
  try {
    const list = JSON.parse($('recent').dataset.items || '[]');
    const r = list[Number(btn.dataset.relog)];
    if (!r) return;
    $('desc').value = r.desc || '';
    if (r.project && meta().projects.includes(r.project)) {
      $('project').value = r.project;
      renderPillars();
      renderRecentProjChips();
    }
    if (r.status && meta().statuses.includes(r.status)) $('status').value = r.status;
    $('remarks').value = r.remarks || '';
    switchView('log');
    toast('Loaded as template — edit & Save');
  } catch { /* ignore */ }
});

function renderStats(s) {
  $('kToday').textContent = s.today ?? '–';
  $('kWeek').textContent = s.week ?? '–';
  $('kOpen').textContent = s.open ?? '–';
  $('kStreak').textContent = s.streak ?? '–';

  if (Array.isArray(s.last14) && s.last14.length) {
    const max = Math.max(1, ...s.last14.map(d => d.count));
    $('bars14').innerHTML = s.last14.map((d, i) =>
      `<div class="${i === s.last14.length - 1 ? 'today' : ''}" style="height:${(d.count / max) * 100}%" title="${esc(d.date)}: ${d.count}"></div>`
    ).join('');
    const lbl = ds => new Date(ds + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    $('axis14').innerHTML = `<span>${lbl(s.last14[0].date)}</span><span>Today (${s.last14[s.last14.length - 1].count})</span>`;
  }

  const hbars = (list, el) => {
    const top = (list || []).slice(0, 8);
    const mx = Math.max(1, ...top.map(x => x.count));
    $(el).innerHTML = top.length
      ? top.map(x => `<div class="hbar"><div class="t"><span>${esc(x.name)}</span><b>${x.count}</b></div><div class="b"><i style="width:${(x.count / mx) * 100}%"></i></div></div>`).join('')
      : '<p class="muted">Nothing yet</p>';
  };
  hbars(s.byProject30, 'byProject');
  hbars(s.openByProject, 'openByProject');

  renderRecentHistory();
  renderMonthwise();
  $('statsAge').textContent = s.generatedAt ? 'Updated ' + new Date(s.generatedAt).toLocaleString() : '';
}

function renderMonthwise() {
  const list = store.get('monthwise', []);
  const el = $('monthwiseList');
  if (!list.length) {
    el.innerHTML = '<p class="muted">No month-wise summary loaded yet. Tap Load Master Seed in Settings.</p>';
    return;
  }
  const active = list.filter(m => m.total > 0).slice().reverse();
  const totalAll = active.reduce((s, m) => s + m.total, 0);
  $('monthwiseTotalLbl').textContent = `${totalAll} tasks · ${active.length} months`;
  const maxTot = Math.max(1, ...active.map(m => m.total));

  el.innerHTML = active.slice(0, 14).map(m => `
    <div class="hbar">
      <div class="t">
        <span><b>${esc(m.label)}</b> · ${esc(shortProj(m.topProject || 'Mixed'))}</span>
        <span>${m.done}/${m.total} (${m.completionPct}%)</span>
      </div>
      <div class="b"><i style="width:${(m.total / maxTot) * 100}%"></i></div>
    </div>
  `).join('');
}

async function generateReport(kind) {
  const s = store.get('stats', {}) || {};
  const queuedLogs = store.get('queue', []).map(e => ({
    date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks
  }));
  const combined = [...queuedLogs, ...(s.weekEntries || s.recent || [])];
  const aiModel = store.get('defaults', {}).aiModel || 'smart-0mb';
  $('reportEngineLbl').textContent = 'Generating…';
  const res = await generateReportWithAI(kind, {
    entries: combined,
    openTasks: applyQueuedTaskUpdates(store.get('openTasks', [])),
    habits: store.get('habits', []),
    habitLogs: store.get('habitLogs', []),
    todayStr: todayStr()
  }, aiModel, getAiContext());

  $('reportEngineLbl').textContent = res.warning ? `${res.engine} (${res.warning})` : res.engine;
  $('reportOutput').textContent = res.text;
  $('reportOutput').style.display = 'block';
  $('reportActions').style.display = 'flex';
}

$('btnDailySummary').addEventListener('click', () => generateReport('daily'));
$('btnWeeklyReport').addEventListener('click', () => generateReport('weekly'));
$('btnRefreshStats').addEventListener('click', () => loadStats(true));

$('btnCopyReport').addEventListener('click', async () => {
  const text = $('reportOutput').textContent;
  if (!text) return;
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { toast('Select and copy manually'); }
});

$('btnSaveReportNote').addEventListener('click', () => {
  const text = $('reportOutput').textContent;
  if (!text) return;
  saveNoteObject({
    id: uid('N-'),
    clientId: uid('nc-'),
    date: todayStr(),
    category: 'Reference',
    project: '',
    title: 'AI Report ' + todayStr(),
    content: text,
    pinned: false,
    archived: false,
    updatedAt: new Date().toISOString()
  });
  toast('Saved report to Notes');
});

// ============================================================================
// Settings, AI Space Manager, Theme, Reminders & Export
// ============================================================================

function loadSettingsUI() {
  const s = store.get('settings', {});
  const d = store.get('defaults', {});
  const localCloud = store.get('cloudAI', {});
  const serverCfg = store.get('serverAiConfig', {});

  $('sUrl').value = s.url || '';
  $('sToken').value = s.token || '';
  $('dReminder').value = d.reminderTime || '19:30';
  $('themeSelect').value = d.theme || 'auto';

  const pal = d.palette || 'ocean';
  $('paletteSwatches').querySelectorAll('.swatch-btn').forEach(b => b.classList.toggle('on', b.dataset.pal === pal));

  const activeProv = localCloud.provider || serverCfg.provider || 'none';
  $('cloudProvider').value = activeProv;
  const provMeta = CLOUD_PROVIDERS.find(p => p.id === activeProv);
  $('cloudModel').value = localCloud.model || serverCfg.model || provMeta?.defaultModel || '';
  $('cloudKey').value = localCloud.apiKey || '';
  $('cloudKey').placeholder = serverCfg.configured && !localCloud.apiKey
    ? `Saved on Google account (${serverCfg.keyHint}) — leave blank to keep`
    : 'Paste API key (kept private)';
  $('cloudStorageMode').value = localCloud.storageMode || 'account';

  const sel = $('aiModelSelect');
  sel.innerHTML = AI_MODELS.map(m => `<option value="${esc(m.id)}">${esc(m.label)} (${esc(m.size)})</option>`).join('');
  sel.value = d.aiModel || 'smart-0mb';
  const seedInfo = store.get('seedInfo', null);
  $('seedStatusLbl').textContent = seedInfo
    ? `Trained on ${seedInfo.totalRecords} tasks (${seedInfo.tokens} AI tokens · ${seedInfo.dateRange?.from || ''} to ${seedInfo.dateRange?.to || ''})`
    : 'Master data not loaded yet.';
  updateAIStatusUI();
}

async function updateAIStatusUI() {
  const d = store.get('defaults', {});
  const activeId = d.aiModel || 'smart-0mb';
  const loaded = getLoadedModelId();
  const modelMeta = AI_MODELS.find(m => m.id === activeId) || AI_MODELS[0];
  const ctx = getAiContext();
  const cloudActive = ctx.cloud.provider && ctx.cloud.provider !== 'none' && (ctx.cloud.serverConfigured || ctx.cloud.apiKey);

  if (cloudActive) {
    const pname = ctx.cloud.provider === 'openai' ? 'ChatGPT' : ctx.cloud.provider === 'claude' ? 'Claude' : ctx.cloud.provider === 'groq' ? 'Groq' : 'Gemini';
    $('aiBadge').textContent = `${pname} + Offline`;
    $('aiBadge').className = 'badge ai-cloud';
    $('cloudStatus').textContent = ctx.cloud.serverConfigured
      ? `Connected on Google account: ${pname} (${ctx.cloud.model})`
      : `Saved on phone: ${pname} (${ctx.cloud.model})`;
  } else {
    $('aiBadge').textContent = loaded ? 'Local LLM Ready' : 'Smart AI · 0 MB';
    $('aiBadge').className = 'badge';
    $('cloudStatus').textContent = 'No Cloud AI key connected yet (using offline AI).';
  }

  $('aiStatusText').textContent = loaded
    ? `Active in memory: ${loaded}`
    : `Selected: ${modelMeta.label}. Instant 0 MB Smart AI is always active offline.`;

  const info = await getStorageInfo();
  const gpu = isWebGPUAvailable() ? 'WebGPU supported' : 'No WebGPU (0 MB Smart AI active)';
  $('storageStatus').textContent = info.supported
    ? `${gpu} · Browser storage used: ${info.usedMB} MB (${info.hasWebLLMCache ? 'LLM cached' : 'no LLM cached'})`
    : gpu;
}

$('cloudProvider').addEventListener('change', () => {
  const p = CLOUD_PROVIDERS.find(x => x.id === $('cloudProvider').value);
  if (p) $('cloudModel').value = p.defaultModel;
});

$('btnSaveCloudAI').addEventListener('click', async () => {
  const provider = $('cloudProvider').value;
  const model = $('cloudModel').value.trim();
  const apiKey = $('cloudKey').value.trim();
  const storageMode = $('cloudStorageMode').value;
  $('cloudErr').style.display = 'none';

  if (provider === 'none') {
    store.set('cloudAI', { provider: 'none', model: '', apiKey: '', storageMode });
    const s = store.get('settings', {});
    if (s.url && s.token && navigator.onLine) {
      try {
        const res = await api('POST', null, { action: 'saveAiConfig', provider: 'none' });
        store.set('serverAiConfig', res.aiConfig || { configured: false });
      } catch { /* ignore if old Code.gs */ }
    }
    updateAIStatusUI();
    toast('Cloud AI disconnected');
    return;
  }

  if (storageMode === 'account') {
    const s = store.get('settings', {});
    if (!s.url || !s.token) {
      $('cloudErr').textContent = 'Connect your Google Sheet first (or choose "Keep on this phone only").';
      $('cloudErr').style.display = 'block';
      return;
    }
    try {
      const res = await api('POST', null, { action: 'saveAiConfig', provider, model, apiKey });
      store.set('serverAiConfig', res.aiConfig);
      store.set('cloudAI', { provider, model: res.aiConfig.model, apiKey: '', storageMode: 'account' });
      $('cloudKey').value = '';
      updateAIStatusUI();
      toast('Saved privately to your Google account!');
    } catch (e) {
      $('cloudErr').textContent = e.message;
      $('cloudErr').style.display = 'block';
    }
  } else {
    if (!apiKey && !store.get('cloudAI', {}).apiKey) {
      $('cloudErr').textContent = 'Paste your API key first.';
      $('cloudErr').style.display = 'block';
      return;
    }
    store.set('cloudAI', {
      provider,
      model,
      apiKey: apiKey || store.get('cloudAI', {}).apiKey,
      storageMode: 'phone'
    });
    updateAIStatusUI();
    toast('Saved on this phone!');
  }
});

$('btnTestCloudAI').addEventListener('click', async () => {
  $('cloudErr').style.display = 'none';
  $('cloudStatus').textContent = 'Testing AI connection…';
  const res = await runLLMCompletion({
    systemPrompt: 'Reply with two words: AI connected.',
    userPrompt: 'Ping',
    temperature: 0,
    maxTokens: 20,
    preferredModelId: 'smart-0mb',
    aiContext: getAiContext()
  });
  if (res.text) {
    $('cloudStatus').textContent = `Working! ${res.engine} replied: "${res.text}"`;
    toast(`Connected: ${res.engine}`);
  } else {
    $('cloudErr').textContent = res.warning || 'Could not reach Cloud AI. Save your key and check internet/Code.gs deployment.';
    $('cloudErr').style.display = 'block';
    updateAIStatusUI();
  }
});

$('paletteSwatches').addEventListener('click', ev => {
  const btn = ev.target.closest('button[data-pal]');
  if (!btn) return;
  const d = store.get('defaults', {});
  d.palette = btn.dataset.pal;
  store.set('defaults', d);
  $('paletteSwatches').querySelectorAll('.swatch-btn').forEach(b => b.classList.toggle('on', b === btn));
  applyTheme();
});

$('btnSaveSettings').addEventListener('click', async () => {
  store.set('settings', { url: $('sUrl').value.trim(), token: $('sToken').value.trim() });
  $('sResult').textContent = 'Testing…';
  try {
    const m = await api('GET', { action: 'meta' });
    store.set('meta', { projects: m.projects, pillars: m.pillars, statuses: m.statuses, roles: m.roles, nextTaskId: m.nextTaskId });
    if (Array.isArray(m.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(m.openTasks));
    if (Array.isArray(m.notes)) store.set('notes', mergeQueuedNotes(m.notes));
    if (Array.isArray(m.habits) && m.habits.length) store.set('habits', mergeQueuedHabits(m.habits));
    if (Array.isArray(m.habitLogs)) store.set('habitLogs', mergeQueuedHabitLogs(m.habitLogs));
    if (Array.isArray(m.checkins)) store.set('checkins', mergeQueuedCheckins(m.checkins));
    if (m.aiConfig) store.set('serverAiConfig', m.aiConfig);
    renderForm();
    renderTasks();
    renderNotes();
    renderHabits();
    loadTodayCheckinUI();
    renderGlance();
    loadSettingsUI();
    $('sResult').textContent = `Connected. ${m.projects.length} projects, ${m.pillars.length} pillars, next ID ${m.nextTaskId}.`;
  } catch (e) {
    $('sResult').textContent = 'Could not connect: ' + e.message;
  }
});

$('btnLoadLLM').addEventListener('click', async () => {
  const modelId = $('aiModelSelect').value;
  const d = store.get('defaults', {});
  d.aiModel = modelId;
  store.set('defaults', d);

  if (modelId === 'smart-0mb') {
    $('aiProgWrap').style.display = 'none';
    await updateAIStatusUI();
    toast('Using Instant Smart AI (0 MB)');
    return;
  }

  $('btnLoadLLM').disabled = true;
  $('aiErrBox').style.display = 'none';
  $('aiProgWrap').style.display = 'block';
  $('aiProgBar').style.width = '4%';
  try {
    await loadWebLLM(modelId, p => {
      const pct = Math.max(4, Math.min(100, Math.round((p.progress || 0) * 100)));
      $('aiProgBar').style.width = pct + '%';
      $('aiStatusText').textContent = p.text || `Loading ${pct}%…`;
    });
    toast('Offline LLM ready!');
  } catch (e) {
    d.aiModel = 'smart-0mb';
    store.set('defaults', d);
    $('aiModelSelect').value = 'smart-0mb';
    $('aiErrBox').textContent = 'WebLLM could not start on this browser: ' + e.message;
    $('aiErrBox').style.display = 'block';
    toast(e.message);
  } finally {
    $('btnLoadLLM').disabled = false;
    $('aiProgWrap').style.display = 'none';
    await updateAIStatusUI();
  }
});

$('btnClearLLM').addEventListener('click', async () => {
  await clearLLMCache();
  const d = store.get('defaults', {});
  d.aiModel = 'smart-0mb';
  store.set('defaults', d);
  $('aiModelSelect').value = 'smart-0mb';
  await updateAIStatusUI();
  toast('Cached LLM files deleted to free space');
});

$('themeSelect').addEventListener('change', () => {
  const d = store.get('defaults', {});
  d.theme = $('themeSelect').value;
  store.set('defaults', d);
  applyTheme();
});

$('btnSaveDefaults').addEventListener('click', () => {
  const d = store.get('defaults', {});
  store.set('defaults', {
    ...d,
    theme: $('themeSelect').value,
    role: $('dRole').value,
    status: $('dStatus').value,
    reminderTime: $('dReminder').value || '19:30'
  });
  applyTheme();
  renderForm();
  checkDailyReminderBanner();
  toast('Defaults saved');
});

$('btnEnableNotifs').addEventListener('click', async () => {
  if (!('Notification' in window)) return toast('Notifications not supported here');
  const perm = await Notification.requestPermission();
  toast(perm === 'granted' ? 'Alerts enabled!' : 'Permission: ' + perm);
});

function checkDailyReminderBanner() {
  const d = store.get('defaults', {});
  const rem = d.reminderTime;
  if (!rem) return;
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const today = todayStr();
  const dismissed = store.get('dismissedReminder', '');
  const s = store.get('stats', null);
  const loggedLocalToday = store.get('queue', []).some(e => e.date === today);
  const loggedRemoteToday = s && Number(s.today) > 0;

  if (hhmm >= rem && dismissed !== today && !loggedLocalToday && !loggedRemoteToday) {
    $('reminderBannerText').textContent = `Daily check-in (${rem}): haven't logged work today yet.`;
    $('reminderBanner').style.display = 'block';
    if ('Notification' in window && Notification.permission === 'granted' && store.get('notifiedDay', '') !== today) {
      store.set('notifiedDay', today);
      new Notification('Work Log Reminder', { body: 'Take 15 seconds to log today’s work or check your habits.' });
    }
  } else {
    $('reminderBanner').style.display = 'none';
  }
}

$('btnDismissReminder').addEventListener('click', () => {
  store.set('dismissedReminder', todayStr());
  $('reminderBanner').style.display = 'none';
});

function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

$('btnExportJson').addEventListener('click', () => {
  const dump = {
    exportedAt: new Date().toISOString(),
    queue: store.get('queue', []),
    taskQueue: store.get('taskQueue', []),
    openTasks: store.get('openTasks', []),
    notes: store.get('notes', []),
    habits: store.get('habits', []),
    habitLogs: store.get('habitLogs', []),
    checkins: store.get('checkins', []),
    stats: store.get('stats', null)
  };
  downloadFile(`worklog-backup-${todayStr()}.json`, JSON.stringify(dump, null, 2), 'application/json');
});

$('btnExportCsv').addEventListener('click', () => {
  const s = store.get('stats', {}) || {};
  const rows = [
    ...store.get('queue', []).map(e => ({ id: 'QUEUED', date: e.date, project: e.project, status: e.status, desc: e.description, remarks: e.remarks })),
    ...(s.weekEntries || s.recent || [])
  ];
  const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = ['ID,Date,Project,Status,Description,Remarks']
    .concat(rows.map(r => [r.id, r.date, r.project, r.status, r.desc, r.remarks].map(cell).join(',')))
    .join('\n');
  downloadFile(`worklog-entries-${todayStr()}.csv`, csv, 'text/csv');
});

$('btnForceUpdate').addEventListener('click', async () => {
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('worklog')).map(k => caches.delete(k)));
  }
  if ('serviceWorker' in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map(r => r.update()));
  }
  location.reload();
});

async function loadMasterSeed(force = false) {
  try {
    const existingInfo = store.get('seedInfo', null);
    if (!force && existingInfo && existingInfo.version === 'MT-1414') return;
    const r = await fetch('seed-data.json');
    if (!r.ok) return;
    const seed = await r.json();

    const tokenCount = importTrainedMemory(seed.aiMemory, force);
    if (Array.isArray(seed.monthwise)) store.set('monthwise', seed.monthwise);

    const hasRemoteMeta = Boolean(store.get('settings', {}).url && store.get('meta', null));
    if (force || !hasRemoteMeta) {
      store.set('meta', seed.meta);
      store.set('openTasks', applyQueuedTaskUpdates(seed.openTasks || []));
      store.set('stats', {
        today: 0,
        week: 0,
        open: (seed.openTasks || []).length,
        streak: 0,
        last14: [],
        byProject30: seed.byProjectAll || [],
        openByProject: seed.openByProject || [],
        recent: seed.recent || [],
        weekEntries: (seed.recent || []).slice(0, 30),
        generatedAt: new Date().toISOString()
      });
    }

    store.set('seedInfo', {
      version: seed.meta?.nextTaskId || 'MT-1414',
      totalRecords: seed.totalRecords,
      tokens: tokenCount,
      dateRange: seed.dateRange
    });

    renderForm();
    renderTasks();
    renderRecentHistory();
    renderMonthwise();
    renderGlance();
    if ($('seedStatusLbl')) {
      $('seedStatusLbl').textContent = `Trained on ${seed.totalRecords} tasks (${tokenCount} AI tokens · ${seed.dateRange?.from} to ${seed.dateRange?.to})`;
    }
    if (force) toast(`Loaded ${seed.totalRecords} tasks & trained ${tokenCount} AI tokens!`);
  } catch { /* ignore if offline without seed cached */ }
}

$('btnReloadSeed').addEventListener('click', () => loadMasterSeed(true));
$('btnImportFile').addEventListener('click', () => $('importFileInput').click());
$('importFileInput').addEventListener('change', async ev => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) {
      const data = JSON.parse(text);
      if (data.aiMemory) importTrainedMemory(data.aiMemory, false);
      if (data.meta) store.set('meta', data.meta);
      if (Array.isArray(data.openTasks)) store.set('openTasks', applyQueuedTaskUpdates(data.openTasks));
      if (Array.isArray(data.notes)) store.set('notes', mergeQueuedNotes(data.notes));
      if (Array.isArray(data.habits)) store.set('habits', mergeQueuedHabits(data.habits));
      if (Array.isArray(data.habitLogs)) store.set('habitLogs', mergeQueuedHabitLogs(data.habitLogs));
      if (Array.isArray(data.monthwise)) store.set('monthwise', data.monthwise);
      if (data.stats) store.set('stats', data.stats);
      toast('Imported JSON & trained AI!');
    } else {
      // Parse CSV (ID,Date,Project,Status,Description,Remarks)
      const lines = text.split(/\r?\n/).filter(Boolean);
      const parseRow = line => {
        const out = []; let cur = ''; let q = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
          else if (ch === ',' && !q) { out.push(cur); cur = ''; }
          else cur += ch;
        }
        out.push(cur);
        return out;
      };
      const hdr = parseRow(lines[0]).map(h => h.toLowerCase().trim());
      const find = k => hdr.findIndex(h => h.includes(k));
      const iId = find('id'), iDt = find('date'), iPr = find('project'), iSt = find('status'), iDe = find('desc'), iRe = find('remark');
      const imported = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseRow(lines[i]);
        const desc = (cols[iDe] || '').trim();
        const project = (cols[iPr] || '').trim();
        if (!desc) continue;
        const row = {
          id: cols[iId] || `CSV-${i}`,
          date: (cols[iDt] || '').slice(0, 10),
          project,
          status: cols[iSt] || 'Done',
          desc,
          remarks: iRe >= 0 ? (cols[iRe] || '') : ''
        };
        learnFromEntry({ description: desc, project, remarks: row.remarks });
        imported.push(row);
      }
      const s = store.get('stats', {}) || {};
      s.recent = [...imported.slice(0, 100), ...(s.recent || [])].slice(0, 150);
      store.set('stats', s);
      toast(`Imported ${imported.length} CSV rows & trained AI!`);
    }
    renderForm();
    renderTasks();
    renderRecentHistory();
    renderMonthwise();
    renderGlance();
  } catch (e) {
    toast('Import failed: ' + e.message);
  } finally {
    ev.target.value = '';
  }
});

// ============================================================================
// Navigation & Startup
// ============================================================================

function switchView(viewName, subTab) {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x.dataset.v === viewName));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + viewName));
  if (viewName === 'tasks') renderTasks();
  if (viewName === 'track') {
    if (subTab) switchTrackSub(subTab);
    renderHabits();
    renderNotes();
    loadTodayCheckinUI();
  }
  if (viewName === 'stats') loadStats(false);
  if (viewName === 'settings') loadSettingsUI();
}

document.querySelectorAll('nav button').forEach(b => {
  b.addEventListener('click', () => switchView(b.dataset.v));
});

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
renderHabits();
renderNotes();
loadTodayCheckinUI();
renderGlance();
renderMonthwise();
renderTimer();
if (store.get('timer', null)) timerInterval = setInterval(renderTimer, 1000);
showNet();
loadMasterSeed(false);
refreshMeta();
updateAIStatusUI();
checkDailyReminderBanner();
setInterval(checkDailyReminderBanner, 60000);

if (!store.get('settings', {}).url) {
  switchView('settings');
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
