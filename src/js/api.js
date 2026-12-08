/**
 * Direct browser -> AI provider API clients (Anthropic, OpenAI, Custom OpenAI-compatible).
 */

import {
  state,
  getRawKey,
  getRawCustomUrl,
  getSelectedModel,
  populateSelect,
  updateModelHint,
  checkUploadReady,
  showToast,
  formatModelName,
} from './state.js';

async function parseErrorMessage(res, fallback) {
  try {
    const text = await res.text();
    const data = JSON.parse(text);
    return data.error?.message || data.message || fallback;
  } catch {
    return fallback;
  }
}

export async function fetchClaudeModels() {
  const key = getRawKey('claude');
  if (!key) return;
  const btn = document.getElementById('claudeRefreshBtn');
  const sel = document.getElementById('claudeModelSelect');
  const hint = document.getElementById('claudeModelHint');

  btn.classList.add('spinning');
  sel.disabled = true;
  hint.textContent = 'Fetching models...';

  try {
    const res = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'Error ' + res.status));
    const data = await res.json();
    const models = (data.models || data.data || [])
      .filter(m => m.id.startsWith('claude'))
      .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    if (!models.length) throw new Error('No models found');

    populateSelect(
      sel,
      models.map(m => ({ id: m.id, label: formatModelName(m.id) })),
      ['sonnet', 'opus', 'haiku']
    );
    sel.disabled = state.chatStarted;
    updateModelHint('claude');
    checkUploadReady();
    showToast(`${models.length} Claude models loaded!`, 'success');
  } catch (e) {
    hint.textContent = 'Failed: ' + e.message;
    sel.disabled = false;
    showToast('Could not fetch Claude models.', 'error');
  }
  btn.classList.remove('spinning');
}

export async function fetchGptModels() {
  const key = getRawKey('gpt');
  if (!key) return;
  const btn = document.getElementById('gptRefreshBtn');
  const sel = document.getElementById('gptModelSelect');
  const hint = document.getElementById('gptModelHint');

  btn.classList.add('spinning');
  sel.disabled = true;
  hint.textContent = 'Fetching models...';

  try {
    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: 'Bearer ' + key },
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'Error ' + res.status));
    const data = await res.json();
    const models = (data.data || [])
      .filter(
        m =>
          m.id.startsWith('gpt') &&
          !m.id.includes('instruct') &&
          !m.id.includes('realtime') &&
          !m.id.includes('audio')
      )
      .sort((a, b) => b.id.localeCompare(a.id));
    if (!models.length) throw new Error('No models found');

    populateSelect(
      sel,
      models.map(m => ({ id: m.id, label: m.id })),
      ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo']
    );
    sel.disabled = state.chatStarted;
    updateModelHint('gpt');
    checkUploadReady();
    showToast(`${models.length} GPT models loaded!`, 'success');
  } catch (e) {
    hint.textContent = 'Failed: ' + e.message;
    sel.disabled = false;
    showToast('Could not fetch GPT models.', 'error');
  }
  btn.classList.remove('spinning');
}

export async function fetchCustomModels() {
  const key = getRawKey('custom');
  const url = getRawCustomUrl();
  if (!url || !key) {
    showToast('Enter both API URL and key.', 'error');
    return;
  }

  const btn = document.getElementById('customRefreshBtn');
  const sel = document.getElementById('customModelSelect');
  const hint = document.getElementById('customModelHint');

  btn.classList.add('spinning');
  sel.disabled = true;
  hint.textContent = 'Fetching models...';

  try {
    const res = await fetch(`${url}/models`, {
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, `Error ${res.status} - check URL & key`));
    }
    const data = await res.json();
    const raw = data.data || data.models || data.model_list || [];
    if (!raw.length) throw new Error('No models returned');

    const models = raw
      .map(m => ({ id: m.id || m.name || String(m), label: m.id || m.name || String(m) }))
      .filter(m => !!m.id)
      .sort((a, b) => a.id.localeCompare(b.id));

    populateSelect(sel, models, []);
    sel.disabled = state.chatStarted;
    updateModelHint('custom');
    checkUploadReady();
    showToast(`${models.length} models loaded!`, 'success');
  } catch (e) {
    hint.textContent = 'Failed: ' + e.message;
    sel.disabled = false;
    showToast(`Custom API error: ${e.message}`, 'error');
  }
  btn.classList.remove('spinning');
}

export function fetchModelsForProvider(provider) {
  if (provider === 'claude') return fetchClaudeModels();
  if (provider === 'gpt') return fetchGptModels();
  if (provider === 'custom') return fetchCustomModels();
}

export async function sendClaude(systemPrompt) {
  const key = getRawKey('claude');
  const model = getSelectedModel();
  const apiMessages = state.messages.map(m => ({ role: m.role, content: m.content }));

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      system: systemPrompt,
      messages: apiMessages,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'API error ' + res.status));
  }
  const data = await res.json();
  return data.content?.[0]?.text || 'No response.';
}

export async function sendOpenAICompat(systemPrompt) {
  const key = getRawKey(state.activeProvider);
  const model = getSelectedModel();
  const baseUrl =
    state.activeProvider === 'custom' ? getRawCustomUrl() : 'https://api.openai.com/v1';

  const apiMessages = [
    { role: 'system', content: systemPrompt },
    ...state.messages.map(m => ({ role: m.role, content: m.content })),
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + key,
    },
    body: JSON.stringify({ model, max_tokens: 4000, messages: apiMessages }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'API error ' + res.status));
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || 'No response.';
}
