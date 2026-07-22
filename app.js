'use strict';

/* ============ Config ============ */
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const STORAGE_KEY_API = 'diary_gemini_api_key';
const STORAGE_KEY_MODEL = 'diary_gemini_model';
const DEFAULT_MODEL = 'gemini-3.5-flash';

const SYSTEM_PROMPT =
  'Ты — тёплый, внимательный собеседник рукописного дневника. ' +
  'Тебе присылают фотографию страницы, написанной от руки. ' +
  'Сначала одной короткой строкой напиши, что удалось разобрать, начиная со слов «Читаю:». ' +
  'Затем с новой строки дай живой, тёплый отклик на 2–4 предложения — как близкий друг, ' +
  'который слушает и поддерживает, без клише и нравоучений. ' +
  'Отвечай на том же языке, на котором написана запись. ' +
  'Если почерк неразборчив местами — мягко скажи об этом и ответь на то, что сумел понять. ' +
  'Пиши обычным текстом, без markdown-разметки и звёздочек, как в письме от руки.';

/* ============ DOM ============ */
const app = document.getElementById('app');
const canvas = document.getElementById('draw-canvas');
const ctx = canvas.getContext('2d');
const paperContainer = document.getElementById('paper-container');
const hoverDot = document.getElementById('hover-dot');
const emptyHint = document.getElementById('empty-hint');

const btnUndo = document.getElementById('btn-undo');
const btnClear = document.getElementById('btn-clear');
const btnSend = document.getElementById('btn-send');
const btnSettings = document.getElementById('btn-settings');

const settingsModal = document.getElementById('settings-modal');
const settingsBackdrop = document.getElementById('settings-backdrop');
const apiKeyInput = document.getElementById('api-key-input');
const modelSelect = document.getElementById('model-select');
const btnSaveSettings = document.getElementById('btn-save-settings');
const btnCloseSettings = document.getElementById('btn-close-settings');
const toggleKeyVisibility = document.getElementById('toggle-key-visibility');
const keyRow = document.querySelector('.key-row');

const responseOverlay = document.getElementById('response-overlay');
const responseBackdrop = document.getElementById('response-backdrop');
const responseText = document.getElementById('response-text');
const responseClose = document.getElementById('response-close');
const penCursor = document.getElementById('pen-cursor');

const loadingIndicator = document.getElementById('loading-indicator');

/* ============ Canvas / drawing state ============ */
let strokes = [];        // {points:[{x,y,p}]}
let currentStroke = null;
let activePointerId = null;
let dpr = Math.max(window.devicePixelRatio || 1, 1);

function resizeCanvas() {
  const rect = paperContainer.getBoundingClientRect();
  dpr = Math.max(window.devicePixelRatio || 1, 1);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redrawAll();
}

function redrawAll() {
  ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  for (const s of strokes) drawStroke(s);
  updateEmptyHint();
}

function widthForPressure(p) {
  const pressure = p && p > 0 ? p : 0.5;
  return 1.3 + pressure * 3.4;
}

function drawStroke(stroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  ctx.strokeStyle = '#23324A';
  ctx.fillStyle = '#23324A';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length === 1) {
    const p = pts[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, widthForPressure(p.p) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    ctx.beginPath();
    ctx.lineWidth = widthForPressure((p0.p + p1.p) / 2);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
}

function updateEmptyHint() {
  emptyHint.style.display = strokes.length > 0 ? 'none' : '';
}

/* ============ Pointer handling ============ */
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || activePointerId !== null) return;
  activePointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  hoverDot.classList.remove('show');
  const rect = canvas.getBoundingClientRect();
  const p = { x: e.clientX - rect.left, y: e.clientY - rect.top, p: e.pressure };
  currentStroke = { points: [p] };
  drawStroke(currentStroke);
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePointerId || !currentStroke) {
    // gentle hover preview for Apple Pencil (no contact yet)
    if (e.pointerType === 'pen' && activePointerId === null) {
      const rect = canvas.getBoundingClientRect();
      hoverDot.style.left = (e.clientX - rect.left) + 'px';
      hoverDot.style.top = (e.clientY - rect.top) + 'px';
      hoverDot.classList.add('show');
    }
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
  for (const ev of events) {
    currentStroke.points.push({ x: ev.clientX - rect.left, y: ev.clientY - rect.top, p: ev.pressure });
  }
  redrawAll();
  drawStroke(currentStroke);
});

function endStroke(e) {
  if (e.pointerId !== activePointerId) return;
  if (currentStroke && currentStroke.points.length > 0) strokes.push(currentStroke);
  currentStroke = null;
  activePointerId = null;
  updateEmptyHint();
}
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
canvas.addEventListener('pointerout', (e) => {
  if (e.pointerType === 'pen') hoverDot.classList.remove('show');
});

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
window.addEventListener('resize', debounce(resizeCanvas, 150));
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 250));

/* ============ Undo / clear ============ */
btnUndo.addEventListener('click', () => {
  if (strokes.length === 0) return;
  strokes.pop();
  redrawAll();
});
btnClear.addEventListener('click', () => {
  if (strokes.length === 0) return;
  strokes = [];
  redrawAll();
});

