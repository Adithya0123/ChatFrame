/**
 * Chat history drawer: load, filter by provider, restore, delete single session, and clear all.
 */

import {
  PROVIDER_LABELS,
  state,
  escapeHTML,
  showToast,
  getRawKey,
  getRawCustomUrl,
  getSelectedModel,
  checkUploadReady,
} from './state.js';
import { getCurrentUser, loadHistory, clearHistory, deleteSession } from './firebase.js';
import { fetchModelsForProvider } from './api.js';
import {
  switchProvider,
  appendMessage,
  setRestoringMessages,
  lockAllSettings,
  unlockAllSettings,
  startNewChat,
} from './chat.js';
import { pushPanelState } from './mobile.js';

function setClearAllEnabled(enabled) {
  const btn = document.getElementById('historyClearBtn');
  if (btn) btn.disabled = !enabled;
}

export async function showHistory() {
  document.getElementById('userDropdownMenu')?.classList.remove('open');
  const overlay = document.getElementById('historyOverlay');
  overlay.classList.add('open');
  pushPanelState('history');

  const body = document.getElementById('historyBody');
  body.innerHTML =
    '<div style="text-align:center;padding:2rem;color:var(--muted);"><i class="bi bi-hourglass-split" style="font-size:1.5rem;"></i><p style="margin-top:0.5rem;font-size:0.85rem;">Loading history…</p></div>';
  setClearAllEnabled(false);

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

  const nonEmpty = sessions.filter(s => (s.messages || []).length > 0);
  if (!nonEmpty.length) {
    body.innerHTML = `<div class="history-empty"><i class="bi bi-chat-dots"></i><p>No ${providerName} history yet.<br>Start a ${providerName} conversation and it will appear here.</p></div>`;
    setClearAllEnabled(false);
    return;
  }

  let html = '';
  nonEmpty.forEach(session => {
    const msgs = session.messages;
    const timeStr = session.startedAt?.toDate
      ? session.startedAt
          .toDate()
          .toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const msgCount = msgs.length;
    const firstUserMsg = msgs.find(m => m.role === 'user');
    let title = firstUserMsg ? firstUserMsg.text : 'Chat';
    if (title.length > 60) title = title.substring(0, 60) + '…';

    html += `<div class="history-doc-group" data-session-group="${escapeHTML(session.id)}">
      <div style="display:flex;align-items:center;gap:0.6rem;padding:0.85rem 0.75rem 0.6rem;">
        <i class="bi bi-chat-dots-fill" style="color:var(--t-color);font-size:1.1rem;flex-shrink:0;"></i>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.88rem;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(title)}</div>
          <div style="font-size:0.72rem;color:var(--muted);margin-top:2px;">${timeStr}${timeStr && msgCount ? ' · ' : ''}${msgCount} message${msgCount !== 1 ? 's' : ''}</div>
        </div>
        <button class="history-delete-btn" data-delete-session-id="${escapeHTML(session.id)}" title="Delete conversation" aria-label="Delete conversation">
          <i class="bi bi-trash3"></i>
        </button>
      </div>
      <div style="padding:0 0.75rem 0.85rem;">
        <button class="history-load-btn" data-session-id="${escapeHTML(session.id)}">
          <i class="bi bi-arrow-counterclockwise"></i> Reload this session
        </button>
      </div>
    </div>`;
  });

  body.innerHTML = html;
  setClearAllEnabled(true);
}

export async function deleteSessionFromHistory(sessionId, btn) {
  const user = getCurrentUser();
  if (!user) return;

  if (btn) btn.disabled = true;
  const ok = await deleteSession(user.uid, sessionId);
  if (!ok) {
    if (btn) btn.disabled = false;
    showToast('Could not delete session.', 'error');
    return;
  }

  document.querySelector(`[data-session-group="${CSS.escape(sessionId)}"]`)?.remove();
  if (state.currentSessionId === sessionId) {
    startNewChat(true);
  }

  const remaining = document.querySelectorAll('#historyBody .history-doc-group').length;
  if (remaining === 0) {
    const providerName = PROVIDER_LABELS[state.activeProvider] || 'AI';
    document.getElementById('historyBody').innerHTML =
      `<div class="history-empty"><i class="bi bi-chat-dots"></i><p>No ${providerName} history yet.<br>Start a ${providerName} conversation and it will appear here.</p></div>`;
    setClearAllEnabled(false);
  }
  showToast('Conversation deleted.', 'info');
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

  if (session.provider && session.provider !== state.activeProvider) {
    state.chatStarted = false;
    switchProvider(session.provider);
  }

  state.currentSessionId = session.id;
  state.chatStarted = true;
  lockAllSettings();

  setRestoringMessages(true);
  state.messages = [];
  session.messages.forEach(m => {
    if (m.role && m.text) {
      appendMessage(m.role, m.text);
      state.messages.push({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text });
    }
  });
  setRestoringMessages(false);

  // If the user hasn't entered an API key or selected a model yet, allow picking one
  const provider = state.activeProvider;
  const hasKey = !!getRawKey(provider) && (provider !== 'custom' || !!getRawCustomUrl());
  if (!hasKey || !getSelectedModel()) {
    const keyInputId = { claude: 'claudeApiKey', gpt: 'gptApiKey', custom: 'customApiKey' }[provider];
    const selId = { claude: 'claudeModelSelect', gpt: 'gptModelSelect', custom: 'customModelSelect' }[provider];
    const refreshId = { claude: 'claudeRefreshBtn', gpt: 'gptRefreshBtn', custom: 'customRefreshBtn' }[provider];

    const keyEl = document.getElementById(keyInputId);
    const selEl = document.getElementById(selId);
    const refEl = document.getElementById(refreshId);
    if (keyEl) keyEl.disabled = false;
    if (provider === 'custom') {
      const urlEl = document.getElementById('customApiUrl');
      if (urlEl) urlEl.disabled = false;
    }
    if (refEl) refEl.disabled = false;
    if (selEl && selEl.options.length > 0 && selEl.options[0].value) selEl.disabled = false;

    if (hasKey && !getSelectedModel()) {
      await fetchModelsForProvider(provider);
    }
  }

  checkUploadReady();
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
