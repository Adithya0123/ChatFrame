/**
 * Shared application state, provider definitions, and DOM/UI helpers.
 */

export const THEMES = {
  claude: {
    color: '#D97757',
    light: '#1E1210',
    lightModeBg: 'rgba(217, 119, 87, 0.12)',
    btnBg: '#D97757',
    btnSh: 'rgba(217,119,87,0.35)',
    ray1: 'rgba(217,119,87,0.06)',
    ray2: 'rgba(217,119,87,0.03)',
  },
  gpt: {
    color: '#10a37f',
    light: '#0D2420',
    lightModeBg: 'rgba(16, 163, 127, 0.12)',
    btnBg: '#10a37f',
    btnSh: 'rgba(16,163,127,0.35)',
    ray1: 'rgba(16,163,127,0.05)',
    ray2: 'rgba(16,163,127,0.025)',
  },
  custom: {
    color: '#A3A3A3',
    light: '#1A1A1A',
    lightModeBg: 'rgba(113, 113, 122, 0.12)',
    btnBg: '#A3A3A3',
    btnSh: 'rgba(163,163,163,0.2)',
    ray1: 'rgba(163,163,163,0.03)',
    ray2: 'rgba(163,163,163,0.015)',
  },
};

export const PROVIDER_LABELS = {
  claude: 'Claude',
  gpt: 'ChatGPT',
  custom: 'Custom AI',
};

export const PROVIDER_ICONS = {
  claude: 'bi-stars',
  gpt: 'bi-chat-dots-fill',
  custom: 'bi-plug-fill',
};

export const state = {
  messages: [],
  chatStarted: false,
  isLoading: false,
  activeProvider: 'claude',
  currentSessionId: null,
  sessionId: null,
  currentUser: null,
};

export function getRawKey(provider) {
  const inputId = { claude: 'claudeApiKey', gpt: 'gptApiKey', custom: 'customApiKey' }[provider];
  return document.getElementById(inputId)?.value.trim() || '';
}

export function getRawCustomUrl() {
  return (document.getElementById('customApiUrl')?.value.trim() || '').replace(/\/$/, '');
}

export function getSelectedModel() {
  const selId = {
    claude: 'claudeModelSelect',
    gpt: 'gptModelSelect',
    custom: 'customModelSelect',
  }[state.activeProvider];
  return document.getElementById(selId)?.value || '';
}

export function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast-msg ${type}`;
  const icons = {
    info: 'bi-info-circle',
    error: 'bi-exclamation-circle',
    success: 'bi-check-circle',
  };
  toast.innerHTML = DOMPurify.sanitize(`<i class="bi ${icons[type] || 'bi-info-circle'}"></i> ${msg}`);
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

export function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function escapeHTML(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function checkUploadReady() {
  const ready = !!getRawKey(state.activeProvider) && !!getSelectedModel();
  const input = document.getElementById('questionInput');
  const btn = document.getElementById('sendBtn');
  if (!input || !btn) return;

  input.disabled = !ready;
  btn.disabled = !ready || state.isLoading;
  if (ready) {
    input.placeholder = state.chatStarted ? 'Continue the conversation…' : 'Type a message…';
  } else {
    input.placeholder = state.chatStarted
      ? 'Enter your API key and select a model to continue…'
      : 'Enter your API key and select a model to start…';
  }
}

export function updateModelHint(provider) {
  const hints = {
    claude: id =>
      id.includes('opus')
        ? 'Most intelligent — best for complex docs.'
        : id.includes('sonnet')
          ? 'Balanced speed & intelligence.'
          : id.includes('haiku')
            ? 'Fastest & affordable.'
            : 'Model selected.',
    gpt: id =>
      id === 'gpt-4o'
        ? 'Most capable GPT model.'
        : id.includes('4o-mini')
          ? 'Fast & affordable.'
          : id.includes('4-turbo')
            ? 'Powerful with large context.'
            : id.includes('3.5')
              ? 'Fastest & cheapest.'
              : 'Model selected.',
    custom: id => (id ? `Selected: ${id}` : 'Enter URL & key to load models.'),
  };

  const selId = { claude: 'claudeModelSelect', gpt: 'gptModelSelect', custom: 'customModelSelect' }[provider];
  const hintId = { claude: 'claudeModelHint', gpt: 'gptModelHint', custom: 'customModelHint' }[provider];
  const val = document.getElementById(selId)?.value || '';
  const el = document.getElementById(hintId);
  if (!el) return;
  el.textContent = hints[provider](val);
  el.style.color = '';
}

export function populateSelect(sel, models, prefs) {
  const prev = sel.value;
  sel.innerHTML = '';
  models.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    sel.appendChild(opt);
  });
  const match =
    models.find(m => m.id === prev) ||
    prefs.map(p => models.find(m => m.id.includes(p))).find(Boolean) ||
    models[0];
  if (match) sel.value = match.id;
}

export function resetModelSelect(selId, hintId, placeholder) {
  const sel = document.getElementById(selId);
  const hint = document.getElementById(hintId);
  if (sel) {
    sel.innerHTML = `<option value="">${placeholder}</option>`;
    sel.disabled = true;
  }
  if (hint) {
    hint.textContent = placeholder.replace(/^— /, '').replace(/ —$/, '');
    hint.style.color = '';
  }
}

export function formatModelName(id) {
  return id
    .replace(/^claude-/, 'Claude ')
    .replace(/-(\d{8})$/, (_, d) => ` (${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)})`)
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}
