/**
 * Core chat lifecycle: provider switching, settings locking, message rendering,
 * prompt construction, and sending messages.
 */

import {
  THEMES,
  PROVIDER_LABELS,
  PROVIDER_ICONS,
  state,
  getRawKey,
  getSelectedModel,
  showToast,
  formatTime,
  escapeHTML,
  checkUploadReady,
  updateModelHint,
} from './state.js';
import { applyProviderTheme } from './theme.js';
import { renderMarkdown } from './markdown.js';
import { getRawKey, getRawCustomUrl } from './state.js';
import { sendClaude, sendOpenAICompat, fetchModelsForProvider } from './api.js';
import { getCurrentUser, createSession, saveMessage } from './firebase.js';

const LOCKABLE_IDS = [
  'claudeApiKey',
  'gptApiKey',
  'customApiKey',
  'customApiUrl',
  'claudeModelSelect',
  'gptModelSelect',
  'customModelSelect',
  'claudeRefreshBtn',
  'gptRefreshBtn',
  'customRefreshBtn',
  'formatTextarea',
  'toneSelect',
  'lengthSlider',
];

export function lockAllSettings() {
  LOCKABLE_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = true;
  });

  const activeDesktopId = { claude: 'btnClaude', gpt: 'btnGPT', custom: 'btnCustom' }[
    state.activeProvider
  ];
  const activeMobileId = { claude: 'mBtnClaude', gpt: 'mBtnGPT', custom: 'mBtnCustom' }[
    state.activeProvider
  ];
  ['btnClaude', 'btnGPT', 'btnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.pointerEvents = 'none';
    el.style.opacity = id === activeDesktopId ? '1' : '0.35';
  });
  ['mBtnClaude', 'mBtnGPT', 'mBtnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.pointerEvents = 'none';
    el.style.opacity = id === activeMobileId ? '1' : '0.35';
  });

  document.getElementById('settingsLockedHint')?.classList.add('visible');
  const hintId = {
    claude: 'claudeModelHint',
    gpt: 'gptModelHint',
    custom: 'customModelHint',
  }[state.activeProvider];
  const hintEl = document.getElementById(hintId);
  if (hintEl) {
    hintEl.textContent = '🔒 Locked — start a new chat to change.';
    hintEl.style.color = THEMES[state.activeProvider].color;
  }
}

export function unlockAllSettings() {
  LOCKABLE_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = false;
  });
  ['btnClaude', 'btnGPT', 'btnCustom', 'mBtnClaude', 'mBtnGPT', 'mBtnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.pointerEvents = '';
    el.style.opacity = '';
  });
  document.getElementById('settingsLockedHint')?.classList.remove('visible');
  ['claude', 'gpt', 'custom'].forEach(updateModelHint);
  checkUploadReady();
}

export function switchProvider(provider) {
  if (state.chatStarted) {
    showToast('Start a new chat first to switch provider.', 'error');
    return;
  }
  state.activeProvider = provider;
  applyProviderTheme(provider);

  document.getElementById('claudeApiSection').style.display = provider === 'claude' ? 'block' : 'none';
  document.getElementById('gptApiSection').style.display = provider === 'gpt' ? 'block' : 'none';
  document.getElementById('customApiSection').style.display = provider === 'custom' ? 'block' : 'none';

  document.querySelectorAll('.provider-btn').forEach(b => b.classList.remove('active'));
  const desktopMap = { claude: 'btnClaude', gpt: 'btnGPT', custom: 'btnCustom' };
  const mobileMap = { claude: 'mBtnClaude', gpt: 'mBtnGPT', custom: 'mBtnCustom' };
  document.getElementById(desktopMap[provider])?.classList.add('active');
  document.getElementById(mobileMap[provider])?.classList.add('active');

  checkUploadReady();
  const hasKey = !!getRawKey(provider) && (provider !== 'custom' || !!getRawCustomUrl());
  if (hasKey && !getSelectedModel()) {
    fetchModelsForProvider(provider);
  }
}

async function startChatSession() {
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('chatMessages').style.display = 'flex';
  lockAllSettings();
  state.chatStarted = true;
  document.getElementById('newChatBtn').style.display = 'flex';

  const user = getCurrentUser();
  if (user) {
    state.currentSessionId = await createSession(user.uid, 'Chat', state.activeProvider);
  }
}

export function scrollToBottom() {
  const area = document.getElementById('chatArea');
  if (area) area.scrollTop = area.scrollHeight;
}

let isRestoringMessages = false;

export function setRestoringMessages(flag) {
  isRestoringMessages = flag;
}

