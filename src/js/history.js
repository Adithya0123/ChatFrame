/**
 * Chat history drawer: load, filter by provider, restore, and clear sessions.
 */

import { PROVIDER_LABELS, state, escapeHTML, showToast } from './state.js';
import { getCurrentUser, loadHistory, clearHistory } from './firebase.js';
import {
  switchProvider,
  appendMessage,
  setRestoringMessages,
  unlockAllSettings,
} from './chat.js';
import { pushPanelState } from './mobile.js';

export async function showHistory() {
  document.getElementById('userDropdownMenu')?.classList.remove('open');
  const overlay = document.getElementById('historyOverlay');
  overlay.classList.add('open');
  pushPanelState('history');

  const body = document.getElementById('historyBody');
  body.innerHTML =
    '<div style="text-align:center;padding:2rem;color:var(--muted);"><i class="bi bi-hourglass-split" style="font-size:1.5rem;"></i><p style="margin-top:0.5rem;font-size:0.85rem;">Loading history…</p></div>';

  const user = getCurrentUser();
  if (!user) {
    body.innerHTML =
      '<div class="history-empty"><i class="bi bi-lock"></i><p>Please log in to view history.</p></div>';
    return;
  }

  const allSessions = await loadHistory(user.uid);
  const sessions = allSessions.filter(s => (s.provider || 'claude') === state.activeProvider);
  renderHistoryDrawer(sessions, state.activeProvider);
}

function renderHistoryDrawer(sessions, provider) {
  const body = document.getElementById('historyBody');
  const providerName = PROVIDER_LABELS[provider] || 'AI';

  if (!sessions.length) {
    body.innerHTML = `<div class="history-empty"><i class="bi bi-chat-dots"></i><p>No ${providerName} history yet.<br>Start a ${providerName} conversation and it will appear here.</p></div>`;
    return;
  }

  let html = '';
  sessions.forEach(session => {
    const msgs = session.messages || [];
    if (!msgs.length) return;

    const timeStr = session.startedAt?.toDate
      ? session.startedAt
          .toDate()
          .toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const msgCount = msgs.length;
    const firstUserMsg = msgs.find(m => m.role === 'user');
    let title = firstUserMsg ? firstUserMsg.text : 'Chat';
    if (title.length > 60) title = title.substring(0, 60) + '…';

    html += `<div class="history-doc-group">
      <div style="display:flex;align-items:center;gap:0.6rem;padding:0.85rem 0.75rem 0.6rem;">
        <i class="bi bi-chat-dots-fill" style="color:var(--t-color);font-size:1.1rem;flex-shrink:0;"></i>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.88rem;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(title)}</div>
          <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;">${timeStr}${timeStr && msgCount ? ' · ' : ''}${msgCount} message${msgCount !== 1 ? 's' : ''}</div>
        </div>
      </div>
      <div style="padding:0 0.75rem 0.85rem;">
        <button class="history-load-btn" data-session-id="${escapeHTML(session.id)}">
          <i class="bi bi-arrow-counterclockwise"></i> Reload this session
        </button>
      </div>
    </div>`;
  });

  if (!html) {
    body.innerHTML =
      '<div class="history-empty"><i class="bi bi-chat-dots"></i><p>No history yet.</p></div>';
    return;
  }
  body.innerHTML = html;
}

export async function loadSessionFromHistory(sessionId) {
  closeHistory();
  const user = getCurrentUser();
  if (!user) return;

  const sessions = await loadHistory(user.uid);
  const session = sessions.find(s => s.id === sessionId);
  if (!session || !session.messages.length) {
    showToast('Session not found.', 'error');
    return;
  }

  document.getElementById('chatMessages').innerHTML = '';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('chatMessages').style.display = 'flex';
  state.currentSessionId = session.id;
  state.chatStarted = true;

  if (session.provider && session.provider !== state.activeProvider) {
    switchProvider(session.provider);
  }

  ['btnClaude', 'btnGPT', 'btnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.pointerEvents = '';
    el.style.opacity = '';
  });
  document.getElementById('settingsLockedHint')?.classList.remove('visible');

  [
    'claudeModelSelect',
    'gptModelSelect',
    'customModelSelect',
    'claudeRefreshBtn',
    'gptRefreshBtn',
    'customRefreshBtn',
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = false;
  });

  setRestoringMessages(true);
  state.messages = [];
  session.messages.forEach(m => {
    if (m.role && m.text) {
      appendMessage(m.role, m.text);
      state.messages.push({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text });
    }
  });
  setRestoringMessages(false);

  const input = document.getElementById('questionInput');
  input.disabled = false;
  document.getElementById('sendBtn').disabled = false;
  input.placeholder = 'Continue the conversation…';
  document.getElementById('newChatBtn').style.display = 'flex';
  showToast('Session restored — ready to continue.', 'success');
}

export function closeHistory() {
  document.getElementById('historyOverlay')?.classList.remove('open');
}

export function handleHistoryOverlayClick(e) {
  if (e.target === document.getElementById('historyOverlay')) closeHistory();
}

export async function doClearHistoryFromDrawer() {
  const user = getCurrentUser();
  if (!user) return;

  const btn = document.getElementById('historyClearBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML =
      '<span class="spinner-border spinner-border-sm me-2" style="width:14px;height:14px;border-width:2px;"></span>Clearing…';
  }

  document.getElementById('chatMessages').innerHTML = '';
  document.getElementById('chatMessages').style.display = 'none';
  document.getElementById('emptyState').style.display = 'flex';
  document.getElementById('newChatBtn').style.display = 'none';
  state.messages = [];
  state.chatStarted = false;
  state.currentSessionId = null;
  unlockAllSettings();
  closeHistory();
  showToast('Chat history cleared.', 'success');

  clearHistory(user.uid).finally(() => {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-trash3"></i> Clear All History';
    }
  });
}
