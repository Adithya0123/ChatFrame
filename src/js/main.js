/**
 * Chatframe application entry point:
 * - Registers the PWA service worker
 * - Initializes theme, authentication, and mobile guards
 * - Wires all UI event listeners
 */

import {
  getRawKey,
  getRawCustomUrl,
  checkUploadReady,
  updateModelHint,
  resetModelSelect,
} from './state.js';
import { getCurrentUser, saveApiKey } from './firebase.js';
import { applyProviderTheme, toggleColorTheme, initColorTheme } from './theme.js';
import { fetchClaudeModels, fetchGptModels, fetchCustomModels } from './api.js';
import { switchProvider, sendMessage, startNewChat } from './chat.js';
import {
  showHistory,
  closeHistory,
  handleHistoryOverlayClick,
  doClearHistoryFromDrawer,
  loadSessionFromHistory,
  deleteSessionFromHistory,
} from './history.js';
import { showHelp, closeHelp, handleHelpOverlayClick, toggleHelpItem, filterHelp } from './help.js';
import {
  initAuthListener,
  showAuthTab,
  showForgotPassword,
  hideForgotPassword,
  doForgotPassword,
  doLogin,
  doSignup,
  doGoogleSignIn,
  doLogout,
  handleSaveKeyToggle,
  toggleUserDropdown,
  showDeleteConfirm,
  closeDeleteConfirm,
  doDeleteAccount,
  togglePwd,
} from './auth.js';
import {
  mobileShowChat,
  mobileShowSettings,
  closeMobilePanel,
  initMobileGuards,
} from './mobile.js';

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        const swUrl = reg.active?.scriptURL || reg.installing?.scriptURL || '';
        if (swUrl && !swUrl.endsWith('/service-worker.js')) {
          await reg.unregister();
        }
      }
      await navigator.serviceWorker.register('./service-worker.js');
    } catch (e) {
      console.log('[PWA] SW error:', e);
    }
  });
}

function bindProviderAndModelWatchers() {
  let debClau;
  let debGpt;
  let debCust;

  document.getElementById('claudeApiKey')?.addEventListener('input', function () {
    clearTimeout(debClau);
    if (!this.value.trim()) {
      resetModelSelect('claudeModelSelect', 'claudeModelHint', '— Enter API key to load models —');
      checkUploadReady();
      return;
    }
    if (this.value.trim().startsWith('sk-ant-')) {
      debClau = setTimeout(fetchClaudeModels, 600);
    }
    checkUploadReady();
  });
  document.getElementById('claudeModelSelect')?.addEventListener('change', () => {
    updateModelHint('claude');
    checkUploadReady();
  });

  document.getElementById('gptApiKey')?.addEventListener('input', function () {
    clearTimeout(debGpt);
    if (!this.value.trim()) {
      resetModelSelect('gptModelSelect', 'gptModelHint', '— Enter API key to load models —');
      checkUploadReady();
      return;
    }
    if (this.value.trim().startsWith('sk-')) {
      debGpt = setTimeout(fetchGptModels, 600);
    }
    checkUploadReady();
  });
  document.getElementById('gptModelSelect')?.addEventListener('change', () => {
    updateModelHint('gpt');
    checkUploadReady();
  });

  function triggerCustom() {
    clearTimeout(debCust);
    const url = getRawCustomUrl();
    const key = getRawKey('custom');
    if (!url || !key) {
      resetModelSelect(
        'customModelSelect',
        'customModelHint',
        '— Enter URL & key to load models —'
      );
      checkUploadReady();
      return;
    }
    debCust = setTimeout(fetchCustomModels, 800);
  }

  document.getElementById('customApiUrl')?.addEventListener('input', triggerCustom);
  document.getElementById('customApiKey')?.addEventListener('input', triggerCustom);
  document.getElementById('customModelSelect')?.addEventListener('change', () => {
    updateModelHint('custom');
    checkUploadReady();
  });

  // Auto-save API keys on blur/change if "Save key" is checked
  ['claude', 'gpt', 'custom'].forEach(p => {
    const inputId = { claude: 'claudeApiKey', gpt: 'gptApiKey', custom: 'customApiKey' }[p];
    const cbId = { claude: 'claudeSaveKey', gpt: 'gptSaveKey', custom: 'customSaveKey' }[p];
    document.getElementById(inputId)?.addEventListener('change', async () => {
      const cb = document.getElementById(cbId);
      const user = getCurrentUser();
      if (!cb?.checked || !user) return;
      const key = getRawKey(p);
      const url = p === 'custom' ? getRawCustomUrl() : '';
      if (key) await saveApiKey(user.uid, p, key, url);
    });
  });

  document.getElementById('claudeRefreshBtn')?.addEventListener('click', fetchClaudeModels);
  document.getElementById('gptRefreshBtn')?.addEventListener('click', fetchGptModels);
  document.getElementById('customRefreshBtn')?.addEventListener('click', fetchCustomModels);

  document.getElementById('claudeSaveKey')?.addEventListener('change', () => handleSaveKeyToggle('claude'));
  document.getElementById('gptSaveKey')?.addEventListener('change', () => handleSaveKeyToggle('gpt'));
  document.getElementById('customSaveKey')?.addEventListener('change', () => handleSaveKeyToggle('custom'));

  // Provider switch buttons (desktop header & mobile quick bar)
  document.getElementById('btnClaude')?.addEventListener('click', () => switchProvider('claude'));
  document.getElementById('btnGPT')?.addEventListener('click', () => switchProvider('gpt'));
  document.getElementById('btnCustom')?.addEventListener('click', () => switchProvider('custom'));
  document.getElementById('mBtnClaude')?.addEventListener('click', () => switchProvider('claude'));
  document.getElementById('mBtnGPT')?.addEventListener('click', () => switchProvider('gpt'));
  document.getElementById('mBtnCustom')?.addEventListener('click', () => switchProvider('custom'));
}

