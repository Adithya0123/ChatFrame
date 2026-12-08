/**
 * Mobile responsive navigation, settings drawer, Android/PWA back-button handling,
 * and touch/context-menu guards.
 */

export function isMobile() {
  return window.innerWidth <= 600;
}

export function pushPanelState(id) {
  history.pushState({ panel: id }, '');
}

export function mobileShowChat() {
  if (!isMobile()) return;
  document.getElementById('mobileNavChat')?.classList.add('active');
  document.getElementById('mobileNavSettings')?.classList.remove('active');
  closeMobilePanel();
}

export function mobileShowSettings() {
  if (!isMobile()) return;
  document.querySelector('.left-panel')?.classList.add('mobile-open');
  document.getElementById('mobileBackdrop')?.classList.add('show');
  document.getElementById('mobileNavSettings')?.classList.add('active');
  document.getElementById('mobileNavChat')?.classList.remove('active');
  pushPanelState('settings');
}

export function closeMobilePanel() {
  document.querySelector('.left-panel')?.classList.remove('mobile-open');
  document.getElementById('mobileBackdrop')?.classList.remove('show');
  document.getElementById('mobileNavSettings')?.classList.remove('active');
  document.getElementById('mobileNavChat')?.classList.add('active');
}

export function initMobileGuards({ closeHistory, closeHelp, closeDeleteConfirm }) {
  // Back button closes the top-most open overlay instead of leaving the app
  window.addEventListener('popstate', () => {
    if (document.getElementById('historyOverlay')?.classList.contains('open')) {
      closeHistory();
      return;
    }
    if (document.querySelector('.left-panel.mobile-open')) {
      closeMobilePanel();
      return;
    }
    if (document.getElementById('helpOverlay')?.classList.contains('open')) {
      closeHelp();
      return;
    }
    if (document.getElementById('deleteModal')?.style.display === 'flex') {
      closeDeleteConfirm();
      return;
    }
    if (document.getElementById('userDropdownMenu')?.classList.contains('open')) {
      document.getElementById('userDropdownMenu').classList.remove('open');
    }
  });

  // Block right-click / long-press context menu outside editable inputs
  document.addEventListener('contextmenu', e => {
    const tag = e.target.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && !e.target.isContentEditable) {
      e.preventDefault();
    }
  });

  // Block Ctrl/Cmd+C, A, X outside editable inputs
  document.addEventListener('keydown', e => {
    const active = document.activeElement;
    const tag = active?.tagName.toLowerCase();
    const inInput = tag === 'input' || tag === 'textarea' || active?.isContentEditable;
    if (!inInput && (e.ctrlKey || e.metaKey) && ['c', 'a', 'x'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });

  // Block pull-to-refresh on all surfaces including nested scrollable panels
  let touchStartY = 0;
  document.addEventListener(
    'touchstart',
    e => {
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    'touchmove',
    e => {
      const dy = e.touches[0].clientY - touchStartY;
      if (dy <= 0) return;

      let el = e.target;
      while (el && el !== document.body) {
        const style = window.getComputedStyle(el);
        const ov = style.overflowY;
        const scrollable = (ov === 'auto' || ov === 'scroll') && el.scrollHeight > el.clientHeight;
        if (scrollable) {
          if (el.scrollTop > 0) return;
          e.preventDefault();
          return;
        }
        el = el.parentElement;
      }
      e.preventDefault();
    },
    { passive: false }
  );
}