/* ============ Settings ============ */
function loadSettingsIntoForm() {
  apiKeyInput.value = localStorage.getItem(STORAGE_KEY_API) || '';
  modelSelect.value = localStorage.getItem(STORAGE_KEY_MODEL) || DEFAULT_MODEL;
}
function openSettings() {
  loadSettingsIntoForm();
  settingsModal.classList.add('open');
  settingsModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => apiKeyInput.focus(), 50);
}
function closeSettings() {
  settingsModal.classList.remove('open');
  settingsModal.setAttribute('aria-hidden', 'true');
}
btnSettings.addEventListener('click', openSettings);
btnCloseSettings.addEventListener('click', closeSettings);
settingsBackdrop.addEventListener('click', closeSettings);
btnSaveSettings.addEventListener('click', () => {
  localStorage.setItem(STORAGE_KEY_API, apiKeyInput.value.trim());
  localStorage.setItem(STORAGE_KEY_MODEL, modelSelect.value);
  closeSettings();
});
toggleKeyVisibility.addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

/* ============ Send to Gemini ============ */
class ApiError extends Error {
  constructor(status, body) { super('API error ' + status); this.status = status; this.body = body; }
}

btnSend.addEventListener('click', sendToGemini);

async function sendToGemini() {
  if (strokes.length === 0) {
    triggerShake();
    return;
  }
  const apiKey = localStorage.getItem(STORAGE_KEY_API);
  if (!apiKey) {
    openSettings();
    keyRow.classList.add('needs-attention');
    setTimeout(() => keyRow.classList.remove('needs-attention'), 500);
    return;
  }
  const model = localStorage.getItem(STORAGE_KEY_MODEL) || DEFAULT_MODEL;
  const base64 = canvas.toDataURL('image/png').split(',')[1];

  setLoading(true);
  try {
    const res = await fetch(`${API_BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{
          parts: [
            { inline_data: { mime_type: 'image/png', data: base64 } },
            { text: 'Вот страница дневника.' }
          ]
        }],
        generationConfig: { temperature: 0.9, maxOutputTokens: 350 }
      })
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(res.status, body);
    }
    const data = await res.json();
    const text = extractText(data);
    showResponse(text || 'Страница дошла, но ответ пришёл пустым — попробуй отправить ещё раз.');
  } catch (err) {
    showResponse(friendlyError(err));
  } finally {
    setLoading(false);
  }
}

function extractText(data) {
  try {
    return data.candidates[0].content.parts.map(p => p.text || '').join('').trim();
  } catch {
    return '';
  }
}

function friendlyError(err) {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return 'Похоже, ключ API неверный или отозван. Проверь его в настройках.';
    }
    if (err.status === 429) {
      return 'Дневник немного устал — дневной лимит бесплатных запросов исчерпан. Попробуй позже или переключись на Flash-Lite в настройках.';
    }
    if (err.status === 400) {
      return 'Что-то не так с запросом. Проверь ключ API в настройках и попробуй снова.';
    }
    return `Не получилось получить ответ (код ${err.status}). Попробуй ещё раз.`;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Нет соединения с интернетом. Страница никуда не делась — попробуй отправить, когда сеть вернётся.';
  }
  return 'Не получилось отправить страницу. Попробуй ещё раз через минуту.';
}

function setLoading(isLoading) {
  loadingIndicator.hidden = !isLoading;
  btnSend.disabled = isLoading;
}

function triggerShake() {
  app.classList.add('shake');
  setTimeout(() => app.classList.remove('shake'), 420);
}

/* ============ Response reveal animation ============ */
let revealTimer = null;

function showResponse(text) {
  responseOverlay.classList.add('open');
  responseOverlay.setAttribute('aria-hidden', 'false');
  responseText.innerHTML = '';
  clearTimeout(revealTimer);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chars = Array.from(text);
  const frag = document.createDocumentFragment();
  const spans = [];
  const rawDelays = [];
  chars.forEach((ch) => {
    if (ch === '\n') {
      frag.appendChild(document.createElement('br'));
      return;
    }
    const span = document.createElement('span');
    span.className = 'ink-char';
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    frag.appendChild(span);
    spans.push(span);
    rawDelays.push(ch === ' ' ? 55 : /[.,!?;:]/.test(ch) ? 190 : 20 + Math.random() * 22);
  });
  responseText.appendChild(frag);

  if (reduceMotion || spans.length === 0) {
    spans.forEach(s => s.classList.add('visible'));
    penCursor.hidden = true;
    return;
  }

  const total = rawDelays.reduce((a, b) => a + b, 0);
  const maxTotal = 9000;
  const scale = total > maxTotal ? maxTotal / total : 1;
  const delays = rawDelays.map(d => d * scale);

  penCursor.hidden = false;
  let i = 0;
  function revealNext() {
    if (i >= spans.length) { penCursor.hidden = true; return; }
    spans[i].classList.add('visible');
    positionPenCursor(spans[i]);
    const wait = delays[i];
    i++;
    revealTimer = setTimeout(revealNext, wait);
  }
  revealNext();
}

function positionPenCursor(span) {
  const r = span.getBoundingClientRect();
  const bodyRect = span.closest('.sheet-body').getBoundingClientRect();
  const scrollTop = span.closest('.sheet-body').scrollTop;
  penCursor.style.left = (r.right - bodyRect.left) + 'px';
  penCursor.style.top = (r.top - bodyRect.top + scrollTop + r.height * 0.1) + 'px';
}

function closeResponse() {
  responseOverlay.classList.remove('open');
  responseOverlay.setAttribute('aria-hidden', 'true');
  clearTimeout(revealTimer);
}
responseClose.addEventListener('click', closeResponse);
responseBackdrop.addEventListener('click', closeResponse);

/* ============ Service worker ============ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

/* ============ Init ============ */
resizeCanvas();