function bindAuthAndAccountEvents() {
  document.getElementById('tabLogin')?.addEventListener('click', () => showAuthTab('login'));
  document.getElementById('tabSignup')?.addEventListener('click', () => showAuthTab('signup'));
  document.getElementById('forgotPasswordBtn')?.addEventListener('click', showForgotPassword);
  document.getElementById('forgotBackBtn')?.addEventListener('click', hideForgotPassword);
  document.getElementById('forgotBtn')?.addEventListener('click', doForgotPassword);
  document.getElementById('loginBtn')?.addEventListener('click', doLogin);
  document.getElementById('signupBtn')?.addEventListener('click', doSignup);
  document.getElementById('googleBtn')?.addEventListener('click', doGoogleSignIn);

  document.getElementById('loginPassword')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });
  document.getElementById('loginEmail')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });
  document.getElementById('signupPassword')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doSignup();
  });

  document.querySelectorAll('[data-toggle-pwd]').forEach(btn => {
    btn.addEventListener('click', () => togglePwd(btn.dataset.togglePwd, btn));
  });

  document.getElementById('userAvatar')?.addEventListener('click', toggleUserDropdown);
  document.addEventListener('click', e => {
    const chip = document.getElementById('userChip');
    if (chip && !chip.contains(e.target)) {
      document.getElementById('userDropdownMenu')?.classList.remove('open');
    }
  });

  document.getElementById('themeMenuBtn')?.addEventListener('click', toggleColorTheme);
  document.getElementById('helpMenuBtn')?.addEventListener('click', showHelp);
  document.getElementById('historyMenuBtn')?.addEventListener('click', showHistory);
  document.getElementById('logoutMenuBtn')?.addEventListener('click', doLogout);
  document.getElementById('deleteMenuBtn')?.addEventListener('click', showDeleteConfirm);

  document.getElementById('deleteCancelBtn')?.addEventListener('click', closeDeleteConfirm);
  document.getElementById('deleteConfirmBtn')?.addEventListener('click', doDeleteAccount);
  document.getElementById('deleteModal')?.addEventListener('click', function (e) {
    if (e.target === this) closeDeleteConfirm();
  });
}

function bindChatHelpHistoryAndMobileEvents() {
  document.getElementById('newChatBtn')?.addEventListener('click', () => startNewChat(false));
  document.getElementById('sendBtn')?.addEventListener('click', sendMessage);

  const qInput = document.getElementById('questionInput');
  qInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
  qInput?.addEventListener('input', function () {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 140) + 'px';
  });

  // Help modal
  document.getElementById('helpOverlay')?.addEventListener('click', handleHelpOverlayClick);
  document.getElementById('helpCloseBtn')?.addEventListener('click', closeHelp);
  document.getElementById('helpSearch')?.addEventListener('input', e => filterHelp(e.target.value));
  document.getElementById('helpBody')?.addEventListener('click', e => {
    const btn = e.target.closest('.help-q');
    if (btn) toggleHelpItem(btn);
  });

  // History drawer
  document.getElementById('historyOverlay')?.addEventListener('click', handleHistoryOverlayClick);
  document.getElementById('historyCloseBtn')?.addEventListener('click', closeHistory);
  document.getElementById('historyClearBtn')?.addEventListener('click', doClearHistoryFromDrawer);
  document.getElementById('historyBody')?.addEventListener('click', e => {
    const delBtn = e.target.closest('[data-delete-session-id]');
    if (delBtn?.dataset.deleteSessionId) {
      deleteSessionFromHistory(delBtn.dataset.deleteSessionId, delBtn);
      return;
    }
    const btn = e.target.closest('.history-load-btn');
    if (btn?.dataset.sessionId) loadSessionFromHistory(btn.dataset.sessionId);
  });

  // Escape closes modals/drawers
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeHistory();
      closeHelp();
      closeDeleteConfirm();
    }
  });

  // Mobile navigation
  document.getElementById('mobilePanelClose')?.addEventListener('click', closeMobilePanel);
  document.getElementById('mobileBackdrop')?.addEventListener('click', closeMobilePanel);
  document.getElementById('mobileNavChat')?.addEventListener('click', mobileShowChat);
  document.getElementById('mobileNavSettings')?.addEventListener('click', mobileShowSettings);
}

function init() {
  window.__cfAppReady = true;
  initColorTheme();
  applyProviderTheme('claude');

  const rememberedEmail = localStorage.getItem('chatframe_remembered_email');
  if (rememberedEmail) {
    const emailEl = document.getElementById('loginEmail');
    const remEl = document.getElementById('rememberMe');
    if (emailEl) emailEl.value = rememberedEmail;
    if (remEl) remEl.checked = true;
  }

  bindProviderAndModelWatchers();
  bindAuthAndAccountEvents();
  bindChatHelpHistoryAndMobileEvents();
  checkUploadReady();

  initMobileGuards({ closeHistory, closeHelp, closeDeleteConfirm });
  initAuthListener();
  registerServiceWorker();
}

init();