export function appendMessage(role, text) {
  const container = document.getElementById('chatMessages');
  const row = document.createElement('div');
  row.className = `msg-row ${role === 'user' ? 'user' : ''}`;

  const avatar = document.createElement('div');
  avatar.className = `msg-avatar ${role === 'ai' ? 'ai' : 'usr'}`;
  avatar.innerHTML =
    role === 'ai'
      ? `<i class="bi ${PROVIDER_ICONS[state.activeProvider]}"></i>`
      : '<i class="bi bi-person-fill"></i>';

  const bubble = document.createElement('div');
  bubble.className = `msg-bubble ${role === 'ai' ? 'ai' : 'user'}`;
  if (role === 'ai') {
    const label = PROVIDER_LABELS[state.activeProvider];
    const icon = PROVIDER_ICONS[state.activeProvider];
    const badge = `<div class="provider-badge"><i class="bi ${icon}"></i> ${label}</div><br>`;
    bubble.innerHTML = DOMPurify.sanitize(badge + renderMarkdown(text));
  } else {
    bubble.innerHTML = escapeHTML(text);
  }

  const timeEl = document.createElement('div');
  timeEl.className = 'msg-time';
  timeEl.textContent = formatTime();

  const inner = document.createElement('div');
  inner.appendChild(bubble);
  inner.appendChild(timeEl);

  if (role === 'user') {
    row.appendChild(inner);
    row.appendChild(avatar);
  } else {
    row.appendChild(avatar);
    row.appendChild(inner);
  }

  container.appendChild(row);
  scrollToBottom();

  const user = getCurrentUser();
  if (!isRestoringMessages && user && state.currentSessionId) {
    saveMessage(user.uid, state.currentSessionId, role, text);
  }
}

function showTyping() {
  const container = document.getElementById('chatMessages');
  const row = document.createElement('div');
  row.className = 'msg-row';
  row.id = 'typingRow';

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar ai';
  avatar.innerHTML = `<i class="bi ${PROVIDER_ICONS[state.activeProvider]}"></i>`;

  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.innerHTML =
    '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';

  row.appendChild(avatar);
  row.appendChild(indicator);
  container.appendChild(row);
  scrollToBottom();
}

function removeTyping() {
  document.getElementById('typingRow')?.remove();
}

function buildSystemPrompt() {
  const fmt =
    document.getElementById('formatTextarea').value.trim() || 'Clear, well-structured answer.';
  const tone = document.getElementById('toneSelect').value;
  const lenIdx = parseInt(document.getElementById('lengthSlider').value, 10) - 1;
  const len = ['short (under 100 words)', 'medium (150–300 words)', 'long (comprehensive)'][lenIdx];
  const tones = {
    professional: 'Professional, formal.',
    casual: 'Warm, friendly, conversational.',
    technical: 'Precise technical.',
    simple: 'Simple, no jargon.',
    academic: 'Academic, structured.',
  };

  return `You are Chatframe, a friendly and capable AI assistant. Help the user with whatever they ask — answer questions, brainstorm, write, explain, or chat casually.\nFormat: ${fmt}\nTone: ${tones[tone] || 'Clear.'}\nLength: ${len}`;
}

export async function sendMessage() {
  if (state.isLoading) return;
  if (!getRawKey(state.activeProvider)) {
    showToast('Enter your API key first.', 'error');
    return;
  }
  if (!getSelectedModel()) {
    showToast('Select a model first.', 'error');
    return;
  }

  const input = document.getElementById('questionInput');
  const question = input.value.trim();
  if (!question) return;

  input.value = '';
  input.style.height = 'auto';
  state.isLoading = true;
  document.getElementById('sendBtn').disabled = true;

  if (!state.chatStarted) await startChatSession();

  appendMessage('user', question);
  state.messages.push({ role: 'user', content: question });
  showTyping();

  try {
    const systemPrompt = buildSystemPrompt();
    const aiText =
      state.activeProvider === 'claude'
        ? await sendClaude(systemPrompt)
        : await sendOpenAICompat(systemPrompt);
    removeTyping();
    appendMessage('ai', aiText);
    state.messages.push({ role: 'assistant', content: aiText });
  } catch (err) {
    removeTyping();
    appendMessage('ai', `⚠️ Error: ${err.message}`);
    showToast(err.message, 'error');
  }

  state.isLoading = false;
  document.getElementById('sendBtn').disabled = false;
  input.focus();
}

export function startNewChat(silent = false) {
  state.messages = [];
  state.chatStarted = false;
  state.currentSessionId = null;

  const input = document.getElementById('questionInput');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }
  document.getElementById('sendBtn').disabled = true;

  const msgEl = document.getElementById('chatMessages');
  msgEl.style.display = 'none';
  msgEl.innerHTML = '';
  document.getElementById('emptyState').style.display = 'flex';
  document.getElementById('newChatBtn').style.display = 'none';

  unlockAllSettings();
  if (!silent) showToast('Started a new chat.', 'info');
}
